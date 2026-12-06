import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const spatialHierarchy = await import('../../lib/archive/spatialHierarchy.ts');
const source = readFileSync(new URL('../../components/archive/diagnostics/ArchiveRendererInstrumentation.ts', import.meta.url), 'utf8');
function load(window = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText,
    { exports, window, performance, console: { warn() {} } });
  return exports;
}
function fixture() {
  const gl = { info: { autoReset: true, render: { calls: 0, triangles: 0 }, programs: [] }, target: null,
    getRenderTarget() { return this.target; },
    render(...args) { return this.body?.(...args); },
    renderBufferDirect(...args) { this.last = args; this.info.render.calls++; this.info.render.triangles += 2; return 42; },
  };
  return gl;
}

test('subscene draw readiness gates colour submission while depth work remains available', () => {
  const gl = fixture(), broker = load().archiveRendererInstrumentation(gl);
  const original = gl.renderBufferDirect;
  const off = broker.drawGate((_camera, _scene, _geometry, material) => material.depth === true);
  gl.renderBufferDirect(null, null, null, { depth: false });
  assert.equal(gl.info.render.calls, 0);
  gl.renderBufferDirect(null, null, null, { depth: true });
  assert.equal(gl.info.render.calls, 1);
  off(); assert.equal(gl.renderBufferDirect, original);
});
test('one owner across module reloads, arbitrary cleanup order, remount and gate isolation', () => {
  const window = {}; const a = load(window), b = load(window), gl = fixture();
  const original = gl.render, direct = gl.renderBufferDirect;
  const broker = a.archiveRendererInstrumentation(gl);
  assert.equal(broker, b.archiveRendererInstrumentation(gl));
  let calls = 0; gl.body = () => ++calls;
  const off = broker.subscribe({}); const wrapped = gl.render;
  const off2 = broker.subscribe({}); const gate = broker.gate(() => false);
  assert.equal(gl.render, wrapped);
  off(); off(); off2(); window.__archiveRendererDiagnosticsEnabled = false;
  gl.render({}, {}); assert.equal(calls, 0);
  gate(); assert.equal(gl.render, original); assert.equal(gl.renderBufferDirect, direct); assert.equal(gl.info.autoReset, true);
  const remount = broker.subscribe({}); assert.equal(gl.render, wrapped); remount();
});
test('forwards all arguments and receiver; isolates observers but propagates native failures', () => {
  const gl = fixture(), broker = load().archiveRendererInstrumentation(gl);
  broker.subscribe({ beforeRender() { throw Error('observer'); }, afterRender() { throw Error('observer'); }, afterDraw() { throw Error('observer'); } });
  const receiver = { body: (...args) => args };
  const args = [{}, {}, 'extra']; assert.deepEqual(gl.render.apply(receiver, args), args);
  const drawArgs = [{}, null, {}, {}, {}, null]; assert.equal(gl.renderBufferDirect(...drawArgs), 42); assert.deepEqual(gl.last, drawArgs);
  const error = Error('native position'); gl.body = () => { throw error; };
  assert.throws(() => gl.render({}, {}), e => e === error);
});
test('nested probes and shadow draws are exclusive; stack unwinds on renderer error', () => {
  const gl = fixture(), broker = load().archiveRendererInstrumentation(gl);
  const scene = {}, main = {}, probe = {}, shadow = {}, target = {};
  const draws = [], renders = [];
  broker.subscribe({ afterDraw(e) { draws.push(e); }, afterRender(e) { renders.push(e.depth); } });
  gl.body = (_, camera) => {
    if (camera === main) {
      gl.target = target; gl.renderBufferDirect(shadow, null, {}, {}, {}, null); gl.target = null;
      gl.render(scene, probe);
    }
    gl.renderBufferDirect(camera, scene, {}, {}, {}, null);
  };
  gl.render(scene, main);
  assert.deepEqual(draws.map(e => [e.mainColor, e.calls]), [[false, 1], [true, 1], [true, 1]]);
  assert.equal(draws.filter(e => e.mainColor && e.render.args[1] === main).length, 1);
  assert.deepEqual(renders, [1, 0]);
  gl.body = () => { throw Error('native'); }; assert.throws(() => gl.render(scene, main));
  gl.body = () => {}; gl.render(scene, main); assert.equal(renders.at(-1), 0);
});
test('collector GPU query survives nesting, waits for async result, closes on native failure and cleans up', () => {
  const window = { __archivePerfRecorderActive: true };
  const gl = fixture(), scene = {}, camera = { position: { x: 0, z: 0 } }, probe = {};
  let active = null, available = false, created = 0, deleted = 0, ended = 0;
  const context = {
    CURRENT_QUERY: 1, QUERY_RESULT_AVAILABLE: 2, QUERY_RESULT: 3,
    getExtension: () => ({ TIME_ELAPSED_EXT: 4, GPU_DISJOINT_EXT: 5 }),
    createQuery: () => ({ id: ++created }), getQuery: () => active,
    beginQuery(_, query) { assert.equal(active, null); active = query; },
    endQuery() { assert.ok(active); active = null; ended++; },
    getQueryParameter(_, key) { return key === 2 ? available : 2_000_000; },
    getParameter: () => false, deleteQuery() { deleted++; },
  };
  gl.getContext = () => context; gl.info.memory = { geometries: 0, textures: 0 };
  gl.info.reset = () => { gl.info.render.calls = 0; gl.info.render.triangles = 0; };
  gl.domElement = { width: 100, height: 100 };
  let effect, flush;
  const exports = {};
  const source = readFileSync(new URL('../../components/archive/diagnostics/ArchivePerfCollector.tsx', import.meta.url), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React } }).outputText, {
    exports, window, performance, console,
    require(name) {
      if (name === 'react') return { useEffect(fn) { effect = fn; }, useRef: value => ({ current: value }) };
      if (name === '@react-three/fiber') return { useThree: () => ({ gl, scene, camera }), addAfterEffect(fn) { flush = fn; return () => {}; } };
      if (name === './ArchiveRendererInstrumentation') return load(window);
      if (name === '@/lib/archive/spatialHierarchy') return spatialHierarchy;
      throw Error(name);
    },
  });
  exports.ArchivePerfCollector({}); const cleanup = effect();
  gl.body = (_, cam) => { if (cam === camera) gl.render(scene, probe); gl.renderBufferDirect(cam, scene, {}, {}, {}, null); };
  gl.render(scene, camera); assert.equal(created, 1); assert.equal(ended, 1); assert.equal(active, null);
  flush(); assert.equal(window.__archivePerfFrame.sceneDrawCalls, 1);
  gl.render(scene, camera); assert.equal(created, 1); // unavailable query retained
  available = true; flush(); assert.equal(deleted, 1); assert.equal(window.__archiveGpuTiming.lastMs, 2);
  const error = Error('native'); gl.body = () => { throw error; };
  assert.throws(() => gl.render(scene, camera), e => e === error);
  assert.equal(active, null); assert.equal(ended, 2);
  cleanup(); assert.equal(deleted, 2); assert.equal(window.__archiveGpuTiming, undefined);
});

test('Repository accounting separates transmission, normal, shadow and reflection work from unique content', () => {
  const window = { __archivePerfRecorderActive: true }, gl = fixture(), scene = {}, camera = {};
  gl.getContext = () => null;
  gl.info.memory = { geometries: 1, textures: 0 };
  gl.info.reset = () => { gl.info.render.calls = gl.info.render.triangles = 0; };
  gl.domElement = { width: 100, height: 100 };
  let effect, flush;
  const exports = {};
  const collector = readFileSync(new URL('../../components/archive/diagnostics/ArchivePerfCollector.tsx', import.meta.url), 'utf8');
  vm.runInNewContext(ts.transpileModule(collector, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React } }).outputText, {
    exports, window, performance, console,
    require(name) {
      if (name === 'react') return { useEffect(fn) { effect = fn; }, useRef: value => ({ current: value }) };
      if (name === '@react-three/fiber') return { useThree: () => ({ gl, scene, camera }), addAfterEffect(fn) { flush = fn; return () => {}; } };
      if (name === './ArchiveRendererInstrumentation') return load(window);
      if (name === '@/lib/archive/spatialHierarchy') return spatialHierarchy;
      throw Error(name);
    },
  });
  exports.ArchivePerfCollector({}); const cleanup = effect();
  try {
    const root = { name: 'archive-repository-zone-root' };
    const object = { uuid: 'door', name: 'door', type: 'Mesh', parent: root };
    const geometry = { uuid: 'geometry' }, material = {}, shadowCamera = {}, probe = {};
    const color = { width: 100, height: 100 }, transmission = { width: 100, height: 100 };
    let normal = false;
    const draw = (cam, mat) => gl.renderBufferDirect(cam, scene, geometry, mat, object, null);
    gl.body = (_, cam) => {
      if (cam === probe) { draw(cam, material); return; }
      if (normal) { draw(cam, { isMeshNormalMaterial: true }); return; }
      gl.target = {}; draw(shadowCamera, { isMeshDepthMaterial: true });
      gl.target = transmission; draw(cam, material);
      gl.target = color; draw(cam, material);
    };
    gl.target = color; gl.render(scene, camera);
    normal = true; gl.render(scene, camera);
    gl.render(scene, probe); flush();
    const frame = window.__archivePerfFrame;
    assert.equal(frame.repositoryCalls, 3);
    assert.equal(frame.repositoryTriangles, 6);
    assert.equal(frame.repositoryUniqueTriangles, 2);
    const passes = Object.fromEntries(frame.repositoryPasses.map(pass => [pass.name, pass.triangles]));
    assert.deepEqual(passes, { shadow: 2, 'main-transmission': 2, 'main-color': 2, 'main-normal': 2, reflection: 2 });
    assert.equal(Object.values(passes).reduce((a, b) => a + b), 10);
    assert.equal(window.__archiveRepositorySubmissions.door.triangles, 6);
  } finally { cleanup(); }
});
