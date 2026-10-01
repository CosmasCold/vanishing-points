const http = require('http');
const { spawn } = require('child_process');

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9286', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 500));
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9286/json', r => {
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

  await sendCDP('Page.enable');
  await sendCDP('Runtime.enable');
  await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
  await new Promise(r => setTimeout(r, 2500));
  await sendCDP('Runtime.evaluate', { expression: 'localStorage.clear();' });
  await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
  await new Promise(r => setTimeout(r, 3000));

  await sendCDP('Runtime.evaluate', {
    expression: `
      const btns = Array.from(document.querySelectorAll('button'));
      const b = btns.find(x => x.textContent && x.textContent.includes('ENTER THE ARCHIVE'));
      if (b) b.click();
    `
  });
  await new Promise(r => setTimeout(r, 2000));

  await sendCDP('Runtime.evaluate', {
    expression: `window.__gameStore.getState().initiateTravel("case-01", "st-elmo-lighthouse");`
  });

  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const ready = await sendCDP('Runtime.evaluate', {
      expression: `Boolean(window.__stElmoCameraControls && window.__stElmoScene)`,
      returnByValue: true
    });
    if (ready.result?.value) break;
  }

  // Enter Lighthouse Interior
  await sendCDP('Runtime.evaluate', { expression: `window.__stElmoCameraControls.teleport(13.1564, 2.68, 4.80, Math.PI, 0)` });
  await new Promise(r => setTimeout(r, 500));
  await sendCDP('Runtime.evaluate', { expression: `window.__stElmoCameraControls.triggerInteract()` });
  await new Promise(r => setTimeout(r, 2500));

  // Diagnostic overhead raycast at Step 84 (0.83, 16.157, -0.52)
  const overheadDiag = await sendCDP('Runtime.evaluate', {
    expression: `window.__stElmoCameraControls.diagnoseOverhead(0.83, 16.157, -0.52)`,
    returnByValue: true
  });

  console.log('OVERHEAD HITS AT STEP 84:', JSON.stringify(overheadDiag.result?.value, null, 2));
  chrome.kill();
  process.exit(0);
}

main();
