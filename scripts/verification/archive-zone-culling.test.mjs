import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import * as THREE from "three";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const {
  createArchiveZoneCullingState,
  updateArchiveZoneCulling,
} = await import("../../components/archive/room/ArchiveZoneCulling.ts");
const {
  ARCHIVE_FLOOR2_ORIGIN,
  ARCHIVE_FLOOR2_ROOMS,
} = await import("../../lib/archive/archiveFloor2Layout.ts");

function update(scene, camera, basePos, culling) {
  updateArchiveZoneCulling({
    scene,
    camera,
    basePos,
    warmingUp: false,
    doorOpen: false,
    corridorDoorOpen: false,
    westCorridorDoorOpen: false,
    openDoors: new Set(),
    culling,
  });
}

test("missing zone roots are retried on a bounded cadence", async () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.01, 30);
  camera.position.set(0, 1.7, 0);
  camera.lookAt(0, 1.7, -1);
  camera.updateMatrixWorld(true);
  const basePos = new THREE.Vector3(0, 0, 0);
  const culling = createArchiveZoneCullingState();
  const originalGetObjectByName = scene.getObjectByName.bind(scene);
  let lookups = 0;
  scene.getObjectByName = (name) => {
    lookups += 1;
    return originalGetObjectByName(name);
  };

  update(scene, camera, basePos, culling);
  const firstLookups = lookups;
  assert.ok(firstLookups > 0);

  update(scene, camera, basePos, culling);
  assert.equal(lookups, firstLookups, "uncached roots should not trigger a full scene search every frame");

  await new Promise((resolve) => setTimeout(resolve, 270));
  update(scene, camera, basePos, culling);
  assert.ok(lookups > firstLookups, "late-mounted roots must eventually be discovered");
});

test("floor-level culling preserves independent room visibility across transitions", () => {
  const scene = new THREE.Scene();
  const floorRoot = new THREE.Group();
  floorRoot.name = "archive-floor2-zone-root";
  const shellMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  floorRoot.add(shellMesh);

  const room = ARCHIVE_FLOOR2_ROOMS.find((candidate) => candidate.id === "floor2-repository");
  assert.ok(room);
  const roomRoot = new THREE.Group();
  roomRoot.name = "archive-floor2-repository-root";
  roomRoot.userData.archiveZoneIndependent = true;
  const roomMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  roomRoot.add(roomMesh);
  floorRoot.add(roomRoot);
  scene.add(floorRoot);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.01, 30);
  const culling = createArchiveZoneCullingState();
  const mainFloor = new THREE.Vector3(0, 0, 0);
  camera.position.set(0, 1.7, 0);
  camera.lookAt(0, 1.7, -1);
  camera.updateMatrixWorld(true);
  update(scene, camera, mainFloor, culling);
  assert.equal(shellMesh.visible, false);
  assert.equal(roomMesh.visible, false);

  const [minX, minZ, maxX, maxZ] = room.worldBounds;
  const x = (minX + maxX) / 2;
  const z = (minZ + maxZ) / 2;
  const floorPosition = new THREE.Vector3(x, ARCHIVE_FLOOR2_ORIGIN.elevation, z);
  camera.position.set(x, floorPosition.y + 1.7, z);
  camera.lookAt(x, floorPosition.y + 1.7, z - 1);
  camera.updateMatrixWorld(true);
  update(scene, camera, floorPosition, culling);

  assert.equal(shellMesh.visible, true);
  assert.equal(roomMesh.visible, true);
});
