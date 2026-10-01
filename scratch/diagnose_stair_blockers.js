const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9296', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9296/json', r => {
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

    console.log('Testing horizontal clearance and collision resistance across all 94 steps...');

    // Test three walking radii:
    // Inner: R = 0.85m
    // Mid:   R = 1.05m
    // Outer: R = 1.25m
    const testRadii = [0.85, 1.05, 1.25];

    for (const testR of testRadii) {
      console.log(`\n======================================================`);
      console.log(`AUDITING STAIR TRAVERSAL AT RADIUS R = ${testR.toFixed(2)}m`);
      console.log(`======================================================`);

      let stuckCount = 0;
      const stuckSteps = [];

      for (let i = 0; i < 93; i++) {
        const s1 = i;
        const s2 = i + 1;

        const alpha1 = 45.0 + s1 * (360.0 / 14);
        const rad1 = (alpha1 + (360.0 / 14) / 2) * Math.PI / 180;
        const x1 = testR * Math.sin(rad1);
        const z1 = -testR * Math.cos(rad1);
        const y1 = (s1 + 1) * (4.752 / 25);

        const alpha2 = 45.0 + s2 * (360.0 / 14);
        const rad2 = (alpha2 + (360.0 / 14) / 2) * Math.PI / 180;
        const x2 = testR * Math.sin(rad2);
        const z2 = -testR * Math.cos(rad2);
        const y2 = (s2 + 1) * (4.752 / 25);

        // Test step transition using resolveMovement
        const result = await evalInPage(`
          (() => {
            const res = window.__stElmoCameraControls.resolveMovement(${x1}, ${z1}, ${x2}, ${z2}, ${y1});
            const dx = res.x - ${x2};
            const dz = res.z - ${z2};
            const distToTarget = Math.hypot(dx, dz);
            return {
              resX: res.x,
              resZ: res.z,
              distToTarget
            };
          })()
        `);

        if (result.distToTarget > 0.08) {
          stuckCount++;
          stuckSteps.push({ step: i, dist: result.distToTarget.toFixed(3) });
          console.log(`[STUCK at Step ${i} -> ${i+1}]: Target=(${x2.toFixed(2)}, ${z2.toFixed(2)}) | Resolved=(${result.resX.toFixed(2)}, ${result.resZ.toFixed(2)}) | Blocked by=${result.distToTarget}m`);
        }
      }

      console.log(`Radius R=${testR.toFixed(2)}m completed: ${stuckCount} stuck transitions.`);
      if (stuckSteps.length > 0) {
        console.log(`Stuck steps list:`, stuckSteps.map(s => `Step ${s.step} (${s.dist}m)`).join(', '));
      }
    }

  } catch (e) {
    console.error('Error:', e);
  } finally {
    chrome.kill();
    process.exit(0);
  }
}

main();

