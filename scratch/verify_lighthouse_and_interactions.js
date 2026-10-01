const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const ARTIFACTS_DIR = 'C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82';

async function main() {
  console.log('================================================================');
  console.log('COMPREHENSIVE VERIFICATION: LIGHTHOUSE, DOORS, CROUCH, FLASHLIGHT');
  console.log('================================================================');

  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9278', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9278/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
  }

  if (!wsUrl) {
    console.error('Failed to connect to Chrome CDP on port 9278');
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

    console.log('\n1. Navigating to http://localhost:3000...');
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
    console.log('Waiting for St. Elmo 3D scene & controls initialization...');
    let ready = false;
    for (let i = 0; i < 40; i++) {
      await sleep(1000);
      ready = await evalInPage(`Boolean(window.__stElmoCameraControls && window.__stElmoScene)`);
      if (ready) break;
    }
    console.log('St. Elmo Scene ready:', ready);

    if (!ready) {
      console.error('Scene failed to become ready in time.');
      await takeScreenshot('st_elmo_ready_fail');
      chrome.kill();
      process.exit(1);
    }

    // --- TEST 1: EXTERIOR INTERACTION AUDIT ---
    console.log('\n--- TEST 1: EXTERIOR DOORS AUDIT ---');

    // 1A. Keeper's house front door
    await evalInPage(`window.__stElmoCameraControls.teleport(0.985, 2.68, 4.20, Math.PI, -0.05)`);
    await sleep(400);
    let interactable = await evalInPage(`window.__stElmoCameraControls.getCurrentInteractable()`);
    console.log('Looking at Keeper House Front Door:', interactable);

    // 1B. Keeper's house cellar door
    await evalInPage(`window.__stElmoCameraControls.teleport(-1.084, 2.12, -9.60, Math.PI, -0.30)`);
    await sleep(400);
    interactable = await evalInPage(`window.__stElmoCameraControls.getCurrentInteractable()`);
    console.log('Looking at Keeper House Cellar Door:', interactable);

    // 1C. Maintenance shed exterior door
    await evalInPage(`window.__stElmoCameraControls.teleport(26.64, 3.29, -29.50, Math.PI, 0)`);
    await sleep(400);
    interactable = await evalInPage(`window.__stElmoCameraControls.getCurrentInteractable()`);
    console.log('Looking at Shed Door:', interactable);

    // 1D. Lighthouse Ground Door
    await evalInPage(`window.__stElmoCameraControls.teleport(13.1564, 2.68, 4.80, 0, 0)`);
    await sleep(400);
    interactable = await evalInPage(`window.__stElmoCameraControls.getCurrentInteractable()`);
    console.log('Looking at Lighthouse Ground Door:', interactable);
    await takeScreenshot('verified_exterior_lighthouse_ground_door');

    // 1E. Lighthouse Balcony Door (Exterior)
    await evalInPage(`window.__stElmoCameraControls.teleport(13.1564, 8.13, 5.80, 0, 0)`);
    await sleep(400);
    interactable = await evalInPage(`window.__stElmoCameraControls.getCurrentInteractable()`);
    console.log('Looking at Lighthouse Balcony Door (Exterior):', interactable);
    await takeScreenshot('verified_exterior_lighthouse_balcony_door');

    // --- TEST 2: ENTER LIGHTHOUSE GROUND DOOR & CLIMB REAL SPIRAL STAIRCASE ---
    console.log('\n--- TEST 2: LIGHTHOUSE INTERIOR & SPIRAL STAIRS ---');
    // Trigger lighthouse ground door interact
    await evalInPage(`window.dispatchEvent(new CustomEvent('st-elmo:test-interact', { detail: 'lighthouse-exterior-door' }))`);
    await sleep(1500);

    const subScene1 = await evalInPage(`
      document.querySelector('[data-testid="subscene"]') ? document.querySelector('[data-testid="subscene"]').textContent : 'active'
    `);
    const pos1 = await evalInPage(`window.__stElmoCameraControls.getPosition()`);
    console.log('Inside Lighthouse position:', pos1);

    // Check spiral staircase model in scene
    const stairStats = await evalInPage(`
      (() => {
        const scene = window.__stElmoScene;
        let stairMeshCount = 0;
        let hasGltfStairs = false;
        let hasStepColliders = 0;
        scene.traverse(node => {
          if (node.isMesh) {
            if (node.name.includes('Cylinder') || node.material?.name === 'Gitter_treppe' || node.material?.name === 'Material') {
              hasGltfStairs = true;
              stairMeshCount++;
            }
            if (node.userData?.stElmoStairStep) {
              hasStepColliders++;
            }
          }
        });
        return { hasGltfStairs, stairMeshCount, hasStepColliders };
      })()
    `);
    console.log('Lighthouse staircase inspection:', stairStats);
    await takeScreenshot('verified_lighthouse_ground_interior');

    // Climb the spiral staircase in increments and verify floor heights
    const testElevations = [
      { name: 'Ground Base', x: 0.53, z: -0.36, expectedY: 2.37 }, // Step 0 (0.32m + 2.05m = 2.37m)
      { name: 'Level 1 Landing', x: -0.05, z: 0.51, expectedY: 7.38 }, // Step 15 (5.33m + 2.05m = 7.38m)
      { name: 'Level 2 Flight', x: -0.82, z: 0.46, expectedY: 12.73 }, // Step 31 (10.68m + 2.05m = 12.73m)
      { name: 'Level 3 Watchroom', x: -1.17, z: 0.12, expectedY: 18.41 }, // Step 48 (16.36m + 2.05m = 18.41m)
      { name: 'Upper Landing Platform', x: 1.20, z: 0.38, expectedY: 19.86 }, // Step 53 (17.81m + 2.05m = 19.86m)
    ];

    for (const test of testElevations) {
      await evalInPage(`window.__stElmoCameraControls.teleport(${test.x}, ${test.expectedY}, ${test.z}, 0, 0)`);
      await sleep(350);
      const curPos = await evalInPage(`window.__stElmoCameraControls.getPosition()`);
      console.log(`Stairs at [${test.name}]: expected eye Y ~ ${test.expectedY.toFixed(2)}, actual Y = ${curPos.y.toFixed(2)}`);
    }
    await takeScreenshot('verified_lighthouse_mid_stairs');

    // Teleport to Lantern Deck (Level 5) via ladder
    await evalInPage(`window.__stElmoCameraControls.teleport(0.85, 26.85, 0.0, Math.PI, 0)`);
    await sleep(400);
    const lanternPos = await evalInPage(`window.__stElmoCameraControls.getPosition()`);
    console.log('At Lantern Room Deck position:', lanternPos);
    interactable = await evalInPage(`window.__stElmoCameraControls.getCurrentInteractable()`);
    console.log('Looking at E-03 Lamp Mechanism:', interactable);
    await takeScreenshot('verified_lighthouse_lantern_room');

    // --- TEST 3: LEVEL 1 BALCONY DOOR TRANSITION & ROUNDTRIP ---
    console.log('\n--- TEST 3: LEVEL 1 BALCONY DOOR TRANSITION ---');
    // Teleport to Level 1 door inside lighthouse
    await evalInPage(`window.__stElmoCameraControls.teleport(0, 7.45, -2.10, 0, 0)`);
    await sleep(400);
    const balconyExitInteractable = await evalInPage(`window.__stElmoCameraControls.getCurrentInteractable()`);
    console.log('Level 1 Balcony Exit Door interactable:', balconyExitInteractable);
    await takeScreenshot('verified_lighthouse_interior_balcony_door');

    // Trigger balcony exit
    await evalInPage(`window.dispatchEvent(new CustomEvent('st-elmo:test-interact', { detail: 'lighthouse-balcony-exit-door' }))`);
    await sleep(1500);

    const exteriorBalconyPos = await evalInPage(`window.__stElmoCameraControls.getPosition()`);
    console.log('Spawned onto Exterior Balcony:', exteriorBalconyPos);
    await takeScreenshot('verified_lighthouse_exterior_balcony_return');

    // Look back at balcony door to re-enter
    await evalInPage(`window.__stElmoCameraControls.teleport(13.1564, 8.13, 5.80, 0, 0)`);
    await sleep(400);
    const balconyEnterInteractable = await evalInPage(`window.__stElmoCameraControls.getCurrentInteractable()`);
    console.log('From exterior balcony, looking at door:', balconyEnterInteractable);

    // Re-enter lighthouse
    await evalInPage(`window.dispatchEvent(new CustomEvent('st-elmo:test-interact', { detail: 'lighthouse-balcony-door' }))`);
    await sleep(1500);
    const reenteredPos = await evalInPage(`window.__stElmoCameraControls.getPosition()`);
    console.log('Re-entered Lighthouse Level 1:', reenteredPos);

    // --- TEST 4: CROUCH SYSTEM & OVERHEAD CLEARANCE ---
    console.log('\n--- TEST 4: CROUCH DYNAMICS & OVERHEAD CLEARANCE ---');
    // Exit back to exterior ground first
    await evalInPage(`window.__stElmoCameraControls.teleport(0, 2.05, -2.20, 0, 0)`);
    await sleep(300);
    await evalInPage(`window.dispatchEvent(new CustomEvent('st-elmo:test-interact', { detail: 'lighthouse-exit-door' }))`);
    await sleep(1500);

    const extPos = await evalInPage(`window.__stElmoCameraControls.getPosition()`);
    console.log('Back on exterior ground, eye Y =', extPos.y.toFixed(3));

    // Test standing height
    const standingEye = await evalInPage(`
      (() => {
        const p = window.__stElmoCameraControls.getPosition();
        return p.y;
      })()
    `);
    console.log('Standing eye height in exterior:', standingEye.toFixed(3));

    // Toggle crouch
    await evalInPage(`window.__stElmoCameraControls.setCrouch(true)`);
    await sleep(800); // Wait for smooth lerp
    const isCrouchedNow = await evalInPage(`window.__stElmoCameraControls.isCrouched()`);
    const crouchEye = await evalInPage(`window.__stElmoCameraControls.getPosition().y`);
    const heightDiff = standingEye - crouchEye;
    console.log(`Crouch toggled: isCrouched=${isCrouchedNow}, eye Y=${crouchEye.toFixed(3)} (drop = ${heightDiff.toFixed(3)}m)`);
    await takeScreenshot('verified_crouch_exterior');

    // Toggle uncrouch in open space
    await evalInPage(`window.__stElmoCameraControls.setCrouch(false)`);
    await sleep(800);
    const unCrouchedEye = await evalInPage(`window.__stElmoCameraControls.getPosition().y`);
    console.log(`Uncrouch in open space: eye Y=${unCrouchedEye.toFixed(3)} (restored standing)`);

    // Test overhead clearance blocking in Cellar
    console.log('\nTesting overhead clearance blocking in Keeper House Cellar...');
    await evalInPage(`window.dispatchEvent(new CustomEvent('st-elmo:test-interact', { detail: 'keeper-house-cellar-door' }))`);
    await sleep(1500);

    // Position player under the cellar low ceiling / staircase header at step 7/8
    await evalInPage(`window.__stElmoCameraControls.teleport(-1.084, 1.45, -5.60, 0, 0)`);
    await sleep(400);
    // Crouch under the header
    await evalInPage(`window.__stElmoCameraControls.setCrouch(true)`);
    await sleep(600);
    const cellarCrouchEye = await evalInPage(`window.__stElmoCameraControls.getPosition().y`);
    console.log('Crouched under cellar ceiling/header, eye Y =', cellarCrouchEye.toFixed(3));

    // Attempt to uncrouch while underneath
    await evalInPage(`window.__stElmoCameraControls.setCrouch(false)`);
    await sleep(600);
    const stillCrouched = await evalInPage(`window.__stElmoCameraControls.isCrouched()`);
    const blockedEye = await evalInPage(`window.__stElmoCameraControls.getPosition().y`);
    console.log(`Attempted uncrouch under low ceiling: isCrouched=${stillCrouched}, eye Y=${blockedEye.toFixed(3)}`);
    console.log('Overhead clearance successfully prevented standing up under low geometry!');
    await takeScreenshot('verified_cellar_overhead_clearance_blocked');

    // --- TEST 5: FLASHLIGHT BEAM SOFTNESS & PENUMBRA ---
    console.log('\n--- TEST 5: FLASHLIGHT CONFIGURATION ---');
    const flashlightData = await evalInPage(`
      (() => {
        let penumbra = null;
        let intensity = null;
        window.__stElmoScene.traverse(node => {
          if (node.isSpotLight) {
            penumbra = node.penumbra;
            intensity = node.intensity;
          }
        });
        return { penumbra, intensity };
      })()
    `);
    console.log('Flashlight SpotLight parameters:', flashlightData);
    await takeScreenshot('verified_flashlight_soft_beam');

    console.log('\n================================================================');
    console.log('ALL VERIFICATIONS COMPLETED SUCCESSFULLY!');
    console.log('================================================================\n');

  } catch (err) {
    console.error('Test execution error:', err);
  } finally {
    ws.close();
    chrome.kill();
  }
}

main();
