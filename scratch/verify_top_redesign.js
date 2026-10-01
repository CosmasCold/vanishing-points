const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const ARTIFACTS_DIR = 'C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82';

async function main() {
  console.log('================================================================');
  console.log('AUDITING REDESIGNED TOP ARCHITECTURE, COMPANIONWAY & LANTERN ROOM');
  console.log('================================================================');

  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9305', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9305/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
  }

  if (!wsUrl) {
    console.error('Failed to connect to Chrome CDP on port 9305');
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

  try {
    await sendCDP('Page.enable');
    await sendCDP('Runtime.enable');

    console.log('Navigating to http://localhost:3000...');
    await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
    await sleep(2500);
    await evalInPage('localStorage.clear();');
    await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
    await sleep(3000);

    // Enter Archive
    await evalInPage(`
      const btns = Array.from(document.querySelectorAll('button'));
      const b = btns.find(x => x.textContent && x.textContent.includes('ENTER THE ARCHIVE'));
      if (b) b.click();
    `);
    await sleep(2000);

    // Travel to St. Elmo
    await evalInPage(`
      if (window.__gameStore) {
        window.__gameStore.getState().initiateTravel("case-01", "st-elmo-lighthouse");
      }
    `);

    let ready = false;
    for (let i = 0; i < 40; i++) {
      await sleep(1000);
      ready = await evalInPage(`Boolean(window.__stElmoCameraControls && window.__stElmoScene)`);
      if (ready) break;
    }
    console.log('St. Elmo Scene ready:', ready);

    // 1. Enter Lighthouse Interior
    console.log('\n--- 1. ENTERING LIGHTHOUSE INTERIOR ---');
    await evalInPage(`window.__stElmoCameraControls.teleport(13.1564, 2.68, 4.80, Math.PI, 0)`);
    await sleep(500);
    await evalInPage(`window.__stElmoCameraControls.triggerInteract()`);
    await sleep(2200);

    // 2. Teleport to Step 86 and look UP at the underside of Level 3 (comparing to User Image 1)
    console.log('\n--- 2. INSPECTING LEVEL 3 UNDERSIDE CEILING FROM STAIRS (MATCHING USER IMAGE 1) ---');
    await evalInPage(`window.__stElmoCameraControls.teleport(-0.20, 16.50, 0.40, 0.35, 1.25)`);
    await sleep(600);
    await takeScreenshot('verified_top_01_underside_finished_ceiling');

    // 3. Teleport to Level 3 Landing at Step 93 arrival looking across Watch Room Deck (matching User Image 2)
    console.log('\n--- 3. INSPECTING LEVEL 3 WATCH ROOM DECK & LANTERN FLIGHT APPROACH (MATCHING USER IMAGE 2) ---');
    await evalInPage(`window.__stElmoCameraControls.teleport(-1.05, 17.868 + 2.05, -0.28, -1.95, -0.30)`);
    await sleep(600);
    await takeScreenshot('verified_top_02_level3_deck_and_flight_approach');

    // Also look down at the open stairwell from above Level 3 deck
    await evalInPage(`window.__stElmoCameraControls.teleport(0.10, 20.0, -0.50, 0.0, -1.15)`);
    await sleep(600);
    await takeScreenshot('verified_top_03_stairwell_overlook_from_watchroom');

    // 4. Test physical traversal of the Lantern Flight (30 steps from Y = 17.868m to Y = 24.60m)
    console.log('\n--- 4. AUDITING LANTERN FLIGHT TRAVERSAL (30 STEPS, Y = 17.87m to 24.60m) ---');
    const N_STEPS = 30;
    const Y_START = 17.868;
    const Y_END = 24.60;
    const H_STEP = (Y_END - Y_START) / N_STEPS;
    const START_ALPHA = 55.0;
    const SWEEP = 270.0;
    const D_ALPHA = SWEEP / N_STEPS;

    let flightStuckCount = 0;
    for (let i = 0; i < N_STEPS - 1; i++) {
      const alpha1 = START_ALPHA + i * D_ALPHA + D_ALPHA / 2;
      const alpha2 = START_ALPHA + (i + 1) * D_ALPHA + D_ALPHA / 2;
      const rad1 = alpha1 * Math.PI / 180;
      const rad2 = alpha2 * Math.PI / 180;
      const R_WALK = 1.20;

      const p1 = { x: R_WALK * Math.sin(rad1), z: -R_WALK * Math.cos(rad1), y: Y_START + (i + 1) * H_STEP };
      const p2 = { x: R_WALK * Math.sin(rad2), z: -R_WALK * Math.cos(rad2), y: Y_START + (i + 2) * H_STEP };

      const res = await evalInPage(`
        (() => {
          const controls = window.__stElmoCameraControls;
          controls.teleport(${p1.x}, ${p1.y + 2.05}, ${p1.z}, 0, 0);
          const dx = ${p2.x - p1.x};
          const dz = ${p2.z - p1.z};
          const dist = Math.hypot(dx, dz);
          const dirX = dx / dist;
          const dirZ = dz / dist;
          
          let curX = ${p1.x};
          let curZ = ${p1.z};
          let curFeetY = ${p1.y};
          const dt = 1 / 60;
          const speed = 2.4;
          
          for (let step = 0; step < 10; step++) {
            const nextX = curX + dirX * speed * dt;
            const nextZ = curZ + dirZ * speed * dt;
            const col = controls.resolveColliders(nextX, nextZ, curFeetY);
            curX = col.x;
            curZ = col.z;
            const floorY = controls.evalFloor(curX, curZ, curFeetY);
            if (typeof floorY === 'number') curFeetY = floorY;
          }
          const movedDist = Math.hypot(curX - ${p1.x}, curZ - ${p1.z});
          const targetDist = dist;
          const progress = movedDist / targetDist;
          return {
            progress: progress.toFixed(2),
            curFeetY: curFeetY.toFixed(3),
            expectedY: ${p2.y.toFixed(3)},
            stuck: progress < 0.35
          };
        })()
      `);

      if (res && res.stuck) {
        flightStuckCount++;
        console.log(`[STUCK] Step ${i} -> ${i+1}: progress=${res.progress}, feetY=${res.curFeetY}, expectedY=${res.expectedY}`);
      }
    }
    console.log(`Lantern Flight Traversal Audit Complete: ${flightStuckCount} stuck transitions across all 30 steps.`);

    // 5. Inspect Lantern Room Arrival at Y = 24.60m looking at Fresnel Lens & Mechanism
    console.log('\n--- 5. INSPECTING LANTERN ROOM ARRIVAL & FRESNEL LENS MECHANISM ---');
    await evalInPage(`window.__stElmoCameraControls.teleport(-0.85, 24.60 + 2.05, -1.15, -0.65, -0.10)`);
    await sleep(600);
    await takeScreenshot('verified_top_04_lantern_room_arrival_and_lens');

    // 6. Inspect Enclosed Copper Dome Ceiling / Cupola looking straight UP
    console.log('\n--- 6. INSPECTING ENCLOSED COPPER DOME CEILING & RADIATING RIBS ---');
    await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 24.60 + 1.20, -0.90, 0.0, 1.40)`);
    await sleep(600);
    await takeScreenshot('verified_top_05_copper_dome_ceiling_and_ribs');

    // 7. Full 360° Walk around the Fresnel Lens Pedestal on the Lantern Deck
    console.log('\n--- 7. TESTING 360° WALK AROUND THE FRESNEL LENS ON LANTERN DECK ---');
    let walkAroundBlocked = 0;
    for (let deg = 0; deg < 360; deg += 30) {
      const rad = deg * Math.PI / 180;
      const rx = 1.25 * Math.sin(rad);
      const rz = -1.25 * Math.cos(rad);
      const res = await evalInPage(`
        (() => {
          const controls = window.__stElmoCameraControls;
          const floorY = controls.evalFloor(${rx}, ${rz}, 24.60);
          return { floorY };
        })()
      `);
      if (typeof res.floorY !== 'number' || Math.abs(res.floorY - 24.60) > 0.15) {
        walkAroundBlocked++;
      }
    }
    console.log(`360° Walkway Floor Check: ${walkAroundBlocked} dropouts (0 = perfect continuous circular deck).`);

    // 8. Capture View looking OUT through 16-facet glass enclosure at the St. Elmo island night sky
    console.log('\n--- 8. CAPTURING VIEW THROUGH 16-FACET GLASS AT COASTLINE ---');
    await evalInPage(`window.__stElmoCameraControls.teleport(0.85, 24.60 + 2.05, 0.40, 2.20, 0.0)`);
    await sleep(600);
    await takeScreenshot('verified_top_06_view_through_glass_enclosure');

  } catch(e) {
    console.error('Error during verification:', e);
  } finally {
    ws.close();
    chrome.kill();
  }
}

main();

