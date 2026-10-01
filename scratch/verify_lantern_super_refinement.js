const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const ARTIFACTS_DIR = 'C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82';

async function main() {
  console.log('================================================================');
  console.log('VERIFYING SUPER REFINEMENT: FRESNEL LENS DOME & 360° CATWALK');
  console.log('================================================================');

  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9321', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9321/json', r => {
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

  console.log('Capturing refined views...');

  // 1. South Walkway: Fresnel Lens silhouette view showing inward-curving ribs, dome, and walkway
  console.log('View 1: South Walkway looking North at inward curved Fresnel lens & dome silhouette...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 24.60 + 1.65, 2.10, 0.00, -0.08)`);
  await sleep(800);
  await takeScreenshot('refined_01_fresnel_dome_south_view');

  // 2. West Walkway: profile view showing curved tubular ribs and circular hoop rings
  console.log('View 2: West Walkway looking East at lens profile...');
  await evalInPage(`window.__stElmoCameraControls.teleport(-2.05, 24.60 + 1.65, 0.00, -Math.PI / 2, 0.02)`);
  await sleep(800);
  await takeScreenshot('refined_02_fresnel_dome_west_profile');

  // 3. Close up of Fresnel bullseye, stepped rings, brass bezel, and upper inward catadioptric prisms
  console.log('View 3: Close-up of optical bullseye, bezels, and inward catadioptric prisms...');
  await evalInPage(`window.__stElmoCameraControls.teleport(-1.25, 24.60 + 1.60, 0.40, -1.90, 0.12)`);
  await sleep(800);
  await takeScreenshot('refined_03_bullseye_and_curved_prisms_close');

  // 4. Perforated cast iron grating floor detail looking down at circular walkway
  console.log('View 4: Looking down at cast iron waffle grating texture on Lantern floor...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 24.60 + 1.60, 1.95, 0.00, -1.15)`);
  await sleep(800);
  await takeScreenshot('refined_04_cast_iron_grating_texture');

  // 5. Exterior catwalk looking along the outer circular deck outside the Northwest door
  console.log('View 5: Exterior catwalk gallery outside Northwest door looking along curved deck...');
  await evalInPage(`window.__stElmoCameraControls.teleport(-2.05, 24.60 + 1.70, -2.60, 2.45, -0.22)`);
  await sleep(800);
  await takeScreenshot('refined_05_exterior_catwalk_northwest');

  // 6. South exterior catwalk gallery (complete 360° circle test) looking along circular railing and deck
  console.log('View 6: On exterior catwalk gallery at South (180°), looking along circular railing and deck...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 24.60 + 1.70, 3.35, -Math.PI / 2, -0.25)`);
  await sleep(800);
  await takeScreenshot('refined_06_exterior_catwalk_south_circle');

  // 7. East exterior catwalk gallery looking into Lantern Room glazing from outer catwalk
  console.log('View 7: On exterior catwalk gallery at East (90°), looking West into Lantern Room...');
  await evalInPage(`window.__stElmoCameraControls.teleport(3.35, 24.60 + 1.70, 0.00, Math.PI / 2, 0.00)`);
  await sleep(800);
  await takeScreenshot('refined_07_exterior_catwalk_east_circle');

  // 8. Stairwell ascent into Lantern Room: verifying open stairwell clearance
  console.log('View 8: Stairwell ascent into Lantern Room...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.65, 24.03 + 1.75, -0.75, -1.90, 0.25)`);
  await sleep(800);
  await takeScreenshot('refined_08_stairwell_ascent');

  // 9. Looking towards exterior bulkhead door across the circular waffle grating walkway
  console.log('View 9: Looking across circular walkway towards exterior bulkhead door...');
  await evalInPage(`window.__stElmoCameraControls.teleport(-0.50, 24.60 + 1.65, 1.70, 0.45, -0.15)`);
  await sleep(800);
  await takeScreenshot('refined_09_circular_walkway_and_door');

  // 9. Full 360° Exterior Catwalk walk test
  console.log('Testing full 360° exterior circle traversal...');
  const catWalkCircReport = await evalInPage(`(() => {
    const angles = [0, 45, 90, 135, 180, 225, 270, 315];
    const R = 3.35;
    const res = [];
    for (const deg of angles) {
      const rad = deg * Math.PI / 180;
      const x = R * Math.sin(rad);
      const z = -R * Math.cos(rad);
      window.__stElmoCameraControls.teleport(x, 24.60 + 1.75, z, 0, 0);
      const pos = window.__stElmoCameraControls.getPosition();
      res.push({ deg, target: { x: x.toFixed(2), z: z.toFixed(2) }, actual: { x: pos.x.toFixed(2), z: pos.z.toFixed(2) } });
    }
    return res;
  })()`);
  console.log('Exterior Catwalk 360° Traversal:', JSON.stringify(catWalkCircReport, null, 2));

  ws.close();
  chrome.kill();
  console.log('All super-refinement verifications completed!');
}

main();

