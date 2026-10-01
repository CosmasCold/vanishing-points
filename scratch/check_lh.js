const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function test() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9535', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'http://localhost:3000'
  ], { stdio: 'ignore' });
  await sleep(2000);
  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9535/json', r => {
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

  // Navigate & travel
  await sendCDP('Runtime.evaluate', { expression: 'localStorage.clear(); location.reload();' });
  await sleep(3000);
  await sendCDP('Runtime.evaluate', { expression: `Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('ENTER THE ARCHIVE'))?.click();` });
  await sleep(2000);
  await sendCDP('Runtime.evaluate', { expression: `window.__gameStore?.getState().initiateTravel('case-01', 'st-elmo-lighthouse');` });
  for (let i = 0; i < 20; i++) {
    await sleep(1000);
    const ready = await sendCDP('Runtime.evaluate', { expression: '!!window.__stElmoScene && !!window.__stElmoCamera', returnByValue: true });
    if (ready.result?.value) break;
  }
  await sleep(2000);

  // Now inspect lighthouse in scene:
  const info = await sendCDP('Runtime.evaluate', { expression: `(() => {
    try {
      const lh = window.__stElmoScene.getObjectByName('st-elmo-lighthouse');
      const door = window.__stElmoScene.getObjectByName('lighthouse-exterior-door');
      const allInteractables = [];
      window.__stElmoScene.traverse(c => {
        if (c.userData && c.userData.interactable) {
          allInteractables.push({ id: c.userData.interactable, name: c.name });
        }
      });

      const meshes = [];
      if (lh) {
        lh.traverse(c => {
          if (c.isMesh) {
            meshes.push({ name: c.name, type: c.type });
          }
        });
      }

      return {
        lhFound: !!lh,
        doorFound: !!door,
        allInteractables,
        meshes
      };
    } catch (e) {
      return { error: e.message, stack: e.stack };
    }
  })()`, returnByValue: true });

  console.log('Inspection result:', JSON.stringify(info.result?.value, null, 2));

  // Now let's test raycasting to the lighthouse door from various positions around the lighthouse
  const raycastTest = await sendCDP('Runtime.evaluate', { expression: `(() => {
    const results = [];
    // Lighthouse is at [13.1564, 9.9946]
    // Let's test a circle around lighthouse: radius 5.5, angles 0 to 2PI
    const cx = 13.1564;
    const cz = 9.9946;
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
      const px = cx + Math.sin(angle) * 5.5;
      const pz = cz + Math.cos(angle) * 5.5;
      // Look directly at center: yaw = angle + Math.PI
      const yaw = angle + Math.PI;
      window.__stElmoCameraControls.teleport(px, 2.30, pz, yaw, 0);
    }
  })()` });

  ws.close();
  chrome.kill();
  process.exit(0);
}
test();
