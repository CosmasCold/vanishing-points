import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {
  LARGE_LIGHT_BUDGET,
  SMALL_LIGHT_BUDGET,
  selectLightBudget,
} from "../../components/case14/voronLightSelection.ts";
import { auditVoronSceneAssets } from "../../components/case14/perf/voronAssetRegistry.ts";

function cameraFrustum(position = [0, 1.7, 0], target = [0, 1.7, -10]) {
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.08, 1600);
  camera.position.set(...position);
  camera.lookAt(...target);
  camera.updateMatrixWorld();
  return new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
}

const lamp = (x, y, z, distance = 28, underground = false) => ({
  position: new THREE.Vector3(x, y, z),
  distance,
  underground,
});

test("lights that cannot reach the frustum are removed", () => {
  const frustum = cameraFrustum();
  const camera = new THREE.Vector3(0, 1.7, 0);
  const candidates = [
    lamp(0, 3, -20),      // in view
    lamp(400, 3, -20),    // far to the side
    lamp(0, 3, 300),      // far behind the camera
  ];
  const decision = selectLightBudget(candidates, frustum, camera, { playerUnderground: false });
  assert.equal(decision.needed, 1);
  // Only the in-view lamp is a needed light; any other entries present are
  // padding that keeps the light count stable and contributes nothing visible.
  assert.deepEqual(decision.active.slice(0, decision.needed), [0]);
});

test("a light whose attenuation sphere only touches the frustum is kept", () => {
  const frustum = cameraFrustum();
  const camera = new THREE.Vector3(0, 1.7, 0);
  // Camera looks down -Z; the plane x = 0 side is generous, so probe the near
  // plane instead: a lamp just behind the camera but with a radius reaching in.
  const decision = selectLightBudget([lamp(0, 3, 30, 42)], frustum, camera, {
    playerUnderground: false,
  });
  assert.equal(decision.needed, 1);
  assert.deepEqual(decision.active, [0]);
});

test("the visible count is pinned to a fixed budget without duplicate indices", () => {
  const frustum = cameraFrustum();
  const camera = new THREE.Vector3(0, 1.7, 0);
  const candidates = [lamp(0, 3, -20), lamp(-3, 3, -24), ...Array.from({ length: 40 },
    (_, i) => lamp(600 + i * 10, 3, 400, 26))];
  const decision = selectLightBudget(candidates, frustum, camera, { playerUnderground: false });
  assert.equal(decision.needed, 2);
  assert.equal(decision.budget, SMALL_LIGHT_BUDGET);
  assert.equal(decision.active.length, SMALL_LIGHT_BUDGET);
  assert.equal(new Set(decision.active).size, decision.active.length);
  assert.ok(decision.active.includes(0) && decision.active.includes(1));
});

test("the larger budget is used when many lights genuinely reach the view", () => {
  const frustum = cameraFrustum([0, 1.7, 120], [0, 1.7, -60]);
  const camera = new THREE.Vector3(0, 1.7, 120);
  const candidates = [
    ...Array.from({ length: 20 }, (_, i) => lamp(-60 + i * 6, 3, 100 - i * 6)),
    ...Array.from({ length: 30 }, (_, i) => lamp(900 + i * 8, 3, 700, 26)),
  ];
  const decision = selectLightBudget(candidates, frustum, camera, { playerUnderground: false });
  assert.ok(decision.needed > SMALL_LIGHT_BUDGET);
  assert.equal(decision.budget, LARGE_LIGHT_BUDGET);
  assert.equal(decision.active.length, LARGE_LIGHT_BUDGET);
  assert.equal(new Set(decision.active).size, decision.active.length);
});

test("underground lights only join the budget while the player is below ground", () => {
  const frustum = cameraFrustum();
  const camera = new THREE.Vector3(0, 1.7, 0);
  const candidates = [lamp(0, 3, -20), lamp(0, -9, -20, 20, true)];
  const surface = selectLightBudget(candidates, frustum, camera, { playerUnderground: false });
  assert.equal(surface.needed, 1);
  assert.ok(!surface.active.includes(1));
  const below = selectLightBudget(candidates, frustum, camera, { playerUnderground: true });
  assert.equal(below.needed, 2);
  assert.ok(below.active.includes(1));
});

test("shared chunk buffers are counted once in the asset estimate", () => {
  const positions = new THREE.Float32BufferAttribute(new Float32Array(9), 3);
  const index = new THREE.Uint16BufferAttribute(new Uint16Array([0, 1, 2]), 1);
  const makeChunkWrapper = () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", positions);
    geometry.setIndex(index);
    return geometry;
  };
  const scene = new THREE.Scene();
  const meshA = new THREE.Mesh(makeChunkWrapper(), new THREE.MeshBasicMaterial());
  const meshB = new THREE.Mesh(makeChunkWrapper(), new THREE.MeshBasicMaterial());
  scene.add(meshA, meshB);
  const audit = auditVoronSceneAssets(scene, { info: { programs: [] } });
  assert.equal(audit.meshCount, 2);
  assert.equal(audit.uniqueGeometries, 2);
  assert.equal(audit.uniqueBufferArrays, 2);
  assert.equal(audit.estimatedGeometryBytes, positions.array.byteLength + index.array.byteLength);
});

test("each instanced matrix buffer is counted as its own GPU resource", () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  const scene = new THREE.Scene();
  const a = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial(), 2);
  const b = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial(), 3);
  scene.add(a, b);
  const audit = auditVoronSceneAssets(scene, { info: { programs: [] } });
  assert.equal(audit.uniqueBufferArrays, 3);
  assert.equal(audit.estimatedGeometryBytes,
    geometry.attributes.position.array.byteLength + a.instanceMatrix.array.byteLength + b.instanceMatrix.array.byteLength);
});
