const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9524', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9524/json', r => {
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
    console.log(`Saved screenshot: ${name}.png`);
  }

  await sendCDP('Page.enable');
  await sendCDP('Runtime.enable');
  await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
  await sleep(2500);
  await evalInPage('localStorage.clear();');
  await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
  await sleep(3000);

  // Enter Archive & travel to St. Elmo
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

  // Ascend to attic
  await evalInPage(`window.dispatchEvent(new CustomEvent('st-elmo:test-interact', { detail: 'attic-ladder-ascend' }));`);
  await sleep(1500);

  console.log("=== INSPECTION 1: Central Landing facing West toward Trunk Room Doorway ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.50, 8.50, -3.40, 1.5708, 0.0);`);
  await sleep(800);
  await takeScreenshot('inspect_landing_facing_trunk_door');

  console.log("=== INSPECTION 2: Trunk Room facing East toward Central Landing Doorway ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(-2.00, 8.50, -3.40, -1.5708, 0.0);`);
  await sleep(800);
  await takeScreenshot('inspect_trunk_facing_landing_door');

  console.log("=== INSPECTION 3: Central Landing facing East toward Workshop Doorway ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.80, 8.50, -3.425, -1.5708, 0.0);`);
  await sleep(800);
  await takeScreenshot('inspect_landing_facing_workshop_door');

  console.log("=== INSPECTION 4: Workshop facing West toward Central Landing Doorway ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(3.00, 8.50, -3.425, 1.5708, 0.0);`);
  await sleep(800);
  await takeScreenshot('inspect_workshop_facing_landing_door');

  console.log("=== INSPECTION 5: Trunk Room facing South toward Painting Studio Doorway ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(-3.125, 8.50, -2.00, 3.14159, 0.0);`);
  await sleep(800);
  await takeScreenshot('inspect_trunk_facing_studio_door');

  console.log("=== INSPECTION 6: Painting Studio facing North toward Trunk Room Doorway ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(-3.125, 8.50, 0.50, 0.0, 0.0);`);
  await sleep(800);
  await takeScreenshot('inspect_studio_facing_trunk_door');

  console.log("=== INSPECTION 7: Belvedere facing West toward Painting Room Portal ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.30, 8.50, 0.90, 1.5708, 0.0);`);
  await sleep(800);
  await takeScreenshot('inspect_belvedere_facing_studio');

  console.log("=== INSPECTION 8: Painting Studio facing East toward Belvedere Portal ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(-1.80, 8.50, 0.90, -1.5708, 0.0);`);
  await sleep(800);
  await takeScreenshot('inspect_studio_facing_belvedere');

  console.log("=== INSPECTION 9: Central Landing facing North (hatch + north wall) ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.725, 8.50, -3.00, 0.0, 0.0);`);
  await sleep(800);
  await takeScreenshot('inspect_landing_facing_north');

  console.log("=== INSPECTION 10: Belvedere facing North into Central Landing ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.725, 8.50, 0.50, 0.0, 0.0);`);
  await sleep(800);
  await takeScreenshot('inspect_belvedere_facing_landing');

  console.log("=== INSPECTION 11: Inside Workshop facing East toward East Gable Window ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(2.80, 8.50, -4.85, -1.5708, 0.0);`);
  await sleep(800);
  await takeScreenshot('inspect_workshop_interior_facing_east');

  console.log("=== INSPECTION 12: Inside Painting Studio facing South toward Easel & South Window ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(-3.125, 8.50, 1.50, 3.14159, 0.0);`);
  await sleep(800);
  await takeScreenshot('inspect_studio_interior_facing_south');

  console.log("Inspection complete!");
  try { ws.close(); } catch(e) {}
  try { chrome.kill(); } catch(e) {}
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

