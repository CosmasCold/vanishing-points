const http = require('http');

http.get('http://127.0.0.1:9524/json', r => {
  let d = ''; r.on('data', c => d += c);
  r.on('end', () => {
    const wsUrl = JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl;
    if (!wsUrl) { console.error('No ws url'); process.exit(1); }
    const ws = new WebSocket(wsUrl);
    ws.onopen = () => {
      // Raycast from camera at [0.725, 8.50, -3.30] looking towards [2.20, 8.50, -3.30]
      const code = `
        (() => {
          const raycaster = new THREE.Raycaster();
          const origin = new THREE.Vector3(0.725, 8.50, -3.30);
          const dir = new THREE.Vector3(1, 0, 0).normalize();
          raycaster.set(origin, dir);
          raycaster.far = 10;
          const hits = raycaster.intersectObjects(window.__stElmoScene.children, true);
          return hits.map(h => ({
            name: h.object.name,
            parentName: h.object.parent ? h.object.parent.name : null,
            point: [h.point.x.toFixed(2), h.point.y.toFixed(2), h.point.z.toFixed(2)],
            distance: h.distance.toFixed(2),
            color: h.object.material && h.object.material.color ? h.object.material.color.getHexString() : null,
            box: (() => {
              const b = new THREE.Box3().setFromObject(h.object);
              return { min: [b.min.x.toFixed(2), b.min.y.toFixed(2), b.min.z.toFixed(2)], max: [b.max.x.toFixed(2), b.max.y.toFixed(2), b.max.z.toFixed(2)] };
            })()
          }));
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
      console.log('Raycast Hits:', JSON.stringify(res.result?.result?.value, null, 2));
      process.exit(0);
    };
  });
});

