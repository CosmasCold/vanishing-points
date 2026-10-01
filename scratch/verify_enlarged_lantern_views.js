const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const ARTIFACTS_DIR = 'C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82';

async function main() {
  console.log('Capturing tuned panoramic views of enlarged Lantern Room...');

  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9320', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9320/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
  }

  if (!wsUrl) {
    console.error('Failed to connect to Chrome CDP');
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

  // 1. South Walkway looking North (wide view of walkway, Fresnel lens, and room)
  console.log('Capturing View 1: South Walkway looking North...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 24.60 + 1.80, 1.95, 0.00, -0.15)`);
  await sleep(800);
  await takeScreenshot('verified_enlarged_01_south_walkway_looking_north');

  // 2. West Walkway looking East across the Fresnel Lens
  console.log('Capturing View 2: West Walkway looking East...');
  await evalInPage(`window.__stElmoCameraControls.teleport(-1.85, 24.60 + 1.80, 0.00, -Math.PI / 2, -0.15)`);
  await sleep(800);
  await takeScreenshot('verified_enlarged_02_west_walkway_looking_east');

  // 3. Catwalk Bulkhead Door with open floor space in foreground
  console.log('Capturing View 3: Catwalk Bulkhead Door & spacious landing...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 24.60 + 1.80, -0.80, 0.82, -0.10)`);
  await sleep(800);
  await takeScreenshot('verified_enlarged_03_catwalk_exterior_door');

  // 4. Maintenance Inspection Panel [E-03]
  console.log('Capturing View 4: Fresnel Lens Maintenance Inspection Panel...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 24.60 + 1.80, -1.65, Math.PI, -0.32)`);
  await sleep(800);
  await takeScreenshot('verified_enlarged_04_optic_maintenance_panel');

  // 5. East Walkway & Stair Arrival transition
  console.log('Capturing View 5: East Walkway & Stair Arrival transition...');
  await evalInPage(`window.__stElmoCameraControls.teleport(1.65, 24.60 + 1.80, 0.60, -0.65, -0.30)`);
  await sleep(800);
  await takeScreenshot('verified_enlarged_05_stair_arrival_and_deck_space');

  // 6. Catwalk door area looking back inward across the circular walkway
  console.log('Capturing View 6: Looking inward from Catwalk door across walkway...');
  await evalInPage(`window.__stElmoCameraControls.teleport(-1.20, 24.60 + 1.80, -1.70, 2.45, -0.10)`);
  await sleep(800);
  await takeScreenshot('verified_enlarged_08_walkway_circuit_looking_southeast');

  ws.close();
  chrome.kill();
  console.log('All panoramic captures done!');
}

main();

