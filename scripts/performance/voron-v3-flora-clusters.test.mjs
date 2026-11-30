import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { partitionFloraInstances } from "../../components/shared/floraSpatialPartition.ts";

function matrices(points) {
  const array = new Float32Array(points.length * 16);
  points.forEach(([x, z], i) => {
    array[i * 16] = array[i * 16 + 5] = array[i * 16 + 10] = array[i * 16 + 15] = 1;
    array[i * 16 + 12] = x;
    array[i * 16 + 14] = z;
  });
  return array;
}

test("adaptive cells preserve every transform once and its fine-cell wind index", () => {
  const points = [[1, 1], [2, 1], [61, 1], [1, 61], [62, 62], [62, 61]];
  const groups = partitionFloraInstances(matrices(points), points.length, 60, 8);
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].indices, [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(groups[0].windIndices, [0, 1, 0, 0, 0, 1]);
});

test("dense cells retain fine bounds while sparse cells combine", () => {
  const points = [...Array.from({ length: 9 }, (_, i) => [i, 1]), [61, 1], [1, 61], [121, 1], [181, 1]];
  const groups = partitionFloraInstances(matrices(points), points.length, 60, 4);
  assert.ok(groups.some(group => group.indices.length === 9));
  const all = groups.flatMap(group => group.indices).sort((a, b) => a - b);
  assert.deepEqual(all, Array.from({ length: points.length }, (_, i) => i));
  assert.ok(groups.some(group => group.indices.length === 2));
});

test("negative coordinates group into the correct parent without duplicates", () => {
  const points = [[-1, -1], [-61, -1], [-121, -1], [-181, -1]];
  const groups = partitionFloraInstances(matrices(points), points.length, 60, 4);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.map(group => group.indices), [[0, 1], [2, 3]]);
});

test("changing render cell width retains the original 96 m wind phases", () => {
  const points = [[1, 1], [2, 1], [110, 1], [112, 1]];
  const groups = partitionFloraInstances(matrices(points), points.length, 128, 0, 96);
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].windIndices, [0, 1, 0, 1]);
});

test("merged instanced bounds contain every transformed source sphere plus wind slack", () => {
  const points = [[-118, -50], [-61, -48], [-2, -3], [58, 1]];
  const values = matrices(points);
  const groups = partitionFloraInstances(values, points.length, 60, 8);
  const geometry = new THREE.SphereGeometry(2, 4, 3);
  geometry.computeBoundingSphere();
  for (const group of groups) {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial(), group.indices.length);
    group.indices.forEach((index, local) => {
      mesh.setMatrixAt(local, new THREE.Matrix4().fromArray(values, index * 16));
    });
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += 1;
    for (const index of group.indices) {
      const world = geometry.boundingSphere.clone().applyMatrix4(new THREE.Matrix4().fromArray(values, index * 16));
      assert.ok(mesh.boundingSphere.containsPoint(world.center.clone().add(new THREE.Vector3(world.radius + 1, 0, 0))));
    }
  }
});
