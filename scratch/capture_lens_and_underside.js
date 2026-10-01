const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const ARTIFACTS_DIR = 'C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82';

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9310', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9310/json', r => {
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

  await sendCDP('Page.enable');
  await sendCDP('Runtime.enable');
  await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
  await sleep(2500);
  await evalInPage('localStorage.clear();');
  await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
  await sleep(3000);

  await evalInPage(`
    const btns = Array.from(document.querySelectorAll('button'));
    const b = btns.find(x => x.textContent && x.textContent.includes('ENTER THE ARCHIVE'));
    if (b) b.click();
  `);
  await sleep(2000);

  await evalInPage(`
    if (window.__gameStore) {
      window.__gameStore.getState().initiateTravel("case-01", "st-elmo-lighthouse");
    }
  `);

  for (let i = 0; i < 40; i++) {
    await sleep(1000);
    const ready = await evalInPage(`Boolean(window.__stElmoCameraControls && window.__stElmoScene)`);
    if (ready) break;
  }

  // Enter Interior
  await evalInPage(`window.__stElmoCameraControls.teleport(13.1564, 2.68, 4.80, Math.PI, 0)`);
  await sleep(500);
  await evalInPage(`window.__stElmoCameraControls.triggerInteract()`);
  await sleep(2200);

  // 1. Lantern Room: Standing at (0, -1.25) facing +Z (yaw = Math.PI) directly at Fresnel Lens & Maintenance Panel
  console.log('Capturing Fresnel Lens looking towards origin...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 24.60 + 1.80, -1.25, Math.PI, -0.20)`);
  await sleep(800);
  await takeScreenshot('verified_top_07_fresnel_lens_and_pedestal');

  // 2. Lantern Room: Standing at companionway hatch looking across the lantern room at the lens
  console.log('Capturing from companionway hatch...');
  await evalInPage(`window.__stElmoCameraControls.teleport(-0.95, 24.60 + 1.80, -1.05, 2.45, -0.15)`);
  await sleep(800);
  await takeScreenshot('verified_top_08_lens_maintenance_panel');

  // 3. Level 3 Underside: Standing at Step 88, looking up and forward towards Level 3 underside ceiling
  console.log('Capturing finished underside ceiling from Step 88...');
  await evalInPage(`window.__stElmoCameraControls.teleport(-0.65, 17.00, 0.35, -2.40, 0.70)`);
  await sleep(800);
  await takeScreenshot('verified_top_09_finished_underside_ceiling_illuminated');

  // 4. Companionway Flight Climb: Standing mid-flight at Step 15 (Y = 21.20m) looking down/across
  console.log('Capturing mid-flight companionway ascent...');
  await evalInPage(`window.__stElmoCameraControls.teleport(1.20, 21.20 + 2.05, 0.20, 0.80, -0.40)`);
  await sleep(800);
  await takeScreenshot('verified_top_10_lantern_flight_ascent');

  ws.close();
  chrome.kill();
}

main();
