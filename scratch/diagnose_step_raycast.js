const http = require('http');

async function main() {
  const res = await new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:9284/json', r => {
      let d = ''; r.on('data', c => d += c);
      r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
    }).on('error', reject);
  });
  if (!res) { console.log('No Chrome CDP on 9284'); return; }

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

  const evalResult = await sendCDP('Runtime.evaluate', {
    expression: `
      (() => {
        const scene = window.__stElmoScene;
        const THREE = window.__THREE || (window.__stElmoCameraControls ? Object.getPrototypeOf(scene).constructor.prototype.constructor : null);
        // Collect floor meshes
        const floors = [];
        scene.traverse(node => {
          if (node.isMesh && (node.userData.stElmoFloor || node.userData.stElmoColliderFloor)) {
            floors.push(node);
          }
        });

        // Test ray at (0.52, -0.83)
        const raycaster = new (scene.constructor.prototype.constructor.Raycaster ? scene.constructor.prototype.constructor.Raycaster : scene.children[0].raycast.constructor)();
        // Just use Three Raycaster from scene
        const origin = new scene.position.constructor(0.52, 32, -0.83);
        const dir = new scene.position.constructor(0, -1, 0);
        raycaster.set(origin, dir);
        const hits = raycaster.intersectObjects(floors, true);

        return {
          totalFloors: floors.length,
          hitCount: hits.length,
          hits: hits.map(h => ({
            name: h.object.name || h.object.parent?.name,
            y: h.point.y,
            isStair: h.object.userData.stElmoStairStep,
            key: h.object.key || h.object.uuid
          }))
        };
      })()
    `,
    returnByValue: true
  });

  console.log('Raycast Diagnostic at (0.52, -0.83):', JSON.stringify(evalResult.result.value, null, 2));
  process.exit(0);
}

main();

