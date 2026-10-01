const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9280', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9280/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
  }

  if (!wsUrl) {
    console.error("Failed to connect to Chrome CDP");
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

  // In keeper house interior:
  // Inspect floor and colliders along the stair line (X = 0, Z from 1.0 to -4.0)
  const report = await evalInPage(`
    (() => {
      const results = [];
      const cam = window.__stElmoCamera;
      const scene = window.__stElmoScene;

      // Find all floor meshes
      const floorMeshes = [];
      scene.traverse(n => {
        if (n.isMesh && (n.userData.stElmoFloor || n.userData.stElmoColliderFloor)) {
          floorMeshes.push(n);
        }
      });

      // Sample floor heights along staircase line X = 0, Z from 1.0 down to -3.5 in 0.25m increments
      const raycaster = new THREE.Raycaster();
      raycaster.near = 0;
      raycaster.far = 40;

      for (let z = 1.0; z >= -3.5; z -= 0.5) {
        const rayOrigin = new THREE.Vector3(0, 32, z);
        raycaster.set(rayOrigin, new THREE.Vector3(0, -1, 0));
        const hits = raycaster.intersectObjects(floorMeshes, true);
        const hitDetails = hits.map(h => ({
          y: Number(h.point.y.toFixed(3)),
          name: h.object.name || h.object.parent?.name || 'unnamed',
          userData: h.object.userData,
          parentUserData: h.object.parent?.userData
        }));
        results.push({ z, hitCount: hits.length, hits: hitDetails });
      }

      return {
        totalFloorMeshes: floorMeshes.length,
        samples: results
      };
    })()
  `);

  console.log("Staircase floor raycast report:", JSON.stringify(report, null, 2));

  chrome.kill();
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});

