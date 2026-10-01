const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9265', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9265/json', r => {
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

  for (let i = 0; i < 25; i++) {
    await sleep(1000);
    const ready = await evalInPage(`!!window.__stElmoScene && !!window.__stElmoCamera`);
    if (ready) break;
  }
  await sleep(2000);

  // Teleport to Keeper House porch and enter
  await evalInPage(`window.__stElmoCameraControls.teleport(0.985, 2.26, 4.00, 0, 0);`);
  await sleep(600);
  await evalInPage(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));`);
  await sleep(1500);

  // Inspect the staircase mesh vertices
  const stairsMeshInfo = await evalInPage(`
    (() => {
      const interior = window.__stElmoScene.getObjectByName('st-elmo-keeper-house-interior');
      const staircase = interior.getObjectByName('keeper-house-grand-staircase');
      let mesh = null;
      staircase.traverse(n => {
        if (n.isMesh && !n.name.startsWith('stair-step-floor')) {
          mesh = n;
        }
      });
      if (!mesh) return { error: 'No GLB mesh found' };

      const posAttr = mesh.geometry.attributes.position;
      let minX = Infinity, maxX = -Infinity;
      let minY = Infinity, maxY = -Infinity;
      let minZ = Infinity, maxZ = -Infinity;

      // Sample world coordinates of vertices
      const v = mesh.position.clone();
      mesh.updateWorldMatrix(true, true);
      const worldPoints = [];

      for (let i = 0; i < posAttr.count; i += 10) {
        v.fromBufferAttribute(posAttr, i);
        v.applyMatrix4(mesh.matrixWorld);
        if (v.x < minX) minX = v.x;
        if (v.x > maxX) maxX = v.x;
        if (v.y < minY) minY = v.y;
        if (v.y > maxY) maxY = v.y;
        if (v.z < minZ) minZ = v.z;
        if (v.z > maxZ) maxZ = v.z;
        worldPoints.push([v.x, v.y, v.z]);
      }

      // Filter points on the right stringer (x around maxX):
      const rightPoints = worldPoints.filter(p => p[0] > maxX - 0.15);
      // Group by Z slices
      const slices = {};
      rightPoints.forEach(p => {
        const zKey = (Math.round(p[2] * 2) / 2).toFixed(1);
        if (!slices[zKey]) slices[zKey] = { min: Infinity, max: -Infinity };
        if (p[1] < slices[zKey].min) slices[zKey].min = p[1];
        if (p[1] > slices[zKey].max) slices[zKey].max = p[1];
      });

      return {
        bounds: { minX, maxX, minY, maxY, minZ, maxZ },
        slices
      };
    })()
  `);

  console.log("Staircase mesh bounds & right stringer elevation slices:");
  console.log(JSON.stringify(stairsMeshInfo, null, 2));

  chrome.kill();
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});

