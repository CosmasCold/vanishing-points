const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9490', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9490/json', r => {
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

  console.log("Walking up stairs with KeyW...");
  await evalInPage(`window.__stElmoCameraControls.teleport(-0.025, 2.26, 1.10, 0, 0);`);
  await sleep(500);
  await evalInPage(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true }));`);

  const climbTrajectory = [];
  for (let i = 0; i < 35; i++) {
    await sleep(100);
    const pos = await evalInPage(`({
      x: Number(window.__stElmoCamera.position.x.toFixed(3)),
      y: Number(window.__stElmoCamera.position.y.toFixed(3)),
      z: Number(window.__stElmoCamera.position.z.toFixed(3))
    })`);
    climbTrajectory.push(pos);
  }
  await evalInPage(`window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w', bubbles: true }));`);
  
  console.log("Climb start:", climbTrajectory[0]);
  console.log("Climb end:", climbTrajectory[climbTrajectory.length - 1]);

  console.log("Walking down stairs with KeyW...");
  await evalInPage(`window.__stElmoCameraControls.teleport(-0.025, 5.46, -4.20, Math.PI, 0);`);
  await sleep(500);
  await evalInPage(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true }));`);

  const descendTrajectory = [];
  for (let i = 0; i < 35; i++) {
    await sleep(100);
    const pos = await evalInPage(`({
      x: Number(window.__stElmoCamera.position.x.toFixed(3)),
      y: Number(window.__stElmoCamera.position.y.toFixed(3)),
      z: Number(window.__stElmoCamera.position.z.toFixed(3))
    })`);
    descendTrajectory.push(pos);
  }
  await evalInPage(`window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w', bubbles: true }));`);

  console.log("Descend start:", descendTrajectory[0]);
  console.log("Descend end:", descendTrajectory[descendTrajectory.length - 1]);

  chrome.kill();
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});

