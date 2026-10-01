const http = require('http');
const { spawn } = require('child_process');

async function testFastClimb() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9299', '--disable-gpu-sandbox', '--enable-webgl', 'about:blank'
  ], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 2000));
  const res = await new Promise(r => http.get('http://127.0.0.1:9299/json', res => {
    let d = ''; res.on('data', c => d += c);
    res.on('end', () => r(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
  }));
  const ws = new WebSocket(res);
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
  await sendCDP('Page.enable');
  await sendCDP('Runtime.enable');
  await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
  await new Promise(r => setTimeout(r, 2500));
  await sendCDP('Runtime.evaluate', { expression: 'localStorage.clear();', awaitPromise: true });
  await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
  await new Promise(r => setTimeout(r, 3000));
  await sendCDP('Runtime.evaluate', { expression: `Array.from(document.querySelectorAll('button')).find(x => x.textContent.includes('ENTER THE ARCHIVE')).click();`, awaitPromise: true });
  await new Promise(r => setTimeout(r, 2000));
  await sendCDP('Runtime.evaluate', { expression: `window.__gameStore.getState().initiateTravel('case-01', 'st-elmo-lighthouse');`, awaitPromise: true });
  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const ready = await sendCDP('Runtime.evaluate', { expression: 'Boolean(window.__stElmoCameraControls && window.__stElmoScene)', returnByValue: true });
    if (ready.result.value) break;
  }
  await sendCDP('Runtime.evaluate', { expression: 'window.__stElmoCameraControls.teleport(13.1564, 2.68, 4.80, Math.PI, 0);', awaitPromise: true });
  await new Promise(r => setTimeout(r, 500));
  await sendCDP('Runtime.evaluate', { expression: 'window.__stElmoCameraControls.triggerInteract();', awaitPromise: true });
  await new Promise(r => setTimeout(r, 2200));

  console.log('Testing continuous forward motion simulation (Run speed 3.8 m/s)...');
  let currX = 1.05 * Math.sin((45 + 12.86) * Math.PI / 180);
  let currZ = -1.05 * Math.cos((45 + 12.86) * Math.PI / 180);
  let currFloor = 0.190;
  let totalSteps = 0;
  let stuckCount = 0;

  for (let s = 0; s < 93; s++) {
    const alpha1 = 45.0 + s * (360.0 / 14);
    const alpha2 = 45.0 + (s + 1) * (360.0 / 14);
    const rad1 = (alpha1 + 12.86) * Math.PI / 180;
    const rad2 = (alpha2 + 12.86) * Math.PI / 180;

    for (let sub = 1; sub <= 4; sub++) {
      const t = sub / 4;
      const rad = rad1 + (rad2 - rad1) * t;
      const targetX = 1.05 * Math.sin(rad);
      const targetZ = -1.05 * Math.cos(rad);
      const targetY = (s + t) * (4.752 / 25);

      const resolved = await sendCDP('Runtime.evaluate', {
        expression: `(() => { const r = window.__stElmoCameraControls.resolveMovement(${currX}, ${currZ}, ${targetX}, ${targetZ}, ${currFloor}); const dx = r.x - ${targetX}; const dz = r.z - ${targetZ}; return { x: r.x, z: r.z, err: Math.hypot(dx, dz) }; })()`,
        returnByValue: true
      });

      totalSteps++;
      if (resolved.result.value.err > 0.05) {
        stuckCount++;
      }
      currX = resolved.result.value.x;
      currZ = resolved.result.value.z;
      currFloor = targetY;
    }
  }

  console.log(`Continuous run simulation completed: ${totalSteps} substeps, stuck count = ${stuckCount}`);
  chrome.kill();
  process.exit(0);
}
testFastClimb();

