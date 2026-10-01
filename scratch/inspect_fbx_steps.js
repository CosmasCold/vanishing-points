const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9315', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9315/json', r => {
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

  // Enter Keeper House
  await evalInPage(`window.__stElmoCameraControls.teleport(0.985, 2.26, 4.00, 0, 0);`);
  await sleep(600);
  await evalInPage(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));`);
  await sleep(2000);

  const stepsReport = await evalInPage(`
    (() => {
      const interior = window.__stElmoScene.getObjectByName('st-elmo-keeper-house-interior');
      const staircase = interior.getObjectByName('keeper-house-grand-staircase');
      
      // Collect all meshes in the FBX model
      const meshes = [];
      staircase.traverse(n => {
        if (n.isMesh && !n.name.startsWith('stair-step-floor')) {
          meshes.push(n);
        }
      });

      // Sample vertices in the FBX root coordinate space (before scaling/position)
      // To get points in FBX root space, we can invert the fbx instance group transform
      // Or compute bounding box of each mesh
      const meshBounds = meshes.map(m => {
        m.geometry.computeBoundingBox();
        const b = m.geometry.boundingBox;
        // Transform local box to fbx root space
        const min = b.min.clone().applyMatrix4(m.matrix);
        const max = b.max.clone().applyMatrix4(m.matrix);
        return {
          name: m.name,
          material: m.material?.name || (Array.isArray(m.material) ? m.material.map(x=>x.name) : 'mat'),
          boxMin: [min.x, min.y, min.z],
          boxMax: [max.x, max.y, max.z],
        };
      });

      // Find overall raw bounds across all meshes in fbx root space
      let minX = Infinity, maxX = -Infinity;
      let minY = Infinity, maxY = -Infinity;
      let minZ = Infinity, maxZ = -Infinity;

      const allVertices = [];
      meshes.forEach(m => {
        const pos = m.geometry.attributes.position;
        const p = m.position.clone();
        for (let i = 0; i < pos.count; i++) {
          p.fromBufferAttribute(pos, i);
          p.applyMatrix4(m.matrix);
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
          if (p.z < minZ) minZ = p.z;
          if (p.z > maxZ) maxZ = p.z;
          allVertices.push([p.x, p.y, p.z]);
        }
      });

      // Find tread surfaces: filter vertices that are near the horizontal tread steps
      // Find Y levels where many vertices have near-identical Y (treads)
      const yHist = {};
      allVertices.forEach(v => {
        const yKey = (Math.round(v[1] / 5) * 5).toFixed(0);
        yHist[yKey] = (yHist[yKey] || 0) + 1;
      });

      // Sort y levels with high vertex counts
      const majorYLevels = Object.entries(yHist)
        .filter(([y, count]) => count > 50)
        .map(([y, count]) => ({ y: Number(y), count }))
        .sort((a, b) => a.y - b.y);

      return {
        totalMeshes: meshes.length,
        meshNames: meshes.map(m => m.name),
        rawBounds: { minX, maxX, minY, maxY, minZ, maxZ },
        rawSize: { x: maxX - minX, y: maxY - minY, z: maxZ - minZ },
        majorYLevels
      };
    })()
  `);

  console.log("Detailed FBX Steps Report:", JSON.stringify(stepsReport, null, 2));

  chrome.kill();
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});

