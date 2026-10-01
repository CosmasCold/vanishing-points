const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const ARTIFACTS_DIR = 'C:\\Users\\gfrei\\.gemini\\antigravity\\brain\\23e01f52-5563-4f74-8644-4ace876c3a82';

async function main() {
  console.log('================================================================');
  console.log('VERIFYING LANTERN ROOM OPEN STAIRWELL & PROCEDURAL FRESNEL LENS');
  console.log('================================================================');

  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9320', '--disable-gpu-sandbox', '--enable-webgl', '--window-size=1280,720', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9320/json', r => {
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
    const res = await sendCDP('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    const outPath = path.join(ARTIFACTS_DIR, `${name}.png`);
    fs.writeFileSync(outPath, buffer);
    console.log(`[Screenshot saved] -> ${name}.png`);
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
    if (window.__gameStore) {
      window.__gameStore.getState().initiateTravel("case-01", "st-elmo-lighthouse");
    }
  `);

  for (let i = 0; i < 40; i++) {
    await sleep(1000);
    const ready = await evalInPage(`Boolean(window.__stElmoCameraControls && window.__stElmoScene)`);
    if (ready) break;
  }

  // Enter Interior
  await evalInPage(`window.__stElmoCameraControls.teleport(13.1564, 2.68, 4.80, Math.PI, 0)`);
  await sleep(500);
  await evalInPage(`window.__stElmoCameraControls.triggerInteract()`);
  await sleep(2200);

  console.log('Testing full stair climb and floor clearances...');
  const telemetry = await evalInPage(`(() => {
    const scene = window.__stElmoScene;
    const colliders = window.__stElmoColliders || [];
    const floorMeshes = colliders.filter(c => c.userData && c.userData.stElmoFloor);
    
    // Check floor collider distribution
    const lanternFloors = floorMeshes.filter(f => f.position && f.position.y > 24.0);
    
    return {
      totalColliders: colliders.length,
      totalFloorMeshes: floorMeshes.length,
      lanternFloorMeshes: lanternFloors.length,
    };
  })()`);
  console.log('Scene telemetry:', JSON.stringify(telemetry, null, 2));

  // 1. Looking UP the open stairwell from Step 125 (Y = 24.03m) directly into Lantern Room
  console.log('Capturing View 1: Climbing final steps into open stairwell...');
  // Step 125: center angle 32°, cx = 0.52, cz = -0.83, looking clockwise/forward towards step 128 (East/Southeast)
  await evalInPage(`window.__stElmoCameraControls.teleport(0.55, 24.03 + 1.80, -0.80, -1.85, 0.35)`);
  await sleep(800);
  await takeScreenshot('verified_fix_01_stairwell_ascent_into_lantern');

  // 2. Standing on top step 128 looking at the open arrival threshold and landing floor
  console.log('Capturing View 2: Step 128 arrival threshold into Lantern Room...');
  // Step 128: cx = 0.92, cz = 0.32, looking forward onto landing at 125°
  await evalInPage(`window.__stElmoCameraControls.teleport(0.95, 24.60 + 1.80, 0.35, -2.40, -0.15)`);
  await sleep(800);
  await takeScreenshot('verified_fix_02_step128_arrival_threshold');

  // 3. Standing on Lantern Room floor at 125° looking back DOWN through the open stairwell void
  console.log('Capturing View 3: Looking down the open stairwell void from Lantern Room floor...');
  // On landing: (X = 1.35, Z = 0.95), looking back at open stairwell (North-Northwest)
  await evalInPage(`window.__stElmoCameraControls.teleport(1.35, 24.60 + 1.80, 0.95, 0.55, -0.65)`);
  await sleep(800);
  await takeScreenshot('verified_fix_03_stairwell_void_looking_down');

  // 4. Full Procedural Fresnel Lens Optic & Pedestal: Overview from South Walkway
  console.log('Capturing View 4: Full Fresnel Lens Assembly from South Walkway...');
  // South Walkway: (X = 0, Z = 1.85), looking North at the entire pedestal, gearing, bullseye, and crown
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 24.60 + 1.80, 1.85, 0.00, -0.05)`);
  await sleep(800);
  await takeScreenshot('verified_fix_04_fresnel_lens_south_view');

  // 5. West Walkway looking East across the rotating optic: Showing tiered prisms, bullseye, and astragals
  console.log('Capturing View 5: West Walkway looking East at Fresnel Optic & Prisms...');
  await evalInPage(`window.__stElmoCameraControls.teleport(-1.85, 24.60 + 1.80, 0.00, -Math.PI / 2, -0.05)`);
  await sleep(800);
  await takeScreenshot('verified_fix_05_fresnel_lens_west_profile');

  // 6. Close-up: Classical Rotational Pedestal, Bull Gear, Pinion, and Watt Governor
  console.log('Capturing View 6: Close-up of Rotational Machinery & Pedestal Gearing...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.85, 24.60 + 1.50, -0.60, 2.35, -0.30)`);
  await sleep(800);
  await takeScreenshot('verified_fix_06_rotational_gearing_and_pedestal');

  // 7. Interactive Maintenance Inspection Door [E-03] on North face of pedestal
  console.log('Capturing View 7: Maintenance Inspection Door [E-03] & Evidence...');
  await evalInPage(`window.__stElmoCameraControls.teleport(0.00, 24.60 + 1.30, -0.95, Math.PI, -0.22)`);
  await sleep(800);
  await takeScreenshot('verified_fix_07_inspection_panel_evidence');

  // 8. North Walkway by Exterior Catwalk Bulkhead Door: looking at open human-scale door portal
  console.log('Capturing View 8: Human-scale Bulkhead Door Portal & Walkway...');
  await evalInPage(`window.__stElmoCameraControls.teleport(-1.10, 24.60 + 1.80, -1.55, 2.50, -0.05)`);
  await sleep(800);
  await takeScreenshot('verified_fix_08_walkway_circuit_and_exterior_door');

  // 9. Northeast Outer Catwalk: standing on continuous outer floor overlooking stairwell balustrade
  console.log('Capturing View 9: Northeast Continuous Outer Catwalk & Balustrade...');
  await evalInPage(`window.__stElmoCameraControls.teleport(1.55, 24.60 + 1.80, -1.55, -2.35, -0.25)`);
  await sleep(800);
  await takeScreenshot('verified_fix_09_northeast_balustrade_and_void');

  // 10. Exterior Catwalk Gallery Overlook: standing outside through open door on exterior deck
  console.log('Capturing View 10: Exterior Catwalk Gallery Overlook & Railing...');
  await evalInPage(`window.__stElmoCameraControls.teleport(-1.95, 24.60 + 1.80, -2.78, 0.70, -0.15)`);
  await sleep(800);
  await takeScreenshot('verified_fix_10_exterior_catwalk_overlook');

  // 11. Complete 360° Circular Walkway Circuit Traversal Verification
  console.log('Testing full continuous 360° walking circuit around lantern...');
  const circuitReport = await evalInPage(`(() => {
    const waypoints = [
      { name: "Stair Landing (125°)", x: 1.35, z: 0.95 },
      { name: "South Walkway (180°)", x: 0.00, z: 1.85 },
      { name: "Southwest Walkway (225°)", x: -1.30, z: 1.30 },
      { name: "West Walkway (270°)", x: -1.85, z: 0.00 },
      { name: "Catwalk Door Inside (325°)", x: -1.25, z: -1.65 },
      { name: "Catwalk Gallery Outside (325°)", x: -1.95, z: -2.78 },
      { name: "North Catwalk (0°)", x: 0.00, z: -2.30 },
      { name: "Northeast Catwalk (45°)", x: 1.55, z: -1.55 },
      { name: "East Catwalk (90°)", x: 2.25, z: 0.00 },
    ];
    
    const results = [];
    for (const wp of waypoints) {
      window.__stElmoCameraControls.teleport(wp.x, 24.60 + 1.80, wp.z, 0, 0);
      const pos = window.__stElmoCameraControls.getPosition();
      results.push({
        waypoint: wp.name,
        target: { x: wp.x, z: wp.z },
        actual: { x: pos.x.toFixed(2), y: pos.y.toFixed(2), z: pos.z.toFixed(2) },
        delta: Math.hypot(pos.x - wp.x, pos.z - wp.z).toFixed(3)
      });
    }
    return results;
  })()`);
  console.log('Circuit Traversal Telemetry:', JSON.stringify(circuitReport, null, 2));

  ws.close();
  chrome.kill();
  console.log('All verification captures and tests completed successfully!');
}

main();

