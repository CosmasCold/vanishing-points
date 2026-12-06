import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ChromeMcpClient } from "./chrome-mcp.mjs";
import { initializeTraversal, startTraversal, readTraversal, captureTraversalPng } from './archive-traversal-browser.mjs';

/** Continuous first-person traversal across the Archive, driven through the
 * shared camera controller. Records frame timing, frame luminance, draw calls
 * and linked program count at each sample so lighting discontinuities, shadow
 * popping and runtime shader compilation show up as data.
 *
 *   node scripts/performance/archive-lighting-traversal.mjs <outDir>
 */
const outDir = process.argv[2] || "artifacts/captures/archive-realism/archive-traversal";
const requested = new URL(process.env.ARCHIVE_URL || "http://127.0.0.1:3000/");
// The production build only mounts the F10 steady-state recorder behind this
// explicit opt-in; without it the recorder keys are silently inert.
requested.searchParams.set("archiveDiagnostics", "1");
const base = requested.toString();
const legFilter = process.env.ARCHIVE_LEGS ? new Set(process.env.ARCHIVE_LEGS.split(",")) : null;
const passes = Math.max(1, +(process.env.ARCHIVE_PASSES || 1));
// Same probe for every snapshot, so A/B comparisons use identical accounting.
const probe = `() => ({ pageMs: +performance.now().toFixed(1),
  heapBytes: performance.memory?.usedJSHeapSize ?? null,
  geometries: window.__archiveGl?.info?.memory?.geometries ?? null,
  textures: window.__archiveGl?.info?.memory?.textures ?? null,
  programs: window.__archiveGl?.info?.programs?.length ?? null,
  zoneMode: window.__archiveVisibilityState?.zoneCullingMode ?? null,
  activeZones: window.__archiveVisibilityState?.activeZones ?? null,
  visibilityEvents: (window.__archiveVisibilityEvents ?? []).length })`;

const RUNS = process.env.ARCHIVE_RUNS_JSON ? JSON.parse(process.env.ARCHIVE_RUNS_JSON) : [
  { id: "carrel-to-repository", from: [0.0, 1.75, 2.0], yaw: Math.PI, seconds: 9 },
  { id: "repository-across", from: [-2.6, 1.75, 7.4], yaw: Math.PI, seconds: 9 },
  { id: "corridor-east", from: [4.9, 1.75, 11.45], yaw: -Math.PI / 2, seconds: 12 },
  { id: "corridor-west", from: [-4.9, 1.75, 8.55], yaw: Math.PI / 2, seconds: 12 },
  { id: "carrel-perimeter", from: [2.6, 1.75, 4.9], yaw: Math.PI * 0.62, seconds: 7 },
];

const client = new ChromeMcpClient([
  "--isolated", "--headless", `--viewport=${process.env.ARCHIVE_VIEWPORT || '1280x720'}`,
  "--no-usage-statistics", "--no-performance-crux",
]);

function parse(result) {
  const text = (result.content ?? []).filter((i) => i.type === "text").map((i) => i.text).join("\n");
  if (result.isError) throw new Error(text);
  const m = text.match(/```json\s*([\s\S]*?)\s*```/);
  return m ? JSON.parse(m[1]) : text;
}

try {
  mkdirSync(outDir, { recursive: true });
  await client.init();
  const bootStart = Date.now();
  await client.newPage(base);
  await new Promise((r) => setTimeout(r, 3000));
  parse(await client.evaluateScript(`async () => {
    for (let i = 0; i < 150 && !window.__gameStore && !window.__repositoryPrototype; i++) await new Promise(r => setTimeout(r, 100));
    window.__shotErrors = [];
    const orig = console.error.bind(console);
    console.error = (...a) => { window.__shotErrors.push(a.map(String).join(" ").slice(0, 200)); orig(...a); };
    window.__gameStore?.getState().returnToArchive?.();
    return true;
  }`, 2));
  let ready = false;
  for (let i = 0; i < 150; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    if (parse(await client.evaluateScript(`async () => Boolean(window.__archiveReady)`, 2))) { ready = true; break; }
  }
  console.log("ready", ready);
  if (!ready) throw new Error('Archive did not reach readiness');
  const startupHostMs = Date.now() - bootStart;
  const perfTiming = parse(await client.evaluateScript(`async () => {
    const nav = performance.getEntriesByType('navigation')[0];
    const paint = performance.getEntriesByName('first-contentful-paint')[0];
    return { navigationMs: nav ? +(nav.domContentLoadedEventEnd + (nav.responseEnd - nav.requestStart)).toFixed(0) : null,
      domContentLoadedMs: nav ? +nav.domContentLoadedEventEnd.toFixed(0) : null,
      firstContentfulPaintMs: paint ? +paint.startTime.toFixed(0) : null };
  }`, 2));
  console.log('timing', JSON.stringify(perfTiming));
  const prototypeStartup = parse(await client.evaluateScript(`() => {
    if (!window.__repositoryPrototype) return null;
    const renderer=window.__archiveGl,context=renderer.getContext(),debug=context.getExtension('WEBGL_debug_renderer_info');
    return {stats: window.__repositoryPrototype.stats(), programTrace: window.__archiveProgramTrace ?? [], shaderOperations: window.__archiveShaderOperations ?? [],
      configuration:{width:renderer.domElement.width,height:renderer.domElement.height,dpr:renderer.getPixelRatio(),shaderErrorChecks:renderer.debug.checkShaderErrors,shadowMapType:renderer.shadowMap.type,repositoryPropBatching:window.__archiveScene.getObjectByName('prototype-repository-source')?.userData.repositoryPropBatching??null,
        gpu:debug?context.getParameter(debug.UNMASKED_RENDERER_WEBGL):context.getParameter(context.RENDERER),userAgent:navigator.userAgent}};
  }`, 2));
  if (prototypeStartup) writeFileSync(join(outDir, 'prototype-startup.json'), JSON.stringify(prototypeStartup, null, 2));
  // Reuse the production F10 recorder, including its shader-operation trace.
  // Retain its Blob in this isolated harness so the report isn't lost with the
  // disposable browser's downloads directory.
  parse(await client.evaluateScript(`() => {
    const create = URL.createObjectURL;
    window.__traversalRestoreBlob = () => { URL.createObjectURL = create; };
    URL.createObjectURL = function(blob) {
      if (blob.type === 'application/json') window.__traversalReportBlob = blob;
      return create.call(this, blob);
    };
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F10' }));
    return true;
  }`, 2));
  const input = parse(await client.evaluateScript(initializeTraversal.toString(), 2));
  console.log('input', JSON.stringify(input));
  const readiness = parse(await client.evaluateScript(probe, 2));
  const report = { input, passes, startup: { hostMs: startupHostMs, ...perfTiming, ...readiness }, runs: [], startPrograms: readiness.programs };
  console.log('startup', JSON.stringify(report.startup));
  if (prototypeStartup) {
    const { png, ...capture } = parse(await client.evaluateScript(captureTraversalPng.toString(), 2));
    writeFileSync(join(outDir, 'matched-entry.png'), Buffer.from(png, 'base64'));
    report.entryCapture = capture;
  }
  const expected = RUNS.filter(run => !legFilter || legFilter.has(run.id));
  for (let pass = 0; pass < passes; pass++) for (const run of expected) {
    const id = passes > 1 ? `pass${pass + 1}-${run.id}` : run.id;
    const started = parse(await client.evaluateScript(`() => (${startTraversal.toString()})(${JSON.stringify({ ...run, id })})`, 2));
    if (!started.inputOk) throw new Error(`${id}: shared InputManager did not receive movement`);
    const frames = [], interactions = [];
    let done = null, pollTimeouts = 0;
    for (let attempt = 0; attempt < 400 && !done; attempt++) {
      await new Promise(r => setTimeout(r, 1500));
      let chunk;
      try {
        chunk = parse(await client.evaluateScript(readTraversal.toString(), 2));
      } catch (error) {
        // A single cold compilation can block the main thread past the DevTools
        // call timeout; the page keeps recording, so retry and keep the sample.
        pollTimeouts++;
        console.log(id, 'poll timed out', pollTimeouts, String(error?.message ?? error).slice(0, 100));
        continue;
      }
      // The page keeps every sample; replace rather than append so a read that
      // was lost to a long stall cannot duplicate or drop frames.
      frames.length = 0; frames.push(...chunk.frames);
      interactions.length = 0; interactions.push(...chunk.interactions);
      if (chunk.done) done = chunk;
    }
    if (!done) throw new Error(`${id}: traversal did not finish`);
    if (done.inputError) { console.log(id, done.inputError); continue; }
    // Per-frame samples must survive the summary spread (which also carries a
    // frame count named `frames`).
    const result = { id, pollTimeouts, ...done.summary, frames, interactions, programsBefore: done.programsBefore };
    if (run.crossing) {
      const { axis, coordinate, direction } = run.crossing;
      result.crossingVerified = direction * (result.startPosition?.[axis] ?? started.startPosition[axis]) < direction * coordinate && direction * result.endPosition[axis] > direction * coordinate;
      if (!result.crossingVerified) throw new Error(`${id}: player did not cross ${axis}=${coordinate}; ended at ${JSON.stringify(result.endPosition)}`);
    }
    report.runs.push(result);
    writeFileSync(join(outDir, "traversal-summary.json"), JSON.stringify(report, null, 2));
    console.log(id, JSON.stringify({
      fps: result.fps, p95: result.p95Ms, max: result.maxMs, programs: result.programs,
      distance: result.distance, interactions: result.interactions,
    }));
    // Same in-frame readback as archive-realism-shots: headless screenshots
    // don't composite this WebGL canvas with preserveDrawingBuffer disabled.
    const { png, ...capture } = parse(await client.evaluateScript(captureTraversalPng.toString(), 2));
    report.runs.at(-1).capture = capture;
    writeFileSync(join(outDir, `traverse-${id}.png`), Buffer.from(png, 'base64'));
  }
  if (prototypeStartup && process.env.ARCHIVE_PROTOTYPE_STATES === '1') {
    report.prototypeStates = [];
    const steps = [
      ['desk-on', `window.__repositoryPrototype.setDoors(false);window.__archiveCameraControls.teleport(0,1.75,7.6,Math.PI,0)`],
      ['desk-off', `const h=window.__archiveScene.userData.repositoryHybrid; if(h)h.setLamp(false);else window.dispatchEvent(new Event('repository:toggle-desk-lamp'));`],
      ['flashlight-on', `window.__setFlashlightEnabled(true);`],
      ['doors-open', `window.__archiveCameraControls.teleport(1.7,1.75,10,-Math.PI/2,0);window.__repositoryPrototype.setDoors(true);`],
      ['uv-off', `window.__setFlashlightEnabled(false);window.__archiveCameraControls.teleport(1.75,1.75,7.8,0,0);`],
      ['uv-on', `const h=window.__archiveScene.userData.repositoryHybrid;if(h)h.setUV(true);else window.dispatchEvent(new Event('repository:toggle-uv'));`],
    ];
    if (prototypeStartup.stats.mode === 'hybrid') steps.push(
      ['object-rest', `window.__archiveCameraControls.teleport(0,1.75,7.6,Math.PI,0);window.__setFlashlightEnabled(true);`],
      ['object-moved', `const h=window.__archiveScene.userData.repositoryHybrid;const name=h.dynamicObjects.find(n=>n.includes('camera'));if(!name)throw new Error('Movable camera missing');const object=window.__archiveScene.getObjectByName(name);const before=object.getWorldPosition(new window.__archiveThree.Vector3()).toArray();h.moveObject(name,[0.15,0,0]);window.__repositoryMoved={name,before,after:object.getWorldPosition(new window.__archiveThree.Vector3()).toArray()};`]);
    if (prototypeStartup.stats.connected) steps.push(
      ['carrel-desk-on', `window.__setFlashlightEnabled(false);window.__archiveCameraControls.teleport(1.6,1.75,2.8,0,-0.08);`],
      ['carrel-desk-off', `const h=window.__archiveScene.userData.repositoryHybrid;if(h)h.setCarrelLamp(false);else window.dispatchEvent(new Event('archive:toggle-lamp'));`],
      ['carrel-flashlight', `window.__setFlashlightEnabled(true);`],
      ['corridor-east', `window.__setFlashlightEnabled(false);window.__archiveCameraControls.teleport(8,1.75,10.2,-Math.PI/2,0);`],
      ['corridor-return', `window.__archiveCameraControls.teleport(8,1.75,10.2,Math.PI/2,0);`],
      ['corridor-west', `window.__archiveCameraControls.teleport(-8,1.75,9.8,Math.PI/2,0);`]);
    for (const [id, action] of steps) {
      const actionMs = parse(await client.evaluateScript(`() => {${action};return performance.now();}`,2));
      await new Promise(resolve => setTimeout(resolve,1500));
      const facts = parse(await client.evaluateScript(`() => {
        const scene=window.__archiveScene,T=window.__archiveThree,lights=[],doors=[];
        scene.traverse(o=>{if(o.isLight)lights.push({name:o.name,intensity:o.intensity,shadowMap:!!o.shadow?.map});const p=o.getWorldPosition(new T.Vector3());if(/^EntranceDoor(Left|Right)/.test(o.name)||(o.name==='door'&&Math.abs(p.x)<2&&Math.abs(p.z-6)<1))doors.push({name:o.name,quaternion:o.quaternion.toArray(),world:p.toArray()});});
        return {lights,doors,moved:window.__repositoryMoved??null,programs:window.__archiveGl.info.programs.length,frame:window.__archivePerfFrame};
      }`,2));
      const {png,...capture}=parse(await client.evaluateScript(captureTraversalPng.toString(),2));
      writeFileSync(join(outDir,`state-${id}.png`),Buffer.from(png,'base64'));
      report.prototypeStates.push({id,actionMs,...facts,capture});
      writeFileSync(join(outDir, 'traversal-summary.json'), JSON.stringify(report, null, 2));
    }
    const states = Object.fromEntries(report.prototypeStates.map(state => [state.id,state]));
    const task = state => state.lights.filter(light => /repository/.test(light.name) && /desk|task/.test(light.name) && !/bounce/.test(light.name)).reduce((sum,light)=>sum+light.intensity,0);
    const uv = state => state.lights.filter(light => /uv/i.test(light.name)).reduce((sum,light)=>sum+light.intensity,0);
    const movedDoors = states['doors-open'].doors.filter((door,index) => Math.abs(door.quaternion[3] - states['desk-on'].doors[index]?.quaternion[3]) > 0.1);
    const doorMotion = movedDoors.filter(door=>/^EntranceDoor/.test(door.name)).length;
    const moved = states['object-moved']?.moved;
    report.prototypeVerification = {
      taskSwitch: task(states['desk-on']) > 0.1 && task(states['desk-off']) < 0.01,
      uvSwitch: uv(states['uv-off']) < 0.01 && uv(states['uv-on']) > 1,
      flashlight: states['flashlight-on'].lights.some(light => light.name === 'investigator-flashlight-spot' && light.intensity > 0 && light.shadowMap),
      movingDoors: doorMotion === 4,
      movedObject: prototypeStartup.stats.mode !== 'hybrid' || (moved && Math.abs(moved.after[0]-moved.before[0]-.15) < 0.001),
      carrelDoor: !prototypeStartup.stats.connected || movedDoors.some(door=>door.name==='door'),
      carrelSwitch: !prototypeStartup.stats.connected || (
        states['carrel-desk-on'].lights.filter(light=>light.name.includes('archive:toggle-lamp:')).reduce((sum,light)=>sum+light.intensity,0)>.1 &&
        states['carrel-desk-off'].lights.filter(light=>light.name.includes('archive:toggle-lamp:')).reduce((sum,light)=>sum+light.intensity,0)<.01),
    };
    if (prototypeStartup.stats.connected && process.env.ARCHIVE_PROTOTYPE_INTERACTIONS === '1') {
      report.fixtureInteractions = parse(await client.evaluateScript(`async () => {
        const scene=window.__archiveScene,T=window.__archiveThree,c=window.__archiveCameraControls,im=window.__vpInputManager;
        const fixtures=[['archive-desk-lamp',[-1,1.75,1]],['repository-examination-lamp',[-2.2,1.75,11.2]],['repository-uv-wall-lamp',[1.75,1.75,7.8]]],results=[];
        for(const [name,position] of fixtures){
          const object=scene.getObjectByName(name);if(!object)throw new Error('Missing fixture '+name);
          const box=new T.Box3().setFromObject(object);if(box.isEmpty())throw new Error('Fixture lost its interaction geometry '+name);
          const origin=new T.Vector3(position[0],1.68,position[2]),targets=[box.getCenter(new T.Vector3())];
          // A gooseneck lamp's bounding-box centre can lie in empty air. Aim at
          // actual authored triangle centres, then prove a normal ray hit.
          object.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position,i=o.geometry.index,n=(i?.count??p.count)/3;
            for(let s=0;s<24;s++){const first=Math.floor(s*n/24)*3,point=new T.Vector3();for(let k=0;k<3;k++)point.add(new T.Vector3().fromBufferAttribute(p,i?i.getX(first+k):first+k));targets.push(point.multiplyScalar(1/3).applyMatrix4(o.matrixWorld));}});
          const target=targets.find(point=>new T.Raycaster(origin,point.clone().sub(origin).normalize(),0,2.4).intersectObject(object,true).length);
          if(!target)throw new Error('No reachable fixture surface '+name);
          const delta=target.clone().sub(origin);
          c.teleport(...position,Math.atan2(-delta.x,-delta.z),Math.atan2(delta.y,Math.hypot(delta.x,delta.z)));
          const match=name==='archive-desk-lamp'?'archive:toggle-lamp:task-light':name==='repository-examination-lamp'?'repository:toggle-desk-lamp:task-light':'repository-uv-inspection';
          const value=()=>{let result=0;scene.traverse(o=>{if(o.isLight&&o.name.includes(match))result+=o.intensity});return result};
          await new Promise(r=>setTimeout(r,500));const before=value();
          const code=im.settings.bindings.interact[0];window.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));window.dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true}));
          await new Promise(r=>setTimeout(r,500));const after=value();
          results.push({name,position:c.getPosition(),target:target.toArray(),before,after,changed:Math.abs(after-before)>.1});
        }
        return results;
      }`,2));
      report.prototypeVerification.fixtureInput = report.fixtureInteractions.every(result=>result.changed);
    }
  }
  report.endState = parse(await client.evaluateScript(probe, 2));
  report.prototype = parse(await client.evaluateScript(`() => window.__repositoryPrototype?.stats() ?? null`, 2));
  report.errors = parse(await client.evaluateScript(`async () => window.__shotErrors?.slice(0, 10) ?? []`, 2));
  report.nativePrograms = parse(await client.evaluateScript(`() => (window.__archiveGl?.info?.programs ?? []).map(p => ({ id: p.id, key: p.cacheKey }))`, 2));
  // Validate only after timing and captures: link-status reflection here cannot
  // hide a first-use stall or prepare a program before the measured traversal.
  report.programValidation = parse(await client.evaluateScript(`() => {
    const gl=window.__archiveGl.getContext();
    return {error:gl.getError(),failed:(window.__archiveGl.info.programs??[]).filter(p=>!gl.getProgramParameter(p.program,gl.LINK_STATUS)).map(p=>({id:p.id,log:gl.getProgramInfoLog(p.program)}))};
  }`,2));
  parse(await client.evaluateScript(`() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F10' }));
    window.__traversalRestoreBlob?.();
    return true;
  }`, 2));
  const recording = parse(await client.evaluateScript(`async () => window.__traversalReportBlob ? JSON.parse(await window.__traversalReportBlob.text()) : null`, 2));
  if (recording) writeFileSync(join(outDir, 'production-recording.json'), JSON.stringify(recording));
  else console.log('warning: F10 steady-state recording unavailable; traversal frames and PNGs are still authoritative');
  writeFileSync(join(outDir, "traversal-summary.json"), JSON.stringify(report, null, 2));
  console.log("errors", JSON.stringify(report.errors));
  if (report.programValidation.error || report.programValidation.failed.length) throw new Error('Rendered program validation failed: '+JSON.stringify(report.programValidation));
  if (report.prototypeVerification && Object.values(report.prototypeVerification).some(value=>!value)) throw new Error('Prototype dynamic lighting / door verification failed: '+JSON.stringify(report.prototypeVerification));
  if (report.runs.length !== expected.length * passes || report.runs.some(run => !run.movementObserved || run.inputError || !run.capture?.nonUniform)) {
    throw new Error('Traversal acceptance failed: missing movement, gameplay input, leg or nonuniform PNG; inspect saved report');
  }
} finally {
  client.close();
}

