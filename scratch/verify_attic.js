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
  await evalInPage(`window.dispatchEvent(new CustomEvent('st-elmo:test-interact', { detail: 'keeper-house-front-door' }));`);
  await sleep(1500);

  console.log("--- TEST 1: 2nd Floor corridor looking North at Attic Hatch & Ladder ---");
  // Camera at X = 1.25, Y = 5.46, Z = -2.80, looking North (yaw = 0.0, pitch = 0.12)
  await evalInPage(`window.__stElmoCameraControls.teleport(1.25, 5.46, -2.80, 0.0, 0.12);`);
  await sleep(1000);
  await takeScreenshot('shot1_2nd_floor_looking_at_ladder');

  console.log("--- TEST 2: Inspecting ladder up close & check interaction prompt ---");
  // Teleport in front of ladder
  await evalInPage(`window.__stElmoCameraControls.teleport(1.25, 5.46, -4.30, 0.0, 0.15);`);
  await sleep(800);
  const hudText = await evalInPage(`document.querySelector('[data-hud="interaction"]')?.textContent || ''`);
  console.log("HUD Text at ladder:", hudText);
  await takeScreenshot('shot1b_ladder_close_with_hud');

  console.log("--- TEST 3: Trigger Climb to Attic via interaction ---");
  await evalInPage(`window.dispatchEvent(new CustomEvent('st-elmo:test-interact', { detail: 'attic-ladder-ascend' }));`);
  await sleep(1600);

  const atticPos = await evalInPage(`
    window.__stElmoCamera ? [
      +window.__stElmoCamera.position.x.toFixed(2),
      +window.__stElmoCamera.position.y.toFixed(2),
      +window.__stElmoCamera.position.z.toFixed(2)
    ] : null
  `);
  console.log("Arrived in Attic at position:", atticPos);

  console.log("--- TEST 4: Attic Landing looking North at hatch guardrail & open trapdoor ---");
  await evalInPage(`window.__stElmoCameraControls.teleport(1.25, 8.66, -3.50, 0.0, -0.22);`);
  await sleep(1000);
  await takeScreenshot('shot2_attic_hatch_and_guardrail');

  console.log("--- TEST 5: Attic Landing looking South toward sunlit Belvedere ---");
  await evalInPage(`window.__stElmoCameraControls.teleport(1.25, 8.66, -3.80, Math.PI, 0.0);`);
  await sleep(1000);
  await takeScreenshot('shot3_attic_central_landing_facing_belvedere');

  console.log("--- TEST 6: Inside Belvedere looking at Observation Windows & Telescope ---");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.725, 8.66, 1.20, -2.35, 0.0);`);
  await sleep(1000);
  await takeScreenshot('shot4_belvedere_interior_and_telescope');

  console.log("--- TEST 7: Belvedere looking West at Grand Painting Room Portal ---");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.30, 8.66, 0.90, 1.5708, 0.0);`);
  await sleep(1000);
  await takeScreenshot('shot5_painting_room_entrance');

  console.log("--- TEST 8: Inside Painting Room looking North at Artist Easel ---");
  await evalInPage(`window.__stElmoCameraControls.teleport(-3.125, 8.66, 3.00, 0.0, 0.05);`);
  await sleep(1000);
  await takeScreenshot('shot6_inside_painting_studio');

  console.log("--- TEST 9: Inside East Workshop looking at Workbench & Charts ---");
  await evalInPage(`window.__stElmoCameraControls.teleport(3.40, 8.66, -4.85, -1.5708, 0.0);`);
  await sleep(1000);
  await takeScreenshot('shot7_inside_workshop');

  console.log("--- TEST 10: Inside Maritime Trunk Room looking at Sea Chests & Window ---");
  await evalInPage(`window.__stElmoCameraControls.teleport(-3.125, 8.66, -4.50, 0.0, 0.0);`);
  await sleep(1000);
  await takeScreenshot('shot8_inside_trunk_room');

  console.log("--- TEST 11: Descend back to 2nd Floor ---");
  await evalInPage(`window.dispatchEvent(new CustomEvent('st-elmo:test-interact', { detail: 'attic-ladder-descend' }));`);
  await sleep(1600);

  const floor2Pos = await evalInPage(`
    window.__stElmoCamera ? [
      +window.__stElmoCamera.position.x.toFixed(2),
      +window.__stElmoCamera.position.y.toFixed(2),
      +window.__stElmoCamera.position.z.toFixed(2)
    ] : null
  `);
  console.log("Arrived back on 2nd floor at position:", floor2Pos);
  await evalInPage(`window.__stElmoCameraControls.teleport(1.25, 5.46, -3.40, Math.PI, 0.0);`);
  await sleep(1000);
  await takeScreenshot('shot9_back_on_second_floor');

  console.log("All tests and verification screenshots completed successfully!");
  try { ws.close(); } catch(e) {}
  try { chrome.kill(); } catch(e) {}
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
