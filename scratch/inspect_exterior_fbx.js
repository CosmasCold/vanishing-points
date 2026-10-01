const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9299', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9299/json', r => {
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

  // Inspect while in exterior
  const report = await evalInPage(`
    (() => {
      const scene = window.__stElmoScene;
      let lh = null;
      scene.traverse(n => {
        if (n.name === 'st-elmo-lighthouse') lh = n;
      });
      if (!lh) return "Not found";
      
      const meshes = [];
      lh.traverse(n => {
        if (n.isMesh) {
          const geom = n.geometry;
          geom.computeBoundingBox();
          const bb = geom.boundingBox;
          n.updateWorldMatrix(true, false);
          
          // Compute world bbox vertices
          const p = [
            new n.position.constructor(bb.min.x, bb.min.y, bb.min.z),
            new n.position.constructor(bb.min.x, bb.min.y, bb.max.z),
            new n.position.constructor(bb.min.x, bb.max.y, bb.min.z),
            new n.position.constructor(bb.min.x, bb.max.y, bb.max.z),
            new n.position.constructor(bb.max.x, bb.min.y, bb.min.z),
            new n.position.constructor(bb.max.x, bb.min.y, bb.max.z),
            new n.position.constructor(bb.max.x, bb.max.y, bb.min.z),
            new n.position.constructor(bb.max.x, bb.max.y, bb.max.z),
          ];
          p.forEach(pt => pt.applyMatrix4(n.matrixWorld));
          let minX = Infinity, minY = Infinity, minZ = Infinity;
          let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
          p.forEach(pt => {
            minX = Math.min(minX, pt.x); maxX = Math.max(maxX, pt.x);
            minY = Math.min(minY, pt.y); maxY = Math.max(maxY, pt.y);
            minZ = Math.min(minZ, pt.z); maxZ = Math.max(maxZ, pt.z);
          });

          // Also get local coordinates relative to lighthouse group
          const localP = p.map(pt => {
            const clone = pt.clone();
            const inv = lh.matrixWorld.clone().invert();
            clone.applyMatrix4(inv);
            return clone;
          });
          let locMinY = Infinity, locMaxY = -Infinity, locMaxRad = -Infinity;
          localP.forEach(pt => {
            locMinY = Math.min(locMinY, pt.y);
            locMaxY = Math.max(locMaxY, pt.y);
            locMaxRad = Math.max(locMaxRad, Math.hypot(pt.x, pt.z));
          });

          meshes.push({
            name: n.name,
            vertexCount: geom.attributes.position ? geom.attributes.position.count : 0,
            worldMinY: minY.toFixed(3),
            worldMaxY: maxY.toFixed(3),
            worldHeight: (maxY - minY).toFixed(3),
            localMinY: locMinY.toFixed(3),
            localMaxY: locMaxY.toFixed(3),
            localRadius: locMaxRad.toFixed(3),
          });
        }
      });
      return {
        lhPos: { x: lh.position.x, y: lh.position.y, z: lh.position.z },
        meshes
      };
    })()
  `);

  console.log('EXTERIOR LIGHTHOUSE FBX REPORT:\n', JSON.stringify(report, null, 2));

  ws.close();
  chrome.kill();
}

main();

