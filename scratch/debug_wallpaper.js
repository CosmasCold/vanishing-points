const http = require('http');
const { spawn } = require('child_process');

async function check() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9527', '--disable-gpu-sandbox', '--enable-webgl', 'http://localhost:3000'
  ], { stdio: 'ignore' });

  await new Promise(r => setTimeout(r, 2000));
  let wsUrl = null;
  for (let i = 0; i < 10; i++) {
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9527/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
    await new Promise(r => setTimeout(r, 500));
  }

  const ws = new WebSocket(wsUrl);
  await new Promise(r => ws.addEventListener('open', r, { once: true }));

  const send = (method, params = {}) => new Promise(res => {
    const id = Math.floor(Math.random() * 100000);
    const h = (e) => {
      const m = JSON.parse(e.data);
      if (m.id === id) { ws.removeEventListener('message', h); res(m.result); }
    };
    ws.addEventListener('message', h);
    ws.send(JSON.stringify({ id, method, params }));
  });

  await send('Runtime.enable');
  await send('Page.enable');

  ws.addEventListener('message', e => {
    const msg = JSON.parse(e.data);
    if (msg.method === 'Runtime.consoleAPICalled') {
      const text = msg.params.args.map(a => a.value || a.description).join(' ');
      if (text.includes('THREE') || text.includes('Shader') || text.includes('ERROR') || text.includes('WARN')) {
        console.log('BROWSER LOG:', text);
      }
    }
  });

  await new Promise(r => setTimeout(r, 2500));
  await send('Runtime.evaluate', {
    expression: `
      const btns = Array.from(document.querySelectorAll('button'));
      const b = btns.find(x => x.textContent && x.textContent.includes('ENTER THE ARCHIVE'));
      if (b) b.click();
    `
  });
  await new Promise(r => setTimeout(r, 1500));
  await send('Runtime.evaluate', {
    expression: `if (window.__gameStore) window.__gameStore.getState().initiateTravel('case-01', 'st-elmo-lighthouse');`
  });
  for (let i = 0; i < 25; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const ready = await send('Runtime.evaluate', { expression: `!!window.__stElmoScene && !!window.__stElmoCamera` });
    if (ready.result?.value) break;
  }
  await new Promise(r => setTimeout(r, 2000));
  await send('Runtime.evaluate', {
    expression: `window.dispatchEvent(new CustomEvent('st-elmo:test-interact', { detail: 'keeper-house-front-door' }));`
  });
  await new Promise(r => setTimeout(r, 2000));

  // Check material compilation status and shader error
  const matDebug = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const group = window.__stElmoScene.getObjectByName('parlor-wallpaper-finish');
        if (!group || !group.children[0]) return 'Group missing';
        const mesh = group.children[0];
        const mat = mesh.material;
        
        // Find program in renderer
        const renderer = window.__stElmoRenderer;
        return {
          materialName: mat.name,
          needsUpdate: mat.needsUpdate,
          version: mat.version,
          programsCount: renderer?.info?.programs?.length,
          webglError: renderer?.getContext()?.getError()
        };
      })()
    `,
    returnByValue: true
  });
  console.log('MAT DEBUG:', JSON.stringify(matDebug.result?.value, null, 2));

  // Temporarily set material color to bright red to see if plane is physically in front of wall or hidden!
  const testVisibility = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const group = window.__stElmoScene.getObjectByName('parlor-wallpaper-finish');
        if (!group) return 'no group';
        group.children.forEach(c => {
          c.material.color.set(0xff0000);
          c.material.map = null;
          c.material.needsUpdate = true;
        });
        return 'Set to red';
      })()
    `,
    returnByValue: true
  });
  console.log('TEST VISIBILITY:', testVisibility.result?.value);

  // Take a test screenshot facing south wall
  await send('Runtime.evaluate', { expression: `window.__stElmoCameraControls.teleport(-3.15, 2.25, 1.50, Math.PI, 0.0);` });
  await new Promise(r => setTimeout(r, 1000));
  const snap = await send('Page.captureScreenshot', { format: 'png' });
  const buffer = Buffer.from(snap.data, 'base64');
  require('fs').writeFileSync('C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82\\test_red_wallpaper.png', buffer);
  console.log('Saved test_red_wallpaper.png');

  chrome.kill();
  process.exit(0);
}
check();

