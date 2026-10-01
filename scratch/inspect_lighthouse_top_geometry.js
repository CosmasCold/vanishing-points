const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9300', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9300/json', r => {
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

  const geomAnalysis = await evalInPage(`
    (() => {
      const scene = window.__stElmoScene;
      let topMesh = null;
      let baseMesh = null;
      scene.traverse(n => {
        if (n.name === 'lighthouse__top') topMesh = n;
        if (n.name === 'lighthouse_base') baseMesh = n;
      });
      if (!topMesh) return "topMesh not found";

      const topPos = topMesh.geometry.attributes.position;
      const basePos = baseMesh ? baseMesh.geometry.attributes.position : null;
      
      topMesh.updateWorldMatrix(true, false);
      const topMatrix = topMesh.matrixWorld;

      // Sample Y coords and radii in world space
      const yBuckets = {};
      const v = new topMesh.position.constructor();
      let actualMinY = Infinity, actualMaxY = -Infinity;

      for (let i = 0; i < topPos.count; i++) {
        v.fromBufferAttribute(topPos, i);
        v.applyMatrix4(topMatrix);
        const y = v.y;
        actualMinY = Math.min(actualMinY, y);
        actualMaxY = Math.max(actualMaxY, y);

        const bucket = Math.floor(y * 2) / 2; // 0.5m buckets
        if (!yBuckets[bucket]) yBuckets[bucket] = { count: 0, minR: Infinity, maxR: -Infinity };
        yBuckets[bucket].count++;
        // radius from tower center in world space (13.1564, 9.9946)
        const rad = Math.hypot(v.x - 13.1564, v.z - 9.9946);
        yBuckets[bucket].minR = Math.min(yBuckets[bucket].minR, rad);
        yBuckets[bucket].maxR = Math.max(yBuckets[bucket].maxR, rad);
      }

      // Format bucket summary
      const sortedKeys = Object.keys(yBuckets).map(Number).sort((a,b) => a - b);
      const summary = sortedKeys.map(k => ({
        yRange: \`\${k.toFixed(1)} to \${(k + 0.5).toFixed(1)}\`,
        vertices: yBuckets[k].count,
        radiusRange: \`\${yBuckets[k].minR.toFixed(2)} - \${yBuckets[k].maxR.toFixed(2)}\`
      }));

      return {
        actualMinY: actualMinY.toFixed(3),
        actualMaxY: actualMaxY.toFixed(3),
        summary
      };
    })()
  `);

  console.log('TOP MESH VERTEX ELEVATION PROFILE:\n', JSON.stringify(geomAnalysis, null, 2));

  ws.close();
  chrome.kill();
}

main();

