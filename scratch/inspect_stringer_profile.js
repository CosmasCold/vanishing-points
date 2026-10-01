const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9355', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9355/json', r => {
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

  const stringerData = await evalInPage(`
    (() => {
      const interior = window.__stElmoScene.getObjectByName('st-elmo-keeper-house-interior');
      const staircase = interior.getObjectByName('keeper-house-grand-staircase');
      
      const scaleX = 0.001075809;
      const scaleY = 0.001181327;
      const scaleZ = 0.001480563;
      const posX = 0.00;
      const posY = 0.60;
      const posZ = -1.63;

      const profilePoints = [];
      staircase.traverse(n => {
        if (n.isMesh && (n.name === 'Group_010' || n.name === 'Group_011' || n.name.includes('Difference#1-B'))) {
          const geo = n.geometry;
          const pos = geo.attributes.position;
          const v = new THREE.Vector3();
          for (let i = 0; i < pos.count; i += 3) {
            v.fromBufferAttribute(pos, i).applyMatrix4(n.matrix);
            // In untransformed FBX, local coords are:
            // x, y, z in mm
            // transformed:
            const wx = v.x * scaleX + posX;
            const wy = v.y * scaleY + posY;
            const wz = v.z * scaleZ + posZ;
            if (wx > 0.60) { // right side stringer
              profilePoints.push({ x: Number(wx.toFixed(3)), y: Number(wy.toFixed(3)), z: Number(wz.toFixed(3)) });
            }
          }
        }
      });

      // Sample bottom profile along Z from 0.80 down to -2.60
      const zBuckets = {};
      profilePoints.forEach(p => {
        const key = (Math.round(p.z * 10) / 10).toFixed(1);
        if (!zBuckets[key]) zBuckets[key] = { minY: Infinity, maxY: -Infinity };
        if (p.y < zBuckets[key].minY) zBuckets[key].minY = p.y;
        if (p.y > zBuckets[key].maxY) zBuckets[key].maxY = p.y;
      });

      return {
        count: profilePoints.length,
        zBuckets
      };
    })()
  `);

  console.log("Right Stringer Profile along Z:", JSON.stringify(stringerData, null, 2));

  chrome.kill();
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});

