import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ChromeMcpClient } from './chrome-mcp.mjs';
import { initializeTraversal, startTraversal, readTraversal, captureTraversalPng } from './archive-traversal-browser.mjs';

const out = process.argv[2] || 'artifacts/captures/archive-subscene-lifecycle';
const url = new URL(process.env.ARCHIVE_URL || process.env.ARCHIVE_BASE_URL || 'http://127.0.0.1:3192/?archiveSubscenes=1');
url.searchParams.set('archiveDiagnostics', '1');
const managed = url.searchParams.get('archiveSubscenes') === '1';
const client = new ChromeMcpClient(['--isolated', '--headless', `--viewport=${process.env.ARCHIVE_VIEWPORT || '2560x1600'}`, '--no-usage-statistics', '--no-performance-crux']);
const report = { url: url.href, managed, startedAt: new Date().toISOString(), runs: [], checkpoints: [], errors: [] };
mkdirSync(out, { recursive: true });
const save = () => writeFileSync(join(out, 'lifecycle-summary.json'), JSON.stringify(report, null, 2));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function parse(result) {
  const text = result.content?.filter(c => c.type === 'text').map(c => c.text).join('\n') || '';
  if (result.isError) throw new Error(text.slice(0, 500));
  const fenced = text.match(/```json\s*([\s\S]*?)```/); return JSON.parse(fenced ? fenced[1] : text);
}
const ev = async source => parse(await client.evaluateScript(source, 2));
const checkpoint = async label => {
  const value = await ev(`() => ({at:performance.now(), states:window.__archiveSubscenes?.snapshot(),
    memory:window.__archiveGl?.info.memory, programs:window.__archiveGl?.info.programs.length,
    heap:performance.memory?.usedJSHeapSize, releases:window.__archiveSubscenes?.releases,
    preparations:window.__archiveSubscenes?.preparations,
    latePrograms:window.__archiveSubscenes?.latePrograms, missedDeadlines:window.__archiveSubscenes?.missedDeadlines,
    deskLamp:window.__archiveScene?.getObjectByName('repository:toggle-desk-lamp:task-light')?.userData.lampOn,
    carrelLamp:window.__archiveRoom?.deskLampOn, doors:[...(window.__archiveOpenDoors || [])]})`);
  const programs = await ev(`() => window.__archiveGl?.info.programs.map(p=>({id:p.id,key:p.cacheKey})) || []`);
  writeFileSync(join(out,`${label}-programs.json`),JSON.stringify(programs,null,2));
  report.checkpoints.push({ label, ...value }); save(); console.log(label, JSON.stringify(value)); return value;
};
async function waitFor(source, timeout = 30000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { if (await ev(source)) return; } catch {}
    await sleep(250);
  }
  throw new Error(`Timed out: ${source}`);
}
async function walk(run) {
  await ev(`() => (${startTraversal.toString()})(${JSON.stringify(run)})`);
  let result;
  for (let i = 0; i < 400; i++) {
    await sleep(1000);
    try { result = await ev(readTraversal.toString()); } catch (error) { console.log('traversal poll deferred', String(error).slice(0, 100)); continue; }
    if (result.done) break;
  }
  if (!result?.done || result.inputError) throw new Error(`${run.id}: ${result?.inputError || 'unfinished'}`);
  const { frames, ...rest } = result;
  const row = { id: run.id, ...rest, frames };
  if (run.crossing) {
    const { axis, coordinate, direction } = run.crossing;
    row.crossingVerified = direction * row.startPosition[axis] < direction * coordinate && direction * row.summary.endPosition[axis] > direction * coordinate;
    if (!row.crossingVerified) throw new Error(`${run.id}: portal was not crossed; ${JSON.stringify(row.summary.endPosition)}`);
  }
  report.runs.push(row); save(); console.log(run.id, JSON.stringify(row.summary));
}

try {
  await client.init(); await client.newPage(url.href); await sleep(3000);
  await ev(`async () => {
    for (let i=0;i<300&&!window.__gameStore;i++) await new Promise(r=>setTimeout(r,100));
    window.__lifecycleErrors=[]; const original=console.error.bind(console);
    console.error=(...args)=>{window.__lifecycleErrors.push(args.map(String).join(' ').slice(0,500)); original(...args)};
    window.__gameStore.getState().returnToArchive(); return true;
  }`);
  await waitFor(`() => !!window.__archiveGl`, managed ? 120000 : 300000);
  await ev(`() => {window.dispatchEvent(new KeyboardEvent('keydown',{code:'F10',key:'F10',bubbles:true})); return true}`);
  const start = Date.now();
  for (let i = 0; i < 600; i++) {
    await sleep(1000);
    let status;
    try { status = await ev(`() => ({ready:!!window.__archiveReady, lifecycle:window.__archiveLifecycle?.getSnapshot?.().stage ?? window.__archiveLifecycleState?.stage, regions:window.__archiveSubscenes?.snapshot()})`); }
    catch (error) { console.log('startup poll deferred', String(error).slice(0, 100)); continue; }
    report.startupProgress = status; save();
    if (i % 15 === 0) console.log('startup', JSON.stringify(status));
    if (status.ready) break;
    if (status.lifecycle === 'error') throw new Error(`Archive initialization failed: ${JSON.stringify(status)}`);
  }
  if (!report.startupProgress?.ready) throw new Error('Archive readiness not reached');
  report.startupHostMs = Date.now() - start;
  report.startupBrowser = await ev(`() => ({at:performance.now(),warmup:window.__archiveWarmupInstrumentation, shaderOperations:window.__archiveShaderOperations?.slice(), resources:performance.getEntriesByType('resource').map(e=>({name:e.name,bytes:e.transferSize,duration:e.duration}))})`);
  await checkpoint('initial-ready');
  await ev(initializeTraversal.toString());
  if (process.env.ARCHIVE_LIFECYCLE_ONLY !== '1') {
  await walk({ id: 'cold-carrel-repository', from: [0,1.75,2], yaw: Math.PI, seconds: 9, crossing: {axis:'z',coordinate:6,direction:1} });
  for (let pass=0;pass<2;pass++) {
    await walk({id:`east-outbound-${pass}`,from:[0,1.75,10.2],yaw:-Math.PI/2,seconds:8,interactDoors:false,crossing:{axis:'x',coordinate:4.46,direction:1}});
    await walk({id:`east-return-${pass}`,from:[12,1.75,10.2],yaw:Math.PI/2,seconds:7,interactDoors:false,crossing:{axis:'x',coordinate:4.46,direction:-1}});
  }
  }
  await checkpoint('connection-round-trips');
  if (managed) {
    report.lifecycleAssertions = [];
    for (let cycle = 0; cycle < Number(process.env.ARCHIVE_LIFECYCLE_CYCLES || 2); cycle++) {
    const cycleLabel = label => cycle === 0 ? label : `${label}-cycle-${cycle + 1}`;
    await ev(`() => {
      // Repeat the same preparation scope. Leaving a newly opened side room
      // open would intentionally add its previously unseen native shader set.
      if(window.__archiveOpenDoors.has('CARREL 8-A')) window.dispatchEvent(new CustomEvent('archive:toggle-hallway-door',{detail:{label:'CARREL 8-A'}}));
      if(window.__archiveRoom.doorOpen) window.dispatchEvent(new CustomEvent('archive:toggle-door'));
      window.__archiveCameraControls.teleport(0,1.75,.2,0,0,0);return true;
    }`);
    await waitFor(`() => window.__archiveSubscenes.snapshot()['east-corridor'].state==='Released'`, 30000);
    const eastReleased = await checkpoint(cycleLabel('east-released-behind-opaque-carrel-door'));
    if (eastReleased.states['east-corridor'].sceneAttached) throw new Error('Released east resources remain in the render scene');
    await walk({ id:cycleLabel('east-rehydration-approach'),from:[0,1.75,.2],yaw:Math.PI,seconds:11,crossing:{axis:'z',coordinate:6,direction:1} });
    await waitFor(`() => window.__archiveSubscenes.snapshot()['east-corridor'].prepared`, 30000);
    const eastReady = await checkpoint(cycleLabel('east-ready-again'));
    if (eastReady.doors.includes('CARREL 8-A')) throw new Error('Closed side-room door state lost on return');
    if (eastReady.programs !== eastReleased.programs) throw new Error('East return created new shader programs');
    // Fixture setup uses the same hub events as normal interactions. Camera
    // relocation selects the occluded test room; traversal legs above use the
    // real input manager, pointer lock and collision throughout each crossing.
    await ev(`() => {
      window.dispatchEvent(new CustomEvent('repository:toggle-desk-lamp',{detail:{on:false}}));
      window.dispatchEvent(new CustomEvent('archive:toggle-lamp',{detail:{on:true}}));
      if(window.__archiveOpenDoors.has('CARREL 8-A')) window.dispatchEvent(new CustomEvent('archive:toggle-hallway-door',{detail:{label:'CARREL 8-A'}}));
      window.__archiveCameraControls.teleport(8,1.75,17.9,Math.PI,0,0);return true;
    }`);
    await waitFor(`() => window.__archiveSubscenes.snapshot()['carrel-repository'].state==='Released'`, 30000);
    const coreReleased = await checkpoint(cycleLabel('core-released-in-occluded-reading-room'));
    if (coreReleased.states['carrel-repository'].sceneAttached) throw new Error('Released core resources remain in the render scene');
    await ev(`() => {window.dispatchEvent(new CustomEvent('archive:toggle-hallway-door',{detail:{label:'CARREL 8-A'}}));return true}`);
    await waitFor(`() => window.__archiveSubscenes.snapshot()['carrel-repository'].prepared`, 30000);
    const returned = await checkpoint(cycleLabel('core-ready-with-fixtures-preserved'));
    if (returned.deskLamp !== false || returned.carrelLamp !== true) throw new Error('Fixture state lost on subscene return');
    if (returned.programs !== coreReleased.programs) throw new Error('Core return created new shader programs');
    if (returned.missedDeadlines.length) throw new Error('Occupied subscene missed readiness');
    report.lifecycleAssertions.push({cycle:cycle+1,shaderReuse:true,fixtureState:true,occupiedReadiness:true});
    }
    report.regionEvents = await ev(`() => window.__archiveSubscenes.events`);
  }
  report.shaderOperations = await ev(`() => window.__archiveShaderOperations?.slice() || []`);
  report.resourceOperations = await ev(`() => window.__archiveResourceEvents?.slice() || []`);
  report.errors = await ev(`() => window.__lifecycleErrors || []`);
  const {png,...capture} = await ev(captureTraversalPng.toString());
  writeFileSync(join(out,'final.png'),Buffer.from(png,'base64')); report.finalCapture = capture;
  if (managed && process.env.ARCHIVE_VERIFY_EXPEDITION !== '0') {
    await ev(`() => {window.__departedArchiveRenderer=window.__archiveGl; window.__gameStore.getState().setCase('case-13','case-13-arrival'); return true}`);
    await waitFor(`() => !!window.__vpExpedition?.active() && !window.__archiveSubscenes`, 60000);
    const departure = await ev(`() => ({caseId:window.__vpExpedition.active()?.caseId, regionsGone:!window.__archiveSubscenes})`);
    await sleep(2000);
    await ev(`() => {window.__vpExpedition.withdraw(); return true}`);
    await waitFor(`() => !!window.__archiveReady && !!window.__archiveSubscenes && window.__archiveGl!==window.__departedArchiveRenderer`, 600000);
    report.expedition = await ev(`() => ({departure:${JSON.stringify(departure)},returned:window.__gameStore.getState().session.phase==='archive',
      oldContextReleased:window.__departedArchiveRenderer.getContext().isContextLost(), oldPrograms:window.__departedArchiveRenderer.info.programs.length,
      oldProgramLeaseOwners:window.__departedArchiveRenderer[Symbol.for('vp.nativeProgramLeases')].activeOwners(),
      states:window.__archiveSubscenes.snapshot(),resources:window.__archiveSubscenes.resources()})`);
    if (!report.expedition.returned || !report.expedition.oldContextReleased || report.expedition.oldProgramLeaseOwners) throw new Error('Archive expedition resource lifecycle failed');
    await ev(`() => {delete window.__departedArchiveRenderer; return true}`);
  }
  report.status = report.errors.length ? 'browser-errors' : 'passed'; save();
  if (report.errors.length) throw new Error(JSON.stringify(report.errors));
} catch(error) {
  try { await checkpoint('failure'); report.errors = await ev(`() => window.__lifecycleErrors || []`); } catch {}
  report.status='failed'; report.failure=String(error.stack || error); save(); console.error(error); process.exitCode=1;
} finally { client.close(); }
