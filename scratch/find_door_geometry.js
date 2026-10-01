const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function test() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9540', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'http://localhost:3000'
  ], { stdio: 'ignore' });
  await sleep(2000);
  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9540/json', r => {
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

  // Search for the door on the lighthouse
  const doorSearch = await sendCDP('Runtime.evaluate', { expression: `(() => {
    const scene = window.__stElmoScene;
    const lh = scene.getObjectByName('st-elmo-lighthouse');
    if (!lh) return 'NO_LH';

    // Find the base mesh
    let base = null;
    lh.traverse(c => {
      if (c.isMesh && c.name.toLowerCase().includes('base')) base = c;
    });
    if (!base) return 'NO_BASE';

    // Let's find vertices with Y between 0.3 and 3.0 in WORLD SPACE
    const pos = base.geometry.attributes.position;
    const count = pos.count;
    // Base has world transform
    base.updateMatrixWorld(true);

    // Let's sample angles around the lighthouse center (13.1564, 9.9946)
    // and find the minimum and maximum radius at each angle (16 sectors)
    const sectors = Array.from({ length: 16 }, () => ({ minR: 999, maxR: -999, pts: 0 }));
    const p = new base.position.constructor(); // Vector3
    const cx = 13.1564;
    const cz = 9.9946;

    for (let i = 0; i < count; i++) {
      p.fromBufferAttribute(pos, i);
      base.localToWorld(p);
      if (p.y >= 0.5 && p.y <= 2.5) {
        const dx = p.x - cx;
        const dz = p.z - cz;
        const r = Math.hypot(dx, dz);
        let angle = Math.atan2(dx, dz); // -PI to PI
        if (angle < 0) angle += Math.PI * 2;
        const sectorIdx = Math.floor((angle / (Math.PI * 2)) * 16) % 16;
        sectors[sectorIdx].pts++;
        sectors[sectorIdx].minR = Math.min(sectors[sectorIdx].minR, r);
        sectors[sectorIdx].maxR = Math.max(sectors[sectorIdx].maxR, r);
      }
    }

    // Also look at current lighthouse-exterior-door object
    const extDoor = scene.getObjectByName('lighthouse-exterior-door');
    const doorBox = new extDoor.position.constructor();
    extDoor.getWorldPosition(doorBox);

    return {
      extDoorPos: [doorBox.x, doorBox.y, doorBox.z],
      sectors: sectors.map((s, idx) => ({
        deg: Math.round((idx / 16) * 360),
        pts: s.pts,
        minR: Number(s.minR.toFixed(2)),
        maxR: Number(s.maxR.toFixed(2))
      }))
    };
  })()`, returnByValue: true });

  console.log('Door search:', JSON.stringify(doorSearch.result?.value, null, 2));

  ws.close();
  chrome.kill();
  process.exit(0);
}
test();

