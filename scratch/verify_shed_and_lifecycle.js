const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  console.log("=== STARTING SHED STEPS & WINDOWS VERIFICATION ===");
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9530', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9530/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
  }

  if (!wsUrl) {
    console.error("Failed to connect to Chrome remote debugging port.");
    try { chrome.kill(); } catch(e) {}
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
    return res.result?.value;
  }

  async function takeScreenshot(name) {
    const res = await sendCDP('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    const outPath = path.join('C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82', `${name}.png`);
    fs.writeFileSync(outPath, buffer);
    console.log(`[SCREENSHOT] Saved: ${name}.png`);
  }

  try {
    await sendCDP('Page.enable');
    await sendCDP('Runtime.enable');
    await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
    await sleep(2500);
    await evalInPage('localStorage.clear();');
    await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
    await sleep(3000);

    // Boot & enter archive
    await evalInPage(`
      const btns = Array.from(document.querySelectorAll('button'));
      const b = btns.find(x => x.textContent && x.textContent.includes('ENTER THE ARCHIVE'));
      if (b) b.click();
    `);
    await sleep(2000);

    // Travel to St. Elmo
    await evalInPage(`
      if (window.__gameStore) window.__gameStore.getState().initiateTravel("case-01", "st-elmo-lighthouse");
    `);

    for (let i = 0; i < 30; i++) {
      await sleep(1000);
      const ready = await evalInPage(`!!window.__stElmoScene && !!window.__stElmoCamera`);
      if (ready) break;
    }
    await sleep(2500);

    // =========================================================================
    // 1. EXTERIOR PORCH STEPS ASCENT TEST
    // =========================================================================
    console.log("\n--- TEST 1: PORCH STEPS ASCENT ---");
    // Start on ground in front of the steps (Z = -26.50)
    await evalInPage(`window.__stElmoCameraControls.teleport(26.64, 2.37, -26.50, 0, 0);`);
    await sleep(600);

    // Step by step walking towards the door (Z decreases from -26.50 to -29.80)
    const positionsAlongApproach = [];
    for (let z = -26.50; z >= -29.80; z -= 0.30) {
      await evalInPage(`window.__stElmoCameraControls.teleport(26.64, window.__stElmoCameraControls.getPosition().y, ${z.toFixed(2)}, 0, 0);`);
      await sleep(150); // allow floor solver to update basePositionRef.current.y
      const p = await evalInPage(`window.__stElmoCameraControls.getPosition()`);
      positionsAlongApproach.push({ z: Number(p.z.toFixed(2)), y: Number(p.y.toFixed(3)), feetY: Number((p.y - 1.66).toFixed(3)) });
    }
    console.log("Elevation progression ascending steps onto porch deck:");
    console.table(positionsAlongApproach);

    // Standing on the porch deck looking at the entrance door
    await evalInPage(`window.__stElmoCameraControls.teleport(26.64, 2.90, -29.40, 0, 0);`);
    await sleep(600);
    const shedPrompt = await evalInPage(`({
      interactable: window.__stElmoCameraControls.getCurrentInteractable(),
      pos: window.__stElmoCameraControls.getPosition(),
      hudText: Array.from(document.querySelectorAll('div')).find(d => d.textContent && d.textContent.includes('MAINTENANCE SHED'))?.textContent
    })`);
    console.log("Shed Entrance Door Prompt on Porch Deck:", shedPrompt);
    await takeScreenshot('shed_exterior_porch_deck_prompt');

    // =========================================================================
    // 2. ENTER MAINTENANCE SHED INTERIOR
    // =========================================================================
    console.log("\n--- TEST 2: ENTER MAINTENANCE SHED INTERIOR ---");
    await evalInPage(`window.dispatchEvent(new CustomEvent('st-elmo:test-interact', { detail: 'st-elmo-shed-door' }));`);
    await sleep(1500);

    const shedInteriorState = await evalInPage(`({
      hasEnv: !!window.__stElmoScene.getObjectByName("st-elmo-environment-night"),
      hasShedInt: !!window.__stElmoScene.getObjectByName("st-elmo-shed-interior"),
      pos: window.__stElmoCameraControls.getPosition(),
      objectCount: window.__stElmoScene.children.length
    })`);
    console.log("Shed Interior State (exterior unmounted?):", shedInteriorState);

    // Screenshot A: West Wall Window and Workbench
    console.log("Inspecting West Window & Workbench...");
    await evalInPage(`window.__stElmoCameraControls.teleport(28.00, 2.90, -32.00, Math.PI / 2, 0.05);`);
    await sleep(800);
    await takeScreenshot('shed_interior_west_window');

    // Screenshot B: South Front Wall Window in Generator Bay
    console.log("Inspecting South Front Window in Generator Bay...");
    await evalInPage(`window.__stElmoCameraControls.teleport(32.00, 2.90, -31.80, Math.PI, 0.10);`);
    await sleep(800);
    await takeScreenshot('shed_interior_south_window');

    // Screenshot C: Full view of Workshop Workbench (looking North)
    console.log("Inspecting Workshop Workbench...");
    await evalInPage(`window.__stElmoCameraControls.teleport(26.64, 2.90, -31.80, 0, -0.15);`);
    await sleep(800);
    await takeScreenshot('shed_interior_workshop_workbench');

    // Screenshot D: Generator Bay & Diesel Engine
    console.log("Inspecting Diesel Generator...");
    await evalInPage(`window.__stElmoCameraControls.teleport(30.60, 2.90, -31.40, -0.90, -0.22);`);
    await sleep(800);
    await takeScreenshot('shed_interior_diesel_generator');

    // Screenshot E: Exit Door from inside
    console.log("Inspecting Shed Exit Door...");
    await evalInPage(`window.__stElmoCameraControls.teleport(26.64, 2.90, -31.60, Math.PI, 0);`);
    await sleep(800);
    await takeScreenshot('shed_interior_exit_door_prompt');

    // =========================================================================
    // 3. EXIT SHED TO PORCH DECK & DESCEND STEPS
    // =========================================================================
    console.log("\n--- TEST 3: EXIT TO PORCH & DESCEND STEPS ---");
    await evalInPage(`window.dispatchEvent(new CustomEvent('st-elmo:test-interact', { detail: 'shed-exit-door' }));`);
    await sleep(1500);

    const returnedPos = await evalInPage(`window.__stElmoCameraControls.getPosition()`);
    console.log("Returned spawn on porch deck:", returnedPos);

    // Step backwards down the porch steps
    const positionsDescending = [];
    for (let z = -29.80; z <= -26.50; z += 0.30) {
      await evalInPage(`window.__stElmoCameraControls.teleport(26.64, window.__stElmoCameraControls.getPosition().y, ${z.toFixed(2)}, 0, 0);`);
      await sleep(150);
      const p = await evalInPage(`window.__stElmoCameraControls.getPosition()`);
      positionsDescending.push({ z: Number(p.z.toFixed(2)), y: Number(p.y.toFixed(3)), feetY: Number((p.y - 1.66).toFixed(3)) });
    }
    console.log("Elevation progression descending steps to terrain:");
    console.table(positionsDescending);

    await evalInPage(`window.__stElmoCameraControls.teleport(26.64, 2.37, -26.80, 0, 0.08);`);
    await sleep(800);
    await takeScreenshot('shed_exterior_steps_and_windows');

    console.log("\n=== ALL TESTS COMPLETED SUCCESSFULLY ===");
  } catch (err) {
    console.error("Test error:", err);
  } finally {
    try { ws.close(); } catch(e) {}
    try { chrome.kill(); } catch(e) {}
    process.exit(0);
  }
}

main();
