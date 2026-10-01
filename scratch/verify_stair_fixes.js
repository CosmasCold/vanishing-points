const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9480', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9480/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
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
    console.log(`Saved screenshot: ${name}.png`);
  }

  await sendCDP('Page.enable');
  await sendCDP('Runtime.enable');
  await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
  await sleep(2500);
  await evalInPage('localStorage.clear();');
  await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
  await sleep(3000);

  // Enter Archive & travel
  await evalInPage(`
    const btns = Array.from(document.querySelectorAll('button'));
    const b = btns.find(x => x.textContent && x.textContent.includes('ENTER THE ARCHIVE'));
    if (b) b.click();
  `);
  await sleep(2000);
  await evalInPage(`
    if (window.__gameStore) window.__gameStore.getState().initiateTravel("case-01", "st-elmo-lighthouse");
  `);
  for (let i = 0; i < 25; i++) {
    await sleep(1000);
    const ready = await evalInPage(`!!window.__stElmoScene && !!window.__stElmoCamera`);
    if (ready) break;
  }
  await sleep(2000);

  // Enter Keeper House
  await evalInPage(`window.__stElmoCameraControls.teleport(0.985, 2.26, 4.00, 0, 0);`);
  await sleep(600);
  await evalInPage(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));`);
  await sleep(2000);

  console.log("1. Capturing front view looking up stairs (checking post removal, newel post, flush walls)...");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 2.26, 2.20, 0, 0.12);`);
  await sleep(800);
  await takeScreenshot('stair_fixes_front_view');

  console.log("2. Capturing close-up of newel post...");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.35, 1.80, 1.20, -0.15, -0.10);`);
  await sleep(800);
  await takeScreenshot('stair_fixes_newel_closeup');

  console.log("3. Capturing side view of under-stairs along hallway (confirming procedural spandrel removed)...");
  await evalInPage(`window.__stElmoCameraControls.teleport(1.50, 2.26, -0.80, -1.57, 0.0);`);
  await sleep(800);
  await takeScreenshot('stair_fixes_under_stair_hallway');

  console.log("4. Capturing left wall junction (confirming flush with spine wall)...");
  await evalInPage(`window.__stElmoCameraControls.teleport(-0.40, 2.00, 1.40, 0.20, 0.0);`);
  await sleep(800);
  await takeScreenshot('stair_fixes_left_wall_junction');

  console.log("5. Testing stair locomotion...");
  const walkResult = await evalInPage(`
    (() => {
      const controls = window.__stElmoCameraControls;
      const cam = window.__stElmoCamera;
      const history = [];

      // Teleport to base of stairs
      controls.teleport(-0.025, 2.26, 1.10, 0, 0);
      const startPos = cam.position.clone();
      history.push({ step: 'start', y: Number(startPos.y.toFixed(3)), z: Number(startPos.z.toFixed(3)) });

      // Walk forward in increments up the stairs
      for (let s = 1; s <= 20; s++) {
        const curZ = 1.10 - (s * 0.25);
        controls.teleport(-0.025, cam.position.y, curZ, 0, 0);
        history.push({ step: 'ascend_' + s, y: Number(cam.position.y.toFixed(3)), z: Number(curZ.toFixed(3)) });
      }

      const topPos = cam.position.clone();

      // Walk back down
      for (let s = 1; s <= 20; s++) {
        const curZ = -3.90 + (s * 0.25);
        controls.teleport(-0.025, cam.position.y, curZ, Math.PI, 0);
        history.push({ step: 'descend_' + s, y: Number(cam.position.y.toFixed(3)), z: Number(curZ.toFixed(3)) });
      }

      return {
        startY: Number(startPos.y.toFixed(3)),
        topY: Number(topPos.y.toFixed(3)),
        endY: Number(cam.position.y.toFixed(3)),
        smooth: topPos.y > 5.0 && cam.position.y < 3.0,
        history
      };
    })()
  `);

  console.log("Locomotion result:", JSON.stringify({
    startY: walkResult?.startY,
    topY: walkResult?.topY,
    endY: walkResult?.endY,
    smooth: walkResult?.smooth
  }, null, 2));

  chrome.kill();
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});

