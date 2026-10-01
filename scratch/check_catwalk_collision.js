const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9322', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9322/json', r => {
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
    if (res.exceptionDetails) console.error('Eval error:', JSON.stringify(res.exceptionDetails));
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

  // Teleport into Lighthouse Interior
  await evalInPage(`window.__stElmoCameraControls.teleport(13.1564, 2.68, 4.80, Math.PI, 0)`);
  await sleep(500);
  await evalInPage(`window.__stElmoCameraControls.triggerInteract()`);
  await sleep(2200);

  // Inspect colliders at Y > 23.0m
  const report = await evalInPage(`(() => {
    const scene = window.__stElmoScene;
    const colliders = [];
    const floors = [];
    scene.traverse((node) => {
      if (!node.isMesh) return;
      const el = node.matrixWorld.elements;
      const wy = el[13];
      if (wy > 23.0) {
        if (node.userData.stElmoCollider === true) {
          colliders.push({
            name: node.name || node.parent?.name || "unnamed",
            shape: node.userData.stElmoColliderShape,
            radius: node.userData.stElmoRadius,
            halfY: node.userData.stElmoHalfY,
            y: Number(wy).toFixed(2),
            userData: node.userData
          });
        }
        if (node.userData.stElmoFloor === true || node.userData.stElmoColliderFloor === true) {
          floors.push({
            name: node.name || node.parent?.name || "unnamed",
            y: Number(wy).toFixed(2),
            isStair: node.userData.stElmoStairStep === true
          });
        }
      }
    });

    // Test resolving movement walking outward towards railing from catwalk (from Z = 3.20 outward to 4.50)
    const p1 = window.__stElmoCameraControls.resolveMovement(0, 3.20, 0, 4.50, 24.60);
    
    // Test resolving movement walking inward towards stairwell from interior catwalk (at angle 0°: from Z = -2.20 to -1.00)
    const p2 = window.__stElmoCameraControls.resolveMovement(0, -2.20, 0, -1.00, 24.60);

    return { colliders, floorCount: floors.length, stairFloors: floors.filter(f => f.isStair).length, p1, p2 };
  })()`);

  console.log('Collider Diagnostics:', JSON.stringify(report, null, 2));

  ws.close();
  chrome.kill();
}

main();
