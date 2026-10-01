const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9410', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9410/json', r => {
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
      console.error("Eval error:", JSON.stringify(res.exceptionDetails));
    }
    return res.result?.value;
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

  // Position camera at [0.00, 2.26, 2.20], facing north
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 2.26, 2.20, 0, 0.12);`);
  await sleep(600);

  const screenObjects = await evalInPage(`
    (() => {
      const cam = window.__stElmoCamera;
      const interior = window.__stElmoScene.getObjectByName('st-elmo-keeper-house-interior');
      const results = [];

      cam.updateMatrixWorld();

      interior.traverse(node => {
        if (node.isMesh && node.geometry) {
          const wp = node.position.clone().applyMatrix4(node.parent.matrixWorld);
          // project center to screen (NDC: -1 to 1)
          const ndc = wp.clone().project(cam);
          // Screen X: (ndc.x + 1) * 640
          // Screen Y: (-ndc.y + 1) * 360
          const sx = (ndc.x + 1) * 640;
          const sy = (-ndc.y + 1) * 360;

          // If on screen and on the right side (sx between 900 and 1250)
          if (ndc.z > 0 && ndc.z < 1 && sx > 800 && sx < 1280) {
            results.push({
              name: node.name,
              parentName: node.parent?.name,
              grandParent: node.parent?.parent?.name,
              color: node.material?.color?.getHexString(),
              worldPos: [Number(wp.x.toFixed(3)), Number(wp.y.toFixed(3)), Number(wp.z.toFixed(3))],
              sx: Math.round(sx),
              sy: Math.round(sy),
              dist: Number(cam.position.distanceTo(wp).toFixed(2))
            });
          }
        }
      });

      return results;
    })()
  `);

  console.log("Objects on right side of screen:\n", JSON.stringify(screenObjects, null, 2));

  chrome.kill();
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});

