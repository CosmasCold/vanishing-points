const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9524', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9524/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
  }

  if (!wsUrl) {
    console.error("Failed to connect to Chrome remote debugging port.");
    try { chrome.kill(); } catch(e) {}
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

  // Enter Archive & travel to St. Elmo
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

  // Ascend to attic
  await evalInPage(`window.dispatchEvent(new CustomEvent('st-elmo:test-interact', { detail: 'attic-ladder-ascend' }));`);
  await sleep(1500);

  // Raycast helper
  await evalInPage(`
    window.raycastInspect = (screenXNorm, screenYNorm) => {
      const camera = window.__stElmoCamera;
      const scene = window.__stElmoScene;
      const THREE = window.THREE || (camera && camera.constructor.name === 'PerspectiveCamera' ? camera.parent ? Object.getPrototypeOf(camera.parent).constructor : null : null);
      // Create ray from camera
      const raycaster = new (camera.matrixWorld.constructor.name === 'Matrix4' ? camera.__proto__.constructor : Object.getPrototypeOf(camera).constructor)();
      // Alternatively use Three directly
    };
  `);

  console.log("Inspecting Workshop doorway view...");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.725, 8.50, -3.30, -1.5708, 0.0);`);
  await sleep(500);

  const workshopHits = await evalInPage(`(() => {
    const camera = window.__stElmoCamera;
    const scene = window.__stElmoScene;
    // Check all meshes intersecting a box in front of the camera:
    // Camera is at [0.725, 8.50, -3.30], looking East (+X).
    // Door is at X = 2.20, Z in [-3.85, -2.70].
    // Let's find all meshes whose bounding box overlaps X in [1.5, 4.5], Y in [7.0, 10.0], Z in [-4.0, -2.5]
    const hits = [];
    scene.traverse(obj => {
      if (obj.isMesh && obj.visible) {
        if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
        const b = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld);
        if (b.max.x >= 2.0 && b.min.x <= 4.0 && b.max.z >= -4.0 && b.min.z <= -2.5 && b.max.y >= 7.0 && b.min.y <= 10.0) {
          hits.push({
            name: obj.name || obj.parent?.name || 'unnamed',
            materialColor: obj.material?.color ? '#' + obj.material.color.getHexString() : null,
            min: [b.min.x.toFixed(2), b.min.y.toFixed(2), b.min.z.toFixed(2)],
            max: [b.max.x.toFixed(2), b.max.y.toFixed(2), b.max.z.toFixed(2)],
            pos: [obj.position.x.toFixed(2), obj.position.y.toFixed(2), obj.position.z.toFixed(2)],
            rot: [obj.rotation.x.toFixed(2), obj.rotation.y.toFixed(2), obj.rotation.z.toFixed(2)]
          });
        }
      }
    });
    return hits;
  })()`);

  console.log("Workshop Doorway meshes:\n", JSON.stringify(workshopHits, null, 2));

  console.log("\nInspecting Belvedere -> Painting Studio portal view...");
  await evalInPage(`window.__stElmoCameraControls.teleport(0.30, 8.50, 0.90, 1.5708, 0.0);`);
  await sleep(500);

  const studioHits = await evalInPage(`(() => {
    const scene = window.__stElmoScene;
    // Camera at [0.30, 8.50, 0.90], looking West (-X).
    // Doorway at X = -0.75, Z in [0.25, 1.55].
    // Find meshes overlapping X in [-3.5, 0.0], Y in [7.0, 10.5], Z in [0.0, 1.8]
    const hits = [];
    scene.traverse(obj => {
      if (obj.isMesh && obj.visible) {
        if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
        const b = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld);
        if (b.max.x >= -3.5 && b.min.x <= 0.0 && b.max.z >= 0.0 && b.min.z <= 1.8 && b.max.y >= 7.0 && b.min.y <= 10.5) {
          hits.push({
            name: obj.name || obj.parent?.name || 'unnamed',
            materialColor: obj.material?.color ? '#' + obj.material.color.getHexString() : null,
            min: [b.min.x.toFixed(2), b.min.y.toFixed(2), b.min.z.toFixed(2)],
            max: [b.max.x.toFixed(2), b.max.y.toFixed(2), b.max.z.toFixed(2)],
            pos: [obj.position.x.toFixed(2), obj.position.y.toFixed(2), obj.position.z.toFixed(2)],
            rot: [obj.rotation.x.toFixed(2), obj.rotation.y.toFixed(2), obj.rotation.z.toFixed(2)]
          });
        }
      }
    });
    return hits;
  })()`);

  console.log("Belvedere/Studio Portal meshes:\n", JSON.stringify(studioHits, null, 2));

  try { ws.close(); } catch(e) {}
  try { chrome.kill(); } catch(e) {}
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

