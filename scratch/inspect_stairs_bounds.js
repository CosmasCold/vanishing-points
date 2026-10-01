const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9510', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9510/json', r => {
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

  const report = await evalInPage(`
    (() => {
      const rawBounds = window.__stairsFbxBounds;
      const stairGroup = window.__stElmoScene.getObjectByName('keeper-house-grand-staircase');
      
      const meshes = [];
      stairGroup.traverse(node => {
        if (node.isMesh && node.geometry && node.name) {
          const wb = new THREE.Box3().setFromObject(node);
          meshes.push({
            name: node.name,
            minX: Number(wb.min.x.toFixed(3)),
            maxX: Number(wb.max.x.toFixed(3)),
            minY: Number(wb.min.y.toFixed(3)),
            maxY: Number(wb.max.y.toFixed(3)),
            minZ: Number(wb.min.z.toFixed(3)),
            maxZ: Number(wb.max.z.toFixed(3))
          });
        }
      });

      // Bottom step meshes:
      const bottomMeshes = meshes.filter(m => m.maxZ > 0.0);
      // Top step meshes:
      const topMeshes = meshes.filter(m => m.minZ < -3.5 && m.minY > 3.0);

      // Entire stair fbx bounding box in world:
      let minX = Infinity, maxX = -Infinity;
      let minY = Infinity, maxY = -Infinity;
      let minZ = Infinity, maxZ = -Infinity;
      meshes.forEach(m => {
        if (m.name) {
          minX = Math.min(minX, m.minX);
          maxX = Math.max(maxX, m.maxX);
          minY = Math.min(minY, m.minY);
          maxY = Math.max(maxY, m.maxY);
          minZ = Math.min(minZ, m.minZ);
          maxZ = Math.max(maxZ, m.maxZ);
        }
      });

      return {
        rawBounds,
        worldSpan: { minX, maxX, minY, maxY, minZ, maxZ },
        bottomMeshes,
        topMeshes
      };
    })()
  `);

  console.log("Staircase bounds report:\n", JSON.stringify(report, null, 2));

  chrome.kill();
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});

