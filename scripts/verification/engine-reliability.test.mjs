import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

const { RegisteredTransformTracker, observeSubtreeTopology } = await import('../../lib/engine/trackedTransforms.ts');
const { mergeCompatibleGeometries, groupGeometriesByAttributes } = await import('../../lib/geometry/mergeCompatibleGeometries.ts');
const { captureRendererState, restoreRendererState } = await import('../../lib/engine/engineLifecycle.ts');

test('immutable static receivers are exempt from the per-frame transform sweep', () => {
  const tracker = new RegisteredTransformTracker();
  const staticPlate = new THREE.Object3D();
  const prop = new THREE.Object3D();
  const root = new THREE.Object3D();
  root.add(staticPlate, prop);
  tracker.register(staticPlate, { matrix: staticPlate.matrixWorld.clone() }, true);
  tracker.register(prop, { matrix: prop.matrixWorld.clone() }, false);

  assert.equal(tracker.anyChanged(), false);
  assert.equal(tracker.perFrameComparisons, 1, 'only movable receivers are compared');
  assert.equal(tracker.perFrameExemptions, 1, 'immutable plate is skipped');

  prop.position.x = 2;
  prop.updateMatrixWorld(true);
  assert.equal(tracker.anyChanged(), true, 'movable receiver changes are still observed');
  assert.equal(tracker.anyChanged(true), true, 'full passes can include immutable receivers');
});

test('detached receivers are pruned instead of compared', () => {
  const tracker = new RegisteredTransformTracker();
  const root = new THREE.Object3D();
  const mesh = new THREE.Mesh();
  root.add(mesh);
  tracker.register(mesh, { matrix: mesh.matrixWorld.clone() }, false);
  mesh.removeFromParent();
  tracker.anyChanged();
  assert.equal(tracker.size, 0);
  assert.equal(tracker.pruned, 1);
});

test('re-registering a receiver refreshes its matrix record without duplicating it', () => {
  const tracker = new RegisteredTransformTracker();
  const root = new THREE.Object3D();
  const mesh = new THREE.Mesh();
  root.add(mesh);
  tracker.register(mesh, { matrix: mesh.matrixWorld.clone() }, false);
  mesh.position.z = 3;
  mesh.updateMatrixWorld(true);
  assert.equal(tracker.anyChanged(), true);
  tracker.register(mesh, { matrix: mesh.matrixWorld.clone() }, false);
  assert.equal(tracker.size, 1);
  assert.equal(tracker.anyChanged(), false);
});

test('nested removal prunes static and movable receivers and observer disposal removes listeners', () => {
  const root = new THREE.Group(), branch = new THREE.Group(), nested = new THREE.Group();
  const fixed = new THREE.Mesh(), movable = new THREE.Mesh();
  root.add(branch); branch.add(nested); nested.add(fixed, movable);
  const tracker = new RegisteredTransformTracker();
  tracker.register(fixed, { matrix: fixed.matrixWorld.clone() }, true);
  tracker.register(movable, { matrix: movable.matrixWorld.clone() }, false);
  let changes = 0;
  const dispose = observeSubtreeTopology(root, () => changes++, node => tracker.unregisterSubtree(node));
  branch.remove(nested);
  assert.equal(tracker.size, 0);
  assert.equal(tracker.pruned, 2);
  assert.equal(changes, 1);
  nested.add(new THREE.Group());
  assert.equal(changes, 1, 'detached descendants no longer notify');
  branch.add(nested);
  assert.equal(changes, 2);
  dispose();
  nested.add(new THREE.Group());
  root.add(new THREE.Group());
  assert.equal(changes, 2, 'disposal removes nested and root listeners');
});

function box(withUv1) {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  if (withUv1) {
    const count = geometry.attributes.position.count;
    geometry.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return geometry;
}

test('mismatched uv1 attribute sets are merged in compatible groups and never dropped', () => {
  const without = [box(false), box(false)];
  const withUv1 = [box(true), box(true), box(true)];
  const groups = groupGeometriesByAttributes([...without, ...withUv1]);
  assert.equal(groups.length, 2, 'uv1 and uv-less geometry separate cleanly');

  const batches = mergeCompatibleGeometries([...without, ...withUv1]);
  assert.equal(batches.length, 2);
  const merged = batches.filter((batch) => batch.merged);
  assert.equal(merged.length, 2);
  assert.equal(merged.reduce((sum, batch) => sum + batch.sources.length, 0), 5);
  assert.ok(batches.some((batch) => batch.geometry.getAttribute('uv1')), 'authored uv1 survives');
  assert.ok(batches.some((batch) => !batch.geometry.getAttribute('uv1')), 'uv-less geometry survives');
  const triangles = merged[0].geometry.getAttribute('position').count / 3;
  assert.ok(triangles > 0);
  batches.forEach((batch) => batch.geometry.dispose());
});

test('a single geometry is passed through without being merged or disposed', () => {
  const geometry = box(false);
  const batches = mergeCompatibleGeometries([geometry]);
  assert.equal(batches.length, 1);
  assert.equal(batches[0].geometry, geometry);
  assert.equal(batches[0].merged, false);
  assert.deepEqual(batches[0].sources, []);
  geometry.dispose();
});

test('renderer state restoration binds the target last and keeps logical viewport/scissor values', () => {
  const calls = [];
  const snapshotViewport = new THREE.Vector4(0, 0, 1280, 720);
  const snapshotScissor = new THREE.Vector4(0, 0, 1280, 720);
  const target = { isWebGLRenderTarget: true };
  const renderer = {
    shadowMap: { enabled: true },
    autoClear: true,
    getRenderTarget: () => target,
    getActiveCubeFace: () => 2,
    getActiveMipmapLevel: () => 1,
    getClearColor: (out) => out.setRGB(0, 0, 0),
    getClearAlpha: () => 1,
    getViewport: (out) => out.copy(snapshotViewport),
    getScissor: (out) => out.copy(snapshotScissor),
    getScissorTest: () => false,
    setClearColor: () => calls.push('setClearColor'),
    setViewport: (v) => calls.push(['setViewport', v.x, v.y, v.z, v.w]),
    setScissor: (v) => calls.push(['setScissor', v.x, v.y, v.z, v.w]),
    setScissorTest: (on) => calls.push(['setScissorTest', on]),
    setRenderTarget: (rt, face, level) => calls.push(['setRenderTarget', rt, face, level]),
  };
  const scene = { environment: null };
  const snapshot = captureRendererState(renderer, scene);
  // Simulate a compile pass that mutates everything a renderer exposes.
  renderer.shadowMap.enabled = false;
  scene.environment = { isTexture: true };
  renderer.autoClear = false;
  restoreRendererState(renderer, scene, snapshot);

  const last = calls[calls.length - 1];
  assert.equal(last[0], 'setRenderTarget', 'binding the target restores its own viewport/scissor');
  assert.deepEqual(last.slice(1), [target, 2, 1]);
  const viewport = calls.find((call) => call[0] === 'setViewport');
  assert.deepEqual(viewport?.slice(1), [0, 0, 1280, 720]);
  assert.ok(viewport[3] > 0 && viewport[4] > 0, 'restored dimensions stay positive');
  assert.equal(renderer.shadowMap.enabled, true);
  assert.equal(scene.environment, null);
});

test('environment shells publish readiness from store snapshots, not timers', () => {
  const shells = [
    'components/case01/StElmoShell.tsx',
    'components/case03/BorovskoShell.tsx',
  ];
  for (const file of shells) {
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
    assert.ok(!/fallbackTimer/.test(source), `${file} must not force readiness on a timer`);
    assert.ok(
      !/setTimeout\([\s\S]{0,240}mark(?:Playable)?Ready\(/.test(source),
      `${file} must not mark ready from a timeout`,
    );
    assert.ok(/subscribe\(applySnapshot\)/.test(source), `${file} syncs on notifications`);
    assert.ok(
      /subscribe\(applySnapshot\);[\s\S]{0,400}applySnapshot\(\)/.test(source),
      `${file} must apply the current snapshot immediately after subscribing`,
    );
  }
  const stElmo = readFileSync(new URL('../../components/case01/StElmoShell.tsx', import.meta.url), 'utf8');
  assert.ok(
    /useLayoutEffect\(\(\) => \{\s*stElmoLifecycle\.reset\(\)/.test(stElmo),
    'St. Elmo resets before child preparation effects run',
  );
  const borovsko = readFileSync(new URL('../../components/case03/BorovskoShell.tsx', import.meta.url), 'utf8');
  assert.ok(
    /useLayoutEffect\(\(\) => \{\s*borovskoLifecycle\.reset\(\)/.test(borovsko),
    'Borovsko resets before child preparation effects run (repeat visits must re-prepare)',
  );
  const archive = readFileSync(new URL('../../components/archive/ArchiveShell.tsx', import.meta.url), 'utf8');
  assert.ok(
    /useLayoutEffect\(\(\) => \{\s*archiveLifecycle\.reset\(\)/.test(archive),
    'Archive resets before the warmup probe effect runs',
  );
});

test('initial render gates release from a store that was already prepared', () => {
  const gates = [
    'components/archive/room/ArchiveInitialRenderGate.tsx',
    'components/case01/lifecycle/StElmoInitialRenderGate.tsx',
    'components/case03/lifecycle/BorovskoInitialRenderGate.tsx',
  ];
  for (const file of gates) {
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
    assert.ok(
      /releaseIfReady\(\);|tryRelease\(\);/.test(source.split('return () =>')[0]?.slice(-600) ?? ''),
      `${file} must attempt release immediately on mount`,
    );
  }
});
