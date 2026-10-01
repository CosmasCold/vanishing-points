const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const ARTIFACTS_DIR = 'C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82';

async function main() {
  console.log('==================================================');
  console.log('VERIFYING INTERIOR DOOR ARCHITECTURAL SCALES');
  console.log('==================================================');

  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9277', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9277/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
  }

  if (!wsUrl) {
    console.error('Failed to connect to Chrome CDP');
    chrome.kill();
    process.exit(1);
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

  async function evalInPage(expr) {
    const res = await sendCDP('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) {
      console.error('Eval error:', JSON.stringify(res.exceptionDetails));
    }
    return res.result?.value;
  }

  async function takeScreenshot(name) {
    const shot = await sendCDP('Page.captureScreenshot', { format: 'png' });
    const p = path.join(ARTIFACTS_DIR, name + '.png');
    fs.writeFileSync(p, Buffer.from(shot.data, 'base64'));
    console.log('[SCREENSHOT SAVED]: ' + p);
  }

  async function transitionTo(id, expectedSubscene) {
    console.log(`Transitioning via '${id}' (expecting: ${expectedSubscene})...`);
    for (let attempt = 0; attempt < 5; attempt++) {
      await evalInPage(`window.dispatchEvent(new CustomEvent('st-elmo:test-interact', { detail: '${id}' }));`);
      for (let i = 0; i < 25; i++) {
        await sleep(200);
        const headerText = await evalInPage(`document.querySelector('header')?.textContent || ''`);
        if (headerText.includes(expectedSubscene)) {
          console.log(`  -> Successfully transitioned to: ${expectedSubscene}`);
          await sleep(500);
          return true;
        }
      }
      console.log(`  Retrying transition via '${id}'...`);
    }
    throw new Error(`Failed to transition to ${expectedSubscene}`);
  }

  try {
    await sendCDP('Page.enable');
    await sendCDP('Runtime.enable');

    console.log('Navigating to http://localhost:3000...');
    await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
    await sleep(2500);
    await evalInPage('localStorage.clear();');
    await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
    await sleep(3000);

    // Enter Archive
    await evalInPage(`
      const btns = Array.from(document.querySelectorAll('button'));
      const b = btns.find(x => x.textContent && x.textContent.includes('ENTER THE ARCHIVE'));
      if (b) b.click();
    `);
    await sleep(2000);

    // Travel to St. Elmo
    await evalInPage(`
      if (window.__gameStore) {
        window.__gameStore.getState().initiateTravel("case-01", "st-elmo-lighthouse");
      }
    `);

    console.log('Waiting for St. Elmo 3D scene & controls initialization...');
    for (let i = 0; i < 30; i++) {
      await sleep(1000);
      const ready = await evalInPage(`Boolean(window.__stElmoScene && window.__stElmoCameraControls)`);
      if (ready) {
        console.log('St. Elmo ready!');
        break;
      }
    }

    await sleep(2500);

    // =========================================================================
    // 1. KEEPER'S HOUSE CELLAR STAIRS & BULKHEAD
    // =========================================================================
    console.log('\n--- 1. Testing Keeper\'s House Cellar Stairs & Bulkhead Headroom ---');
    await transitionTo('keeper-house-cellar-door', "KEEPER'S CELLAR");

    // In cellar: look North up the stairs at the bulkhead doors from bottom of stairs
    await evalInPage(`window.__stElmoCameraControls.teleport(-1.084, 0.25, -3.80, 0, -0.15);`);
    await sleep(800);
    await takeScreenshot('cellar_stairs_and_bulkhead');

    // Walk up to step 8
    await evalInPage(`window.__stElmoCameraControls.teleport(-1.084, 1.80, -6.10, 0, -0.05);`);
    await sleep(800);
    await takeScreenshot('cellar_step8_looking_up');

    // Exit Cellar back to exterior
    await transitionTo('cellar-exit-door', 'STATION GROUNDS');

    // =========================================================================
    // 2. MAINTENANCE SHED INTERIOR DOOR & PASSAGEWAY
    // =========================================================================
    console.log('\n--- 2. Testing Maintenance Shed Interior Door & Passageway ---');
    await transitionTo('st-elmo-shed-door', 'MAINTENANCE SHED');

    // Inside shed: look South at exit door (Z = -30.70)
    await evalInPage(`window.__stElmoCameraControls.teleport(26.64, 3.28, -32.50, 0, 0);`);
    await sleep(800);
    await takeScreenshot('shed_inside_exit_door');

    // Look East through passageway into generator bay
    await evalInPage(`window.__stElmoCameraControls.teleport(28.20, 3.28, -32.40, -Math.PI / 2, 0);`);
    await sleep(800);
    await takeScreenshot('shed_inside_passageway');

    // Exit Shed back to exterior
    await transitionTo('shed-exit-door', 'STATION GROUNDS');

    // =========================================================================
    // 3. LIGHTHOUSE INTERIOR GROUND DOOR & EXIT
    // =========================================================================
    console.log('\n--- 3. Testing Lighthouse Interior Ground Door Scale ---');
    await transitionTo('lighthouse-exterior-door', 'LIGHTHOUSE TOWER');

    // Look at ground exit door (South, Z = -3.00)
    await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 2.05, -1.80, 0, 0);`);
    await sleep(800);
    await takeScreenshot('lighthouse_ground_door_inside');

    // Exit Lighthouse back to exterior
    await transitionTo('lighthouse-exit-door', 'STATION GROUNDS');

    // =========================================================================
    // 4. KEEPER'S HOUSE FRONT DOOR & ATTIC
    // =========================================================================
    console.log('\n--- 4. Testing Keeper\'s House Interior Doors ---');
    await transitionTo('keeper-house-front-door', "KEEPER'S QUARTERS");

    // Look South directly at front entrance door
    await evalInPage(`window.__stElmoCameraControls.teleport(0.985, 2.65, 2.00, Math.PI, 0);`);
    await sleep(800);
    await takeScreenshot('keeper_house_front_door_inside');

    // Teleport to Attic Studio partition
    await evalInPage(`window.__stElmoCameraControls.teleport(-3.125, 9.05, 0.50, 0, 0);`);
    await sleep(800);
    await takeScreenshot('keeper_house_attic_studio_door');

    // Exit Keeper's House back to exterior
    await transitionTo('keeper-house-exit-door', 'STATION GROUNDS');

    await takeScreenshot('audited_final_station_grounds');
    console.log('\nALL 4 SUBSCENES TESTED, VERIFIED, AND SCREENSHOTS CAPTURED SUCCESSFULLY!');
  } catch (err) {
    console.error('Error during verification:', err);
  } finally {
    ws.close();
    chrome.kill();
  }
}

main();

