const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DEBUG_PORT = 9398;

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.msgId = 1;
    this.callbacks = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    if (this.ws.readyState === 0) {
      await new Promise((resolve, reject) => {
        this.ws.onopen = resolve;
        this.ws.onerror = reject;
      });
    }

    this.ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id && this.callbacks.has(msg.id)) {
        const cb = this.callbacks.get(msg.id);
        this.callbacks.delete(msg.id);
        if (msg.error) cb.reject(new Error(msg.error.message));
        else cb.resolve(msg.result);
      }
    };
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.msgId++;
      this.callbacks.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    try {
      this.ws.close();
    } catch {}
  }
}

async function runExport() {
  console.log("=== Starting Case 01 Unreal Engine Migration Export ===");
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp_export_'));
  const chrome = spawn(CHROME_PATH, [
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${tmpDir}`,
    '--no-first-run',
    '--enable-webgl',
    '--window-size=1280,720',
    'about:blank'
  ]);

  let client = null;

  try {
    console.log("Waiting for Chrome to initialize...");
    let tabs = null;
    for (let i = 0; i < 20; i++) {
      try {
        tabs = await fetchJson(`http://127.0.0.1:${DEBUG_PORT}/json`);
        if (tabs && tabs.length > 0) break;
      } catch {}
      await new Promise(r => setTimeout(r, 500));
    }

    if (!tabs) throw new Error("Chrome failed to start or open debug port");

    const pageTab = tabs.find(t => t.type === 'page');
    if (!pageTab) throw new Error("Could not find page tab: " + JSON.stringify(tabs));

    console.log(`Connecting to page tab: ${pageTab.url} ...`);
    client = new CdpClient(pageTab.webSocketDebuggerUrl);
    await client.connect();

    await client.send('Runtime.enable');
    await client.send('Page.enable');

    console.log("Navigating explicitly to http://localhost:3000 ...");
    await client.send('Page.navigate', { url: 'http://localhost:3000' });

    // 1. Wait for gameStore and switch to Case 01 arrival
    console.log("Waiting for app mount and gameStore...");
    let gameStoreReady = false;
    for (let i = 0; i < 60; i++) {
      const ready = await client.send('Runtime.evaluate', {
        expression: 'Boolean(window.__gameStore)',
        returnByValue: true
      });
      if (ready.result?.value) {
        console.log("gameStore ready! Setting phase to case-01-arrival...");
        await client.send('Runtime.evaluate', {
          expression: 'window.__gameStore.getState().setCase("case-01", "case-01-arrival")'
        });
        gameStoreReady = true;
        break;
      }
      await new Promise(r => setTimeout(r, 1000));
    }

    if (!gameStoreReady) throw new Error("Timed out waiting for window.__gameStore on http://localhost:3000");

    // 2. Wait for Scene & Exporter mount AND for Suspense to resolve
    console.log("Waiting for Case 01 environment to load, mount models, and resolve Suspense...");
    let sceneReady = false;
    for (let i = 0; i < 90; i++) {
      const status = await client.send('Runtime.evaluate', {
        expression: `Boolean(
          window.__stElmoExportUnrealMigration &&
          window.__stElmoScene &&
          window.__stElmoScene.children.some(c => c.name === "st-elmo-exterior-boundary" || c.children.length > 2)
        )`,
        returnByValue: true
      });
      if (status.result?.value) {
        console.log("StElmo scene has mounted all environment subscenes!");
        sceneReady = true;
        break;
      }
      await new Promise(r => setTimeout(r, 1000));
    }

    if (!sceneReady) throw new Error("Timed out waiting for StElmo scene models to mount");

    // 3. Wait for drawCalls > 0 (meaning WebGL has compiled shaders and rendered frames)
    console.log("Waiting for WebGL renderer to finish compiling shaders and drawing frames...");
    for (let i = 0; i < 40; i++) {
      const snap = await client.send('Runtime.evaluate', {
        expression: 'window.__stElmoGetPerfSnapshot ? window.__stElmoGetPerfSnapshot() : null',
        returnByValue: true
      });
      if (snap.result?.value && snap.result.value.drawCalls > 0) {
        console.log(`StElmo actively rendering! Draw calls: ${snap.result.value.drawCalls}, Tris: ${snap.result.value.triangles}`);
        break;
      }
      await new Promise(r => setTimeout(r, 1000));
    }

    // Warm-up to ensure all lazy assets and prototypes finish loading
    console.log("Waiting 5s for texture bindings to settle...");
    await new Promise(r => setTimeout(r, 5000));

    // 4. Trigger the Unreal Engine migration export
    console.log("Invoking window.__stElmoExportUnrealMigration()...");
    const exportResult = await client.send('Runtime.evaluate', {
      expression: 'window.__stElmoExportUnrealMigration()',
      awaitPromise: true,
      returnByValue: true
    });

    if (exportResult.exceptionDetails) {
      console.error("Export exception in browser context:", JSON.stringify(exportResult.exceptionDetails, null, 2));
      throw new Error("Export failed in browser context");
    }

    console.log("\n=== EXPORT COMPLETED SUCCESSFULLY! ===");
    const resValue = exportResult.result?.value;
    if (resValue) {
      console.log(`Timestamp: ${resValue.timestamp}`);
      console.log(`Total Scene Nodes Traversed: ${resValue.manifest.totalSceneNodes}`);
      console.log(`Static Exported Meshes: ${resValue.manifest.staticExportedNodes}`);
      console.log(`InstancedMesh Nodes: ${resValue.manifest.instancedMeshNodes}`);
      console.log(`Total Foliage Instances: ${resValue.manifest.totalFoliageInstances.toLocaleString()}`);
      console.log(`Static Triangles: ${resValue.manifest.staticTriangleCount.toLocaleString()}`);
      console.log(`Foliage Prototype Triangles: ${resValue.manifest.foliagePrototypeTriangleCount.toLocaleString()}`);
      console.log(`World Bounds Size: ${resValue.manifest.worldBounds.size.join(' x ')} meters`);
      console.log("\nFiles Written to migration-export/case01/:");
      resValue.filesWritten.forEach(f => {
        console.log(`- ${f.filename}: ${f.sizeFormatted} (${f.description})`);
      });
    }

  } finally {
    if (client) client.close();
    chrome.kill();
  }
}

runExport().catch(e => {
  console.error("Migration export error:", e);
  process.exit(1);
});
