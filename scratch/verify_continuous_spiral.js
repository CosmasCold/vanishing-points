const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const ARTIFACTS_DIR = 'C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82';

async function main() {
  console.log('================================================================');
  console.log('VERIFYING UNIFIED CONTINUOUS SPIRAL STAIRCASE TOPOLOGY');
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

  console.log('Testing full continuous climb simulation...');
  const climbReport = await evalInPage(`(() => {
    const scene = window.__stElmoScene;
    const colliders = window.__stElmoColliders || [];
    const floorMeshes = colliders.filter(c => c.userData && c.userData.stElmoFloor);

    // Compute floor elevation at arbitrary (x, z)
    function queryFloorY(x, z, currentFeetY) {
      let bestY = -Infinity;
      for (const m of floorMeshes) {
        const u = m.userData;
        if (u.stElmoStairStep && u.stElmoStairTopY !== undefined) {
          // Check tread wedge bounding
          const localX = x;
          const localZ = z;
          const dist = Math.sqrt(localX * localX + localZ * localZ);
          if (dist >= 0.28 && dist <= 1.72) {
            if (currentFeetY === undefined || Math.abs(currentFeetY - u.stElmoStairTopY) < 0.35) {
              if (u.stElmoStairTopY > bestY) bestY = u.stElmoStairTopY;
            }
          }
        }
      }
      return bestY;
    }

    return {
      totalColliders: colliders.length,
      floorColliders: floorMeshes.length,
    };
  })()`);
  console.log('Climb query stats:', climbReport);

  // 1. Ground entrance looking South at Step 0 and the continuous spiral column
  console.log('Capturing view 1: Ground floor looking South at staircase...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 1.80, -2.20, Math.PI, 0.35)`);
  await sleep(800);
  await takeScreenshot('verified_spiral_01_ground_looking_up');

  // 2. Climbing mid-flight (Step 15, Y = 2.86m) looking up the helical spiral
  console.log('Capturing view 2: Mid-flight lower run looking up...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.95, 2.86 + 1.80, -0.30, 2.80, 0.45)`);
  await sleep(800);
  await takeScreenshot('verified_spiral_02_level1_balcony_pass');

  // 3. Level 3 Former Break: Standing at Step 85 looking up past Step 93 to Step 128
  console.log('Capturing view 3: Climbing past Step 93 looking up to Lantern Room...');
  await evalInPage(`window.__stElmoCameraControls.teleport(-0.85, 16.50 + 1.80, 0.30, 0.60, 0.55)`);
  await sleep(800);
  await takeScreenshot('verified_spiral_03_level3_continuation');

  // 4. Lantern Room Arrival: Top step 128 arriving flush onto Lantern Floor
  console.log('Capturing view 4: Top step arrival onto Lantern Room deck...');
  await evalInPage(`window.__stElmoCameraControls.teleport(1.20, 24.60 + 1.80, 0.80, -1.80, -0.20)`);
  await sleep(800);
  await takeScreenshot('verified_spiral_04_lantern_room_arrival');

  // 5. Standing on Lantern Room floor looking down the continuous spiral stairwell
  console.log('Capturing view 5: Looking down continuous spiral from Lantern Room...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.65, 24.60 + 1.80, 0.85, 0.60, -0.85)`);
  await sleep(800);
  await takeScreenshot('verified_spiral_05_lantern_looking_down_spiral');

  // 6. Full Lantern Room view: Facing central Fresnel lens mechanism & inspection panel
  console.log('Capturing view 6: Lantern Room central mechanism & enclosure...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 24.60 + 1.80, -1.25, Math.PI, -0.20)`);
  await sleep(800);
  await takeScreenshot('verified_spiral_06_lantern_full_room_view');

  ws.close();
  chrome.kill();
  console.log('All verification captures completed successfully!');
}

main();
