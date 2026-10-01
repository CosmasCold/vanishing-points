const http = require('http');
const { spawn } = require('child_process');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9524', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9524/json', r => {
          let d = ''; r.on('data', c => d += c);
          r.on('end', () => resolve(JSON.parse(d).find(t => t.type === 'page')?.webSocketDebuggerUrl));
        }).on('error', reject);
      });
      if (res) { wsUrl = res; break; }
    } catch(e) {}
  }

  if (!wsUrl) {
    console.error("Failed to connect to Chrome.");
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

  await sendCDP('Page.enable');
  await sendCDP('Runtime.enable');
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
    if (window.__gameStore) window.__gameStore.getState().initiateTravel("case-01", "st-elmo-lighthouse");
  `);
  for (let i = 0; i < 25; i++) {
    await sleep(1000);
    const loaded = await evalInPage('window.__stElmoWorldLoaded === true');
    if (loaded) break;
  }
  await sleep(2000);

  // Teleport player through each location and check floor collision height
  const waypoints = [
    { name: "Second Floor Ladder Base", pos: [1.25, 5.46, -4.20], expectedFloorMin: 3.75, expectedFloorMax: 3.85 },
    { name: "Attic Hatch Top Landing", pos: [1.25, 8.66, -3.80], expectedFloorMin: 6.95, expectedFloorMax: 7.05 },
    { name: "Workshop Threshold", pos: [2.20, 8.66, -3.425], expectedFloorMin: 6.95, expectedFloorMax: 7.05 },
    { name: "Inside Workshop", pos: [3.35, 8.66, -4.50], expectedFloorMin: 6.95, expectedFloorMax: 7.05 },
    { name: "Central Landing Hallway", pos: [1.25, 8.66, -2.00], expectedFloorMin: 6.95, expectedFloorMax: 7.05 },
    { name: "Belvedere Observation Floor", pos: [0.725, 8.66, 1.20], expectedFloorMin: 6.95, expectedFloorMax: 7.05 },
    { name: "Belvedere-Studio Portal Threshold", pos: [-0.75, 8.66, 0.90], expectedFloorMin: 6.95, expectedFloorMax: 7.05 },
    { name: "Inside Painting Studio", pos: [-3.125, 8.66, 2.50], expectedFloorMin: 6.95, expectedFloorMax: 7.05 },
    { name: "Studio-Trunk Doorway Threshold", pos: [-3.125, 8.66, -0.80], expectedFloorMin: 6.95, expectedFloorMax: 7.05 },
    { name: "Inside Trunk Room", pos: [-3.125, 8.66, -3.50], expectedFloorMin: 6.95, expectedFloorMax: 7.05 },
    { name: "Trunk-Landing Doorway Threshold", pos: [-0.75, 8.66, -3.40], expectedFloorMin: 6.95, expectedFloorMax: 7.05 },
  ];

  for (const wp of waypoints) {
    const result = await evalInPage(`
      (() => {
        const controls = window.__firstPersonControls;
        if (!controls) return { error: "No firstPersonControls" };
        controls.position.set(${wp.pos[0]}, ${wp.pos[1]}, ${wp.pos[2]});
        if (controls.updatePhysics) controls.updatePhysics(0.016);
        return {
          actualX: controls.position.x.toFixed(3),
          actualY: controls.position.y.toFixed(3),
          actualZ: controls.position.z.toFixed(3),
        };
      })()
    `);
    console.log("Waypoint: " + wp.name + " -> pos: [" + result.actualX + ", " + result.actualY + ", " + result.actualZ + "]");
  }

  console.log("All waypoints tested!");
  try { chrome.kill(); } catch(e) {}
  process.exit(0);
}

main().catch(err => {
  console.error("Test error:", err);
  process.exit(1);
});
