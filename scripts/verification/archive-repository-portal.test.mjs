import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as THREE from 'three';

register(new URL('./ts-resolve-hooks.mjs', import.meta.url));
const { createRepositoryPortalDrawGate, installRepositoryPortalCulling, isArchivePortalPathVisible } = await import('../../components/archive/room/ArchiveRepositoryPortal.ts');
const { PORTAL_CARREL_TO_REPO, PORTAL_REPO_TO_CORRIDOR, getStoreyOccupancy } = await import('../../lib/archive/spatialHierarchy.ts');

test('doorway cone clips only the gameplay view from the carrel and retains intersecting objects', () => {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1.5, 0);
  camera.updateMatrixWorld();
  let room = 'carrel-zone';
  const gate = createRepositoryPortalDrawGate(camera, () => room);
  const root = new THREE.Group(); root.name = 'archive-repository-zone-root';
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  root.add(mesh);
  const draw = (cam = camera) => gate(cam, null, null, null, mesh);
  mesh.position.set(0, 1.5, 10); root.updateMatrixWorld(true);
  assert.equal(draw(), true);
  mesh.position.x = 8; root.updateMatrixWorld(true);
  assert.equal(draw(), false);
  assert.equal(draw(new THREE.PerspectiveCamera()), true, 'shadow and reflection cameras remain independent');
  room = 'repo-zone'; assert.equal(draw(), true, 'interior visibility is unrestricted');
  room = 'carrel-zone'; mesh.position.set(8, 1.5, 5.5); root.updateMatrixWorld(true);
  assert.equal(draw(), true, 'objects intersecting the doorway remain visible');
});

test('the 5.4m occupancy boundary and 4.95m portal padding cannot release Repository geometry', () => {
  const camera = new THREE.PerspectiveCamera(90, 1.5, .1, 100);
  const root = new THREE.Group(); root.name = 'archive-repository-zone-root';
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(.2, .5, .2)); root.add(mesh);
  // Near-front side furniture: its bounding sphere previously crossed the
  // padded doorway Z range even though its tight bounds are wholly concealed.
  mesh.position.set(4.3, 1.4, 6.6); root.updateMatrixWorld(true);
  const gate = createRepositoryPortalDrawGate(camera, () => getStoreyOccupancy(camera.position).inCarrel ? 'carrel-zone' : 'repo-zone');
  for (const z of [4.95, 5.3, 5.4, 5.6, 5.8]) {
    camera.position.set(0, 1.7, z); camera.updateMatrixWorld();
    assert.equal(getStoreyOccupancy(camera.position).inCarrel, true);
    assert.equal(gate(camera, null, null, null, mesh), false, `side furniture stays behind masonry at ${z}`);
  }
  camera.position.z = 6.01; camera.updateMatrixWorld();
  assert.equal(gate(camera, null, null, null, mesh), true, 'normal interior visibility starts across the real divider');
});

test('portal propagation requires one continuous sightline, while allowing legitimate side-door views near the threshold', () => {
  const camera = new THREE.PerspectiveCamera(90, 1.5, .01, 100);
  camera.position.set(0, 1.7, 4.2); camera.lookAt(0, 1.7, 12); camera.updateMatrixWorld();
  assert.equal(isArchivePortalPathVisible(camera, [PORTAL_CARREL_TO_REPO]), true);
  assert.equal(isArchivePortalPathVisible(camera, [PORTAL_REPO_TO_CORRIDOR]), true, 'both apertures individually intersect the broad camera frustum');
  assert.equal(isArchivePortalPathVisible(camera, [PORTAL_CARREL_TO_REPO, PORTAL_REPO_TO_CORRIDOR]), false, 'masonry separates those individual rays');
  camera.position.z = 5.85; camera.lookAt(1, 1.7, 10); camera.updateMatrixWorld();
  assert.equal(isArchivePortalPathVisible(camera, [PORTAL_CARREL_TO_REPO, PORTAL_REPO_TO_CORRIDOR]), true, 'a real oblique view is preserved');
});

test('early render-list test clips only the main frustum and restores methods on removal', () => {
  const scene = new THREE.Scene(), root = new THREE.Group(); root.name = 'archive-repository-zone-root'; scene.add(root);
  const camera = new THREE.PerspectiveCamera(90, 1, 0.1, 100); camera.position.set(0, 1.5, 0); camera.lookAt(0, 1.5, 10); camera.updateMatrixWorld();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); mesh.position.set(8, 1.5, 10); root.add(mesh); scene.updateMatrixWorld(true);
  const original = mesh.intersectsFrustum;
  let room = 'carrel-zone';
  const dispose = installRepositoryPortalCulling(scene, camera, () => room);
  const main = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
  assert.equal(mesh.intersectsFrustum(main), false);
  const otherCamera = new THREE.PerspectiveCamera(120, 1, .1, 100); otherCamera.position.set(8, 1.5, 0); otherCamera.lookAt(8, 1.5, 10); otherCamera.updateMatrixWorld();
  const other = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(otherCamera.projectionMatrix, otherCamera.matrixWorldInverse), otherCamera.coordinateSystem, otherCamera.reversedDepth);
  assert.equal(mesh.intersectsFrustum(other), true);
  room = 'repo-zone'; assert.equal(mesh.intersectsFrustum(main), true);
  root.remove(mesh); assert.equal(mesh.intersectsFrustum, original);
  dispose();
});
