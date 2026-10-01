const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9280', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'http://localhost:3000'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9280/json', r => {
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
  await sleep(2500);
  await sendCDP('Runtime.evaluate', { expression: 'localStorage.clear();' });
  await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
  await sleep(3000);

  // Enter Archive
  await sendCDP('Runtime.evaluate', { expression: `Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('ENTER THE ARCHIVE'))?.click();` });
  await sleep(2000);

  // Travel to St. Elmo
  await sendCDP('Runtime.evaluate', { expression: `window.__gameStore?.getState().initiateTravel('case-01', 'st-elmo-lighthouse');` });
  for (let i = 0; i < 30; i++) {
    await sleep(1000);
    const ready = await sendCDP('Runtime.evaluate', { expression: 'Boolean(window.__stElmoScene && window.__stElmoCamera)', returnByValue: true });
    if (ready.result?.value) break;
  }
  await sleep(2000);

  const res = await sendCDP('Runtime.evaluate', { expression: `(() => {
    const scene = window.__stElmoScene;
    const lh = scene.getObjectByName('st-elmo-lighthouse');
    if (!lh) return 'NO_LH';
    
    const info = {
      position: [lh.position.x, lh.position.y, lh.position.z],
      rotation: [lh.rotation.x, lh.rotation.y, lh.rotation.z],
      children: []
    };

    lh.traverse(c => {
      if (c.isMesh) {
        const box = new THREE.Box3().setFromObject(c);
        info.children.push({
          name: c.name,
          box: {
            min: [box.min.x, box.min.y, box.min.z],
            max: [box.max.x, box.max.y, box.max.z]
          }
        });
      }
    });

    const extDoor = scene.getObjectByName('lighthouse-exterior-door');
    if (extDoor) {
      const box = new THREE.Box3().setFromObject(extDoor);
      info.extDoor = {
        position: [extDoor.position.x, extDoor.position.y, extDoor.position.z],
        box: { min: [box.min.x, box.min.y, box.min.z], max: [box.max.x, box.max.y, box.max.z] }
      };
    }

    return info;
  })()`, returnByValue: true });

  console.log('Scene Lighthouse Info:', JSON.stringify(res.result?.value, null, 2));

  ws.close();
  chrome.kill();
}

main();

