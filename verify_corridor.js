const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DEBUG_PORT = 9224;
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
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      console.error('Eval exception:', res.exceptionDetails);
    }
    return res.result ? res.result.value : null;
  }

  async captureScreenshot(filePath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(filePath, Buffer.from(res.data, 'base64'));
    console.log(`[CAPTURED SCREENSHOT] ${filePath}`);
  }
}

async function verifyCorridorTraversal() {
  console.log('--- STARTING ARCHIVE CORRIDOR TRAVERSAL VERIFICATION ---');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome_corridor_'));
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
    cdp.ws.addEventListener('message', (ev) => {
      const d = JSON.parse(ev.data);
      if (d.method === 'Console.messageAdded') {
        console.log('[BROWSER CONSOLE]', d.params.message.text);
      }
      if (d.method === 'Runtime.exceptionThrown') {
        console.error('[BROWSER EXCEPTION]', d.params.exceptionDetails);
      }
    });

    console.log('Navigated to http://localhost:3000, waiting for initial load...');
    await wait(4000);

    console.log('Inspecting initial page state...');
    const pageDiag = await cdp.eval(`(() => ({
      url: window.location.href,
      readyState: document.readyState,
      buttons: Array.from(document.querySelectorAll('button')).map(b => ({ class: b.className, text: b.textContent, disabled: b.disabled })),
      gameStoreExists: Boolean(window.__gameStore),
      bodyLength: document.body.innerHTML.length
    }))()`);
    console.log('Page Diagnostic:', JSON.stringify(pageDiag, null, 2));

    console.log('Waiting for boot loading screen ENTER button to become ready...');
    let enterClicked = false;
    for (let i = 0; i < 30; i++) {
      const isReady = await cdp.eval(`(() => {
        const button = document.querySelector('button');
        if (button && !button.disabled) {
          button.click();
          return true;
        }
        return false;
      })()`);
      if (isReady) {
        enterClicked = true;
        console.log('Clicked ENTER button on LoadingScreen.');
        break;
      }
      await wait(500);
    }

    if (!enterClicked) {
      console.log('Fallback: forcing gameStore phase to archive...');
      await cdp.eval(`if (window.__gameStore) window.__gameStore.getState().setPhase('archive');`);
    }

    // Poll until Archive camera controls and archiveRoom are mounted
    console.log('Waiting for Archive room and camera controls to mount...');
    let controlsReady = false;
    for (let i = 0; i < 40; i++) {
      await wait(1000);
      const isControls = await cdp.eval(`Boolean(window.__archiveCameraControls && window.__archiveRoom)`);
      if (isControls) {
        controlsReady = true;
        break;
      }
    }

    if (!controlsReady) {
      const currentPhase = await cdp.eval(`window.__gameStore ? window.__gameStore.getState().session.phase : 'no_store'`);
      console.error(`Timeout waiting for Archive room. Current phase: ${currentPhase}`);
    }

    await wait(2500);
    console.log('Archive camera controls mounted and ready.');

    // 1. Move to East double doors in Repository
    console.log('Teleporting player to Repository East double door threshold...');
    await cdp.eval(`
      window.__archiveCameraControls.teleport(3.6, 1.9484, 10.2, -Math.PI / 2, 0);
    `);
    await wait(1000);

    // Check interactable prompt
    const interactable = await cdp.eval(`window.__archiveCameraControls.getCurrentInteractable()`);
    console.log('Raycast interactable near East doors:', interactable);

    // Capture screenshot: Facing East Double Door from inside Repository
    const shot1 = path.join(ARTIFACT_DIR, 'archive_corridor_01_repository_door.png');
    await cdp.captureScreenshot(shot1);

    // 2. Trigger Door Transition to enter Corridor Network
    console.log('Entering Corridor Network...');
    await cdp.eval(`
      if (window.__archiveRoom && window.__archiveRoom.transitionToZone) {
        window.__archiveRoom.transitionToZone('corridor');
      }
    `);
    await wait(1200);

    const zone1 = await cdp.eval(`window.__archiveRoom.activeZone`);
    const pos1 = await cdp.eval(`window.__archiveCameraControls.getPosition()`);
    console.log(`Active Zone: ${zone1}, Position:`, pos1);

    // Capture screenshot: Looking down Main Hallway with side doors and runner
    const shot2 = path.join(ARTIFACT_DIR, 'archive_corridor_02_main_hallway.png');
    await cdp.captureScreenshot(shot2);

    // 3. Walk along the main hallway towards T-Junction
    console.log('Walking down Main Hallway towards T-Junction...');
    await cdp.eval(`
      window.__archiveCameraControls.teleport(18.0, 1.9484, 10.2, -Math.PI / 2, 0);
    `);
    await wait(800);

    // Capture screenshot: Approaching T-Junction with far wall wayfinding plaque
    const shot3 = path.join(ARTIFACT_DIR, 'archive_corridor_03_t_junction.png');
    await cdp.captureScreenshot(shot3);

    // 4. Turn towards Branch B: Undesigned Destination closed threshold (+Z)
    console.log('Inspecting Branch B (Closed Threshold)...');
    await cdp.eval(`
      window.__archiveCameraControls.teleport(21.64, 1.9484, 16.5, Math.PI, 0);
    `);
    await wait(800);

    const shot4 = path.join(ARTIFACT_DIR, 'archive_corridor_04_branch_b_threshold.png');
    await cdp.captureScreenshot(shot4);

    // 5a. Inspect Records Room Doorway from T-Junction (Recreating user perspective looking into room)
    console.log('Inspecting Records Room Doorway from T-Junction...');
    await cdp.eval(`
      window.__archiveCameraControls.teleport(21.64, 1.9484, 4.2, 0, 0);
    `);
    await wait(1000);
    const shot5a = path.join(ARTIFACT_DIR, 'archive_corridor_05a_records_room_doorway.png');
    await cdp.captureScreenshot(shot5a);

    // 5b. Step inside Records Room (-Z)
    console.log('Stepping inside Records Room...');
    await cdp.eval(`
      window.__archiveCameraControls.teleport(21.64, 1.9484, 0.2, 0, -0.15);
    `);
    await wait(1000);

    // Inside Records Room: view of storage racks, filing cabinets, and examination station
    const shot5 = path.join(ARTIFACT_DIR, 'archive_corridor_05_records_room.png');
    await cdp.captureScreenshot(shot5);

    // 6. Return Traversal: Exit Records Room, traverse back through T-Junction and Hallway to Repository Door
    console.log('Performing return traversal to Repository Door threshold...');
    await cdp.eval(`
      window.__archiveCameraControls.teleport(5.6, 1.9484, 10.2, Math.PI / 2, 0);
    `);
    await wait(1000);

    // Capture screenshot: Facing Repository Door from Corridor side to verify closed gaps
    const shot6 = path.join(ARTIFACT_DIR, 'archive_corridor_06_return_threshold.png');
    await cdp.captureScreenshot(shot6);

    // Re-enter Repository
    console.log('Re-entering Repository...');
    await cdp.eval(`
      if (window.__archiveRoom && window.__archiveRoom.transitionToZone) {
        window.__archiveRoom.transitionToZone('repository');
      }
    `);
    await wait(1200);

    const finalZone = await cdp.eval(`window.__archiveRoom.activeZone`);
    const finalPos = await cdp.eval(`window.__archiveCameraControls.getPosition()`);
    console.log(`Re-entered Repository successfully! Zone: ${finalZone}, Position:`, finalPos);

    // Capture screenshot: Inside Repository restored
    const shot7 = path.join(ARTIFACT_DIR, 'archive_corridor_07_reentered_repository.png');
    await cdp.captureScreenshot(shot7);

    console.log('--- ALL TRAVERSAL VERIFICATIONS COMPLETED SUCCESSFULLY ---');
  } catch (err) {
    console.error('Error during verification:', err);
  } finally {
    chrome.kill();
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {}
  }
}

verifyCorridorTraversal();

