const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

async function test() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp_map_check_'));
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--remote-debugging-port=9370',
    '--user-data-dir=' + tmpDir,
    '--no-first-run',
    '--enable-webgl',
    'http://localhost:3000'
  ]);
  await new Promise(r => setTimeout(r, 3000));
  const tabs = await new Promise((resolve) => {
    http.get('http://127.0.0.1:9370/json', res => {
      let d = ''; res.on('data', c => d += c);
      res.on('end', () => resolve(JSON.parse(d)));
    });
  });
  const pageTab = tabs.find(t => t.type === 'page' && t.url.includes('3000'));
  const ws = new WebSocket(pageTab.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  function send(method, params={}) {
    return new Promise(res => {
      const id = Math.random();
      const h = (e) => {
        const m = JSON.parse(e.data);
        if (m.id === id) { ws.removeEventListener('message', h); res(m.result); }
      };
      ws.addEventListener('message', h);
      ws.send(JSON.stringify({ id, method, params }));
    });
  }
  await send('Runtime.enable');
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    if (msg.method === 'Runtime.consoleAPICalled') {
      const text = msg.params.args.map(a => a.value || JSON.stringify(a.preview) || a.description || '').join(' ');
      if (text.includes('MAP-DIAG') || text.includes('Error') || text.includes('error') || text.includes('interactable') || text.includes('archive-map')) {
        console.log('[LOG]', text);
      }
    }
  });

  // Click boot button
  for (let i = 0; i < 20; i++) {
    const btn = await send('Runtime.evaluate', { expression: 'Boolean(document.querySelector("button"))', returnByValue: true });
    if (btn.result.value) {
      console.log('Booting...');
      await send('Runtime.evaluate', { expression: 'document.querySelector("button")?.click()' });
      break;
    }
    await new Promise(r => setTimeout(r, 500));
  }

  await new Promise(r => setTimeout(r, 5000));

  const mapCheck = await send('Runtime.evaluate', {
    expression: `(() => {
      let found = [];
      if (window.__archiveScene) {
        window.__archiveScene.traverse(child => {
          if (child.isMesh && child.material) {
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            for (const m of mats) {
              if (m.map && m.map.image) {
                found.push({
                  name: child.name,
                  userData: child.userData,
                  visible: child.visible,
                  materialName: m.name,
                  mapSrc: m.map.image.src || m.map.image.currentSrc || 'canvas/data',
                  mapWidth: m.map.image.width,
                  mapHeight: m.map.image.height,
                  materialColor: m.color ? m.color.getHexString() : null,
                  materialOpacity: m.opacity,
                  materialTransparent: m.transparent,
                  position: [child.position.x, child.position.y, child.position.z]
                });
              }
            }
          }
        });
      }
      return found.filter(f => f.mapSrc.includes('larousse') || f.mapSrc.includes('map') || f.userData?.interactable === 'archive-map');
    })()`,
    returnByValue: true
  });

  console.log('Map mesh check in scene:', JSON.stringify(mapCheck.result?.value, null, 2));

  chrome.kill();
  process.exit(0);
}
test().catch(e => { console.error(e); process.exit(1); });

