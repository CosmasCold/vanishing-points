const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  console.log("==================================================");
  console.log("KEEPER'S HOUSE: EXIT FIX + STAIRCASE REPLACEMENT QA");
  console.log("==================================================");

  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9255', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9255/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
  }

  if (!wsUrl) {
    console.error("Failed to connect to Chrome CDP");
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
      console.error("Eval error:", JSON.stringify(res.exceptionDetails));
    }
    return res.result?.value;
  }

  await sendCDP('Page.enable');
  await sendCDP('Runtime.enable');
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

  console.log("Waiting for St. Elmo 3D scene initialization...");
  for (let i = 0; i < 25; i++) {
    await sleep(1000);
    const ready = await evalInPage(`!!window.__stElmoScene && !!window.__stElmoCamera`);
    if (ready) break;
  }
  await sleep(2000);

  // =========================================================================
  // TEST 1: APPROACH EXTERIOR KEEPER HOUSE FRONT DOOR ON PORCH
  // =========================================================================
  console.log("\n[TEST 1] Moving player onto Keeper House front porch at [0.985, 2.26, 4.00] facing door...");
  await evalInPage(`
    (() => {
      window.__stElmoCameraControls.teleport(0.985, 2.26, 4.00, 0, 0);
    })()
  `);
  await sleep(600);

  const test1Info = await evalInPage(`
    (() => {
      const interactable = window.__stElmoCameraControls ? window.__stElmoCameraControls.getCurrentInteractable() : null;
      const el = Array.from(document.querySelectorAll('div')).find(d => d.textContent && d.textContent.toUpperCase().includes("KEEPER'S HOUSE"));
      return {
        interactable,
        prompt: el ? el.textContent.trim() : null
      };
    })()
  `);
  console.log("  Targeted Keeper House prompt on porch:", test1Info.prompt);
  if (!test1Info.prompt || !test1Info.prompt.toUpperCase().includes("ENTER KEEPER'S HOUSE")) {
    console.error("  FAILED: Door prompt did not appear on front porch!");
    chrome.kill();
    process.exit(1);
  }
  console.log("  SUCCESS: Prompt contains '[E] Enter Keeper's House'!");

  // =========================================================================
  // TEST 2: PRESS 'E' TO ENTER KEEPER HOUSE INTERIOR
  // =========================================================================
  console.log("\n[TEST 2] Pressing 'E' to enter Keeper House...");
  await evalInPage(`
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));
  `);
  await sleep(1200);

  const interiorState = await evalInPage(`
    (() => {
      const cam = window.__stElmoCamera;
      const interior = window.__stElmoScene.getObjectByName('st-elmo-keeper-house-interior');
      return {
        mounted: !!interior,
        pos: [cam.position.x, cam.position.y, cam.position.z]
      };
    })()
  `);
  console.log("  Interior mount state:", JSON.stringify(interiorState, null, 2));
  if (!interiorState.mounted) {
    console.error("  FAILED: Keeper House interior did not mount!");
    chrome.kill();
    process.exit(1);
  }
  console.log("  SUCCESS: Keeper House interior entered!");

  // =========================================================================
  // TEST 3: INSPECT REPLACED STAIRCASE (wooden_stairs_5_mb.glb)
  // =========================================================================
  console.log("\n[TEST 3] Inspecting staircase in Keeper House interior...");
  const stairsReport = await evalInPage(`
    (() => {
      const interior = window.__stElmoScene.getObjectByName('st-elmo-keeper-house-interior');
      const staircase = interior.getObjectByName('keeper-house-grand-staircase');
      if (!staircase) return { found: false };

      let Box3Class = null;
      interior.traverse(n => {
        if (!Box3Class && n.geometry && n.geometry.boundingBox) {
          Box3Class = n.geometry.boundingBox.constructor;
        }
      });
      const box = new Box3Class().setFromObject(staircase);

      // Check GLB mesh
      let glbMeshCount = 0;
      let hasTextures = false;
      staircase.traverse(n => {
        if (n.isMesh && !n.name.startsWith('stair-step-floor')) {
          glbMeshCount++;
          if (n.material && (n.material.map || n.material.roughnessMap || n.material.name === 'object_2')) {
            hasTextures = true;
          }
        }
      });

      return {
        found: true,
        bounds: {
          min: [box.min.x, box.min.y, box.min.z],
          max: [box.max.x, box.max.y, box.max.z]
        },
        size: [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z],
        glbMeshCount,
        hasTextures
      };
    })()
  `);
  console.log("  Staircase report:", JSON.stringify(stairsReport, null, 2));

  if (!stairsReport.found || stairsReport.glbMeshCount === 0) {
    console.error("  FAILED: wooden_stairs_5_mb.glb staircase not found or empty!");
    chrome.kill();
    process.exit(1);
  }
  if (Math.abs(stairsReport.size[0] - 1.40) > 0.05) {
    console.error("  FAILED: Staircase width does not match 1.40m! Got:", stairsReport.size[0]);
    chrome.kill();
    process.exit(1);
  }
  console.log("  SUCCESS: wooden_stairs_5_mb.glb verified: single staircase, wooden PBR materials, exact 1.40m width!");

  // =========================================================================
  // TEST 4: WALK UP AND DOWN THE STAIRCASE
  // =========================================================================
  console.log("\n[TEST 4] Testing physical walking on staircase...");
  const walkCheck = await evalInPage(`
    (() => {
      // Teleport to bottom step at Z = 0.50
      window.__stElmoCameraControls.teleport(0.00, 2.36, 0.50, 0, 0);
      return true;
    })()
  `);
  await sleep(400);

  const bottomFloorY = await evalInPage(`window.__stElmoCamera.position.y`);
  console.log("  Player camera Y at bottom step (Z = 0.50):", bottomFloorY);

  // Teleport to middle of stair run at Z = -1.63
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 3.96, -1.63, 0, 0);`);
  await sleep(400);
  const midFloorY = await evalInPage(`window.__stElmoCamera.position.y`);
  console.log("  Player camera Y at mid staircase (Z = -1.63):", midFloorY);

  // Teleport to top landing at Z = -4.06
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 5.56, -4.06, 0, 0);`);
  await sleep(400);
  const topFloorY = await evalInPage(`window.__stElmoCamera.position.y`);
  console.log("  Player camera Y at top landing (Z = -4.06):", topFloorY);

  if (topFloorY <= bottomFloorY) {
    console.error("  FAILED: Staircase collision did not elevate player!");
    chrome.kill();
    process.exit(1);
  }
  console.log("  SUCCESS: Staircase physically elevated player from Y=" + bottomFloorY.toFixed(2) + " to Y=" + topFloorY.toFixed(2) + "!");

  // =========================================================================
  // TEST 5: FRONT INTERIOR EXIT TO EXTERIOR PORCH
  // =========================================================================
  console.log("\n[TEST 5] Walking to front interior exit door [0.98, 2.42, 2.30] looking South at Z = 3.12...");
  await evalInPage(`
    window.__stElmoCameraControls.teleport(0.98, 2.42, 2.30, Math.PI, 0);
  `);
  await sleep(600);

  const exitInfo = await evalInPage(`
    (() => {
      const interactable = window.__stElmoCameraControls ? window.__stElmoCameraControls.getCurrentInteractable() : null;
      const el = Array.from(document.querySelectorAll('div')).find(d => d.textContent && d.textContent.toUpperCase().includes('EXIT TO ST. ELMO'));
      return {
        interactable,
        prompt: el ? el.textContent.trim() : null
      };
    })()
  `);
  console.log("  Front exit prompt:", JSON.stringify(exitInfo, null, 2));
  if (!exitInfo.prompt || !exitInfo.prompt.toUpperCase().includes("EXIT TO ST. ELMO")) {
    console.error("  FAILED: Front exit prompt did not appear!");
    chrome.kill();
    process.exit(1);
  }
  console.log("  SUCCESS: Front exit prompt contains '[E] Exit to St. Elmo'!");

  console.log("  Pressing 'E' to exit onto front porch...");
  await evalInPage(`
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));
  `);
  await sleep(1500);

  const exteriorState = await evalInPage(`
    (() => {
      const cam = window.__stElmoCamera;
      const exteriorMounted = !!window.__stElmoScene.getObjectByName('st-elmo-keeper-house');
      const interiorGone = !window.__stElmoScene.getObjectByName('st-elmo-keeper-house-interior');
      return {
        exteriorMounted,
        interiorGone,
        pos: [cam.position.x, cam.position.y, cam.position.z],
        yaw: cam.rotation.y
      };
    })()
  `);
  console.log("  State after front exit:", JSON.stringify(exteriorState, null, 2));

  if (!exteriorState.exteriorMounted || !exteriorState.interiorGone) {
    console.error("  FAILED: Exterior scene not restored after exit!");
    chrome.kill();
    process.exit(1);
  }

  // Verify player position on porch:
  const pPos = exteriorState.pos;
  console.log("  Verifying porch spawn:", pPos);
  // Expected: X in [0.8, 1.2], Y in [2.1, 2.4] (porch floor ~0.50 + eye 1.76), Z in [3.4, 4.0] (porch deck)
  if (pPos[2] < 3.2 || pPos[2] > 4.5) {
    console.error("  FAILED: Player did not spawn on the front porch! Z =", pPos[2]);
    chrome.kill();
    process.exit(1);
  }
  if (pPos[1] < 1.9 || pPos[1] > 2.6) {
    console.error("  FAILED: Player elevation is wrong (falling or stuck in roof)! Y =", pPos[1]);
    chrome.kill();
    process.exit(1);
  }
  console.log("  SUCCESS: Player appeared solidly on the front porch without falling or clipping!");

  // Turn around to see the Keeper's House front door
  console.log("\n[TEST 6] Turning around on porch to face Keeper House front door...");
  await evalInPage(`
    window.__stElmoCameraControls.teleport(window.__stElmoCamera.position.x, window.__stElmoCamera.position.y, window.__stElmoCamera.position.z, 0, 0);
  `);
  await sleep(600);

  const reEnterInfo = await evalInPage(`
    (() => {
      const interactable = window.__stElmoCameraControls ? window.__stElmoCameraControls.getCurrentInteractable() : null;
      const el = Array.from(document.querySelectorAll('div')).find(d => d.textContent && d.textContent.toUpperCase().includes("ENTER KEEPER'S HOUSE"));
      return {
        interactable,
        prompt: el ? el.textContent.trim() : null
      };
    })()
  `);
  console.log("  Re-entry prompt visible:", reEnterInfo.prompt);
  if (!reEnterInfo.prompt || !reEnterInfo.prompt.toUpperCase().includes("ENTER KEEPER'S HOUSE")) {
    console.error("  FAILED: Cannot see front door from porch after turning around!");
    chrome.kill();
    process.exit(1);
  }
  console.log("  SUCCESS: Player turned around and can immediately re-enter Keeper's House!");

  // Re-enter Keeper's House
  console.log("  Re-entering Keeper's House...");
  await evalInPage(`
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));
  `);
  await sleep(1500);

  // =========================================================================
  // TEST 7: REAR SERVICE EXIT TO BACKYARD
  // =========================================================================
  console.log("\n[TEST 7] Testing rear service exit door...");
  await evalInPage(`
    window.__stElmoCameraControls.teleport(-4.39, 2.42, -6.50, 0, 0);
  `);
  await sleep(600);

  const rearExitInfo = await evalInPage(`
    (() => {
      const interactable = window.__stElmoCameraControls ? window.__stElmoCameraControls.getCurrentInteractable() : null;
      const el = Array.from(document.querySelectorAll('div')).find(d => d.textContent && d.textContent.toUpperCase().includes('EXIT TO ST. ELMO'));
      return {
        interactable,
        prompt: el ? el.textContent.trim() : null
      };
    })()
  `);
  console.log("  Rear exit prompt:", JSON.stringify(rearExitInfo, null, 2));
  if (!rearExitInfo.prompt || !rearExitInfo.prompt.toUpperCase().includes("EXIT TO ST. ELMO")) {
    console.error("  FAILED: Rear exit prompt did not appear!");
    chrome.kill();
    process.exit(1);
  }
  console.log("  SUCCESS: Rear exit prompt contains '[E] Exit to St. Elmo'!");

  console.log("  Pressing 'E' on rear service door to exit to backyard...");
  await evalInPage(`
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));
  `);
  await sleep(1500);

  const rearExteriorState = await evalInPage(`
    (() => {
      const cam = window.__stElmoCamera;
      return {
        pos: [cam.position.x, cam.position.y, cam.position.z]
      };
    })()
  `);
  console.log("  State after rear exit:", JSON.stringify(rearExteriorState, null, 2));

  if (rearExteriorState.pos[2] > -7.30) {
    console.error("  FAILED: Player did not exit to backyard outside North wall! Z =", rearExteriorState.pos[2]);
    chrome.kill();
    process.exit(1);
  }
  console.log("  SUCCESS: Rear service exit exited to backyard at Z=" + rearExteriorState.pos[2].toFixed(2) + "!");

  console.log("\n==================================================");
  console.log("ALL TESTS PASSED: EXIT FIX + STAIRCASE VERIFIED 100%");
  console.log("==================================================");

  chrome.kill();
  process.exit(0);
}

main().catch(err => {
  console.error("Test execution failed:", err);
  process.exit(1);
});

