import './resolve-ts.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
const { updateCameraWithKeystone, decomposePitchForKeystone, getCameraViewDirection } = await import('../../components/shared/ArchitecturalKeystoneProjection.ts');
const { flashlightViewOrientation } = await import('../../lib/cinematics/flashlightOptics.ts');
const radians = THREE.MathUtils.degToRad;
const close = (a, b, tolerance = 1e-9) => assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`);

test('ordinary FPS pitch and yaw keep Three perspective symmetric', () => {
  for (const fov of [45, 55, 70]) for (const aspect of [1, 16 / 9, 21 / 9]) {
    const camera = new THREE.PerspectiveCamera(fov, aspect, .05, 100);
    const scale = camera.projectionMatrix.elements[0];
    for (const pitch of [-89, -24, 0, 24, 89]) for (const yaw of [-Math.PI, -1.2, 0, 1.2, Math.PI]) {
      updateCameraWithKeystone(camera, yaw, radians(pitch));
      close(camera.rotation.x, radians(pitch)); close(camera.rotation.y, yaw); close(camera.rotation.z, 0);
      close(camera.projectionMatrix.elements[0], scale); close(camera.projectionMatrix.elements[8], 0); close(camera.projectionMatrix.elements[9], 0);
    }
  }
});

test('full yaw rotation does not introduce roll or projection skew', () => {
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, .05, 100);
  for (let step = 0; step <= 360; step++) {
    updateCameraWithKeystone(camera, radians(step), 0);
    close(camera.rotation.x, 0); close(camera.rotation.z, 0);
    close(camera.projectionMatrix.elements[8], 0); close(camera.projectionMatrix.elements[9], 0);
  }
});

test('centre ray, flashlight and raycast direction remain aligned at all pitches', () => {
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, .05, 200);
  const ray = new THREE.Raycaster(), direction = new THREE.Vector3(), rotation = new THREE.Quaternion();
  for (const degrees of [-89, -70, -24, 0, 24, 70, 89]) for (const roll of [0, .12]) {
    updateCameraWithKeystone(camera, .7, radians(degrees), roll);
    const expected = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    ray.setFromCamera(new THREE.Vector2(), camera);
    close(ray.ray.direction.distanceTo(expected), 0); close(getCameraViewDirection(camera, direction).distanceTo(expected), 0);
    flashlightViewOrientation(camera, rotation);
    close(direction.set(0, 0, -1).applyQuaternion(rotation).distanceTo(expected), 0);
  }
});

test('pitch compatibility decomposition is identity with no lens shift', () => {
  for (let i = -89; i <= 89; i++) { const result = decomposePitchForKeystone(radians(i)); close(result.sensorPitch, radians(i)); close(result.shiftPitch, 0); }
});

test('resize, zoom and standard temporal view offsets do not accumulate projection edits', () => {
  const camera = new THREE.PerspectiveCamera(55, 1, .05, 100);
  camera.aspect = 2; camera.fov = 60; camera.zoom = 1.1; camera.updateProjectionMatrix();
  const baseline = camera.projectionMatrix.clone();
  for (let i = 0; i < 20; i++) { camera.setViewOffset(2160, 1080, .2, -.3, 2160, 1080); camera.updateProjectionMatrix(); camera.clearViewOffset(); camera.updateProjectionMatrix(); assert.deepEqual(camera.projectionMatrix.elements, baseline.elements); }
  const identity = camera.projectionMatrix.clone().multiply(camera.projectionMatrixInverse);
  identity.elements.forEach((v, i) => close(v, i % 5 === 0 ? 1 : 0));
});
