const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9254', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9254/json', r => {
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

  const testFloor = await evalInPage(`
    (() => {
      const scene = window.__stElmoScene;
      const cam = window.__stElmoCamera;

      // Teleport player to porch at [0.985, 2.26, 3.65]
      window.__stElmoCameraControls.teleport(0.985, 2.26, 3.65, Math.PI, 0);

      const floorMeshes = [];
      scene.traverse(node => {
        if (node.isMesh && (node.userData.stElmoFloor || node.userData.stElmoColliderFloor)) {
          floorMeshes.push(node.name || 'unnamed');
        }
      });

      return {
        floorMeshesCount: floorMeshes.length,
        floorMeshesNames: floorMeshes.slice(0, 10),
      };
    })()
  `);
  console.log("Floor Meshes Info:", testFloor);

  // Allow camera loop to run
  await sleep(500);

  const camStateOnPorch = await evalInPage(`
    (() => {
      const cam = window.__stElmoCamera;
      const interactable = window.__stElmoCameraControls ? window.__stElmoCameraControls.getCurrentInteractable() : null;
      return {
        pos: [cam.position.x, cam.position.y, cam.position.z],
        rot: [cam.rotation.x, cam.rotation.y, cam.rotation.z],
        interactable
      };
    })()
  `);
  console.log("Cam State after teleport to porch:", camStateOnPorch);

  chrome.kill();
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});

