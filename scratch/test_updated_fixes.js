const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  console.log("==================================================");
  console.log("VERIFYING REFINED FIXES IN KEEPER'S HOUSE");
  console.log("==================================================");

  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9260', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9260/json', r => {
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

  // Teleport to Keeper House porch and enter
  console.log("Teleporting to Keeper House porch...");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.985, 2.26, 4.00, 0, 0);`);
  await sleep(600);
  console.log("Entering Keeper House...");
  await evalInPage(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));`);
  await sleep(1500);

  // 1. Staircase Front View (confirming treads are completely clear)
  console.log("\n1. Inspecting Staircase from front (Z = 1.6, facing north)...");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 2.36, 1.80, 0, 0.2);`);
  await sleep(600);
  await takeScreenshot('refined_staircase_front_clear');

  // 2. Under-Stairs Closet from Hallway (looking at closet door and spandrel wall)
  console.log("\n2. Inspecting Under-Stairs Closet from Hallway (X = 1.80, Z = -1.65, looking west)...");
  await evalInPage(`window.__stElmoCameraControls.teleport(1.80, 2.36, -1.65, -Math.PI / 2, 0.0);`);
  await sleep(600);
  await takeScreenshot('refined_under_stairs_closet_hallway');

  // 3. Under-Stairs Closet from angle matching user's media_1790276327620.png (looking northwest from hallway near dining door)
  console.log("\n3. Inspecting Under-Stairs Closet matching user's perspective (X = 1.60, Z = -0.50, looking northwest)...");
  await evalInPage(`window.__stElmoCameraControls.teleport(1.60, 2.36, -0.60, -2.4, 0.1);`);
  await sleep(600);
  await takeScreenshot('refined_under_stairs_user_angle');

  // 4. Front Door Wall Junction from Parlor (matching user's media_1790276327633.png)
  console.log("\n4. Inspecting Front Door Wall Junction from Parlor (X = -2.60, Z = 2.00, looking southeast)...");
  await evalInPage(`window.__stElmoCameraControls.teleport(-2.60, 2.36, 2.00, 2.5, 0.05);`);
  await sleep(600);
  await takeScreenshot('refined_front_door_wall_junction_parlor');

  // 5. Test walking smoothly up the staircase
  console.log("\n5. Walking smoothly up staircase to 2nd floor...");
  const steps = [
    { x: 0.00, y: 2.36, z: 0.60 },
    { x: 0.00, y: 3.16, z: -0.60 },
    { x: 0.00, y: 3.96, z: -1.63 },
    { x: 0.00, y: 4.76, z: -2.80 },
    { x: 0.00, y: 5.56, z: -4.06 },
    { x: 0.00, y: 5.56, z: -4.80 }
  ];
  for (let s of steps) {
    await evalInPage(`window.__stElmoCameraControls.teleport(${s.x}, ${s.y}, ${s.z}, 0, 0);`);
    await sleep(200);
  }
  const upstairsY = await evalInPage(`window.__stElmoCamera.position.y`);
  console.log("Player upstairs Y:", upstairsY);

  // 6. Test front door exit
  console.log("\n6. Testing front door exit...");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.98, 2.42, 2.30, Math.PI, 0);`);
  await sleep(500);
  await evalInPage(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));`);
  await sleep(1500);

  const exitResult = await evalInPage(`
    (() => {
      const cam = window.__stElmoCamera;
      return {
        exteriorMounted: !!window.__stElmoScene.getObjectByName('st-elmo-keeper-house'),
        interiorGone: !window.__stElmoScene.getObjectByName('st-elmo-keeper-house-interior'),
        pos: [cam.position.x, cam.position.y, cam.position.z]
      };
    })()
  `);
  console.log("Exit result:", JSON.stringify(exitResult, null, 2));

  console.log("\n==================================================");
  console.log("REFINED VERIFICATION COMPLETE!");
  console.log("==================================================");

  chrome.kill();
  process.exit(0);
}

main().catch(err => {
  console.error("Test execution failed:", err);
  process.exit(1);
});

