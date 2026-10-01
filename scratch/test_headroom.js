const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9320', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9320/json', r => {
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

  await evalInPage(`
    const btns = Array.from(document.querySelectorAll('button'));
    const b = btns.find(x => x.textContent && x.textContent.includes('ENTER THE ARCHIVE'));
    if (b) b.click();
  `);
  await sleep(2000);

  await evalInPage(`
    if (window.__gameStore) {
      window.__gameStore.getState().initiateTravel("case-01", "st-elmo-lighthouse");
    }
  `);

  for (let i = 0; i < 40; i++) {
    await sleep(1000);
    const ready = await evalInPage(`Boolean(window.__stElmoCameraControls && window.__stElmoScene)`);
    if (ready) break;
  }

  // Enter Interior
  await evalInPage(`window.__stElmoCameraControls.teleport(13.1564, 2.68, 4.80, Math.PI, 0)`);
  await sleep(500);
  await evalInPage(`window.__stElmoCameraControls.triggerInteract()`);
  await sleep(2200);

  // Test headroom and floor queries on steps 115 to 128
  const testResults = await evalInPage(`(() => {
    const results = [];
    const H_STEP = 24.60 / 129;
    const D_ALPHA_DEG = 360.0 / 14;
    const ALPHA_0_DEG = 45.0;
    const R_MID = 0.975;
    
    for (let i = 115; i <= 128; i++) {
      const yTop = (i + 1) * H_STEP;
      const alphaDeg = (ALPHA_0_DEG + i * D_ALPHA_DEG) % 360.0;
      const centerAlphaDeg = (alphaDeg + D_ALPHA_DEG / 2) % 360.0;
      const rad = centerAlphaDeg * Math.PI / 180;
      const cx = R_MID * Math.sin(rad);
      const cz = -R_MID * Math.cos(rad);
      
      // Teleport camera/player to step
      window.__stElmoCameraControls.teleport(cx, yTop + 1.80, cz, 0, 0);
      const pos = window.__stElmoCameraControls.getPosition();
      results.push({
        step: i,
        yTop: yTop.toFixed(2),
        deg: centerAlphaDeg.toFixed(1),
        pos
      });
    }
    return results;
  })()`);

  console.log('Step telemetry:', JSON.stringify(testResults, null, 2));

  ws.close();
  chrome.kill();
}

main();

