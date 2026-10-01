const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const ARTIFACTS_DIR = 'C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82';

async function main() {
  console.log('--- INSPECTING TOP ARCHITECTURE & EXTERIOR FBX ALIGNMENT ---');

  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9298', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9298/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
  }

  if (!wsUrl) {
    console.error('Failed to connect to Chrome CDP on port 9298');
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
    const res = await sendCDP('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    const outPath = path.join(ARTIFACTS_DIR, `${name}.png`);
    fs.writeFileSync(outPath, buffer);
    console.log(`[Screenshot saved] -> ${name}.png`);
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

    await evalInPage(`
      const btns = Array.from(document.querySelectorAll('button'));
      const b = btns.find(x => x.textContent && x.textContent.includes('ENTER THE ARCHIVE'));
      if (b) b.click();
    `);
    await sleep(2000);

    await evalInPage(`
      if (window.__gameStore) {
        window.__gameStore.getState().initiateTravel("case-01", "st-elmo-lighthouse");
      }
    `);

    let ready = false;
    for (let i = 0; i < 40; i++) {
      await sleep(1000);
      ready = await evalInPage(`Boolean(window.__stElmoCameraControls && window.__stElmoScene)`);
      if (ready) break;
    }
    console.log('St. Elmo Scene ready:', ready);

    // Enter Lighthouse Interior
    await evalInPage(`window.__stElmoCameraControls.teleport(13.1564, 2.68, 4.80, Math.PI, 0)`);
    await sleep(500);
    await evalInPage(`window.__stElmoCameraControls.triggerInteract()`);
    await sleep(2200);

    // Inspect Exterior Lighthouse FBX Mesh Names, Elevations & Bounds
    const fbxInfo = await evalInPage(`
      (() => {
        const scene = window.__stElmoScene;
        const info = [];
        scene.traverse((node) => {
          if (node.name && (node.name.toLowerCase().includes('lighthouse') || node.name.toLowerCase().includes('lantern') || node.name.toLowerCase().includes('fbx') || node.name.toLowerCase().includes('top') || node.name.toLowerCase().includes('base'))) {
            const b = new THREE.Box3().setFromObject(node);
            info.push({
              name: node.name,
              type: node.type,
              min: { x: b.min.x.toFixed(2), y: b.min.y.toFixed(2), z: b.min.z.toFixed(2) },
              max: { x: b.max.x.toFixed(2), y: b.max.y.toFixed(2), z: b.max.z.toFixed(2) },
              sizeY: (b.max.y - b.min.y).toFixed(2)
            });
          }
        });
        return info;
      })()
    `);
    console.log('Exterior / FBX nodes:', JSON.stringify(fbxInfo, null, 2));

    // Also inspect all meshes inside the lighthouse FBX specifically:
    const fbxDetail = await evalInPage(`
      (() => {
        const scene = window.__stElmoScene;
        let lhGroup = null;
        scene.traverse(n => {
          if (n.name === 'st-elmo-lighthouse') lhGroup = n;
        });
        if (!lhGroup) return "st-elmo-lighthouse group not found";
        const meshes = [];
        lhGroup.traverse(n => {
          if (n.isMesh) {
            const b = new THREE.Box3().setFromObject(n);
            meshes.push({
              name: n.name,
              material: Array.isArray(n.material) ? n.material.map(m => m.name) : n.material?.name,
              minY: b.min.y.toFixed(3),
              maxY: b.max.y.toFixed(3),
              minX: b.min.x.toFixed(3),
              maxX: b.max.x.toFixed(3),
              minZ: b.min.z.toFixed(3),
              maxZ: b.max.z.toFixed(3),
            });
          }
        });
        return meshes;
      })()
    `);
    console.log('Lighthouse FBX meshes detail:', JSON.stringify(fbxDetail, null, 2));

    // Let's capture the current visual state:
    // 1. Looking up from Step 70 toward Level 3 platform & underside (matching user image 1)
    await evalInPage(`window.__stElmoCameraControls.teleport(0.3, 14.5, 0.3, 0.5, 1.2)`);
    await sleep(600);
    await takeScreenshot('audit_top_01_looking_up_from_stairs');

    // 2. Looking at Level 3 Watch Room and the ladder from Step 93 arrival
    await evalInPage(`window.__stElmoCameraControls.teleport(-0.9, 17.868 + 2.05, -0.2, -1.8, 0.2)`);
    await sleep(600);
    await takeScreenshot('audit_top_02_level3_looking_at_ladder');

    // 3. Standing on the companionway deck in front of ladder
    await evalInPage(`window.__stElmoCameraControls.teleport(1.35, 17.868 + 2.05, -0.6, 0.0, 0.6)`);
    await sleep(600);
    await takeScreenshot('audit_top_03_in_front_of_ladder');

    // 4. Looking down at Level 3 from above (matching user image 2)
    await evalInPage(`window.__stElmoCameraControls.teleport(0.0, 21.0, 0.0, 0.0, -1.2)`);
    await sleep(600);
    await takeScreenshot('audit_top_04_looking_down_at_level3');

    // 5. At Level 5 Lantern Room looking at lamp mechanism and enclosure
    await evalInPage(`window.__stElmoCameraControls.teleport(0.0, 24.80 + 2.05, -1.2, 0.0, 0.0)`);
    await sleep(600);
    await takeScreenshot('audit_top_05_lantern_room_lamp');

    // 6. At Level 5 Lantern Room looking up at ceiling/dome
    await evalInPage(`window.__stElmoCameraControls.teleport(0.0, 24.80 + 1.2, 0.0, 0.0, 1.4)`);
    await sleep(600);
    await takeScreenshot('audit_top_06_lantern_room_ceiling');

  } catch(e) {
    console.error('Error:', e);
  } finally {
    ws.close();
    chrome.kill();
  }
}

main();

