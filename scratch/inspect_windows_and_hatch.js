const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9525', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9525/json', r => {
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

  console.log("=== 1. Belvedere South Observation Window at Eye Level ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.725, 8.66, 1.20, 3.14159, 0.0);`);
  await sleep(800);
  await takeScreenshot('window_belvedere_south');

  console.log("=== 2. Belvedere East Observation Window at Eye Level ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.725, 8.66, 1.20, -1.5708, 0.0);`);
  await sleep(800);
  await takeScreenshot('window_belvedere_east');

  console.log("=== 3. South Gable Window (Painting Studio) at Eye Level ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(-3.125, 8.66, 3.50, 3.14159, 0.0);`);
  await sleep(800);
  await takeScreenshot('window_painting_studio_south');

  console.log("=== 4. North Gable Window (Trunk Room) at Eye Level ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(-3.125, 8.66, -5.00, 0.0, 0.0);`);
  await sleep(800);
  await takeScreenshot('window_trunk_room_north');

  console.log("=== 5. East Gable Window (Workshop) at Eye Level ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(3.00, 8.66, -4.85, -1.5708, 0.0);`);
  await sleep(800);
  await takeScreenshot('window_workshop_east');

  console.log("=== 6. North Hallway Window (Central Landing) at Eye Level ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.725, 8.66, -3.80, 0.0, 0.0);`);
  await sleep(800);
  await takeScreenshot('window_hallway_north');

  console.log("=== 7. Attic Hatch (verifying railing removed & unobstructed opening) ===");
  await evalInPage(`window.__stElmoCameraControls.teleport(1.25, 8.66, -3.50, 0.0, -0.55);`);
  await sleep(800);
  await takeScreenshot('hatch_railing_removed');

  console.log("=== 8. Testing Interactable Descent to 2nd Floor ===");
  // Approach hatch opening to trigger prompt
  await evalInPage(`window.__stElmoCameraControls.teleport(1.25, 8.66, -4.20, 0.0, -0.30);`);
  await sleep(600);
  const targetId = await evalInPage(`window.__stElmoCameraControls.getCurrentInteractable?.()`);
  console.log("Current interactable target at hatch:", targetId);

  // Trigger descent interaction
  await evalInPage(`window.dispatchEvent(new CustomEvent('st-elmo:test-interact', { detail: 'attic-ladder-descend' }));`);
  await sleep(1500);

  // Check 2nd floor position
  const posAfterDescend = await evalInPage(`{
    x: window.__stElmoCamera.position.x,
    y: window.__stElmoCamera.position.y,
    z: window.__stElmoCamera.position.z,
  }`);
  console.log("Player position after ladder descent:", posAfterDescend);
  await takeScreenshot('ladder_descended_to_2nd_floor');

  // Verify looking up at the ladder and ceiling opening from 2nd floor
  await evalInPage(`window.__stElmoCameraControls.teleport(1.25, 5.46, -4.70, 0.0, 0.85);`);
  await sleep(800);
  await takeScreenshot('view_up_ladder_from_2nd_floor');

  console.log("All verifications complete!");
  try { ws.close(); } catch(e) {}
  try { chrome.kill(); } catch(e) {}
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

