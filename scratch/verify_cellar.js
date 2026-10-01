const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const ARTIFACTS_DIR = 'C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82';

async function main() {
  console.log("==================================================");
  console.log("STARTING KEEPER'S HOUSE CELLAR VERIFICATION SUITE");
  console.log("==================================================");

  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9270', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9270/json', r => {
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

  async function captureScreenshot(filename) {
    const res = await sendCDP('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    const outPath = path.join(ARTIFACTS_DIR, filename);
    fs.writeFileSync(outPath, buffer);
    console.log(`  [Screenshot saved] ${filename} (${buffer.length} bytes)`);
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
  for (let i = 0; i < 30; i++) {
    await sleep(1000);
    const ready = await evalInPage(`!!window.__stElmoScene && !!window.__stElmoCamera`);
    if (ready) break;
  }
  await sleep(2500);

  // =========================================================================
  // TEST 1: APPROACH CELLAR DOORS ON BACK OF KEEPER'S HOUSE
  // =========================================================================
  console.log("\n=======================================================");
  console.log("TEST 1: CELLAR EXTERIOR DOORS & INTERACTION PROMPT");
  console.log("=======================================================");

  console.log("Approaching cellar doors at [-1.084, 2.12, -9.60] looking North (yaw = Math.PI)...");
  await evalInPage(`
    if (window.__stElmoCameraControls) {
      window.__stElmoCameraControls.teleport(-1.084, 2.12, -9.60, Math.PI, 0);
    }
  `);
  await sleep(600);

  const cellarExteriorPrompt = await evalInPage(`
    (() => {
      const active = window.__stElmoCameraControls ? window.__stElmoCameraControls.getCurrentInteractable() : null;
      const el = Array.from(document.querySelectorAll('div')).find(d => d.textContent && d.textContent.includes('Enter Cellar'));
      return {
        active,
        text: el ? el.textContent.trim() : null
      };
    })()
  `);
  console.log("  Cellar doors prompt:", JSON.stringify(cellarExteriorPrompt));
  await captureScreenshot("cellar_exterior_doors_prompt.png");

  if (!cellarExteriorPrompt.text || !cellarExteriorPrompt.text.includes("Enter Cellar")) {
    console.error("  FAILED: Cellar entrance prompt '[E] Enter Cellar' did not appear!");
    chrome.kill();
    process.exit(1);
  }
  console.log("  SUCCESS: '[E] Enter Cellar' prompt verified!");

  // =========================================================================
  // TEST 2: ENTER CELLAR & VERIFY SCENE LIFECYCLE
  // =========================================================================
  console.log("\n=======================================================");
  console.log("TEST 2: ENTER CELLAR & SCENE LIFECYCLE");
  console.log("=======================================================");

  console.log("Triggering Cellar entrance transition...");
  await evalInPage(`window.__stElmoCameraControls.triggerInteract();`);
  await sleep(1500);

  const cellarInteriorState = await evalInPage(`
    (() => {
      const cam = window.__stElmoCamera;
      const scene = window.__stElmoScene;
      const cellarMounted = !!scene.getObjectByName('st-elmo-keeper-house-cellar');
      const exterior = !!scene.getObjectByName('st-elmo-environment-night') || !!scene.getObjectByName('st-elmo-environment-custom-night');
      const header = document.querySelector('header')?.textContent;
      return {
        position: [cam.position.x, cam.position.y, cam.position.z],
        interiorMounted: cellarMounted,
        exteriorUnmounted: !exterior,
        headerText: header
      };
    })()
  `);
  console.log("  Cellar interior state:", JSON.stringify(cellarInteriorState, null, 2));
  await captureScreenshot("cellar_interior_view.png");

  if (!cellarInteriorState.interiorMounted || !cellarInteriorState.exteriorUnmounted) {
    console.error("  FAILED: Cellar failed to mount or exterior failed to unmount!");
    chrome.kill();
    process.exit(1);
  }
  console.log("  SUCCESS: Cellar mounted, exterior unmounted cleanly!");

  // =========================================================================
  // TEST 3: CELLAR INTERIOR EXPLORATION & ARCHITECTURE
  // =========================================================================
  console.log("\n=======================================================");
  console.log("TEST 3: CELLAR INTERIOR SPATIAL EXPLORATION");
  console.log("=======================================================");

  console.log("Inspecting Pantry & Root Cellar shelves [-3.50, 0.25, -2.50] looking West...");
  await evalInPage(`window.__stElmoCameraControls.teleport(-3.50, 0.25, -2.50, Math.PI / 2, 0);`);
  await sleep(500);
  await captureScreenshot("cellar_interior_shelves.png");

  console.log("Inspecting Maintenance Workbench & Storage [2.20, 0.25, -5.20] looking North...");
  await evalInPage(`window.__stElmoCameraControls.teleport(2.20, 0.25, -5.20, Math.PI, 0);`);
  await sleep(500);
  await captureScreenshot("cellar_interior_workbench.png");

  // =========================================================================
  // TEST 4: INTERIOR BULKHEAD EXIT INTERACTION
  // =========================================================================
  console.log("\n=======================================================");
  console.log("TEST 4: INTERIOR BULKHEAD EXIT INTERACTION");
  console.log("=======================================================");

  console.log("Moving toward bulkhead stairs looking up at exit doors [-1.084, 0.25, -4.60] (yaw = 0)...");
  await evalInPage(`window.__stElmoCameraControls.teleport(-1.084, 0.25, -4.60, 0, 0);`);
  await sleep(600);

  const cellarExitPrompt = await evalInPage(`
    (() => {
      const active = window.__stElmoCameraControls ? window.__stElmoCameraControls.getCurrentInteractable() : null;
      const el = Array.from(document.querySelectorAll('div')).find(d => d.textContent && d.textContent.includes('Exit to St. Elmo'));
      return {
        active,
        text: el ? el.textContent.trim() : null
      };
    })()
  `);
  console.log("  Cellar interior exit prompt:", JSON.stringify(cellarExitPrompt));
  await captureScreenshot("cellar_interior_exit_prompt.png");

  if (!cellarExitPrompt.text || !cellarExitPrompt.text.includes("Exit to St. Elmo")) {
    console.error("  FAILED: Cellar interior exit prompt did not appear!");
    chrome.kill();
    process.exit(1);
  }
  console.log("  SUCCESS: '[E] Exit to St. Elmo' prompt verified!");

  // =========================================================================
  // TEST 5: EXIT CELLAR TO EXTERIOR
  // =========================================================================
  console.log("\n=======================================================");
  console.log("TEST 5: EXIT CELLAR TO EXTERIOR");
  console.log("=======================================================");

  console.log("Triggering Cellar exit transition...");
  await evalInPage(`window.__stElmoCameraControls.triggerInteract();`);
  await sleep(1500);

  const exteriorRestoredState = await evalInPage(`
    (() => {
      const cam = window.__stElmoCamera;
      const scene = window.__stElmoScene;
      const cellarMounted = !!scene.getObjectByName('st-elmo-keeper-house-cellar');
      const exterior = !!scene.getObjectByName('st-elmo-environment-night') || !!scene.getObjectByName('st-elmo-environment-custom-night');
      const prompt = Array.from(document.querySelectorAll('div')).find(d => d.textContent && d.textContent.includes('Enter Cellar'));
      return {
        position: [cam.position.x, cam.position.y, cam.position.z],
        cellarUnmounted: !cellarMounted,
        exteriorRestored: exterior,
        reEnterPromptVisible: !!prompt
      };
    })()
  `);
  console.log("  Exterior restored state:", JSON.stringify(exteriorRestoredState, null, 2));
  await captureScreenshot("cellar_exterior_restored.png");

  if (!exteriorRestoredState.cellarUnmounted || !exteriorRestoredState.exteriorRestored) {
    console.error("  FAILED: Exterior environment was not restored upon cellar exit!");
    chrome.kill();
    process.exit(1);
  }
  console.log("  SUCCESS: Exterior scene restored beside cellar doors at position:", exteriorRestoredState.position);

  // =========================================================================
  // TEST 6: REGRESSION CHECK - KEEPER'S HOUSE, SHED, LIGHTHOUSE
  // =========================================================================
  console.log("\n=======================================================");
  console.log("TEST 6: REGRESSION CHECKS (HOUSE, SHED, LIGHTHOUSE)");
  console.log("=======================================================");

  // 1. House Front Door
  console.log("Checking Keeper's House front door prompt...");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.985, 2.55, 3.65, 0, 0);`);
  await sleep(500);
  const houseCheck = await evalInPage(`Array.from(document.querySelectorAll('div')).some(d => d.textContent && d.textContent.includes("Enter Keeper"))`);
  console.log("  Keeper's House prompt ok:", houseCheck);
  if (!houseCheck) { console.error("FAILED: Keeper House front prompt broken!"); chrome.kill(); process.exit(1); }

  // 2. Shed Door
  console.log("Checking Shed door prompt...");
  await evalInPage(`window.__stElmoCameraControls.teleport(26.64, 3.29, -29.80, 0, 0);`);
  await sleep(500);
  const shedCheck = await evalInPage(`Array.from(document.querySelectorAll('div')).some(d => d.textContent && d.textContent.includes("Enter Maintenance Shed"))`);
  console.log("  Shed prompt ok:", shedCheck);
  if (!shedCheck) { console.error("FAILED: Shed prompt broken!"); chrome.kill(); process.exit(1); }

  // 3. Lighthouse Door
  console.log("Checking Lighthouse door prompt...");
  await evalInPage(`window.__stElmoCameraControls.teleport(13.1564, 2.68, 4.80, Math.PI, 0);`);
  await sleep(500);
  const lighthouseCheck = await evalInPage(`Array.from(document.querySelectorAll('div')).some(d => d.textContent && d.textContent.includes("Enter Lighthouse"))`);
  console.log("  Lighthouse prompt ok:", lighthouseCheck);
  if (!lighthouseCheck) { console.error("FAILED: Lighthouse prompt broken!"); chrome.kill(); process.exit(1); }

  console.log("\n=======================================================");
  console.log("ALL CELLAR & REGRESSION TESTS PASSED CLEANLY!");
  console.log("=======================================================");

  chrome.kill();
  process.exit(0);
}

main().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});

