const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9500', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9500/json', r => {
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
      const stairGroup = window.__stElmoScene.getObjectByName('keeper-house-grand-staircase');
      // The child group that holds the primitive
      const fbxGroup = stairGroup.children[0];
      const model = fbxGroup.children[0];

      // Measure local bounds of raw model
      const rawBox = new THREE.Box3().setFromObject(model);
      // Measure world bounds of raw model
      model.updateMatrixWorld(true);
      const worldBox = new THREE.Box3().setFromObject(fbxGroup);

      // Find bottom step mesh and top step mesh
      const meshes = [];
      fbxGroup.traverse(node => {
        if (node.isMesh && node.geometry) {
          const wb = new THREE.Box3().setFromObject(node);
          meshes.push({
            name: node.name,
            min: [Number(wb.min.x.toFixed(3)), Number(wb.min.y.toFixed(3)), Number(wb.min.z.toFixed(3))],
            max: [Number(wb.max.x.toFixed(3)), Number(wb.max.y.toFixed(3)), Number(wb.max.z.toFixed(3))]
          });
        }
      });

      // Sort by min Y
      meshes.sort((a, b) => a.min[1] - b.min[1]);
      const lowest5 = meshes.slice(0, 8);

      // Sort by max X
      meshes.sort((a, b) => b.max[0] - a.max[0]);
      const rightmost5 = meshes.slice(0, 8);

      // Sort by min X
      meshes.sort((a, b) => a.min[0] - b.min[0]);
      const leftmost5 = meshes.slice(0, 8);

      return {
        fbxGroupPos: [fbxGroup.position.x, fbxGroup.position.y, fbxGroup.position.z],
        fbxGroupScale: [fbxGroup.scale.x, fbxGroup.scale.y, fbxGroup.scale.z],
        worldBoxMin: [Number(worldBox.min.x.toFixed(3)), Number(worldBox.min.y.toFixed(3)), Number(worldBox.min.z.toFixed(3))],
        worldBoxMax: [Number(worldBox.max.x.toFixed(3)), Number(worldBox.max.y.toFixed(3)), Number(worldBox.max.z.toFixed(3))],
        lowest5,
        rightmost5,
        leftmost5
      };
    })()
  `);

  console.log("Staircase exact analysis:\n", JSON.stringify(report, null, 2));

  chrome.kill();
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});

