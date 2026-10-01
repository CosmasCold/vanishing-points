const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function test() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9536', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'http://localhost:3000'
  ], { stdio: 'ignore' });
  await sleep(2000);
  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9536/json', r => {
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

  // Test approach from various sides of the lighthouse
  const details = await sendCDP('Runtime.evaluate', { expression: `(() => {
    const door = window.__stElmoScene.getObjectByName('lighthouse-exterior-door');
    const doorBox = new THREE.Box3().setFromObject(door);
    const doorCenter = new THREE.Vector3();
    doorBox.getCenter(doorCenter);

    const collider = window.__stElmoScene.getObjectByName('st-elmo-lighthouse-exterior-collider');
    let colliderInfo = null;
    if (collider) {
      const b = new THREE.Box3().setFromObject(collider);
      colliderInfo = {
        name: collider.name,
        shape: collider.userData.stElmoColliderShape,
        radius: collider.userData.stElmoRadius,
        halfX: collider.userData.stElmoHalfX,
        pos: collider.position
      };
    }

    return {
      doorCenter: { x: doorCenter.x, y: doorCenter.y, z: doorCenter.z },
      doorBox: { min: doorBox.min, max: doorBox.max },
      colliderInfo
    };
  })()`, returnByValue: true });
  console.log('Door details:', JSON.stringify(details.result?.value, null, 2));

  // Now let's teleport player near door center and see if raycast hits
  const testHits = await sendCDP('Runtime.evaluate', { expression: `(() => {
    const results = [];
    // Door is around Z = 13.45. Let's try approaching from Z = 16 to Z = 13.5
    for (let z = 16.0; z >= 13.5; z -= 0.5) {
      window.__stElmoCameraControls.teleport(13.1564, 2.30, z, 0, 0); // Yaw = 0 faces -Z (toward Z=13.45)
      // Wait or trigger frame
      const interactable = window.__stElmoCameraControls.getCurrentInteractable();
      const pos = window.__stElmoCameraControls.getPosition();
      results.push({ testZ: z, actualPos: pos, interactable });
    }
    return results;
  })()`, returnByValue: true });
  console.log('Approach from South (Z=16 to 13.5):', JSON.stringify(testHits.result?.value, null, 2));

  // Also test approach from North (Z = 5 to 8 looking South yaw = PI)
  const testNorth = await sendCDP('Runtime.evaluate', { expression: `(() => {
    const results = [];
    for (let z = 5.0; z <= 8.5; z += 0.5) {
      window.__stElmoCameraControls.teleport(13.1564, 2.30, z, Math.PI, 0); // Yaw = PI faces +Z
      const interactable = window.__stElmoCameraControls.getCurrentInteractable();
      const pos = window.__stElmoCameraControls.getPosition();
      results.push({ testZ: z, actualPos: pos, interactable });
    }
    return results;
  })()`, returnByValue: true });
  console.log('Approach from North (Z=5 to 8.5):', JSON.stringify(testNorth.result?.value, null, 2));

  ws.close();
  chrome.kill();
  process.exit(0);
}
test();

