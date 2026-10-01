const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const ARTIFACTS_DIR = 'C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82';

async function main() {
  console.log('Launching headless Chrome...');
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9284', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9284/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
  }

  if (!wsUrl) {
    console.error('Failed to connect to Chrome CDP on port 9284');
    chrome.kill();
    process.exit(1);
  }

  const ws = new WebSocket(wsUrl);
  await new Promise(r => ws.addEventListener('open', r, { once: true }));

  function sendCDP(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = Math.floor(Math.random() * 1000000);
      const h = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.id === id) { ws.removeEventListener('message', h); if (msg.error) reject(msg.error); else resolve(msg.result); }
      };
      ws.addEventListener('message', h);
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async function evalInPage(expr) {
    const r = await sendCDP('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) console.error('Eval error:', JSON.stringify(r.exceptionDetails));
    return r.result?.value;
  }

  async function takeScreenshot(name) {
    const r = await sendCDP('Page.captureScreenshot', { format: 'png' });
    const buf = Buffer.from(r.data, 'base64');
    const outPath = path.join(ARTIFACTS_DIR, `${name}.png`);
    fs.writeFileSync(outPath, buf);
    console.log(`[Screenshot saved] -> ${name}.png`);
  }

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

  let ready = false;
  for (let i = 0; i < 40; i++) {
    await sleep(1000);
    ready = await evalInPage(`Boolean(window.__stElmoCameraControls && window.__stElmoScene)`);
    if (ready) break;
  }
  console.log('St. Elmo Scene ready:', ready);

  // Approach Exterior Ground Door and Enter
  await evalInPage(`window.__stElmoCameraControls.teleport(13.1564, 2.68, 4.80, Math.PI, 0)`);
  await sleep(500);
  await evalInPage(`window.__stElmoCameraControls.triggerInteract()`);
  await sleep(2200);

  // 1. Inspect all ground floor objects (Y < 4.0m)
  console.log('\n--- AUDITING ALL GROUND-LEVEL OBJECTS (Y < 4.0m) ---');
  const objects = await evalInPage(`
    (() => {
      const list = [];
      window.__stElmoScene.traverse(node => {
        if (!node.isMesh) return;
        const pos = node.getWorldPosition(node.position.clone());
        if (pos.y < 3.5 && pos.y > -0.5 && Math.abs(pos.x) < 4.0 && Math.abs(pos.z) < 4.0) {
          list.push({
            name: node.name || node.parent?.name || 'unnamed',
            type: node.geometry?.type,
            visible: node.visible,
            isCollider: Boolean(node.userData?.stElmoCollider || node.userData?.stElmoCollision),
            isFloor: Boolean(node.userData?.stElmoFloor),
            color: node.material?.color ? '#' + node.material.color.getHexString() : 'none',
            pos: { x: Number(pos.x.toFixed(2)), y: Number(pos.y.toFixed(2)), z: Number(pos.z.toFixed(2)) }
          });
        }
      });
      return list;
    })()
  `);

  if (objects) {
    console.log('Found', objects.length, 'ground-level meshes:');
    for (const obj of objects) {
      if (obj.visible) {
        console.log(`- [${obj.name}] geom=${obj.type} color=${obj.color} pos=(${obj.pos.x}, ${obj.pos.y}, ${obj.pos.z}) floor=${obj.isFloor}`);
      }
    }
  }

  // 2. View from Interior Ground Spawn (looking South towards stairs)
  console.log('\n--- 2. CAPTURING FROM INTERIOR GROUND ENTRANCE ---');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 2.05, -2.20, Math.PI, 0)`);
  await sleep(500);
  await takeScreenshot('audit_view_01_door_entrance');

  // 3. View Walking Closer towards Step 0
  console.log('\n--- 3. CAPTURING APPROACH TO FIRST TREAD ---');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.35, 2.05, -1.45, 2.65, 0.05)`);
  await sleep(500);
  await takeScreenshot('audit_view_02_first_tread_approach');

  // 4. View Standing on Step 0 Looking Upward Along Spiral Handrail
  console.log('\n--- 4. CAPTURING FROM STEP 0 LOOKING UP SPIRAL ---');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.83, 0.19 + 2.05, -0.52, 2.1, 0.35)`);
  await sleep(500);
  await takeScreenshot('audit_view_03_step0_looking_up');

  // 5. View Mid-Flight Looking at Continuous Helical Handrail & Balusters
  console.log('\n--- 5. CAPTURING CONTINUOUS HELICAL HANDRAIL & BALUSTERS ---');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.65, 2.66 + 2.05, -0.65, 2.7, 0.15)`);
  await sleep(500);
  await takeScreenshot('audit_view_04_continuous_handrail');

  // 6. View Looking Down Stairwell from Level 3 Landing
  console.log('\n--- 6. CAPTURING LOOK DOWN STAIRWELL ---');
  await evalInPage(`window.__stElmoCameraControls.teleport(-0.85, 17.868 + 2.05, -0.20, -1.2, -0.65)`);
  await sleep(500);
  await takeScreenshot('audit_view_05_look_down_stairwell');

  console.log('\nAudit complete.');
  chrome.kill();
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

