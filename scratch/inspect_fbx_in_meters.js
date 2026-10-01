const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9330', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9330/json', r => {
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
      const interior = window.__stElmoScene.getObjectByName('st-elmo-keeper-house-interior');
      const staircase = interior.getObjectByName('keeper-house-grand-staircase');
      
      // Find the primitive object group
      let fbxGroup = null;
      staircase.traverse(n => {
        if (!fbxGroup && n.type === 'Group' && n.name === '' && n.children.length > 0 && n.children[0].isMesh) {
          fbxGroup = n;
        }
      });

      if (!fbxGroup) {
        // Find whichever group contains the meshes
        staircase.traverse(n => {
          if (!fbxGroup && n.isMesh && !n.name.startsWith('stair-step-floor')) {
            fbxGroup = n.parent;
          }
        });
      }

      // Collect all mesh vertices transformed by each mesh's local transform
      const rawPoints = [];
      staircase.traverse(n => {
        if (n.isMesh && !n.name.startsWith('stair-step-floor')) {
          const geo = n.geometry;
          const pos = geo.attributes.position;
          const p = n.position.clone();
          for (let i = 0; i < pos.count; i += 5) {
            p.fromBufferAttribute(pos, i).applyMatrix4(n.matrix);
            // Convert to meters
            rawPoints.push([p.x * 0.001, p.y * 0.001, p.z * 0.001]);
          }
        }
      });

      // Find bounding box in meters
      let minX = Infinity, maxX = -Infinity;
      let minY = Infinity, maxY = -Infinity;
      let minZ = Infinity, maxZ = -Infinity;
      rawPoints.forEach(p => {
        if (p[0] < minX) minX = p[0];
        if (p[0] > maxX) maxX = p[0];
        if (p[1] < minY) minY = p[1];
        if (p[1] > maxY) maxY = p[1];
        if (p[2] < minZ) minZ = p[2];
        if (p[2] > maxZ) maxZ = p[2];
      });

      // Group horizontal surfaces into Z/Y pairs
      // For each Z slice (every 10cm from minZ to maxZ), find min and max Y
      const zSlices = {};
      rawPoints.forEach(p => {
        const zKey = (Math.round(p[2] * 10) / 10).toFixed(2);
        if (!zSlices[zKey]) zSlices[zKey] = { minY: Infinity, maxY: -Infinity, points: 0 };
        zSlices[zKey].points++;
        if (p[1] < zSlices[zKey].minY) zSlices[zKey].minY = p[1];
        if (p[1] > zSlices[zKey].maxY) zSlices[zKey].maxY = p[1];
      });

      return {
        boundsMeters: { minX, maxX, minY, maxY, minZ, maxZ },
        sizeMeters: { x: maxX - minX, y: maxY - minY, z: maxZ - minZ },
        zSlices
      };
    })()
  `);

  console.log("Stairs FBX (Meters):", JSON.stringify(report, null, 2));

  chrome.kill();
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});

