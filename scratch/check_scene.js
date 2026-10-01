const http = require('http');
const { spawn } = require('child_process');

async function check() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9526', '--disable-gpu-sandbox', '--enable-webgl', 'http://localhost:3000'
  ], { stdio: 'ignore' });

  await new Promise(r => setTimeout(r, 2000));
  let wsUrl = null;
  for (let i = 0; i < 10; i++) {
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9526/json', r => {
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

  const sceneInfo = await send('Runtime.evaluate', {
    expression: `
      (() => {
        if (!window.__stElmoScene) return 'No scene';
        const group = window.__stElmoScene.getObjectByName('parlor-wallpaper-finish');
        if (!group) return 'parlor-wallpaper-finish group NOT found in scene';
        return {
          childrenCount: group.children.length,
          children: group.children.map(c => ({
            pos: [+c.position.x.toFixed(3), +c.position.y.toFixed(3), +c.position.z.toFixed(3)],
            rot: [+c.rotation.x.toFixed(3), +c.rotation.y.toFixed(3), +c.rotation.z.toFixed(3)],
            visible: c.visible,
            mat: c.material?.type,
            hasMap: !!c.material?.map,
            mapImage: c.material?.map?.image ? { width: c.material.map.image.width, height: c.material.map.image.height } : null,
            polyOffset: c.material?.polygonOffset,
            side: c.material?.side
          }))
        };
      })()
    `,
    returnByValue: true
  });
  console.log('WALLPAPER SCENE INFO:', JSON.stringify(sceneInfo.result?.value, null, 2));

  chrome.kill();
  process.exit(0);
}
check();
