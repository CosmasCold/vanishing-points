const http = require('http');

http.get('http://127.0.0.1:9524/json', r => {
  let d = ''; r.on('data', c => d += c);
  r.on('end', async () => {
    const wsUrl = JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl;
    if (!wsUrl) { console.error('No wsUrl'); process.exit(1); }
    const ws = new WebSocket(wsUrl);
    await new Promise(res => ws.addEventListener('open', res, { once: true }));
    function cdp(method, params={}) {
      return new Promise((res, rej) => {
        const id = Math.floor(Math.random()*1e6);
        const h = (e) => {
          const m = JSON.parse(e.data);
          if (m.id === id) { ws.removeEventListener('message', h); res(m.result); }
        };
        ws.addEventListener('message', h);
        ws.send(JSON.stringify({ id, method, params }));
      });
    }
    const evalResult = await cdp('Runtime.evaluate', {
      expression: `(() => {
        const house = window.__threeScene?.getObjectByName('st-elmo-keeper-house');
        if (!house) {
          // search by traverse
          let found = null;
          window.__threeScene?.traverse(o => {
            if (o.name && o.name.includes('house')) found = o;
          });
          if (!found) return 'No house found in scene';
        }
        const meshes = [];
        window.__threeScene.traverse(o => {
          if (o.isMesh && (o.name?.toLowerCase().includes('roof') || o.name?.toLowerCase().includes('house') || o.name?.toLowerCase().includes('wall'))) {
            const b = new THREE.Box3().setFromObject(o);
            meshes.push({
              name: o.name,
              min: [b.min.x.toFixed(2), b.min.y.toFixed(2), b.min.z.toFixed(2)],
              max: [b.max.x.toFixed(2), b.max.y.toFixed(2), b.max.z.toFixed(2)]
            });
          }
        });
        return meshes;
      })()`,
      returnByValue: true
    });
    console.log(JSON.stringify(evalResult.result.value, null, 2));
    ws.close();
    process.exit(0);
  });
});

