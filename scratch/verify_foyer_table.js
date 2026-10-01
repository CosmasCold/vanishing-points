const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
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
    console.error('Failed to connect to Chrome');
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
    console.log(`Saved screenshot: ${name}.png`);
  }

  try {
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
      if (window.__gameStore) window.__gameStore.getState().initiateTravel('case-01', 'st-elmo-lighthouse');
    `);
    for (let i = 0; i < 25; i++) {
      await sleep(1000);
      const ready = await evalInPage(`!!window.__stElmoScene && !!window.__stElmoCamera`);
      if (ready) break;
    }
    await sleep(2000);

    // Enter Keeper House
    await evalInPage(`window.dispatchEvent(new CustomEvent('st-elmo:test-interact', { detail: 'keeper-house-front-door' }));`);
    await sleep(1500);

    // Turn flashlight on
    await evalInPage(`
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', code: 'KeyF', bubbles: true }));
    `);
    await sleep(500);

    // Shot 1: Stand at X = -0.4, pitch down -0.45 to capture entire table from floor to top
    await evalInPage(`
      if (window.__stElmoCameraControls) {
        window.__stElmoCameraControls.teleport(-0.4, 1.9, 2.2, -1.5708, -0.45);
      }
    `);
    await sleep(1500);
    await takeScreenshot('foyer_table_full_front_centered');

    // Shot 2: Stand at X = 0.4, pitch down -0.65 to capture doors and hardware
    await evalInPage(`
      if (window.__stElmoCameraControls) {
        window.__stElmoCameraControls.teleport(0.4, 1.9, 2.2, -1.5708, -0.65);
      }
    `);
    await sleep(1500);
    await takeScreenshot('foyer_table_doors_and_hardware');

  } catch(e) {
    console.error(e);
  } finally {
    try { ws.close(); } catch(e) {}
    try { chrome.kill(); } catch(e) {}
  }
}
main();

