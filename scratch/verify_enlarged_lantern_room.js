const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const ARTIFACTS_DIR = 'C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82';

async function main() {
  console.log('================================================================');
  console.log('VERIFYING ENLARGED LANTERN ROOM ARCHITECTURE & CIRCULATION');
  console.log('================================================================');

  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9320', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9320/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
  }

  if (!wsUrl) {
    console.error('Failed to connect to Chrome CDP on port 9320');
    chrome.kill();
    process.exit(1);
  }

  const ws = new WebSocket(wsUrl);
  await new Promise(r => ws.addEventListener('open', r, { once: true }));

  function sendCDP(method, params = {}) {
    return new Promise((res, rej) => {
      const id = Math.floor(Math.random() * 1000000);
      const h = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.id === id) { ws.removeEventListener('message', h); if (msg.error) rej(msg.error); else res(msg.result); }
      };
      ws.addEventListener('message', h);
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async function evalInPage(expr) {
    const res = await sendCDP('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) {
      console.error('Eval error:', JSON.stringify(res.exceptionDetails));
    }
    return res.result?.value;
  }

  async function takeScreenshot(name) {
    const res = await sendCDP('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    const outPath = path.join(ARTIFACTS_DIR, `${name}.png`);
    fs.writeFileSync(outPath, buffer);
    console.log(`[Screenshot saved] -> ${name}.png`);
  }

  await sendCDP('Page.enable');
  await sendCDP('Runtime.enable');
  await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
  await sleep(2500);
  await evalInPage('localStorage.clear();');
  await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
  await sleep(3000);

  await evalInPage(`
    const btns = Array.from(document.querySelectorAll('button'));
    const b = btns.find(x => x.textContent && x.textContent.includes('ENTER THE ARCHIVE'));
    if (b) b.click();
  `);
  await sleep(2000);

  await evalInPage(`
    if (window.__gameStore) {
      window.__gameStore.getState().initiateTravel("case-01", "st-elmo-lighthouse");
    }
  `);

  for (let i = 0; i < 40; i++) {
    await sleep(1000);
    const ready = await evalInPage(`Boolean(window.__stElmoCameraControls && window.__stElmoScene)`);
    if (ready) break;
  }

  // Enter Interior
  await evalInPage(`window.__stElmoCameraControls.teleport(13.1564, 2.68, 4.80, Math.PI, 0)`);
  await sleep(500);
  await evalInPage(`window.__stElmoCameraControls.triggerInteract()`);
  await sleep(2200);

  console.log('Testing Lantern Room dimensions and collision status...');
  const roomStats = await evalInPage(`(() => {
    const scene = window.__stElmoScene;
    const colliders = window.__stElmoColliders || [];
    
    // Check lantern deck floor collider
    const lanternFloors = colliders.filter(c => c.userData && c.userData.stElmoFloor && c.position && c.position.y > 24.0);
    // Check hollow cylinder colliders
    const hollowCylinders = colliders.filter(c => c.userData && c.userData.stElmoColliderShape === 'hollow-cylinder');
    
    return {
      totalColliders: colliders.length,
      lanternFloorMeshes: lanternFloors.length,
      hollowCylinderCount: hollowCylinders.length,
      hollowCylinderRadii: hollowCylinders.map(c => ({
        radius: c.userData.stElmoRadius,
        y: c.position.y,
        halfY: c.userData.stElmoHalfY
      }))
    };
  })()`);
  console.log('Lantern Room Stats:', JSON.stringify(roomStats, null, 2));

  // 1. Wide Angle Overview: Standing on South Walkway looking North at Fresnel Lens, Copper Dome & Catwalk Door
  console.log('Capturing View 1: South Walkway looking North...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 24.60 + 1.80, 1.95, 0.00, 0.05)`);
  await sleep(800);
  await takeScreenshot('verified_enlarged_01_south_walkway_looking_north');

  // 2. West Walkway: Looking East across the Revolving Fresnel Lens toward the Stair Arrival
  console.log('Capturing View 2: West Walkway looking East...');
  await evalInPage(`window.__stElmoCameraControls.teleport(-1.95, 24.60 + 1.80, 0.00, Math.PI / 2, 0.00)`);
  await sleep(800);
  await takeScreenshot('verified_enlarged_02_west_walkway_looking_east');

  // 3. North Walkway: Looking directly at the Exterior Catwalk Bulkhead Door & spacious landing
  console.log('Capturing View 3: North Walkway looking at Catwalk Bulkhead Door...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.30, 24.60 + 1.80, -1.20, -2.40, 0.00)`);
  await sleep(800);
  await takeScreenshot('verified_enlarged_03_catwalk_exterior_door');

  // 4. Central Optic Maintenance Inspection Panel [E-03]
  console.log('Capturing View 4: Fresnel Lens Maintenance Inspection Panel...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 24.60 + 1.80, -1.25, Math.PI, -0.25)`);
  await sleep(800);
  await takeScreenshot('verified_enlarged_04_optic_maintenance_panel');

  // 5. East Walkway & Staircase Arrival: Generous transition from Step 128 into the circular walkway
  console.log('Capturing View 5: Staircase Arrival & East Walkway...');
  await evalInPage(`window.__stElmoCameraControls.teleport(1.85, 24.60 + 1.80, -0.80, -0.75, -0.20)`);
  await sleep(800);
  await takeScreenshot('verified_enlarged_05_stair_arrival_and_deck_space');

  // 6. 3D Curved Verdigris Copper Dome Ceiling with 16 structural ribs and ventilator chimney
  console.log('Capturing View 6: Copper Dome Ceiling...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 24.60 + 1.80, 1.40, 0.00, 0.85)`);
  await sleep(800);
  await takeScreenshot('verified_enlarged_06_copper_dome_ceiling');

  // 7. Architectural Cornice Transition from Below: Looking up from upper flight at the flared drum & corbels
  console.log('Capturing View 7: Flared Cornice Transition from Below...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 21.00 + 1.80, 0.00, 0.00, 1.15)`);
  await sleep(800);
  await takeScreenshot('verified_enlarged_07_flared_cornice_from_below');

  ws.close();
  chrome.kill();
  console.log('All enlarged lantern room captures completed successfully!');
}

main();

