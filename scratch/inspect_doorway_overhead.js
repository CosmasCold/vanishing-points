const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9295', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9295/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
  }

  const ws = new WebSocket(wsUrl);
  await new Promise(r => ws.addEventListener('open', r));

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
    return res.result?.value;
  }

  try {
    await sendCDP('Page.enable');
    await sendCDP('Runtime.enable');
    await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
    await sleep(2500);
    await evalInPage('localStorage.clear();');
    await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
    await sleep(3000);

    await evalInPage(`
      const b = Array.from(document.querySelectorAll('button')).find(x => x.textContent && x.textContent.includes('ENTER THE ARCHIVE'));
      if (b) b.click();
    `);
    await sleep(2000);

    await evalInPage(`
      if (window.__gameStore) window.__gameStore.getState().initiateTravel('case-01', 'st-elmo-lighthouse');
    `);

    for (let i = 0; i < 40; i++) {
      await sleep(1000);
      if (await evalInPage('Boolean(window.__stElmoCameraControls && window.__stElmoScene)')) break;
    }

    // Enter interior
    await evalInPage('window.__stElmoCameraControls.teleport(13.1564, 2.68, 4.80, Math.PI, 0)');
    await sleep(500);
    await evalInPage('window.__stElmoCameraControls.triggerInteract()');
    await sleep(2200);

    // Teleport to Level 1 landing looking up at the doorway and ceiling
    // Doorway is at Z = -2.80, standing at [0, 4.752 + 2.05, -1.50], looking towards door (yaw = 0, pitch = +0.55 looking up)
    await evalInPage('window.__stElmoCameraControls.teleport(0, 4.752 + 2.05, -1.50, 0, 0.55)');
    await sleep(500);

    const res = await sendCDP('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82\\audit_inspect_doorway_up.png', Buffer.from(res.data, 'base64'));
    console.log('Screenshot saved: audit_inspect_doorway_up.png');

    // Also take a screenshot standing back at Step 24 looking toward the doorway and column
    await evalInPage('window.__stElmoCameraControls.teleport(-0.69, 4.752 + 2.05, -0.69, 0.45, 0.35)');
    await sleep(500);

    const res2 = await sendCDP('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82\\audit_inspect_doorway_from_step24.png', Buffer.from(res2.data, 'base64'));
    console.log('Screenshot saved: audit_inspect_doorway_from_step24.png');

    // Query all objects in scene near doorway and column
    const objects = await evalInPage(`
      (() => {
        const scene = window.__stElmoScene;
        const results = [];
        scene.traverse(node => {
          if (node.isMesh) {
            const wp = node.getWorldPosition(new THREE.Vector3());
            // Filter near Level 1: Y in [4.5, 11], X in [-3, 3], Z in [-3.5, 2]
            if (wp.y >= 4.5 && wp.y <= 11.0 && Math.abs(wp.x) <= 3.0 && wp.z >= -3.5 && wp.z <= 2.0) {
              const geom = node.geometry;
              const geomType = geom?.type;
              let geomParams = null;
              if (geomType === 'BoxGeometry') {
                geomParams = { args: geom.parameters };
              } else if (geomType === 'CylinderGeometry') {
                geomParams = { args: geom.parameters };
              }
              results.push({
                name: node.name || node.parent?.name || 'unnamed',
                type: geomType,
                pos: { x: +wp.x.toFixed(3), y: +wp.y.toFixed(3), z: +wp.z.toFixed(3) },
                visible: node.visible,
                isCollider: node.userData.stElmoCollider === true,
                isFloor: node.userData.stElmoFloor === true,
                params: geomParams
              });
            }
          }
        });
        return results;
      })()
    `);

    console.log('\n--- OBJECTS NEAR LEVEL 1 DOORWAY & COLUMN ---');
    console.log(JSON.stringify(objects, null, 2));

  } catch (e) {
    console.error('Error:', e);
  } finally {
    chrome.kill();
    process.exit(0);
  }
}

main();

