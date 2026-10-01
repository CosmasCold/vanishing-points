const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9280', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9280/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
  }

  if (!wsUrl) {
    console.error('Failed to connect to Chrome CDP on port 9280');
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

    // Wait for controls
    let ready = false;
    for (let i = 0; i < 40; i++) {
      await sleep(1000);
      ready = await evalInPage(`Boolean(window.__stElmoCameraControls && window.__stElmoScene)`);
      if (ready) break;
    }
    console.log('St. Elmo Scene ready:', ready);

    // Approach lighthouse ground door
    // Ground door is at [13.1564, 1.50, 6.65]. Player standing at [13.1564, 2.68, 4.80], yaw = 0 (looking towards +Z = 6.65)
    await evalInPage(`window.__stElmoCameraControls.teleport(13.1564, 2.68, 4.80, 0, 0)`);
    await sleep(600);

    let interactable = await evalInPage(`window.__stElmoCameraControls.getCurrentInteractable()`);
    console.log('Current interactable looking at ground door from Z=4.80:', interactable);

    // If not null, trigger interact via camera controls!
    if (interactable) {
      console.log('Triggering interact via controls.triggerInteract()...');
      await evalInPage(`window.__stElmoCameraControls.triggerInteract()`);
    } else {
      console.log('Dispatching test-interact custom event...');
      await evalInPage(`window.dispatchEvent(new CustomEvent('st-elmo:test-interact', { detail: 'lighthouse-exterior-door' }))`);
    }

    // Wait for transition (300ms fade + 120ms + 320ms)
    await sleep(2000);

    const afterPos = await evalInPage(`window.__stElmoCameraControls.getPosition()`);
    console.log('Position after transition:', afterPos);

    // Check HUD subscene label text
    const hudInfo = await evalInPage(`
      (() => {
        const textElements = Array.from(document.querySelectorAll('*')).map(el => el.textContent).filter(t => t && t.includes('LIGHTHOUSE'));
        return textElements.slice(0, 5);
      })()
    `);
    console.log('HUD text containing LIGHTHOUSE:', hudInfo);

    // Inspect meshes in scene now
    const meshes = await evalInPage(`
      (() => {
        const scene = window.__stElmoScene;
        const names = [];
        scene.traverse(node => {
          if (node.isMesh) {
            names.push({ name: node.name, geom: node.geometry?.type, mat: Array.isArray(node.material) ? node.material.map(m => m.name) : node.material?.name });
          }
        });
        return {
          count: names.length,
          spiralMeshes: names.filter(n => n.name.includes('spiral') || n.name.includes('Cylinder') || (Array.isArray(n.mat) ? n.mat.includes('Gitter_treppe') : n.mat === 'Gitter_treppe')),
          smoothWalls: names.filter(n => n.name === 'smooth-cylindrical-wall' || n.name.includes('cylind')),
          stairSteps: names.filter(n => n.name.includes('stair') || n.name.includes('step'))
        };
      })()
    `);
    console.log('Scene meshes summary:', JSON.stringify(meshes, null, 2));

  } catch (err) {
    console.error('Error:', err);
  } finally {
    chrome.kill();
    process.exit(0);
  }
}

main();

