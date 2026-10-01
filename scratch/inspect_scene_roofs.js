const http = require('http');

http.get('http://127.0.0.1:9524/json', r => {
  let d = ''; r.on('data', c => d += c);
  r.on('end', () => {
    const wsUrl = JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl;
    if (!wsUrl) { console.error('No ws url'); process.exit(1); }
    const ws = new WebSocket(wsUrl);
    ws.onopen = () => {
      const code = `
        (() => {
          const list = [];
          window.__stElmoScene.traverse(o => {
            if (o.isMesh && o.name && (o.name.includes('OldHouse') || o.name.includes('Roof') || o.name.includes('House') || o.name.includes('House_Mesh'))) {
              const b = new THREE.Box3().setFromObject(o);
              list.push({
                name: o.name,
                min: [+b.min.x.toFixed(2), +b.min.y.toFixed(2), +b.min.z.toFixed(2)],
                max: [+b.max.x.toFixed(2), +b.max.y.toFixed(2), +b.max.z.toFixed(2)],
              });
            }
          });
          return list;
        })()
      `;
      ws.send(JSON.stringify({
        id: 1,
        method: 'Runtime.evaluate',
        params: { expression: code, returnByValue: true }
      }));
    };
    ws.onmessage = e => {
      const res = JSON.parse(e.data);
      console.log('Result:', JSON.stringify(res.result?.result?.value, null, 2));
      process.exit(0);
    };
  });
});

