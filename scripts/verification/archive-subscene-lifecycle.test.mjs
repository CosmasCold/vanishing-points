import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
const { ArchiveSubsceneLifecycle } = await import('../../lib/archive/archiveSubsceneLifecycle.ts');
const { ArchiveLightingDependencies } = await import('../../components/archive/subscenes/ArchiveLightingDependencies.ts');
const { archiveSubsceneDemand } = await import('../../components/archive/subscenes/ArchiveSubsceneDemand.ts');
const { collectSceneResources, evictSceneResources } = await import('../../lib/sceneDisposer.ts');

test('lifecycle records readiness, overlap, release, and rejects stale preparation', () => {
  let now = 0; const model = new ArchiveSubsceneLifecycle(() => {}, () => now);
  const id = 'carrel-repository', epoch = model.demand(id, true);
  assert.equal(model.records[id].state, 'Loading');
  model.loaded(id, epoch); model.preparing(id, epoch); model.ready(id, epoch);
  assert.equal(model.records[id].state, 'Active');
  model.demand(id, false); assert.equal(model.records[id].state, 'Retained');
  model.undemand(id); now = 1999; assert.equal(model.canRelease(id), false);
  now = 2000; assert.equal(model.canRelease(id), true); model.release(id);
  assert.equal(model.records[id].state, 'Released');
  const next = model.demand(id, true); assert.ok(next > epoch);
  assert.equal(model.ready(id, epoch), false);
  assert.equal(model.records[id].state, 'Loading');
  assert.deepEqual(model.events.slice(0,6).map(e => e.state), ['Loading','Preparing','Ready','Active','Retained','Released']);
});

test('glazed doors retain the connection in every viewing direction; opaque room doors permit safe release', () => {
  const camera = new THREE.PerspectiveCamera(55, 1, .01, 30);
  camera.position.set(14, 1.95, 10.2); camera.lookAt(20, 1.95, 10.2); camera.updateMatrixWorld(true);
  assert.equal(archiveSubsceneDemand(camera, true, new Set())['carrel-repository'], true);
  assert.equal(archiveSubsceneDemand(camera, false, new Set())['carrel-repository'], true);
  camera.lookAt(0, 1.95, 10.2); camera.updateMatrixWorld(true);
  assert.equal(archiveSubsceneDemand(camera, false, new Set())['carrel-repository'], true);
  camera.position.set(6, 1.95, 10.2); camera.lookAt(20, 1.95, 10.2); camera.updateMatrixWorld(true);
  assert.equal(archiveSubsceneDemand(camera, false, new Set())['carrel-repository'], true);
  camera.position.set(8, 1.95, 17.9); camera.lookAt(8, 1.95, 20); camera.updateMatrixWorld(true);
  assert.equal(archiveSubsceneDemand(camera, false, new Set())['carrel-repository'], false);
  assert.equal(archiveSubsceneDemand(camera, false, new Set(['CARREL 8-A']))['carrel-repository'], true);
  camera.position.set(0, 1.95, .5); camera.updateMatrixWorld(true);
  assert.equal(archiveSubsceneDemand(camera, false, new Set())['east-corridor'], false);
  assert.equal(archiveSubsceneDemand(camera, true, new Set())['east-corridor'], true);
});

test('resource eviction preserves live sibling buffers and decoded loader source data', () => {
  const scene = new THREE.Scene(), released = new THREE.Group();
  const shared = new THREE.BoxGeometry(), unique = new THREE.BoxGeometry();
  const map = new THREE.Texture({ width: 8, height: 8 }), privateMap = new THREE.Texture({ width: 4, height: 4 });
  const commonMaterial = new THREE.MeshStandardMaterial({ map });
  const privateMaterial = new THREE.MeshStandardMaterial({ map: privateMap });
  scene.add(new THREE.Mesh(shared, commonMaterial));
  released.add(new THREE.Mesh(shared, commonMaterial), new THREE.Mesh(unique, privateMaterial));
  const snapshot = collectSceneResources(released); let commonDisposals = 0, uniqueDisposals = 0;
  for (const resource of [shared, map, commonMaterial]) resource.addEventListener('dispose', () => commonDisposals++);
  for (const resource of [unique, privateMap, privateMaterial]) resource.addEventListener('dispose', () => uniqueDisposals++);
  const result = evictSceneResources(snapshot, scene);
  assert.equal(commonDisposals, 0); assert.equal(uniqueDisposals, 3);
  assert.equal(result.geometries, 1); assert.equal(result.textures, 1);
  assert.ok(unique.attributes.position.array.length > 0); assert.ok(privateMap.image);
  assert.equal(snapshot.geometries.size, 0);
  shared.dispose(); map.dispose(); commonMaterial.dispose();
});

test('distinct geometry owners cannot evict a live shared attribute allocation', () => {
  const a = new THREE.BoxGeometry(), b = new THREE.BufferGeometry();
  b.setAttribute('position', a.attributes.position);
  const scene = new THREE.Scene(), material = new THREE.MeshStandardMaterial();
  scene.add(new THREE.Mesh(a, material));
  const root = new THREE.Mesh(b, material); let disposed = 0;
  b.addEventListener('dispose', () => disposed++);
  evictSceneResources(collectSceneResources(root), scene);
  assert.equal(disposed, 0); a.dispose(); b.dispose(); material.dispose();
});

test('native fixture identity, world transforms, cookies and shadow allocation survive geometry release', () => {
  const scene = new THREE.Scene(), region = new THREE.Group(); region.position.set(4.44, 0, 10.2);
  const spot = new THREE.SpotLight(0xffccaa, 7); spot.name = 'fixture'; spot.position.set(2, 3, 0);
  spot.target.position.set(2, 0, 1); spot.map = new THREE.Texture();
  spot.shadow.map = new THREE.WebGLRenderTarget(16, 16); const shadowMap = spot.shadow.map;
  region.add(spot, spot.target); scene.add(region); scene.updateMatrixWorld(true);
  const position = spot.getWorldPosition(new THREE.Vector3()).clone(), target = spot.target.getWorldPosition(new THREE.Vector3()).clone();
  const bank = new ArchiveLightingDependencies(scene); bank.park('east-corridor', region);
  assert.equal(bank.retainedFixtures, 1); assert.equal(spot.shadow.map, shadowMap);
  assert.ok(spot.getWorldPosition(new THREE.Vector3()).distanceTo(position) < 1e-10);
  assert.ok(spot.target.getWorldPosition(new THREE.Vector3()).distanceTo(target) < 1e-10);
  region.removeFromParent();
  const replacement = new THREE.Group(), next = new THREE.SpotLight(); next.name = 'fixture';
  replacement.position.copy(region.position); next.position.set(2,3,0); next.target.position.set(2,0,1);
  next.shadow.map = new THREE.WebGLRenderTarget(16,16); let replacedDisposed=0;
  next.shadow.map.addEventListener('dispose',()=>replacedDisposed++);
  replacement.add(next, next.target); scene.add(replacement); bank.adopt('east-corridor', replacement);
  assert.equal(next.shadow.map, shadowMap); assert.equal(bank.retainedFixtures, 0);
  assert.equal(replacedDisposed,1);
  assert.equal(spot.parent, null); bank.dispose(); shadowMap.dispose(); spot.map.dispose();
});

test('cached construction restores native fixtures without inheriting hidden-parent visibility', () => {
  const scene = new THREE.Scene(), root = new THREE.Group(), fixture = new THREE.SpotLight();
  root.position.set(4,0,10); fixture.position.set(2,3,0); fixture.target.position.set(2,0,0);
  root.add(fixture,fixture.target); root.visible = false; scene.add(root);
  fixture.shadow.map = new THREE.WebGLRenderTarget(8,8); const map = fixture.shadow.map;
  scene.updateMatrixWorld(true); const world = fixture.getWorldPosition(new THREE.Vector3()).clone();
  const bank = new ArchiveLightingDependencies(scene); bank.park('east-corridor', root); root.removeFromParent();
  assert.equal(fixture.visible, false); scene.add(root); bank.restore('east-corridor'); root.visible = true;
  assert.equal(fixture.visible, true); assert.equal(fixture.parent, root); assert.equal(fixture.target.parent, root);
  assert.ok(fixture.getWorldPosition(new THREE.Vector3()).distanceTo(world) < 1e-10);
  assert.equal(fixture.shadow.map, map); assert.equal(bank.retainedFixtures, 0);
  bank.dispose(); map.dispose();
});

test('partial React mounts adopt fixtures before a frame can see both lighting rigs', () => {
  const scene = new THREE.Scene(), oldRoot = new THREE.Group(), newRoot = new THREE.Group();
  const a = new THREE.PointLight(), b = new THREE.PointLight(); a.position.set(2,3,0); b.position.set(6,3,0);
  oldRoot.add(a,b); scene.add(oldRoot,newRoot);
  const bank = new ArchiveLightingDependencies(scene); bank.park('east-corridor',oldRoot); oldRoot.removeFromParent();
  const first = new THREE.PointLight(); first.position.set(2,3,0); newRoot.add(first);
  bank.adopt('east-corridor',newRoot,false);
  assert.equal(bank.retainedFixtures,1);
  let count=0;scene.traverse(object=>{if(object.isLight)count++});assert.equal(count,2);
  const second = new THREE.PointLight();second.position.set(6,3,0);newRoot.add(second);
  bank.adopt('east-corridor',newRoot,true);assert.equal(bank.retainedFixtures,0);
  count=0;scene.traverse(object=>{if(object.isLight)count++});assert.equal(count,2);
  bank.dispose();
});
