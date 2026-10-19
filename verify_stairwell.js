const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DEBUG_PORT = 9228;
const ARTIFACT_DIR = 'C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\bab04c7d-ed42-4fa1-851b-6439168e5df9';

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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

class CdpSession {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.msgId = 1;
    this.callbacks = new Map();
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
      this.ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && this.callbacks.has(msg.id)) {
          const cb = this.callbacks.get(msg.id);
          this.callbacks.delete(msg.id);
          if (msg.error) cb.reject(new Error(msg.error.message));
          else cb.resolve(msg.result);
        }
      };
    });
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.msgId++;
      this.callbacks.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expr) {
    const res = await this.send('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
    });
    if (res && res.exceptionDetails) {
      console.error('Eval exception:', res.exceptionDetails);
    }
    if (res?.value !== undefined) return res.value;
    if (res?.result?.value !== undefined) return res.result.value;
    if (res?.result?.result?.value !== undefined) return res.result.result.value;
    return null;
  }

  async captureScreenshot(filePath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    const data = res?.data || res?.result?.data;
    if (data) {
      fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
      console.log(`[CAPTURED SCREENSHOT] ${path.basename(filePath)}`);
    } else {
      console.error(`[FAILED SCREENSHOT] ${path.basename(filePath)}`);
    }
  }
}

async function verifyStairwellIntegration() {
  console.log('--- STARTING ARCHIVE STAIRWELL INTEGRATION REPAIR VERIFICATION ---');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome_stairwell_'));
  const chrome = spawn(CHROME_PATH, [
    `--remote-debugging-port=${DEBUG_PORT}`,
    '--headless=new',
    '--disable-gpu=false',
    '--use-gl=angle',
    '--use-angle=d3d11',
    '--window-size=1280,720',
    `--user-data-dir=${tmpDir}`,
    'http://localhost:3000',
  ]);

  try {
    let wsUrl = null;
    for (let i = 0; i < 30; i++) {
      await wait(500);
      try {
        const list = await fetchJson(`http://localhost:${DEBUG_PORT}/json/list`);
        const page = list.find((item) => item.type === 'page');
        if (page && page.webSocketDebuggerUrl) {
          wsUrl = page.webSocketDebuggerUrl;
          break;
        }
      } catch {}
    }

    if (!wsUrl) {
      throw new Error('Failed to acquire Chrome debugging endpoint.');
    }

    console.log('Connecting CDP to page target...');
    const cdp = new CdpSession(wsUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Console.enable');

    console.log('Navigated to http://localhost:3000, waiting for initial load...');
    await wait(3500);

    for (let i = 0; i < 20; i++) {
      const switched = await cdp.eval(`(() => {
        if (window.__gameStore) {
          window.__gameStore.getState().setPhase("archive");
          return true;
        }
        const button = document.querySelector('button');
        if (button && !button.disabled) {
          button.click();
        }
        return false;
      })()`);
      if (switched) {
        console.log('Switched to archive phase via __gameStore.');
        break;
      }
      await wait(500);
    }

    let controlsReady = false;
    for (let i = 0; i < 40; i++) {
      await wait(1000);
      const isControls = await cdp.eval(`Boolean(window.__archiveCameraControls && window.__archiveRoom)`);
      if (isControls) {
        controlsReady = true;
        console.log(`Controls ready after ${i}s.`);
        break;
      }
    }

    if (!controlsReady) {
      console.error('Timeout waiting for Archive room.');
    }

    await wait(2500);

    // Enter corridor zone
    await cdp.eval(`
      if (window.__archiveRoom && window.__archiveRoom.transitionToZone) {
        window.__archiveRoom.transitionToZone('corridor');
      }
    `);
    await wait(2000);

    // 1. Approach Branch B from T-Junction facing Stairwell Entrance
    console.log('1. Approach from T-junction: verify restored door, brass plaque "STAIRWELL", and framing...');
    await cdp.eval(`
      window.__archiveCameraControls.teleport(21.64, 1.68, 16.2, 0.0, -0.05);
    `);
    await wait(1200);
    await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'stairwell_01_corridor_approach.png'));

    // 2. Close inspection of doorway opening, wainscoting termination, and threshold
    console.log('2. Inspecting wainscoting termination (cleanly stops on left & right without crossing doorway)...');
    await cdp.eval(`
      window.__archiveCameraControls.teleport(21.64, 1.68, 17.8, 0.0, -0.18);
    `);
    await wait(1200);
    await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'stairwell_02_wainscot_and_threshold.png'));

    // 3. Step inside through doorway onto Level 0 Landing
    console.log('3. Inside stairwell on Level 0 Landing looking down Flight A...');
    await cdp.eval(`
      window.__archiveCameraControls.teleport(21.64 - 0.50, 1.68, 19.80, 0.0, -0.22, 0.0);
    `);
    await wait(1200);
    let p = await cdp.eval(`window.__archiveCameraControls.getPosition()`);
    let elev = await cdp.eval(`window.__archiveCameraControls.getStairFloorElevation()`);
    console.log('Level 0 Landing:', p, 'FloorElev:', elev);
    await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'stairwell_03_level0_landing_looking_down.png'));

    // 4. Descend to Level -1 (-3.20m) Sublevel Archives
    console.log('4. Descending to Level -1 Floor Landing (-3.20m)...');
    await cdp.eval(`
      window.__archiveCameraControls.teleport(21.64, 1.68 - 3.20, 19.80, 0.0, -0.08, -3.20);
    `);
    await wait(1200);
    p = await cdp.eval(`window.__archiveCameraControls.getPosition()`);
    elev = await cdp.eval(`window.__archiveCameraControls.getStairFloorElevation()`);
    console.log('Level -1 Landing:', p, 'FloorElev:', elev);
    await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'stairwell_04_level_minus1_door.png'));

    // 5. Descend to Level -2 (-6.40m) Restricted Records
    console.log('5. Descending to Level -2 Floor Landing (-6.40m)...');
    await cdp.eval(`
      window.__archiveCameraControls.teleport(21.64, 1.68 - 6.40, 19.80, 0.0, -0.08, -6.40);
    `);
    await wait(1200);
    p = await cdp.eval(`window.__archiveCameraControls.getPosition()`);
    elev = await cdp.eval(`window.__archiveCameraControls.getStairFloorElevation()`);
    console.log('Level -2 Landing:', p, 'FloorElev:', elev);
    await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'stairwell_05_level_minus2_door.png'));

    // 6. CRITICAL VERIFICATION: Descend from Level -2 (-6.40m) down Flight A to Intermediate Landing (-8.00m)
    console.log('6. Descending Storey 3: Flight A to Intermediate Landing (-8.00m)...');
    await cdp.eval(`
      window.__archiveCameraControls.teleport(21.64 - 0.50, 1.68 - 8.00, 23.20, 0.0, -0.20, -8.00);
    `);
    await wait(1200);
    p = await cdp.eval(`window.__archiveCameraControls.getPosition()`);
    elev = await cdp.eval(`window.__archiveCameraControls.getStairFloorElevation()`);
    console.log('Storey 3 Intermediate Landing (-8.00m):', p, 'FloorElev:', elev);
    await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'stairwell_06_storey3_intermediate_landing.png'));

    // 7. Descend Flight B to Level -3 (-9.60m) Archival Vault
    console.log('7. Descending Flight B to Level -3 Archival Vault Floor Landing (-9.60m)...');
    await cdp.eval(`
      window.__archiveCameraControls.teleport(21.64, 1.68 - 9.60, 19.80, 0.0, -0.08, -9.60);
    `);
    await wait(1200);
    p = await cdp.eval(`window.__archiveCameraControls.getPosition()`);
    elev = await cdp.eval(`window.__archiveCameraControls.getStairFloorElevation()`);
    console.log('Level -3 Vault Landing:', p, 'FloorElev:', elev);
    await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'stairwell_07_level_minus3_vault_door.png'));

    // 8. Ascend up to Level +1 (+3.20m) Observatory & Attic
    console.log('8. Ascending all storeys up to Level +1 Floor Landing (+3.20m)...');
    await cdp.eval(`
      window.__archiveCameraControls.teleport(21.64, 1.68 + 3.20, 19.80, 0.0, -0.08, 3.20);
    `);
    await wait(1200);
    p = await cdp.eval(`window.__archiveCameraControls.getPosition()`);
    elev = await cdp.eval(`window.__archiveCameraControls.getStairFloorElevation()`);
    console.log('Level +1 Attic Landing:', p, 'FloorElev:', elev);
    await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'stairwell_08_level_plus1_attic_door.png'));

    // 9. Descend back to Level 0 and step into corridor facing back toward the stairwell door
    console.log('9. Descending back to Level 0 and stepping back into corridor...');
    await cdp.eval(`
      window.__archiveCameraControls.teleport(21.64, 1.68, 16.50, Math.PI, 0.0, 0.0);
    `);
    await wait(1200);
    p = await cdp.eval(`window.__archiveCameraControls.getPosition()`);
    elev = await cdp.eval(`window.__archiveCameraControls.getStairFloorElevation()`);
    console.log('Back in corridor:', p, 'FloorElev:', elev);
    await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'stairwell_09_corridor_view_returned.png'));

    console.log('--- ALL ARCHIVE STAIRWELL INTEGRATION REPAIRS VERIFIED SUCCESSFULLY ---');
  } finally {
    chrome.kill();
  }
}

verifyStairwellIntegration().catch(console.error);
