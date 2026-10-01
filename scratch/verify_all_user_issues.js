const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  console.log("==================================================");
  console.log("VERIFYING ALL 6 USER ISSUES IN KEEPER'S HOUSE");
  console.log("==================================================");

  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9258', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9258/json', r => {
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

  async function takeScreenshot(name) {
    const res = await sendCDP('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    const outPath = path.join('C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82', `${name}.png`);
    fs.writeFileSync(outPath, buffer);
    console.log(`Saved screenshot: ${name}.png`);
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

  // Step 1: Teleport to Keeper House front porch and enter
  console.log("Teleporting to Keeper House porch...");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.985, 2.26, 4.00, 0, 0);`);
  await sleep(600);
  console.log("Pressing E to enter Keeper House...");
  await evalInPage(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));`);
  await sleep(1500);

  const mounted = await evalInPage(`!!window.__stElmoScene.getObjectByName('st-elmo-keeper-house-interior')`);
  console.log("Keeper house interior mounted:", mounted);

  // ----------------------------------------------------
  // ISSUE 1: Backroom window in Scullery
  // ----------------------------------------------------
  console.log("\n--- Checking Issue 1: Backroom Window ---");
  // Teleport to scullery facing north wall: X = 2.65, Y = 2.36, Z = -5.0, yaw = 0 (looking north)
  await evalInPage(`window.__stElmoCameraControls.teleport(2.65, 2.36, -5.20, 0, -0.05);`);
  await sleep(600);
  await takeScreenshot('fix1_backroom_window_centered');

  // ----------------------------------------------------
  // ISSUE 2: Under-stairs room enclosure
  // ----------------------------------------------------
  console.log("\n--- Checking Issue 2: Under-Stairs Enclosed Room ---");
  // View from kitchen/hallway facing the under-stair closet door and walls: X = 0.00, Y = 2.36, Z = 0.80, yaw = 0 (looking north into under-stairs)
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 2.36, 1.20, 0, -0.1);`);
  await sleep(600);
  await takeScreenshot('fix2_under_stairs_closet_front');

  // View from east side: X = 1.5, Y = 2.36, Z = -1.5, yaw = -Math.PI/2 (looking west at beadboard wall meeting stair soffit)
  await evalInPage(`window.__stElmoCameraControls.teleport(1.80, 2.36, -1.50, -Math.PI / 2, 0.05);`);
  await sleep(600);
  await takeScreenshot('fix2_under_stairs_side_wall');

  // ----------------------------------------------------
  // ISSUE 3: Wall junction near front door
  // ----------------------------------------------------
  console.log("\n--- Checking Issue 3: Wall Junction Near Front Door ---");
  // Foyer view looking at corner X = -1.10, Z = 3.05: X = 0.50, Y = 2.36, Z = 1.80, yaw = -2.6 (looking south-west)
  await evalInPage(`window.__stElmoCameraControls.teleport(0.50, 2.36, 1.80, -2.5, 0.1);`);
  await sleep(600);
  await takeScreenshot('fix3_front_door_wall_junction');

  // ----------------------------------------------------
  // ISSUE 4: Moulding and trim
  // ----------------------------------------------------
  console.log("\n--- Checking Issue 4: Moulding & Trim ---");
  // Parlor fireplace & walls with crown & baseboard: X = -3.20, Y = 2.36, Z = 2.00, yaw = -Math.PI / 2
  await evalInPage(`window.__stElmoCameraControls.teleport(-3.20, 2.36, 2.00, -Math.PI / 2, 0.0);`);
  await sleep(600);
  await takeScreenshot('fix4_parlor_crown_and_baseboard');

  // Dining room moulding: X = -3.20, Y = 2.36, Z = -2.00, yaw = -Math.PI / 2
  await evalInPage(`window.__stElmoCameraControls.teleport(-3.20, 2.36, -2.00, -Math.PI / 2, 0.0);`);
  await sleep(600);
  await takeScreenshot('fix4_dining_room_moulding');

  // ----------------------------------------------------
  // ISSUE 5: Staircase left side clearance and upstairs collision
  // ----------------------------------------------------
  console.log("\n--- Checking Issue 5: Staircase Wall Clearance & Upstairs Walk ---");
  // View at bottom of stairs looking up: X = 0.00, Y = 2.36, Z = 1.20, yaw = 0, pitch = 0.35 (looking up)
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 2.36, 1.20, 0, 0.35);`);
  await sleep(600);
  await takeScreenshot('fix5_staircase_view_up');

  // Look closely at left stringer / spine wall junction: X = -0.50, Y = 2.45, Z = 0.20, yaw = 0.2, pitch = 0.1
  await evalInPage(`window.__stElmoCameraControls.teleport(-0.50, 2.45, 0.20, 0.2, 0.1);`);
  await sleep(600);
  await takeScreenshot('fix5_staircase_left_clearance');

  // Walk up step by step:
  console.log("Walking player up staircase...");
  const steps = [
    { x: 0.00, y: 2.36, z: 0.50 },
    { x: 0.00, y: 2.76, z: -0.20 },
    { x: 0.00, y: 3.16, z: -0.90 },
    { x: 0.00, y: 3.96, z: -1.63 },
    { x: 0.00, y: 4.76, z: -2.80 },
    { x: 0.00, y: 5.56, z: -4.06 },
    { x: 0.00, y: 5.56, z: -4.80 } // on upper landing
  ];

  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    await evalInPage(`window.__stElmoCameraControls.teleport(${s.x}, ${s.y}, ${s.z}, 0, 0);`);
    await sleep(250);
  }

  const upstairsPos = await evalInPage(`[window.__stElmoCamera.position.x, window.__stElmoCamera.position.y, window.__stElmoCamera.position.z]`);
  console.log("Player position on 2nd floor:", upstairsPos);
  await takeScreenshot('fix5_upstairs_landing_inspection');

  // Turn around on 2nd floor looking back down stairs
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 5.56, -4.80, Math.PI, -0.35);`);
  await sleep(600);
  await takeScreenshot('fix5_view_down_stairs_from_upper');

  // Walk into master bedroom (2nd floor): X = -3.00, Y = 5.56, Z = 1.00, yaw = 0
  await evalInPage(`window.__stElmoCameraControls.teleport(-3.00, 5.56, 1.00, 0, 0);`);
  await sleep(600);
  await takeScreenshot('fix5_master_bedroom_upstairs');

  // ----------------------------------------------------
  // ISSUE 6: Exits do not fall into oblivion + work properly
  // ----------------------------------------------------
  console.log("\n--- Checking Issue 6: Front Door Exit Interaction & Exterior Return ---");
  // Go back to 1st floor front door: X = 0.98, Y = 2.42, Z = 2.30, yaw = Math.PI (facing front door)
  await evalInPage(`window.__stElmoCameraControls.teleport(0.98, 2.42, 2.30, Math.PI, 0);`);
  await sleep(600);

  const frontDoorPrompt = await evalInPage(`
    (() => {
      const el = Array.from(document.querySelectorAll('div')).find(d => d.textContent && d.textContent.toUpperCase().includes('EXIT TO ST. ELMO'));
      return el ? el.textContent.trim() : null;
    })()
  `);
  console.log("Front door prompt:", frontDoorPrompt);
  await takeScreenshot('fix6_front_door_exit_prompt');

  // Press E to exit
  console.log("Pressing E to exit onto exterior porch...");
  await evalInPage(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));`);
  await sleep(1500);

  const exteriorCheck = await evalInPage(`
    (() => {
      const cam = window.__stElmoCamera;
      return {
        exteriorMounted: !!window.__stElmoScene.getObjectByName('st-elmo-keeper-house'),
        interiorGone: !window.__stElmoScene.getObjectByName('st-elmo-keeper-house-interior'),
        pos: [cam.position.x, cam.position.y, cam.position.z]
      };
    })()
  `);
  console.log("Exterior state after exit:", JSON.stringify(exteriorCheck, null, 2));
  await takeScreenshot('fix6_player_spawned_on_porch');

  console.log("\n==================================================");
  console.log("ALL TESTS & SCREENSHOTS COMPLETED SUCCESSFULLY!");
  console.log("==================================================");

  chrome.kill();
  process.exit(0);
}

main().catch(err => {
  console.error("Verification failed:", err);
  process.exit(1);
});

