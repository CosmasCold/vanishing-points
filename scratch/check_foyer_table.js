const http = require('http');

async function main() {
  const wsUrl = await new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:9530/json', r => {
      let d = ''; r.on('data', c => d += c);
      r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
    }).on('error', reject);
  });
  if (!wsUrl) return console.log('no ws');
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

  const res = await sendCDP('Runtime.evaluate', {
    expression: `
      (() => {
        let found = [];
        if (window.__stElmoScene) {
          window.__stElmoScene.traverse(obj => {
            if (obj.name && (obj.name.toLowerCase().includes('table') || obj.name.toLowerCase().includes('foyer'))) {
              const wp = new window.THREE.Vector3();
              obj.getWorldPosition(wp);
              found.push({
                name: obj.name,
                type: obj.type,
                worldPos: [wp.x.toFixed(2), wp.y.toFixed(2), wp.z.toFixed(2)],
                children: obj.children.map(c => c.name || c.type)
              });
            }
          });
        }
        return found;
      })()
    `,
    returnByValue: true
  });
  console.log('Scene search:', JSON.stringify(res.result.value, null, 2));

  // Check any console errors
  const errors = await sendCDP('Runtime.evaluate', {
    expression: `window.__capturedErrors || []`,
    returnByValue: true
  });
  console.log('Errors:', errors.result?.value);

  ws.close();
}
main();

