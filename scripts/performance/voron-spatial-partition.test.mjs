import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { partitionVoronInstances } from "../../components/case14/voronSpatialPartition.ts";

test("Voron cells preserve every instance and keep their centers local", () => {
  const positions = [];
  for (let x = -192; x <= 192; x += 8) {
    for (let z = -192; z <= -144; z += 8) positions.push([x, 10, z]);
  }
  const cells = partitionVoronInstances(positions, p => p);
  assert.equal(cells.flatMap(cell => cell.items).length, positions.length);
  assert.equal(new Set(cells.flatMap(cell => cell.items)).size, positions.length);
  for (const cell of cells) {
    const [cx, cz] = cell.key.split(":").map(Number);
    for (const p of cell.items) {
      assert.equal(Math.floor(p[0] / 48), cx);
      assert.equal(Math.floor(p[2] / 48), cz);
    }
  }
});

test("local instance spheres reject off-screen radar bays", () => {
  const positions = [];
  for (let x = -192; x <= 192; x += 8) positions.push([x, 10, -160]);
  const cells = partitionVoronInstances(positions, p => p);
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 1600);
  camera.position.set(-120, 2, -90);
  camera.lookAt(-120, 10, -160);
  camera.updateMatrixWorld();
  const view = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const frustum = new THREE.Frustum().setFromProjectionMatrix(view);
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshBasicMaterial();
  let visibleInstances = 0;
  for (const cell of cells) {
    const mesh = new THREE.InstancedMesh(geometry, material, cell.items.length);
    cell.items.forEach(([x, y, z], i) => mesh.setMatrixAt(i,
      new THREE.Matrix4().makeTranslation(x, y, z)));
    mesh.computeBoundingSphere();
    if (frustum.intersectsSphere(mesh.boundingSphere)) visibleInstances += cell.items.length;
  }
  assert.ok(visibleInstances > 0);
  assert.ok(visibleInstances < positions.length / 2,
    `expected local culling to reject most radar bays, saw ${visibleInstances}/${positions.length}`);
  geometry.dispose();
  material.dispose();
});
