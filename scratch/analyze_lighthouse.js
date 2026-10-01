const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function test() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9538', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'http://localhost:3000'
  ], { stdio: 'ignore' });
  await sleep(2000);
  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9538/json', r => {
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

  const analysis = await sendCDP('Runtime.evaluate', { expression: `(() => {
    const THREE = window.THREE || window.__stElmoScene.children[0].constructor.prototype.constructor;
    const lh = window.__stElmoScene.getObjectByName('st-elmo-lighthouse');
    const door = window.__stElmoScene.getObjectByName('lighthouse-exterior-door');
    
    // Check door mesh and position
    let doorInfo = null;
    if (door) {
      const v = new THREE.Vector3();
      door.getWorldPosition(v);
      const box = new THREE.Box3().setFromObject(door);
      doorInfo = {
        name: door.name,
        worldPos: [v.x, v.y, v.z],
        box: { min: [box.min.x, box.min.y, box.min.z], max: [box.max.x, box.max.y, box.max.z] },
        childrenCount: door.children.length,
        userData: door.userData
      };
    }

    // Check all meshes in lighthouse and find the door opening
    const meshBounds = [];
    lh.traverse(c => {
      if (c.isMesh) {
        const box = new THREE.Box3().setFromObject(c);
        meshBounds.push({
          name: c.name,
          min: [box.min.x.toFixed(2), box.min.y.toFixed(2), box.min.z.toFixed(2)],
          max: [box.max.x.toFixed(2), box.max.y.toFixed(2), box.max.z.toFixed(2)]
        });
      }
    });

    // Check collider cylinder
    const collider = window.__stElmoScene.getObjectByName('st-elmo-lighthouse-exterior-collider');
    let colliderInfo = null;
    if (collider) {
      const v = new THREE.Vector3();
      collider.getWorldPosition(v);
      colliderInfo = {
        worldPos: [v.x, v.y, v.z],
        userData: collider.userData
      };
    }

    return { doorInfo, meshBounds, colliderInfo };
  })()`, returnByValue: true });

  console.log('Lighthouse analysis:', JSON.stringify(analysis.result?.value, null, 2));

  // Now test raycasting from camera directly in the scene!
  const raycastTest = await sendCDP('Runtime.evaluate', { expression: `(() => {
    const THREE = window.THREE || window.__stElmoScene.children[0].constructor.prototype.constructor;
    const cam = window.__stElmoCamera;
    const scene = window.__stElmoScene;
    const raycaster = new THREE.Raycaster();
    const door = scene.getObjectByName('lighthouse-exterior-door');

    // Test positions around the lighthouse
    const results = [];
    const testAngles = [
      { name: 'South', pos: [13.1564, 2.30, 16.0], target: [13.1564, 1.5, 13.45] },
      { name: 'South Close', pos: [13.1564, 2.30, 14.5], target: [13.1564, 1.5, 13.45] },
      { name: 'North', pos: [13.1564, 2.30, 6.0], target: [13.1564, 1.5, 9.99] },
      { name: 'East', pos: [19.0, 2.30, 9.99], target: [13.1564, 1.5, 9.99] },
      { name: 'West', pos: [7.0, 2.30, 9.99], target: [13.1564, 1.5, 9.99] },
    ];

    testAngles.forEach(t => {
      const origin = new THREE.Vector3(...t.pos);
      const target = new THREE.Vector3(...t.target);
      const dir = new THREE.Vector3().subVectors(target, origin).normalize();
      raycaster.set(origin, dir);
      const hits = raycaster.intersectObjects([door], true);
      results.push({
        name: t.name,
        hitCount: hits.length,
        dist: hits[0]?.distance,
        point: hits[0]?.point ? [hits[0].point.x.toFixed(2), hits[0].point.y.toFixed(2), hits[0].point.z.toFixed(2)] : null
      });
    });

    return results;
  })()`, returnByValue: true });

  console.log('Raycast test results:', JSON.stringify(raycastTest.result?.value, null, 2));

  ws.close();
  chrome.kill();
  process.exit(0);
}
test();

