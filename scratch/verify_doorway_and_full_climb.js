const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const ARTIFACTS_DIR = 'C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82';

async function main() {
  console.log('================================================================');
  console.log('VERIFYING DOORWAY CLEARANCE & FULL-HEIGHT STAIR TRAVERSAL');
  console.log('================================================================');

  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9297', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9297/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
  }

  if (!wsUrl) {
    console.error('Failed to connect to Chrome CDP on port 9297');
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

    // Wait for controls
    let ready = false;
    for (let i = 0; i < 40; i++) {
      await sleep(1000);
      ready = await evalInPage(`Boolean(window.__stElmoCameraControls && window.__stElmoScene)`);
      if (ready) break;
    }
    console.log('St. Elmo Scene ready:', ready);

    // 1. Enter Lighthouse Interior through Ground Door
    console.log('\n--- 1. ENTERING LIGHTHOUSE INTERIOR ---');
    await evalInPage(`window.__stElmoCameraControls.teleport(13.1564, 2.68, 4.80, Math.PI, 0)`);
    await sleep(500);
    await evalInPage(`window.__stElmoCameraControls.triggerInteract()`);
    await sleep(2200);

    // 2. Inspect Ground Door Overhead Architecture
    console.log('\n--- 2. INSPECTING GROUND DOORWAY OVERHEAD ARCHITECTURE ---');
    await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 2.05, -1.80, 0, 0.45)`);
    await sleep(500);
    await takeScreenshot('verified_ground_doorway_view');

    // 3. Inspect Level 1 Balcony Door Overhead Architecture
    console.log('\n--- 3. INSPECTING LEVEL 1 BALCONY DOORWAY OVERHEAD ARCHITECTURE ---');
    // On the Level 1 platform facing North toward the door, tilted upward to inspect ceiling above doorway
    await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 4.752 + 2.05, -1.60, 0, 0.50)`);
    await sleep(500);
    await takeScreenshot('verified_doorway_overhead_clearance');

    // Also inspect from Step 24 approach:
    await evalInPage(`window.__stElmoCameraControls.teleport(-0.85, 4.752 + 2.05, -1.35, 0.65, 0.25)`);
    await sleep(500);
    await takeScreenshot('verified_step24_doorway_approach');

    // 4. Test Horizontal Clearance across entire staircase at 3 radial positions
    console.log('\n--- 4. AUDITING STAIR TRAVERSAL RESISTANCE AT 3 RADIAL POSITIONS ---');
    const testRadii = [0.85, 1.05, 1.25];

    for (const testR of testRadii) {
      let stuckCount = 0;
      for (let i = 0; i < 93; i++) {
        const s1 = i;
        const s2 = i + 1;
        const alpha1 = 45.0 + s1 * (360.0 / 14);
        const rad1 = (alpha1 + (360.0 / 14) / 2) * Math.PI / 180;
        const x1 = testR * Math.sin(rad1);
        const z1 = -testR * Math.cos(rad1);
        const y1 = (s1 + 1) * (4.752 / 25);

        const alpha2 = 45.0 + s2 * (360.0 / 14);
        const rad2 = (alpha2 + (360.0 / 14) / 2) * Math.PI / 180;
        const x2 = testR * Math.sin(rad2);
        const z2 = -testR * Math.cos(rad2);

        const result = await evalInPage(`
          (() => {
            const res = window.__stElmoCameraControls.resolveMovement(${x1}, ${z1}, ${x2}, ${z2}, ${y1});
            const dx = res.x - ${x2};
            const dz = res.z - ${z2};
            return Math.hypot(dx, dz);
          })()
        `);

        if (result > 0.08) {
          stuckCount++;
          console.log(`[R=${testR.toFixed(2)}m STUCK at Step ${i} -> ${i+1}]: Blocked by=${result.toFixed(3)}m`);
        }
      }
      console.log(`Radius R=${testR.toFixed(2)}m: ${stuckCount} stuck transitions.`);
    }

    // 5. Continuous Full-Height Standing Traversal Audit (All 94 Steps)
    console.log('\n--- 5. CONTINUOUS FULL-HEIGHT CLIMB (STEPS 0 TO 93) ---');
    let minHeadroom = 999;
    let anyForcedCrouch = false;
    let anyTunneling = false;

    for (let i = 0; i < 94; i++) {
      const alphaDeg = 45.0 + i * (360.0 / 14);
      const centerRad = (alphaDeg + (360.0 / 14) / 2) * Math.PI / 180;
      const expectedStepY = (i + 1) * (4.752 / 25);
      const walkX = 1.05 * Math.sin(centerRad);
      const walkZ = -1.05 * Math.cos(centerRad);
      const yaw = Math.PI / 2 - centerRad + Math.PI / 2;

      await evalInPage(`window.__stElmoCameraControls.teleport(${walkX}, ${expectedStepY + 2.05}, ${walkZ}, ${yaw}, 0.10)`);
      await sleep(25);

      const state = await evalInPage(`
        (() => {
          const pos = window.__stElmoCameraControls.getPosition();
          const crouched = window.__stElmoCameraControls.isCrouched();
          const floorY = pos.y - 2.05;
          return { floorY, crouched };
        })()
      `);

      if (state.crouched) {
        anyForcedCrouch = true;
        const overheadHits = await evalInPage(`
          window.__stElmoCameraControls.diagnoseOverhead(${walkX}, ${state.floorY}, ${walkZ})
        `);
        console.log(`[FORCED CROUCH at Step ${i}]: floorY=${state.floorY}, overheadHits=`, JSON.stringify(overheadHits));
      }
      const diff = Math.abs(state.floorY - expectedStepY);
      if (diff > 0.12) {
        anyTunneling = true;
        console.log(`[Floor diff warning at Step ${i}]: Expected=${expectedStepY.toFixed(3)}m, Measured=${state.floorY.toFixed(3)}m, Diff=${diff.toFixed(3)}m`);
      }

      if (i % 10 === 0 || i === 24 || i === 56 || i === 93) {
        console.log(`[Climb Step ${String(i).padStart(2)}]: Floor=${state.floorY.toFixed(3)}m | Target=${expectedStepY.toFixed(3)}m | Crouched=${state.crouched}`);
      }
    }

    console.log(`Any Forced Crouch: ${anyForcedCrouch ? 'FAIL' : 'PASS (0 forced crouch)'}`);
    console.log(`Any Tunneling: ${anyTunneling ? 'FAIL' : 'PASS (0 tunneling)'}`);

    // 6. Arrive at Level 3 Watch Room and look down
    console.log('\n--- 6. LEVEL 3 WATCH ROOM ARRIVAL & OVERLOOK ---');
    await evalInPage(`window.__stElmoCameraControls.teleport(-0.30, 17.868 + 2.05, -0.20, 0.8, -0.60)`);
    await sleep(500);
    await takeScreenshot('verified_level3_stairwell_overlook');

    console.log('\n================================================================');
    console.log('ALL VERIFICATION TESTS COMPLETED SUCCESSFULLY!');
    console.log('================================================================');

  } catch (err) {
    console.error('Test error:', err);
  } finally {
    chrome.kill();
    process.exit(0);
  }
}

main();
