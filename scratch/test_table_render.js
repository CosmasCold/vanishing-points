const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9530', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9530/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
  }

  if (!wsUrl) {
    console.error('Failed to connect to Chrome');
    try { chrome.kill(); } catch(e) {}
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
    return res.result?.value;
  }

  async function takeScreenshot(name) {
    const res = await sendCDP('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    const outPath = path.join('C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82', `${name}.png`);
    fs.writeFileSync(outPath, buffer);
    console.log(`Saved screenshot: ${name}.png`);
  }

  try {
    await sendCDP('Page.enable');
    await sendCDP('Runtime.enable');
    await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
    await sleep(2500);
    await evalInPage('localStorage.clear();');
    await sendCDP('Page.navigate', { url: 'http://localhost:3000' });
    await sleep(3000);

    // Let's create an isolated Three.js renderer in the page to inspect old_table.FBX directly!
    const debugHtml = `
      const container = document.createElement('div');
      container.id = 'fbx-debug-view';
      container.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:999999;background:#222;';
      document.body.appendChild(container);

      const scene = new window.THREE.Scene();
      scene.background = new window.THREE.Color(0x333338);

      const camera = new window.THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
      const renderer = new window.THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.outputColorSpace = window.THREE.SRGBColorSpace;
      container.appendChild(renderer.domElement);

      const amb = new window.THREE.AmbientLight(0xffffff, 1.2);
      scene.add(amb);
      const dir = new window.THREE.DirectionalLight(0xfff5ea, 2.5);
      dir.position.set(5, 10, 7);
      scene.add(dir);
      const dir2 = new window.THREE.DirectionalLight(0xddeeff, 1.5);
      dir2.position.set(-5, 5, -7);
      scene.add(dir2);

      window.__debugScene = scene;
      window.__debugCamera = camera;
      window.__debugRenderer = renderer;
    `;
    await evalInPage(debugHtml);

    // Now load old_table.FBX in debug view
    const loadFbx = `
      (async () => {
        const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
        const loader = new FBXLoader();
        const fbx = await new Promise((res, rej) => {
          loader.load('/objects/case01/keeper_house_furniture/foyer_side_table/old_table.FBX', res, undefined, rej);
        });

        // Load textures
        const texLoader = new window.THREE.TextureLoader();
        const tColor1 = texLoader.load('/objects/case01/keeper_house_furniture/foyer_side_table/1_1001_BaseColor.png');
        tColor1.colorSpace = window.THREE.SRGBColorSpace;
        const tColor2 = texLoader.load('/objects/case01/keeper_house_furniture/foyer_side_table/1_1002_BaseColor.png');
        tColor2.colorSpace = window.THREE.SRGBColorSpace;

        const tNorm1 = texLoader.load('/objects/case01/keeper_house_furniture/foyer_side_table/1_1001_Normal.jpg');
        const tNorm2 = texLoader.load('/objects/case01/keeper_house_furniture/foyer_side_table/1_1002_Normal.jpg');

        const tRough1 = texLoader.load('/objects/case01/keeper_house_furniture/foyer_side_table/1_1001_Roughness.jpg');
        const tRough2 = texLoader.load('/objects/case01/keeper_house_furniture/foyer_side_table/1_1002_Roughness.jpg');

        for (const t of [tColor1, tColor2, tNorm1, tNorm2, tRough1, tRough2]) {
          t.wrapS = window.THREE.RepeatWrapping;
          t.wrapT = window.THREE.RepeatWrapping;
        }

        const mat1 = new window.THREE.MeshStandardMaterial({
          map: tColor1, normalMap: tNorm1, roughnessMap: tRough1, roughness: 0.9, metalness: 0.05
        });
        const mat2 = new window.THREE.MeshStandardMaterial({
          map: tColor2, normalMap: tNorm2, roughnessMap: tRough2, roughness: 0.85, metalness: 0.05
        });

        const oldMesh = fbx.children[0];
        const geom = oldMesh.geometry;
        const pos = geom.attributes.position;
        const norm = geom.attributes.normal;
        const uv = geom.attributes.uv;

        const totalTris = pos.count / 3;
        const pos1001 = [], norm1001 = [], uv1001 = [];
        const pos1002 = [], norm1002 = [], uv1002 = [];

        for (let t = 0; t < totalTris; t++) {
          const i0 = t * 3;
          const u = uv.getX(i0);
          const targetPos = u < 1.0 ? pos1001 : pos1002;
          const targetNorm = u < 1.0 ? norm1001 : norm1002;
          const targetUv = u < 1.0 ? uv1001 : uv1002;
          const uOffset = u < 1.0 ? 0.0 : 1.0;

          for (let k = 0; k < 3; k++) {
            const idx = i0 + k;
            targetPos.push(pos.getX(idx), pos.getY(idx), pos.getZ(idx));
            if (norm) targetNorm.push(norm.getX(idx), norm.getY(idx), norm.getZ(idx));
            targetUv.push(uv.getX(idx) - uOffset, uv.getY(idx));
          }
        }

        const g1 = new window.THREE.BufferGeometry();
        g1.setAttribute('position', new window.THREE.Float32BufferAttribute(pos1001, 3));
        if (norm) g1.setAttribute('normal', new window.THREE.Float32BufferAttribute(norm1001, 3));
        g1.setAttribute('uv', new window.THREE.Float32BufferAttribute(uv1001, 2));

        const g2 = new window.THREE.BufferGeometry();
        g2.setAttribute('position', new window.THREE.Float32BufferAttribute(pos1002, 3));
        if (norm) g2.setAttribute('normal', new window.THREE.Float32BufferAttribute(norm1002, 3));
        g2.setAttribute('uv', new window.THREE.Float32BufferAttribute(uv1002, 2));

        const m1 = new window.THREE.Mesh(g1, mat1);
        const m2 = new window.THREE.Mesh(g2, mat2);

        const group = new window.THREE.Group();
        group.add(m1, m2);

        fbx.remove(oldMesh);
        fbx.add(group);

        const box = new window.THREE.Box3().setFromObject(fbx);
        const center = box.getCenter(new window.THREE.Vector3());
        fbx.position.set(-center.x, -box.min.y, -center.z);

        window.__debugScene.add(fbx);
        window.__debugModel = fbx;

        return { boxMin: box.min, boxMax: box.max, size: box.getSize(new window.THREE.Vector3()) };
      })()
    `;
    const loadRes = await evalInPage(loadFbx);
    console.log('Load result:', loadRes);
    await sleep(1000);

    // Render Front View
    await evalInPage(`
      (() => {
        const c = window.__debugCamera;
        c.position.set(0, 18, 60);
        c.lookAt(0, 18, 0);
        window.__debugRenderer.render(window.__debugScene, c);
      })()
    `);
    await sleep(200);
    await takeScreenshot('debug_table_front');

    // Render 3/4 Perspective View
    await evalInPage(`
      (() => {
        const c = window.__debugCamera;
        c.position.set(45, 35, 45);
        c.lookAt(0, 18, 0);
        window.__debugRenderer.render(window.__debugScene, c);
      })()
    `);
    await sleep(200);
    await takeScreenshot('debug_table_perspective');

    // Render Top View
    await evalInPage(`
      (() => {
        const c = window.__debugCamera;
        c.position.set(0, 65, 0.1);
        c.lookAt(0, 18, 0);
        window.__debugRenderer.render(window.__debugScene, c);
      })()
    `);
    await sleep(200);
    await takeScreenshot('debug_table_top');

    // Render Back View
    await evalInPage(`
      (() => {
        const c = window.__debugCamera;
        c.position.set(0, 18, -60);
        c.lookAt(0, 18, 0);
        window.__debugRenderer.render(window.__debugScene, c);
      })()
    `);
    await sleep(200);
    await takeScreenshot('debug_table_back');

  } catch(e) {
    console.error(e);
  } finally {
    try { ws.close(); } catch(e) {}
    try { chrome.kill(); } catch(e) {}
  }
}
main();

