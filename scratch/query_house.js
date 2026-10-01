const http = require('http');

async function run() {
  let wsUrl = null;
  try {
    wsUrl = await new Promise((resolve, reject) => {
      http.get('http://127.0.0.1:9524/json', r => {
        let d = ''; r.on('data', c => d += c);
        r.on('end', () => {
          const list = JSON.parse(d);
          const page = list.find(t => t.type === 'page');
          resolve(page ? page.webSocketDebuggerUrl : null);
        });
      }).on('error', reject);
    });
  } catch (e) {
    console.error("Chrome not running on port 9524:", e.message);
    return;
  }

  if (!wsUrl) {
    console.log("No page found on port 9524");
    return;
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
  const evalInPage = async (expr) => {
    const res = await sendCDP('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    return res.result?.value;
  };

  const info = await evalInPage(`(() => {
    if (!window.__stElmoScene) return 'no scene';
    const list = [];
    window.__stElmoScene.traverse(obj => {
      if (obj.isMesh && obj.visible) {
        const n = (obj.name || '') + ' ' + ((obj.parent && obj.parent.name) || '');
        if (n.toLowerCase().includes('house') || n.toLowerCase().includes('oldhouse')) {
          obj.geometry.computeBoundingBox();
          const bbox = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld);
          list.push({ name: obj.name, min: bbox.min, max: bbox.max });
        }
      }
    });
    return list;
  })()`);

  console.log("House meshes found:", JSON.stringify(info, null, 2));
  ws.close();
}

run().catch(console.error);

