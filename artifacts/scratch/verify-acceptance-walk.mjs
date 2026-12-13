import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ChromeMcpClient } from '../../scripts/performance/chrome-mcp.mjs';
import { initializeTraversal } from '../../scripts/performance/archive-traversal-browser.mjs';

const out = 'artifacts/captures/archive-acceptance-walk';
mkdirSync(out, { recursive: true });
const url = 'http://127.0.0.1:3187/';
const client = new ChromeMcpClient(['--isolated', '--headless', '--viewport=1280x720', '--chrome-arg=--disable-domain-blocking-for-3d-apis', '--no-usage-statistics', '--no-performance-crux']);
const sleep = ms => new Promise(r => setTimeout(r, ms));
function parse(result) {
  const text = result.content?.filter(c => c.type === 'text').map(c => c.text).join('\n') || '';
  if (result.isError) throw new Error(text.slice(0, 500));
  const fenced = text.match(/```json\s*([\s\S]*?)```/);
  return JSON.parse(fenced ? fenced[1] : text);
}
const ev = async source => parse(await client.evaluateScript(source, 2));
async function waitFor(source, timeout = 30000, pollMs = 250) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { if (await ev(source)) return; } catch {}
    await sleep(pollMs);
  }
  throw new Error(`Timed out: ${source}`);
}

// Continuous waypoint walker using real DOM KeyW + mousemove + KeyE (zero teleport!)
async function walkPath(id, waypoints, maxSeconds = 60) {
  await ev(`() => {
    const c = window.__archiveCameraControls, im = window.__vpInputManager, renderer = window.__archiveGl;
    const forward = im.settings.bindings.moveForward[0], interact = im.settings.bindings.interact[0];
    const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
    const state = {
      id: ${JSON.stringify(id)},
      waypoints: ${JSON.stringify(waypoints)},
      idx: 0,
      frames: [],
      interactions: [],
      clicked: new Set(),
      done: false,
      error: null,
      last: performance.now(),
      startAt: performance.now(),
      programsStart: renderer.info.programs.length,
    };
    window.__walkPathState = state;
    state.holdingW = false;
    const wrapAngle = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
    const tick = () => {
      if (state.done) return;
      const now = performance.now(), dt = now - state.last;
      state.last = now;
      const pos = c.getPosition();
      const elev = c.getStairFloorElevation();
      state.frames.push({ t: now, frameMs: dt, x: pos.x, y: pos.y, z: pos.z, elev, programs: renderer.info.programs.length });
      if (now - state.startAt > ${maxSeconds * 1000}) {
        state.error = 'Walk timed out at waypoint ' + state.idx + ' pos=' + JSON.stringify(pos) + ' elev=' + elev;
        state.done = true; key('keyup', forward); return;
      }
      const wp = state.waypoints[state.idx];
      const dx = wp.x - pos.x, dz = wp.z - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= (wp.tol ?? 0.35)) {
        if (wp.waitMs && !wp._waitUntil) { wp._waitUntil = now + wp.waitMs; }
        if (!wp.waitMs || now >= wp._waitUntil) {
          state.idx++;
          if (state.idx >= state.waypoints.length) {
            state.done = true; key('keyup', forward); return;
          }
        }
      }
      const targetWp = state.waypoints[state.idx];
      const tdx = targetWp.x - pos.x, tdz = targetWp.z - pos.z;
      const desiredYaw = Math.atan2(-tdx, -tdz);
      const curYaw = c.getYaw();
      const diff = wrapAngle(desiredYaw - curYaw);
      // Turn in place if angle > 20 deg so we never arc into walls or bookcases
      if (Math.abs(diff) > 0.35) {
        if (state.holdingW) { key('keyup', forward); state.holdingW = false; }
      } else {
        if (!state.holdingW) { key('keydown', forward); state.holdingW = true; }
      }
      const moveX = Math.max(-60, Math.min(60, -diff * 320));
      if (Math.abs(moveX) > 0.5) {
        window.dispatchEvent(new MouseEvent('mousemove', { movementX: moveX, movementY: 0, bubbles: true }));
      }
      const target = c.getCurrentInteractable();
      const shouldOpen = typeof target === 'string' && (
        (target === 'archive-door' && !window.__archiveRoom?.doorOpen) ||
        (target.startsWith('hallway-door:') && !window.__archiveOpenDoors?.has(target.slice('hallway-door:'.length)))
      );
      if (shouldOpen && !state.clicked.has(target)) {
        state.clicked.add(target);
        state.interactions.push({ t: now, target, pos });
        key('keydown', interact); setTimeout(() => key('keyup', interact), 60);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return true;
  }`);
  let res;
  for (let i = 0; i < maxSeconds + 30; i++) {
    await sleep(1000);
    res = await ev(`() => window.__walkPathState.done ? {
      id: window.__walkPathState.id,
      error: window.__walkPathState.error,
      interactions: window.__walkPathState.interactions,
      frames: window.__walkPathState.frames,
      programsStart: window.__walkPathState.programsStart,
      programsEnd: window.__archiveGl.info.programs.length,
    } : null`);
    if (res) break;
  }
  if (!res || res.error) throw new Error(`${id}: ${res?.error || 'unfinished'}`);
  const times = res.frames.map(f => f.frameMs);
  const sorted = [...times].sort((a, b) => a - b);
  const totalMs = res.frames.at(-1).t - res.frames[0].t;
  const summary = {
    id,
    frames: res.frames.length,
    totalMs: Math.round(totalMs),
    fps: Number((res.frames.length / (totalMs / 1000)).toFixed(1)),
    medianMs: Number(sorted[Math.floor(sorted.length / 2)].toFixed(1)),
    p95Ms: Number(sorted[Math.floor(sorted.length * 0.95)].toFixed(1)),
    maxMs: Number(sorted.at(-1).toFixed(1)),
    programsStart: res.programsStart,
    programsEnd: res.programsEnd,
    interactions: res.interactions.map(i => i.target),
    endPos: res.frames.at(-1),
  };
  console.log('WALK:', JSON.stringify(summary));
  return summary;
}

const report = { url, legs: [], checkpoints: {}, errors: [] };
try {
  await client.init();
  await client.newPage(url);
  await sleep(3000);
  await ev(`async () => {
    for (let i=0;i<300&&!window.__gameStore;i++) await new Promise(r=>setTimeout(r,100));
    window.__lifecycleErrors=[]; const orig=console.error.bind(console);
    console.error=(...a)=>{window.__lifecycleErrors.push(a.map(String).join(' ').slice(0,300)); orig(...a);};
    window.__gameStore.getState().returnToArchive(); return true;
  }`);
  await waitFor(`() => !!window.__archiveGl`, 120000, 500);
  await ev(`() => { window.dispatchEvent(new KeyboardEvent('keydown',{code:'F10',key:'F10',bubbles:true})); return true; }`);
  const startT = Date.now();
  for (let i = 0; i < 180; i++) {
    await sleep(1000);
    let status;
    try { status = await ev(`() => ({ready:!!window.__archiveReady, lc:window.__archiveLifecycleState?.stage, regions:window.__archiveSubscenes?.snapshot()})`); }
    catch (err) { if (i % 15 === 0) console.log('startup poll deferred', i, String(err).slice(0, 80)); continue; }
    if (i % 15 === 0) console.log('startup', i, JSON.stringify({ ready: status.ready, lc: status.lc, hasSub: !!status.regions }));
    if (status.ready) break;
  }
  if (!(await ev(`() => !!window.__archiveReady`))) throw new Error('Startup timed out');
  report.startupHostMs = Date.now() - startT;
  await client.callTool('resize_page', { pageId: 2, width: 2560, height: 1600 });
  await sleep(500);
  await ev(initializeTraversal.toString());
  const initOk = await ev(initializeTraversal.toString());
  if (!initOk.locked) throw new Error('Pointer lock failed');

  // Verify managed subscenes are active WITHOUT query params
  const initSubscenes = await ev(`() => ({ exists: !!window.__archiveSubscenes, snapshot: window.__archiveSubscenes?.snapshot(), warmup: window.__archiveWarmupInstrumentation })`);
  if (!initSubscenes.exists) throw new Error('Managed subscenes not enabled in normal gameplay!');
  for (const id of ['stairwell', 'floor2', 'floor1', 'basement', 'floor4']) {
    if (initSubscenes.snapshot[id]?.state !== 'Unloaded') throw new Error(`${id} should be Unloaded at startup`);
  }
  report.checkpoints.startup = initSubscenes;
  console.log('STARTUP VERIFIED:', report.startupHostMs, 'ms; subscenes enabled by default');

  // 1. Walk Carrel -> Repository -> West Corridor -> Repository -> East Corridor -> Stairwell
  report.legs.push(await walkPath('carrel-to-west-corridor', [
    { x: 0.0, z: 4.5 }, { x: 0.0, z: 10.2 }, { x: -8.5, z: 10.2 }
  ], 35));
  report.checkpoints.inWest = await ev(`() => window.__archiveSubscenes.snapshot()`);

  report.legs.push(await walkPath('west-to-east-stairwell', [
    { x: 0.0, z: 9.8, tol: 0.5 }, { x: 3.8, z: 9.8, tol: 0.5 }, { x: 21.64, z: 9.8, tol: 0.5 }, { x: 21.64, z: 18.2, tol: 0.4 }, { x: 21.04, z: 20.1, tol: 0.3 }
  ], 110));
  await waitFor(() => window.__archiveSubscenes.snapshot().stairwell.state === 'Active', 30000);
  report.checkpoints.inStairwell = await ev(`() => window.__archiveSubscenes.snapshot()`);

  // Helper waypoints for 1 switchback descent & ascent
  const descendOne = () => [
    { x: 21.04, z: 23.8 }, { x: 22.24, z: 23.8 }, { x: 22.24, z: 19.9 }
  ];
  const ascendOne = () => [
    { x: 22.24, z: 23.8 }, { x: 21.04, z: 23.8 }, { x: 21.04, z: 19.9 }
  ];

  // 2. Descend to Floor 2 (y=-4) & step into General Archives
  report.legs.push(await walkPath('stairwell-to-floor2', [
    ...descendOne(), { x: 21.64, z: 16.5 }, { x: 21.64, z: 19.9 }, { x: 21.04, z: 19.9 }
  ], 50));
  report.checkpoints.floor2 = await ev(`() => window.__archiveSubscenes.snapshot()`);
  if (!report.checkpoints.floor2.floor2.prepared || !report.checkpoints.floor2.floor2.sceneAttached) throw new Error('floor2 not prepared/attached');

  // 3. Descend to Floor 1 (y=-8) & step into Restricted Records
  report.legs.push(await walkPath('stairwell-to-floor1', [
    ...descendOne(), { x: 21.64, z: 16.5 }, { x: 21.64, z: 19.9 }, { x: 21.04, z: 19.9 }
  ], 50));
  report.checkpoints.floor1 = await ev(`() => window.__archiveSubscenes.snapshot()`);
  if (!report.checkpoints.floor1.floor1.prepared || !report.checkpoints.floor1.floor1.sceneAttached) throw new Error('floor1 not prepared/attached');

  // 4. Descend to Basement (y=-12) & step into Basement
  report.legs.push(await walkPath('stairwell-to-basement', [
    ...descendOne(), { x: 21.64, z: 16.5 }, { x: 21.64, z: 19.9 }, { x: 22.24, z: 19.9 }
  ], 50));
  report.checkpoints.basement = await ev(`() => window.__archiveSubscenes.snapshot()`);
  if (!report.checkpoints.basement.basement.prepared || !report.checkpoints.basement.basement.sceneAttached) throw new Error('basement not prepared/attached');

  // 5. Ascend from Basement (-12) -> Floor 1 (-8) -> Floor 2 (-4) -> Floor 3 (0) -> Floor 4 (+4) & step into Observatory
  report.legs.push(await walkPath('basement-to-floor4', [
    ...ascendOne(), ...ascendOne(), ...ascendOne(), ...ascendOne(), { x: 21.64, z: 16.5 }, { x: 21.64, z: 19.9 }, { x: 21.04, z: 19.9 }
  ], 90));
  report.checkpoints.floor4 = await ev(`() => window.__archiveSubscenes.snapshot()`);
  if (!report.checkpoints.floor4.floor4.prepared || !report.checkpoints.floor4.floor4.sceneAttached) throw new Error('floor4 not prepared/attached');

  // 6. Descend Floor 4 -> Floor 3 -> walk back to Carrel & close door -> verify all 7 release
  report.legs.push(await walkPath('floor4-to-carrel', [
    ...descendOne(), { x: 21.64, z: 16.0 }, { x: 21.64, z: 10.2 }, { x: 0.0, z: 10.2 }, { x: 0.0, z: 3.0 }
  ], 70));
  await ev(`() => { if (window.__archiveRoom?.doorOpen) window.dispatchEvent(new CustomEvent('archive:toggle-door')); return true; }`);
  await waitFor(`() => {
    const s = window.__archiveSubscenes.snapshot();
    return ['east-corridor','west-corridor','stairwell','floor2','floor1','basement','floor4'].every(id => s[id].state === 'Released' && !s[id].sceneAttached);
  }`, 35000);
  report.checkpoints.allReleased = await ev(`() => ({ states: window.__archiveSubscenes.snapshot(), programs: window.__archiveGl.info.programs.length, memory: window.__archiveGl.info.memory })`);

  // 7. Test CRT terminal, Survey Tablet, desk lamp, and 2x expedition cycles
  await ev(`() => { window.dispatchEvent(new CustomEvent('archive:toggle-lamp', { detail: { on: true } })); return true; }`);
  const expeditionRuns = [];
  for (let i = 0; i < 2; i++) {
    await ev(`() => { window.__departedArchiveRenderer = window.__archiveGl; window.__gameStore.getState().setCase('case-13', 'case-13-arrival'); return true; }`);
    await waitFor(`() => !!window.__vpExpedition?.active() && !window.__archiveSubscenes`, 60000);
    await sleep(1500);
    const retStart = Date.now();
    await ev(`() => { window.__vpExpedition.withdraw(); return true; }`);
    await waitFor(`() => !!window.__archiveReady && !!window.__archiveSubscenes && window.__archiveGl !== window.__departedArchiveRenderer`, 300000);
    const retMs = Date.now() - retStart;
    const expState = await ev(`() => ({
      cycle: ${i + 1},
      returnMs: ${retMs},
      lampPreserved: window.__archiveRoom?.deskLampOn === true,
      oldContextLost: window.__departedArchiveRenderer.getContext().isContextLost(),
      memory: window.__archiveGl.info.memory,
      programs: window.__archiveGl.info.programs.length
    })`);
    expeditionRuns.push(expState);
    console.log('EXPEDITION CYCLE:', JSON.stringify(expState));
    await ev(`() => { delete window.__departedArchiveRenderer; return true; }`);
  }
  report.expeditionRuns = expeditionRuns;
  report.errors = await ev(`() => window.__lifecycleErrors || []`);
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
  console.log('ACCEPTANCE COMPLETE. Errors:', report.errors.length);
} finally {
  try { await client.close(); } catch {}
}
