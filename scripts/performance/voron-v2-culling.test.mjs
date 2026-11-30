import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { floraInstancesOccupyOneCell } from "../../components/shared/floraSpatialPartition.ts";
import { clusterMayCastShadowIntoView } from "../../components/case14/voronShadowCulling.ts";

function matricesFor(points) {
  const values = new Float32Array(points.length * 16);
  for (let i = 0; i < points.length; i++) {
    values[i * 16] = values[i * 16 + 5] = values[i * 16 + 10] = values[i * 16 + 15] = 1;
    values[i * 16 + 12] = points[i][0];
    values[i * 16 + 14] = points[i][1];
  }
  return values;
}

test("sparse vegetation across the map cannot use the single-cell fast path", () => {
  const values = matricesFor([[1, 1], [4, 3], [122, 1]]);
  assert.equal(floraInstancesOccupyOneCell(values, 3, 60), false);
  assert.equal(floraInstancesOccupyOneCell(matricesFor([[1, 1], [4, 3]]), 2, 60), true);
  assert.equal(floraInstancesOccupyOneCell(matricesFor([[-1, 1], [1, 1]]), 2, 60), false);
});

test("shadow caster bounds include offscreen shadow reach and animated movement", () => {
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.08, 1600);
  camera.updateMatrixWorld();
  const frustum = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  assert.equal(clusterMayCastShadowIntoView(frustum, new THREE.Sphere(new THREE.Vector3(0, 0, -20), 2)), true);
  assert.equal(clusterMayCastShadowIntoView(frustum, new THREE.Sphere(new THREE.Vector3(55, 0, -20), 2)), true);
  assert.equal(clusterMayCastShadowIntoView(frustum, new THREE.Sphere(new THREE.Vector3(200, 0, -20), 2)), false);
  assert.equal(clusterMayCastShadowIntoView(frustum, new THREE.Sphere(new THREE.Vector3(0, 0, 40), 2)), true);
  assert.equal(clusterMayCastShadowIntoView(frustum, new THREE.Sphere(new THREE.Vector3(0, 0, 100), 2)), false);
});
