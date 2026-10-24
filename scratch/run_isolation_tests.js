const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

async function runIsolationSuite() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp_iso_'));
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--remote-debugging-port=9377',
    '--user-data-dir=' + tmpDir,
    '--no-first-run',
    '--enable-webgl',
    '--window-size=1280,720',
    'http://localhost:3000'
  ]);

  try {
    await new Promise(r => setTimeout(r, 4000));
    const tabs = await new Promise((resolve, reject) => {
      http.get('http://127.0.0.1:9377/json', res => {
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

    console.log("[1/7] Waiting for app boot and transition to Case 01...");
    for (let i = 0; i < 40; i++) {
      const ready = await send('Runtime.evaluate', {
        expression: 'Boolean(window.__gameStore)',
        returnByValue: true
      });
      if (ready.result?.value) {
        await send('Runtime.evaluate', {
          expression: 'window.__gameStore.getState().setCase("case-01", "case-01-arrival")'
        });
        break;
      }
      await new Promise(r => setTimeout(r, 500));
    }

    console.log("[2/7] Waiting for Case 01 render pipeline and stats collector...");
    for (let i = 0; i < 50; i++) {
      const status = await send('Runtime.evaluate', {
        expression: 'Boolean(window.__stElmoGetPerfSnapshot && window.__stElmoGetPerfSnapshot().drawCalls > 0)',
        returnByValue: true
      });
      if (status.result?.value) {
        break;
      }
      await new Promise(r => setTimeout(r, 500));
    }

    // Warm-up to let shaders compile and loading settle
    console.log("[3/7] Warming up and settling shaders for 8s...");
    await new Promise(r => setTimeout(r, 8000));

    async function sampleCondition(name, durationSec = 4) {
      console.log(`\nSampling: ${name}...`);
      const samples = [];
      for (let s = 0; s < durationSec; s++) {
        await new Promise(r => setTimeout(r, 1000));
        const res = await send('Runtime.evaluate', {
          expression: 'window.__stElmoGetPerfSnapshot ? window.__stElmoGetPerfSnapshot() : null',
          returnByValue: true
        });
        if (res.result?.value) {
          samples.push(res.result.value);
        }
      }

      // Compute averages across samples
      if (!samples.length) return null;
      const avgFps = Math.round(samples.reduce((a, b) => a + b.fps, 0) / samples.length);
      const avgFrameMs = Number((samples.reduce((a, b) => a + b.frameMs, 0) / samples.length).toFixed(2));
      const last = samples[samples.length - 1];

      const record = {
        name,
        fps: avgFps,
        frameMs: avgFrameMs,
        drawCalls: last.drawCalls,
        triangles: last.triangles,
        geometries: last.geometries,
        textures: last.textures,
        understoryMeshes: last.understoryMeshes,
        understoryInstances: last.understoryInstances
      };
      console.log(` -> FPS: ${record.fps}, FrameTime: ${record.frameMs}ms, DrawCalls: ${record.drawCalls}, Triangles: ${record.triangles.toLocaleString()}`);
      return record;
    }

    const results = [];

    // --- BASELINE ---
    const baseline = await sampleCondition("BASELINE (All systems enabled)", 5);
    results.push(baseline);

    // --- TEST 1: Understory vegetation rendering ---
    await send('Runtime.evaluate', { expression: 'window.__stElmoToggleUnderstory && window.__stElmoToggleUnderstory(true)' });
    await new Promise(r => setTimeout(r, 2500));
    const test1 = await sampleCondition("TEST 1: Understory Disabled", 4);
    results.push(test1);
    // Restore
    await send('Runtime.evaluate', { expression: 'window.__stElmoToggleUnderstory && window.__stElmoToggleUnderstory(false)' });
    await new Promise(r => setTimeout(r, 2000));

    // --- TEST 2: Tree rendering ---
    await send('Runtime.evaluate', { expression: 'window.__stElmoToggleTrees && window.__stElmoToggleTrees(true)' });
    await new Promise(r => setTimeout(r, 2500));
    const test2 = await sampleCondition("TEST 2: Trees Disabled", 4);
    results.push(test2);
    // Restore
    await send('Runtime.evaluate', { expression: 'window.__stElmoToggleTrees && window.__stElmoToggleTrees(false)' });
    await new Promise(r => setTimeout(r, 2000));

    // --- TEST 3: Shadow-map rendering ---
    await send('Runtime.evaluate', { expression: 'window.__disableShadows = true; window.dispatchEvent(new Event("st-elmo:performanceToggle"));' });
    await new Promise(r => setTimeout(r, 2500));
    const test3 = await sampleCondition("TEST 3: Shadows Disabled (Lights & Renderer)", 4);
    results.push(test3);
    // Restore
    await send('Runtime.evaluate', { expression: 'window.__disableShadows = false; window.dispatchEvent(new Event("st-elmo:performanceToggle"));' });
    await new Promise(r => setTimeout(r, 2000));

    // --- TEST 4: Post-processing ---
    await send('Runtime.evaluate', { expression: 'window.__stElmoTogglePostProcessing && window.__stElmoTogglePostProcessing(false)' });
    await new Promise(r => setTimeout(r, 2500));
    const test4 = await sampleCondition("TEST 4: Post-Processing Bypassed", 4);
    results.push(test4);
    // Restore
    await send('Runtime.evaluate', { expression: 'window.__stElmoTogglePostProcessing && window.__stElmoTogglePostProcessing(true)' });
    await new Promise(r => setTimeout(r, 2000));

    // --- TEST 5: Expensive per-frame vegetation visibility/culling updates ---
    await send('Runtime.evaluate', { expression: 'window.__disableCullingUpdates = true;' });
    await new Promise(r => setTimeout(r, 2500));
    const test5 = await sampleCondition("TEST 5: Per-Frame Culling Updates Bypassed", 4);
    results.push(test5);
    // Restore
    await send('Runtime.evaluate', { expression: 'window.__disableCullingUpdates = false;' });
    await new Promise(r => setTimeout(r, 2000));

    console.log("\n=================== FULL ISOLATION MATRIX ===================");
    console.table(results.map(r => ({
      Condition: r.name,
      FPS: r.fps,
      "Frame Time (ms)": r.frameMs,
      "Draw Calls": r.drawCalls,
      Triangles: r.triangles.toLocaleString(),
      "Delta FPS": (r.fps - baseline.fps >= 0 ? "+" : "") + (r.fps - baseline.fps),
      "Delta ms": (r.frameMs - baseline.frameMs).toFixed(2)
    })));

    fs.writeFileSync('scratch/isolation_results.json', JSON.stringify({ results, baseline }, null, 2));
    console.log("\nResults written to scratch/isolation_results.json");

  } finally {
    chrome.kill();
  }
}

runIsolationSuite().catch(e => {
  console.error("Isolation suite error:", e);
  process.exit(1);
});

