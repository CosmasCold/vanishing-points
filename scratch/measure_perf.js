const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

async function measure() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp_perf_'));
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--remote-debugging-port=9375',
    '--user-data-dir=' + tmpDir,
    '--no-first-run',
    '--enable-webgl',
    '--window-size=1280,720',
    'http://localhost:3000'
  ]);

  try {
    await new Promise(r => setTimeout(r, 3500));
    const tabs = await new Promise((resolve, reject) => {
      http.get('http://127.0.0.1:9375/json', res => {
        let d = '';
        res.on('data', c => d += c);
        res.on('end', () => resolve(JSON.parse(d)));
      }).on('error', reject);
    });

    const pageTab = tabs.find(t => t.type === 'page' && t.url.includes('3000'));
    if (!pageTab) throw new Error("Could not find localhost:3000 tab");

    const ws = new WebSocket(pageTab.webSocketDebuggerUrl);
    await new Promise(r => ws.onopen = r);

    function send(method, params = {}) {
      return new Promise(res => {
        const id = Math.random();
        const h = (e) => {
          const m = JSON.parse(e.data);
          if (m.id === id) {
            ws.removeEventListener('message', h);
            res(m.result);
          }
        };
        ws.addEventListener('message', h);
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    await send('Runtime.enable');

    // Wait for window.__gameStore and transition to Case 01
    console.log("Waiting for app mount and gameStore...");
    for (let i = 0; i < 30; i++) {
      const ready = await send('Runtime.evaluate', {
        expression: 'Boolean(window.__gameStore)',
        returnByValue: true
      });
      if (ready.result?.value) {
        console.log("Setting phase to case-01-arrival...");
        await send('Runtime.evaluate', {
          expression: 'window.__gameStore.getState().setCase("case-01", "case-01-arrival")'
        });
        break;
      }
      await new Promise(r => setTimeout(r, 500));
    }

    // Wait for StElmo to load and sceneData to populate
    console.log("Waiting for Case 01 to load and stabilize...");
    for (let i = 0; i < 40; i++) {
      const status = await send('Runtime.evaluate', {
        expression: 'Boolean(window.__stElmoGetPerfSnapshot && window.__stElmoGetPerfSnapshot().drawCalls > 0)',
        returnByValue: true
      });
      if (status.result?.value) {
        console.log("StElmo rendered first frame!");
        break;
      }
      await new Promise(r => setTimeout(r, 500));
    }

    // Warm-up 5 seconds
    console.log("Stabilizing scene for 5s...");
    await new Promise(r => setTimeout(r, 5000));

    // Sample snapshots
    console.log("Sampling performance snapshots...");
    const samples = [];
    for (let i = 0; i < 8; i++) {
      const snap = await send('Runtime.evaluate', {
        expression: 'window.__stElmoGetPerfSnapshot ? window.__stElmoGetPerfSnapshot() : null',
        returnByValue: true
      });
      if (snap.result?.value) {
        samples.push(snap.result.value);
        console.log(`Sample ${i+1}: FPS=${snap.result.value.fps}, frameMs=${snap.result.value.frameMs.toFixed(1)}, drawCalls=${snap.result.value.drawCalls}, tris=${snap.result.value.triangles}, meshes=${snap.result.value.understoryMeshes}, instances=${snap.result.value.understoryInstances}`);
      }
      await new Promise(r => setTimeout(r, 1000));
    }

    console.log("\n--- FINAL PERF RESULT ---");
    console.log(JSON.stringify(samples[samples.length - 1], null, 2));

  } finally {
    chrome.kill();
  }
}

measure().catch(e => {
  console.error("Measurement error:", e);
  process.exit(1);
});

