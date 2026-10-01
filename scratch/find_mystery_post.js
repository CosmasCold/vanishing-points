const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9390', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9390/json', r => {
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

  // Raycast into the screen at (x=0.68, y=0.5) where the post is visible on the right of the screen!
  const hitInfo = await evalInPage(`
    (() => {
      const cam = window.__stElmoCamera;
      const scene = window.__stElmoScene;
      const raycaster = new THREE.Raycaster();

      // Screen UV coordinates: center is (0, 0).
      // The post is on the right side of the screen, around NDC x = 0.65 to 0.75, y = 0.0 to 0.8
      const hitsAll = [];
      for (let ndcX = 0.60; ndcX <= 0.80; ndcX += 0.02) {
        for (let ndcY = -0.5; ndcY <= 0.8; ndcY += 0.2) {
          raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), cam);
          const hits = raycaster.intersectObjects(scene.children, true);
          hits.forEach(h => {
            if (h.object && h.object.isMesh && h.distance < 8) {
              const name = h.object.name || h.object.parent?.name || 'unnamed';
              if (!hitsAll.find(x => x.uuid === h.object.uuid)) {
                hitsAll.push({
                  uuid: h.object.uuid,
                  name: h.object.name,
                  parentName: h.object.parent?.name,
                  grandParentName: h.object.parent?.parent?.name,
                  pos: [h.object.position.x, h.object.position.y, h.object.position.z],
                  point: [h.point.x, h.point.y, h.point.z],
                  geomType: h.object.geometry?.type,
                  matColor: h.object.material?.color?.getHexString(),
                  ndcX,
                  ndcY
                });
              }
            }
          });
        }
      }
      return hitsAll;
    })()
  `);

  console.log("Hits on right side of screen:", JSON.stringify(hitInfo, null, 2));

  chrome.kill();
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});

