const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const ARTIFACTS_DIR = 'C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82';

async function main() {
  console.log("==================================================");
  console.log("CELLAR SUBSCENE FIXES VERIFICATION");
  console.log("==================================================");

  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9272', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9272/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
  }

  if (!wsUrl) {
    console.error("Failed to connect to Chrome CDP on port 9272");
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

  try {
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

    console.log("Waiting for St. Elmo 3D scene...");
    for (let i = 0; i < 30; i++) {
      await sleep(1000);
      const ready = await evalInPage(`!!window.__stElmoScene && !!window.__stElmoCamera`);
      if (ready) break;
    }
    await sleep(2500);

    // Trigger cellar transition directly via window.__stElmoInteract
    console.log("Entering cellar via __stElmoInteract('keeper-house-cellar-door')...");
    await evalInPage(`
      if (window.__stElmoInteract) {
        window.__stElmoInteract('keeper-house-cellar-door');
      }
    `);
    await sleep(1800);

    // Check cellar mounted
    const cellarMounted = await evalInPage(`!!window.__stElmoScene.getObjectByName('st-elmo-keeper-house-cellar')`);
    console.log("Cellar mounted:", cellarMounted);

    // 1. Initial spawn facing room
    await captureScreenshot("cellar_verification_01_spawn_facing_room.png");

    // 2. Turn around to look at the stairs and closed bulkhead doors
    console.log("Looking at stairs and closed doors from cellar floor [-1.084, -0.20, -3.80] looking North (yaw = 0)...");
    await evalInPage(`
      if (window.__stElmoCameraControls) {
        window.__stElmoCameraControls.teleport(-1.084, -0.20, -3.80, 0, 0.20);
      }
    `);
    await sleep(800);
    await captureScreenshot("cellar_verification_02_looking_at_stairs_and_closed_door.png");

    // 3. Halfway up the stairs
    console.log("Ascending stairs to midway point [-1.084, 0.45, -5.20] looking North (yaw = 0)...");
    await evalInPage(`
      if (window.__stElmoCameraControls) {
        window.__stElmoCameraControls.teleport(-1.084, 0.45, -5.20, 0, 0.15);
      }
    `);
    await sleep(800);
    await captureScreenshot("cellar_verification_03_halfway_up_stairs.png");

    // 4. On top landing facing closed doors
    console.log("Standing on landing facing closed bulkhead doors [-1.084, 1.20, -6.60] looking North (yaw = 0)...");
    await evalInPage(`
      if (window.__stElmoCameraControls) {
        window.__stElmoCameraControls.teleport(-1.084, 1.20, -6.60, 0, 0.05);
      }
    `);
    await sleep(800);

    const exitPrompt = await evalInPage(`
      (() => {
        const active = window.__stElmoCameraControls ? window.__stElmoCameraControls.getCurrentInteractable() : null;
        const el = Array.from(document.querySelectorAll('div')).find(d => d.textContent && d.textContent.includes('Exit to St. Elmo'));
        return {
          active,
          text: el ? el.textContent.trim() : null
        };
      })()
    `);
    console.log("Exit prompt at top landing:", JSON.stringify(exitPrompt));
    await captureScreenshot("cellar_verification_04_top_landing_closed_door.png");

    // 5. Test walking forward into the patched back wall / door
    console.log("Attempting to walk forward into back wall / closed door...");
    await sendCDP('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w' });
    await sleep(1000);
    await sendCDP('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w' });
    await sleep(500);

    const blockedPos = await evalInPage(`
      (() => {
        const c = window.__stElmoCamera.position;
        return { x: c.x, y: c.y, z: c.z };
      })()
    `);
    console.log("Position after trying to walk forward:", JSON.stringify(blockedPos));
    await captureScreenshot("cellar_verification_05_blocked_by_wall_and_doors.png");

    if (blockedPos.z < -7.0) {
      console.warn("Player walked past Z = -7.0, check collider position:", blockedPos.z);
    } else {
      console.log("SUCCESS: Player safely blocked from walking into oblivion! (Z:", blockedPos.z, ")");
    }

  } finally {
    ws.close();
    chrome.kill();
  }
}

main().catch(err => {
  console.error("Verification failed:", err);
  process.exit(1);
});

