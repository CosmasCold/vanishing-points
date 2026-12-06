import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import * as THREE from "three";

register(new URL("./ts-resolve-hooks.mjs", import.meta.url));

const {
  createArchiveZoneCullingState,
  updateArchiveZoneCulling,
  disposeArchiveZoneCulling,
} = await import("../../components/archive/room/ArchiveZoneCulling.ts");
const { installRepositoryPortalCulling } = await import('../../components/archive/room/ArchiveRepositoryPortal.ts');
const {
  ARCHIVE_FLOOR2_ORIGIN,
  ARCHIVE_FLOOR2_ROOMS,
} = await import("../../lib/archive/archiveFloor2Layout.ts");

test("upper stair facade and storey shell stay mounted through the approach", () => {
  const scene = new THREE.Scene();
  const floor = new THREE.Group();
  floor.name = "archive-floor4-zone-root";
  const interior = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  const entrance = new THREE.Group();
  entrance.name = "archive-floor4-stair-entrance";
  entrance.userData.archiveZoneIndependent = true;
  const door = interior.clone();
  entrance.add(door);
  floor.add(interior, entrance);
  scene.add(floor);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.01, 30);
  const culling = createArchiveZoneCullingState();
  const approach = new THREE.Vector3(21.1, 1.6, 22.5);
  camera.position.copy(approach).add(new THREE.Vector3(0, 1.7, 0));
  camera.lookAt(21.64, 4.4, 19.2);
  camera.updateMatrixWorld(true);
  update(scene, camera, approach, culling);
  assert.equal(interior.visible, true, "the destination storey is mounted while its flight is still ahead");
  assert.equal(door.visible, true);
  update(scene, camera, new THREE.Vector3(0, 0, 0), culling);
  assert.equal(door.visible, false);
  assert.equal(interior.visible, false);
});

test("Floor 2 facade survives approach and open portal reveals shell between storeys", () => {
  const scene = new THREE.Scene();
  const floor = new THREE.Group();
  floor.name = "archive-floor2-zone-root";
  const shell = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  const facade = new THREE.Group();
  facade.name = "archive-floor2-stair-entrance";
  facade.userData.archiveZoneIndependent = true;
  const wall = shell.clone();
  facade.add(wall);
  const room = new THREE.Group();
  room.name = "archive-floor2-research-root";
  room.userData.archiveZoneIndependent = true;
  const furniture = shell.clone();
  room.add(furniture);
  floor.add(shell, facade, room);
  scene.add(floor);
  const camera = new THREE.PerspectiveCamera(65, 1, 0.01, 40);
  const culling = createArchiveZoneCullingState();
  const approach = new THREE.Vector3(21.64, -0.4, 22.5);
  camera.position.copy(approach);
  camera.lookAt(21.64, -2.0, 19.2);
  camera.updateMatrixWorld(true);
  update(scene, camera, approach, culling);
  assert.equal(wall.visible, true);
  assert.equal(shell.visible, true, "the storey shell must already exist on the approach");
  update(scene, camera, approach, culling, new Set(["FLOOR 2 ENTRANCE"]));
  assert.equal(shell.visible, true);
  assert.equal(wall.visible, true);
  assert.equal(furniture.visible, false, "closed departments must remain hidden");
});

test("Floor 1 and Basement B shells are mounted throughout the lower approach", () => {
  const scene = new THREE.Scene();
  const roots = {};
  const meshes = {};
  for (const name of ["archive-floor2-zone-root", "archive-floor1-zone-root", "archive-basement-zone-root"]) {
    const root = new THREE.Group();
    root.name = name;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    root.add(mesh);
    scene.add(root);
    roots[name] = root;
    meshes[name] = mesh;
  }
  const camera = new THREE.PerspectiveCamera(65, 1, 0.01, 40);
  const culling = createArchiveZoneCullingState();
  // Face up the well so the floor portals sit outside the frustum: the shells
  // must be mounted because of the approach band, not a portal sightline.
  const faceUp = (basePos) => {
    camera.position.copy(basePos).add(new THREE.Vector3(0, 1.7, 0));
    camera.lookAt(basePos.x, basePos.y + 8, basePos.z);
    camera.updateMatrixWorld(true);
    update(scene, camera, basePos, culling);
  };

  faceUp(new THREE.Vector3(21.64, -4.0, 20.0));
  assert.equal(meshes["archive-floor2-zone-root"].visible, true);
  assert.equal(meshes["archive-floor1-zone-root"].visible, true, "Floor 1 is built before the flight down to it");

  faceUp(new THREE.Vector3(21.64, -8.0, 20.0));
  assert.equal(meshes["archive-floor1-zone-root"].visible, true);
  assert.equal(meshes["archive-basement-zone-root"].visible, true, "Basement B is built at the Floor 1 landing");

  faceUp(new THREE.Vector3(0, 0, 0));
  assert.equal(meshes["archive-floor1-zone-root"].visible, false);
  assert.equal(meshes["archive-basement-zone-root"].visible, false);
});

function update(scene, camera, basePos, culling, openDoors = new Set()) {
  updateArchiveZoneCulling({
    scene,
    camera,
    basePos,
    warmingUp: false,
    doorOpen: false,
    corridorDoorOpen: false,
    westCorridorDoorOpen: false,
    openDoors,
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

function fixture() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, 1.5, 0.01, 100);
  const culling = createArchiveZoneCullingState();
  const step = (position = [0, 0, 0], target = [0, 1.7, -1], options = {}) => {
    camera.position.set(position[0], position[1] + 1.7, position[2]);
    camera.lookAt(...target);
    culling.lastUpdateAt = -Infinity;
    updateArchiveZoneCulling({ scene, camera, basePos: new THREE.Vector3(...position), culling,
      warmingUp: false, doorOpen: false, corridorDoorOpen: false,
      westCorridorDoorOpen: false, openDoors: new Set(), ...options });
  };
  const zone = (name, parent = scene) => {
    const root = new THREE.Group(); root.name = name;
    const mesh = new THREE.Mesh();
    const hidden = new THREE.Mesh(); hidden.visible = false;
    const light = new THREE.PointLight(0xffffff, 7, 23); light.castShadow = true;
    root.add(mesh, hidden, light); parent.add(root);
    return { root, mesh, hidden, light };
  };
  return { scene, camera, culling, step, zone };
}

test('opening the Carrel activates only continuous portal paths, not both whole corridor wings', () => {
  const { step, zone, culling } = fixture();
  for (const name of ['archive-carrel-zone-root', 'archive-architecture-root', 'archive-carrel-doorway-assembly', 'archive-radiator-carrel', 'archive-repository-zone-root', 'archive-radiator-repository']) zone(name);
  for (const side of ['', 'west-']) {
    const network = zone(`archive-${side}corridor-network-root`);
    zone(`${side}corridor-shell-subscene-group`, network.root);
    for (const name of side ? ['west-stairwell-portal-group', 'west-records-portal-group', 'archive-radiator-west-corridor'] : ['stairwell-portal-group', 'records-portal-group', 'archive-radiator-corridor']) zone(name, network.root);
  }
  step([0, 0, 4.2], [0, 1.7, 12], { doorOpen: true, corridorDoorOpen: true, westCorridorDoorOpen: true });
  assert.equal(culling.zones.get('repo-zone').visible, true);
  assert.equal(culling.zones.get('corridor-shell').visible, false);
  assert.equal(culling.zones.get('west-corridor-shell').visible, false);
  assert.equal(culling.zones.get('corridor-network-root').visible, false);
  assert.equal([...culling.zones.values()].filter(state => state.root && state.visible).length, 6, 'only Carrel and Repository owners/helpers activate, rather than all 16 wing roots');
  for (const z of [5.3, 5.5, 5.8]) {
    step([0, 0, z], [0, 1.7, 12], { doorOpen: false });
    culling.carrelCloseHoldUntil = 0;
    step([0, 0, z], [0, 1.7, 12], { doorOpen: false });
    assert.equal(culling.occupiedRoom, 'carrel-zone');
    assert.equal(culling.zones.get('repo-zone').visible, false);
  }
  disposeArchiveZoneCulling(culling);
});

test('culling fixture geometry keeps native light identities stable and restores all hooks', () => {
  const { scene, camera, culling, step, zone } = fixture();
  zone('archive-carrel-zone-root');
  const repo = zone('archive-repository-zone-root');
  const emitter = new THREE.PointLight(0xffffff, 2, 4);
  repo.mesh.geometry = new THREE.BoxGeometry(.2, .2, .2);
  repo.mesh.position.set(0, 1.5, 9); repo.mesh.add(emitter);
  const original = repo.mesh.intersectsFrustum;
  const disposePortal = installRepositoryPortalCulling(scene, camera, () => culling.occupiedRoom);
  try {
    let expected;
    for (const open of [false, true, false]) {
      step([0, 0, 4.2], [0, 1.7, 12], { doorOpen: open });
      if (!open) { culling.carrelCloseHoldUntil = 0; step([0, 0, 4.2], [0, 1.7, 12]); }
      scene.updateMatrixWorld(true);
      const nativeLights = [];
      scene.traverseVisible(object => { if (object.isLight) nativeLights.push(object.id); });
      expected ??= nativeLights;
      assert.deepEqual(nativeLights, expected, 'native Three light counts and identities are unchanged');
      assert.equal(repo.mesh.visible, true, 'fixture ancestor remains traversable');
      const main = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      assert.equal(repo.mesh.intersectsFrustum(main), open, 'only its main-camera geometry follows zone visibility');
    }
  } finally { disposePortal(); disposeArchiveZoneCulling(culling); }
  assert.equal(repo.mesh.intersectsFrustum, original);
  assert.equal(repo.mesh.userData.archiveNativeLightAncestorHidden, undefined);
});

test('nested corridor zones have one owner; occupancy beats a hidden shell', () => {
  const { step, zone } = fixture();
  const network = zone('archive-corridor-network-root');
  const shell = zone('corridor-shell-subscene-group', network.root);
  const records = zone('records-room-subscene-group', shell.root);
  for (let cycle = 0; cycle < 3; cycle++) {
    step();
    assert.equal(records.mesh.visible, false);
    step([21.6, 0, -4], [21.6, 1.7, -5]);
    assert.equal(records.mesh.visible, true);
    assert.equal(shell.mesh.visible, false);
    assert.equal(shell.root.visible, true);
    assert.equal(records.hidden.visible, false);
    for (const { light } of [network, shell, records]) {
      assert.equal(light.visible, true);
      assert.equal(light.intensity, 7);
      assert.equal(light.castShadow, true);
    }
  }
});

test('late descendants, root replacement and detached ancestors release visibility caches', () => {
  const { scene, step, zone, culling } = fixture();
  const container = new THREE.Group(); scene.add(container);
  const old = zone('records-room-subscene-group', container);
  step();
  const late = new THREE.Mesh(); old.root.add(late);
  step();
  assert.equal(late.visible, false);
  scene.remove(container); // old root still has a parent, but no longer belongs to scene
  step();
  assert.equal(old.mesh.visible, true);
  assert.equal(late.visible, true);
  assert.equal(culling.zones.get('records-room').objects.size, 0);
  const replacement = zone('records-room-subscene-group');
  culling.rootRetryAfter.clear();
  step();
  assert.equal(replacement.mesh.visible, false);
  step([21.6, 0, -4]);
  assert.equal(replacement.mesh.visible, true);
});

test('reparenting a culled object does not adopt temporary false as authored visibility', () => {
  const { step, zone } = fixture();
  const records = zone('records-room-subscene-group');
  const carrel = zone('archive-carrel-zone-root');
  step();
  carrel.root.add(records.mesh);
  step();
  assert.equal(records.mesh.visible, true);
  assert.equal(records.hidden.visible, false);
});

test('independent doorway stays shaded and visible from the repository', () => {
  const { step, zone } = fixture();
  const architecture = zone('archive-architecture-root');
  const doorway = zone('archive-carrel-doorway-assembly', architecture.root);
  doorway.root.userData.archiveZoneIndependent = true;
  step([0, 0, 10], [0, 1.7, 12]);
  assert.equal(architecture.mesh.visible, false);
  assert.equal(doorway.mesh.visible, true);
  assert.equal(doorway.light.intensity, 7);
});

test('historical glazed portal policy works in both directions with closed doors', () => {
  const { step, zone } = fixture();
  const repo = zone('archive-repository-zone-root');
  const east = zone('corridor-shell-subscene-group');
  const west = zone('west-corridor-shell-subscene-group');
  step([0, 0, 10], [10, 1.7, 10]);
  assert.equal(east.mesh.visible, true);
  step([0, 0, 10], [-10, 1.7, 10]);
  assert.equal(west.mesh.visible, true);
  step([10, 0, 10], [0, 1.7, 10]);
  assert.equal(repo.mesh.visible, true);
  step([-10, 0, 10], [0, 1.7, 10]);
  assert.equal(repo.mesh.visible, true);
});

test('closed opaque carrel door does not reveal the repository merely from proximity', () => {
  const { step, zone } = fixture();
  const carrel = zone('archive-carrel-zone-root');
  const repo = zone('archive-repository-zone-root');
  step([0, 0, 5], [0, 1.7, -10]);
  assert.equal(repo.mesh.visible, false);
  step([0, 0, 5], [0, 1.7, 10], { doorOpen: true });
  assert.equal(repo.mesh.visible, true, 'opening the door restores the repository');
  step([0, 0, 6], [0, 1.7, 10]);
  assert.equal(carrel.mesh.visible, true);
});

test('all floor rooms and departments survive closed-door occupancy and repeated floor transitions', async () => {
  const { ARCHIVE_FLOOR1_ROOMS, ARCHIVE_FLOOR1_ORIGIN } = await import('../../lib/archive/archiveFloor1Layout.ts');
  const { ARCHIVE_DEPARTMENT_ROOMS, archiveDepartmentBounds } = await import('../../lib/archive/archiveDepartmentLayout.ts');
  const { step, zone } = fixture();
  const entries = [];
  for (const [floor, rooms, elevation] of [[1, ARCHIVE_FLOOR1_ROOMS, ARCHIVE_FLOOR1_ORIGIN.elevation], [2, ARCHIVE_FLOOR2_ROOMS, ARCHIVE_FLOOR2_ORIGIN.elevation]]) {
    const parent = zone(`archive-floor${floor}-zone-root`);
    for (const room of rooms) {
      // Only authored culling roots; corridors have no independent room gate.
      const names = floor === 1 ? ['reception-hall','boardroom','director-office','secretariat','personnel-records','correspondence','administration','security-office','document-examination','restricted-repository'] : ['repository','conservation','photographic','microfilm','intake','research','preservation'];
      if (!names.some(name => room.id === `floor${floor}-${name}`)) continue;
      const rootName = floor === 1 ? `archive-floor1-room-${room.id}-root` : `archive-${room.id}-root`;
      const [x0,z0,x1,z1] = room.worldBounds;
      entries.push({ ...zone(rootName, parent.root), position: [(x0+x1)/2,elevation,(z0+z1)/2] });
    }
  }
  for (const wing of ['east','west']) for (const room of ARCHIVE_DEPARTMENT_ROOMS[wing]) {
    const b = archiveDepartmentBounds(room, wing);
    entries.push({ ...zone(`archive-department-room-${room.id}`), position: [(b.minX+b.maxX)/2,0,(b.minZ+b.maxZ)/2] });
  }
  for (const entry of entries) {
    step();
    step(entry.position, [entry.position[0],entry.position[1]+1.7,entry.position[2]-10]);
    assert.equal(entry.mesh.visible, true, entry.root.name);
    assert.equal(entry.hidden.visible, false);
    step();
    assert.equal(entry.mesh.visible, false, entry.root.name);
    assert.equal(entry.light.visible, true);
    assert.equal(entry.light.intensity, 7);
    assert.equal(entry.light.castShadow, true);
  }
});

test('invalid position and warmup expose geometry without overriding authored hidden objects', () => {
  const { step, zone } = fixture();
  const records = zone('records-room-subscene-group');
  step();
  step([NaN, 0, 0]);
  assert.equal(records.mesh.visible, true);
  assert.equal(records.hidden.visible, false);
  step();
  step([0,0,0], [0,1.7,-1], { warmingUp: true });
  assert.equal(records.mesh.visible, true);
  assert.equal(records.hidden.visible, false);
});

test('floor four occupancy and warmup keep authored light settings invariant', async () => {
  const { ARCHIVE_FLOOR4_WORLD_BOUNDS: b } = await import('../../lib/archive/archiveFloor4Layout.ts');
  const { step, zone } = fixture();
  const floor = zone('archive-floor4-zone-root');
  floor.light.visible = false;
  floor.light.castShadow = false;
  for (let i = 0; i < 3; i++) {
    step(); assert.equal(floor.mesh.visible, false);
    step([(b.minX+b.maxX)/2,3.2,(b.minZ+b.maxZ)/2]);
    assert.equal(floor.mesh.visible, true);
    assert.equal(floor.hidden.visible, false);
    assert.equal(floor.light.visible, false);
    assert.equal(floor.light.castShadow, false);
    assert.equal(floor.light.intensity, 7);
  }
});

test('door closure retains historical 1350ms hold then releases the room', () => {
  const { step, zone, culling } = fixture();
  const carrel = zone('archive-carrel-zone-root');
  const position = [0,0,10], target = [0,1.7,12];
  step(position,target,{doorOpen:true});
  assert.equal(carrel.mesh.visible,true);
  step(position,target,{doorOpen:false});
  assert.equal(carrel.mesh.visible,true);
  assert.ok(culling.carrelCloseHoldUntil > performance.now());
  culling.carrelCloseHoldUntil = 0;
  step(position,target);
  assert.equal(carrel.mesh.visible,false);
});

test('occupiedRoom reports spatial occupancy independently of active room ordering and mounting', async () => {
  const previousWindow = globalThis.window;
  globalThis.window = {};
  try {
    const { step, zone, culling } = fixture();
    zone('archive-carrel-zone-root');
    zone('archive-repository-zone-root');
    step([0,0,10], [0,1.7,0], { warmingUp: true });
    assert.equal(globalThis.window.__archiveVisibilityState.activeRooms[0], 'carrel-zone');
    assert.equal(globalThis.window.__archiveVisibilityState.occupiedRoom, 'repo-zone');
    step([0,0,0], [0,1.7,10], { warmingUp: true });
    assert.equal(globalThis.window.__archiveVisibilityEvents.at(-1).occupiedRoom, 'carrel-zone');
    const room = ARCHIVE_FLOOR2_ROOMS.find(room => room.id === 'floor2-repository');
    const [x0,z0,x1,z1] = room.worldBounds;
    step([(x0+x1)/2,ARCHIVE_FLOOR2_ORIGIN.elevation,(z0+z1)/2]);
    assert.equal(culling.occupiedRoom, 'floor2-repository');
    assert.equal(globalThis.window.__archiveVisibilityState.occupiedRoom, 'floor2-repository');
    const { ARCHIVE_DEPARTMENT_ROOMS, archiveDepartmentBounds } = await import('../../lib/archive/archiveDepartmentLayout.ts');
    const department = ARCHIVE_DEPARTMENT_ROOMS.west[0];
    const b = archiveDepartmentBounds(department, 'west');
    step([(b.minX+b.maxX)/2,0,(b.minZ+b.maxZ)/2]);
    assert.equal(culling.occupiedRoom, `department-${department.id}`);
    step([NaN,0,0]);
    assert.equal(globalThis.window.__archiveVisibilityState.occupiedRoom, null);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});
