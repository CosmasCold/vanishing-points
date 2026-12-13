import * as THREE from "three";
import { getStoreyOccupancy } from "@/lib/archive/spatialHierarchy";
import {
  ARCHIVE_DEPARTMENT_CORRIDOR_ORIGINS,
  ARCHIVE_DEPARTMENT_ROOMS,
  archiveDepartmentBounds,
  archiveDepartmentDoorKey,
} from "@/lib/archive/archiveDepartmentLayout";
import {
  ARCHIVE_FLOOR2_DOORS,
  ARCHIVE_FLOOR2_ROOMS,
  ARCHIVE_FLOOR2_WORLD_BOUNDS,
  isArchiveFloor2Position,
} from "@/lib/archive/archiveFloor2Layout";
import { ARCHIVE_FLOOR4_WORLD_BOUNDS } from "@/lib/archive/archiveFloor4Layout";
import {
  ARCHIVE_FLOOR1_DOORS,
  ARCHIVE_FLOOR1_DOORS_LIST,
  ARCHIVE_FLOOR1_ORIGIN,
  ARCHIVE_FLOOR1_ROOMS,
  ARCHIVE_FLOOR1_WORLD_BOUNDS,
} from "@/lib/archive/archiveFloor1Layout";

export interface ZoneRenderState {
  visible: boolean;
  objects: Map<THREE.Object3D, boolean>;
}

export interface ArchiveZoneCullingState {
  initialized: boolean;
  carrelCloseHoldUntil: number;
  corridorDoorCloseHoldUntil: number;
  westCorridorDoorCloseHoldUntil: number;
  lastDoorOpen: boolean;
  lastCorridorDoorOpen: boolean;
  lastWestCorridorDoorOpen: boolean;
  recordsDoorLeaf: THREE.Object3D | null;
  stairwellDoorLeaf: THREE.Object3D | null;
  doorLeafRetryAt: number;
  rootLookupNow: number;
  rootRetryAfter: Map<string, number>;
  roots: Record<string, THREE.Object3D | null>;
  zones: Map<string, ZoneRenderState>;
}

const PORTAL_CARREL_TO_REPO = new THREE.Box3(
  new THREE.Vector3(-1.1, -0.2, 5.05),
  new THREE.Vector3(1.1, 2.75, 5.85),
);

const PORTAL_REPO_TO_CORRIDOR = new THREE.Box3(
  new THREE.Vector3(4.05, -0.2, 8.65),
  new THREE.Vector3(4.85, 2.95, 11.75),
);

const PORTAL_REPO_TO_WEST_CORRIDOR = new THREE.Box3(
  new THREE.Vector3(-4.85, -0.2, 8.25),
  new THREE.Vector3(-4.05, 2.95, 11.35),
);

const PORTAL_TJUNCTION_TO_RECORDS = new THREE.Box3(
  new THREE.Vector3(20.6, -0.2, 0.8),
  new THREE.Vector3(22.7, 2.8, 1.65),
);

const PORTAL_TJUNCTION_TO_STAIRWELL = new THREE.Box3(
  new THREE.Vector3(20.6, -0.2, 18.75),
  new THREE.Vector3(22.7, 2.8, 19.65),
);
const PORTAL_STAIRWELL_TO_FLOOR4 = new THREE.Box3(
  new THREE.Vector3(20.96, 2.95, 18.72),
  new THREE.Vector3(22.32, 5.85, 19.68),
);
const PORTAL_STAIRWELL_TO_FLOOR2 = new THREE.Box3(
  new THREE.Vector3(20.96, -3.45, 18.72),
  new THREE.Vector3(22.32, -0.55, 19.68),
);
const PORTAL_STAIRWELL_TO_FLOOR1 = new THREE.Box3(
  new THREE.Vector3(20.96, -7.05, 18.72),
  new THREE.Vector3(22.32, -4.15, 19.68),
);
const FLOOR2_ROOM_ROOTS: readonly Readonly<{
  roomId: string;
  rootName: string;
  doorKey?: string;
  portal: THREE.Box3;
}>[] = [
  {
    roomId: "floor2-repository",
    rootName: "archive-floor2-repository-root",
    doorKey: ARCHIVE_FLOOR2_DOORS.repository,
    portal: new THREE.Box3(
      new THREE.Vector3(20.75, -3.45, 14.78),
      new THREE.Vector3(22.53, -0.55, 15.22),
    ),
  },
  {
    roomId: "floor2-conservation",
    rootName: "archive-floor2-conservation-root",
    doorKey: ARCHIVE_FLOOR2_DOORS.conservation,
    portal: new THREE.Box3(
      new THREE.Vector3(13.49, -3.45, 5.78),
      new THREE.Vector3(14.79, -0.55, 6.22),
    ),
  },
  {
    roomId: "floor2-photographic",
    rootName: "archive-floor2-photographic-root",
    doorKey: ARCHIVE_FLOOR2_DOORS.photographic,
    portal: new THREE.Box3(
      new THREE.Vector3(18.49, -3.45, 5.78),
      new THREE.Vector3(19.79, -0.55, 6.22),
    ),
  },
  {
    roomId: "floor2-microfilm",
    rootName: "archive-floor2-microfilm-root",
    doorKey: ARCHIVE_FLOOR2_DOORS.microfilm,
    portal: new THREE.Box3(
      new THREE.Vector3(23.49, -3.45, 5.78),
      new THREE.Vector3(24.79, -0.55, 6.22),
    ),
  },
  {
    roomId: "floor2-intake",
    rootName: "archive-floor2-intake-root",
    doorKey: ARCHIVE_FLOOR2_DOORS.intake,
    portal: new THREE.Box3(
      new THREE.Vector3(28.49, -3.45, 5.78),
      new THREE.Vector3(29.79, -0.55, 6.22),
    ),
  },
  {
    roomId: "floor2-research",
    rootName: "archive-floor2-research-root",
    doorKey: ARCHIVE_FLOOR2_DOORS.research,
    portal: new THREE.Box3(
      new THREE.Vector3(17.79, -3.45, 16.3),
      new THREE.Vector3(18.19, -0.55, 17.9),
    ),
  },
  {
    roomId: "floor2-preservation",
    rootName: "archive-floor2-preservation-root",
    doorKey: ARCHIVE_FLOOR2_DOORS.preservation,
    portal: new THREE.Box3(
      new THREE.Vector3(25.09, -3.45, 16.3),
      new THREE.Vector3(25.49, -0.55, 17.9),
    ),
  },
];

const FLOOR1_ROOM_ROOTS: readonly Readonly<{
  roomId: string;
  doorKeys: readonly string[];
}>[] = [
  { roomId: "floor1-reception-hall", doorKeys: [ARCHIVE_FLOOR1_DOORS.vestibule, ARCHIVE_FLOOR1_DOORS.boardroom, ARCHIVE_FLOOR1_DOORS.director] },
  { roomId: "floor1-boardroom", doorKeys: [ARCHIVE_FLOOR1_DOORS.boardroom] },
  { roomId: "floor1-director-office", doorKeys: [ARCHIVE_FLOOR1_DOORS.director] },
  { roomId: "floor1-secretariat", doorKeys: [ARCHIVE_FLOOR1_DOORS.secretariat, ARCHIVE_FLOOR1_DOORS.correspondence] },
  { roomId: "floor1-personnel-records", doorKeys: [ARCHIVE_FLOOR1_DOORS.personnel, ARCHIVE_FLOOR1_DOORS.administration] },
  { roomId: "floor1-correspondence", doorKeys: [ARCHIVE_FLOOR1_DOORS.correspondence] },
  { roomId: "floor1-administration", doorKeys: [ARCHIVE_FLOOR1_DOORS.administration] },
  { roomId: "floor1-security-office", doorKeys: [ARCHIVE_FLOOR1_DOORS.security] },
  { roomId: "floor1-document-examination", doorKeys: [ARCHIVE_FLOOR1_DOORS.security, ARCHIVE_FLOOR1_DOORS.examination] },
  { roomId: "floor1-restricted-repository", doorKeys: [] },
];

const FLOOR1_DOOR_PORTALS = new Map(
  ARCHIVE_FLOOR1_DOORS_LIST.map((door) => {
    const [localX, localZ] = door.localCenter;
    const x = ARCHIVE_FLOOR1_ORIGIN.x + localX;
    const y = ARCHIVE_FLOOR1_ORIGIN.elevation;
    const z = ARCHIVE_FLOOR1_ORIGIN.z + localZ;
    const halfWidth = door.width / 2;
    const portal = door.axis === "x"
      ? new THREE.Box3(
          new THREE.Vector3(x - halfWidth, y - 0.1, z - 0.24),
          new THREE.Vector3(x + halfWidth, y + 3.0, z + 0.24),
        )
      : new THREE.Box3(
          new THREE.Vector3(x - 0.24, y - 0.1, z - halfWidth),
          new THREE.Vector3(x + 0.24, y + 3.0, z + halfWidth),
        );
    return [door.key, portal] as const;
  }),
);

const PORTAL_FLOOR1_RECEPTION_TO_CORRIDOR = new THREE.Box3(
  new THREE.Vector3(ARCHIVE_FLOOR1_ORIGIN.x - 3, ARCHIVE_FLOOR1_ORIGIN.elevation - 0.1, ARCHIVE_FLOOR1_ORIGIN.z - 7.84),
  new THREE.Vector3(ARCHIVE_FLOOR1_ORIGIN.x + 3, ARCHIVE_FLOOR1_ORIGIN.elevation + 3.0, ARCHIVE_FLOOR1_ORIGIN.z - 7.36),
);

const _frustum = new THREE.Frustum();
const _projScreen = new THREE.Matrix4();
const _portalCenter = new THREE.Vector3();
const DEPARTMENT_CULLING_TARGETS = (["east", "west"] as const).flatMap((wing) => {
  const origin = ARCHIVE_DEPARTMENT_CORRIDOR_ORIGINS[wing];
  return ARCHIVE_DEPARTMENT_ROOMS[wing].map((room) => {
    const localDoorZ = room.side === "north" ? 1.547 : -1.547;
    const doorCenter = wing === "east"
      ? { x: origin.x + room.centerX, z: origin.z + localDoorZ }
      : { x: origin.x - room.centerX, z: origin.z - localDoorZ };
    return {
      room,
      bounds: archiveDepartmentBounds(room, wing),
      doorKey: archiveDepartmentDoorKey(room, wing),
      rootName: `archive-department-room-${room.id}`,
      zoneKey: `department-${room.id}`,
      portal: new THREE.Box3(
        new THREE.Vector3(doorCenter.x - 0.66, -0.2, doorCenter.z - 0.2),
        new THREE.Vector3(doorCenter.x + 0.66, 2.95, doorCenter.z + 0.2),
      ),
    };
  });
});
const FLOOR1_ROOMS_BY_ID = new Map(ARCHIVE_FLOOR1_ROOMS.map((room) => [room.id, room] as const));
const FLOOR2_ROOMS_BY_ID = new Map(ARCHIVE_FLOOR2_ROOMS.map((room) => [room.id, room] as const));

function isPortalInFrustum(portal: THREE.Box3, camera: THREE.Camera): boolean {
  portal.getCenter(_portalCenter);
  if (camera.position.distanceToSquared(_portalCenter) < 4.5) return true;
  return _frustum.intersectsBox(portal);
}

/**
 * Subtrees flagged with this userData key own their own culling rule and are
 * skipped by the zone that contains them. Used by the Carrel doorway assembly:
 * it lives inside archive-architecture-root but has to stay rendered while the
 * Repository is visible, even when the Carrel interior itself is culled.
 */
export const ZONE_INDEPENDENT_KEY = "archiveZoneIndependent";

function forEachZoneRenderable(
  root: THREE.Object3D,
  visit: (obj: THREE.Mesh) => void,
): void {
  const stack: THREE.Object3D[] = [root];
  while (stack.length > 0) {
    const obj = stack.pop() as THREE.Object3D;
    if (obj !== root && obj.userData?.[ZONE_INDEPENDENT_KEY]) continue;
    const r = obj as THREE.Mesh;
    if (r.isMesh || (obj as THREE.Points).isPoints || (obj as THREE.Line).isLine) {
      visit(r);
    }
    for (let i = 0; i < obj.children.length; i += 1) {
      stack.push(obj.children[i]);
    }
  }
}

/**
 * Toggles visibility on renderable meshes/points/lines inside a zone root while
 * keeping light nodes untouched so WebGL program light counts stay invariant.
 */
function setZoneRenderablesVisible(
  root: THREE.Object3D | null,
  visible: boolean,
  state: ZoneRenderState,
): void {
  if (!root || state.visible === visible) return;
  state.visible = visible;

  if (!visible) {
    forEachZoneRenderable(root, (obj) => {
      if (!state.objects.has(obj)) {
        state.objects.set(obj, obj.visible);
      }
      if (obj.visible) {
        obj.visible = false;
      }
    });
  } else {
    state.objects.forEach((origVisible, obj) => {
      obj.visible = origVisible;
    });
    state.objects.clear();
  }
}

export function createArchiveZoneCullingState(): ArchiveZoneCullingState {
  return {
    initialized: false,
    carrelCloseHoldUntil: 0,
    corridorDoorCloseHoldUntil: 0,
    westCorridorDoorCloseHoldUntil: 0,
    lastDoorOpen: false,
    lastCorridorDoorOpen: true,
    lastWestCorridorDoorOpen: true,
    recordsDoorLeaf: null,
    stairwellDoorLeaf: null,
    doorLeafRetryAt: 0,
    rootLookupNow: 0,
    rootRetryAfter: new Map(),
    roots: {},
    zones: new Map(),
  };
}

function getZoneState(culling: ArchiveZoneCullingState, key: string): ZoneRenderState {
  let state = culling.zones.get(key);
  if (!state) {
    state = { visible: true, objects: new Map() };
    culling.zones.set(key, state);
  }
  return state;
}

function resolveDoorLeaves(scene: THREE.Scene, culling: ArchiveZoneCullingState, now: number): void {
  if (culling.recordsDoorLeaf && culling.stairwellDoorLeaf) return;
  if (now < culling.doorLeafRetryAt) return;
  culling.doorLeafRetryAt = now + 250;
  scene.traverse((obj) => {
    const label = obj.userData?.doorLabel;
    if (label === "RECORDS ROOM" && !culling.recordsDoorLeaf) {
      culling.recordsDoorLeaf = obj.getObjectByName("door") ?? null;
    } else if (label === "STAIRWELL" && !culling.stairwellDoorLeaf) {
      culling.stairwellDoorLeaf = obj.getObjectByName("door") ?? null;
    }
  });
}

function resolveZoneRoot(
  scene: THREE.Scene,
  culling: ArchiveZoneCullingState,
  name: string,
): THREE.Object3D | null {
  if (Object.prototype.hasOwnProperty.call(culling.roots, name)) {
    const cached = culling.roots[name];
    if (cached?.parent) return cached;
    if (cached) {
      culling.roots[name] = null;
      culling.rootRetryAfter.set(name, culling.rootLookupNow + 250);
      return null;
    }
    if (culling.rootLookupNow < (culling.rootRetryAfter.get(name) ?? 0)) return null;
  }
  const found = scene.getObjectByName(name) ?? null;
  culling.roots[name] = found;
  if (found) culling.rootRetryAfter.delete(name);
  else culling.rootRetryAfter.set(name, culling.rootLookupNow + 250);
  return found;
}

export function updateArchiveZoneCulling({
  scene,
  camera,
  basePos,
  warmingUp,
  doorOpen,
  corridorDoorOpen,
  westCorridorDoorOpen = true,
  openDoors,
  culling,
}: {
  scene: THREE.Scene;
  camera: THREE.Camera;
  basePos: THREE.Vector3;
  warmingUp: boolean;
  doorOpen: boolean;
  corridorDoorOpen: boolean;
  westCorridorDoorOpen?: boolean;
  openDoors: Set<string> | undefined;
  culling: ArchiveZoneCullingState;
}): void {
  const now = performance.now();
  culling.rootLookupNow = now;
  if (!culling.initialized) {
    culling.initialized = true;
    culling.lastDoorOpen = doorOpen;
    culling.lastCorridorDoorOpen = corridorDoorOpen;
    culling.lastWestCorridorDoorOpen = westCorridorDoorOpen;
  }

  if (culling.lastDoorOpen && !doorOpen) {
    culling.carrelCloseHoldUntil = now + 1350;
  }
  if (culling.lastCorridorDoorOpen && !corridorDoorOpen) {
    culling.corridorDoorCloseHoldUntil = now + 1350;
  }
  if (culling.lastWestCorridorDoorOpen && !westCorridorDoorOpen) {
    culling.westCorridorDoorCloseHoldUntil = now + 1350;
  }
  culling.lastDoorOpen = doorOpen;
  culling.lastCorridorDoorOpen = corridorDoorOpen;
  culling.lastWestCorridorDoorOpen = westCorridorDoorOpen;

  resolveDoorLeaves(scene, culling, now);

  camera.updateMatrixWorld();
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  _projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _frustum.setFromProjectionMatrix(_projScreen);

  const carrelPortalOpen = doorOpen || now < culling.carrelCloseHoldUntil;
  const repoCorridorPortalOpen = corridorDoorOpen || now < culling.corridorDoorCloseHoldUntil;
  const westRepoCorridorPortalOpen = westCorridorDoorOpen || now < culling.westCorridorDoorCloseHoldUntil;

  const recordsDoorOpen =
    Boolean(openDoors?.has("RECORDS ROOM")) ||
    Math.abs(culling.recordsDoorLeaf?.rotation.y ?? 0) > 0.005;
  const stairwellDoorOpen =
    Boolean(openDoors?.has("STAIRWELL")) ||
    Math.abs(culling.stairwellDoorLeaf?.rotation.y ?? 0) > 0.005;

  const validPos =
    Number.isFinite(basePos.x) &&
    Number.isFinite(basePos.y) &&
    Number.isFinite(basePos.z) &&
    Number.isFinite(camera.position.x) &&
    Number.isFinite(camera.position.z);

  // Preserve the later authored four-metre storeys and Basement connectivity.
  // Rendering policy below is the pre-overhaul policy; occupancy remains owned
  // by the shared architectural layout rather than historic height literals.
  const occupancy = getStoreyOccupancy(basePos);
  const { inFloor4, inFloor1, inFloor2, inMainFloor, inCarrel, inRepository,
    inRecords, inStairwell } = occupancy;
  const atFloor2Landing = occupancy.nearFloor2Threshold;
  const atFloor1Landing = occupancy.nearFloor1Threshold;
  const atFloor4Landing = occupancy.nearFloor4Threshold;
  const inWestCorridor = inMainFloor && basePos.x <= -4.45;
  const inCorridor =
    !validPos ||
    (inMainFloor && !inCarrel && !inRepository && !inRecords && !inStairwell && !inWestCorridor);

  for (const target of DEPARTMENT_CULLING_TARGETS) {
    const { bounds, doorKey, portal, rootName, zoneKey } = target;
    const occupied =
      validPos &&
      basePos.x >= bounds.minX &&
      basePos.x <= bounds.maxX &&
      basePos.z >= bounds.minZ &&
      basePos.z <= bounds.maxZ;
    const doorOpen = openDoors?.has(doorKey) ?? false;
    const visibleThroughDoor = doorOpen && isPortalInFrustum(portal, camera);
    const visible = !validPos || warmingUp || occupied || visibleThroughDoor;
    setZoneRenderablesVisible(
      resolveZoneRoot(scene, culling, rootName),
      visible,
      getZoneState(culling, zoneKey),
    );
  }

  const showCarrel =
    !validPos ||
    warmingUp ||
    inCarrel ||
    (inRepository && (carrelPortalOpen || basePos.z < 6.4)) ||
    (inCorridor &&
      carrelPortalOpen &&
      repoCorridorPortalOpen &&
      basePos.x < 8.8 &&
      isPortalInFrustum(PORTAL_CARREL_TO_REPO, camera)) ||
    (inWestCorridor &&
      carrelPortalOpen &&
      westRepoCorridorPortalOpen &&
      basePos.x > -8.8 &&
      isPortalInFrustum(PORTAL_CARREL_TO_REPO, camera));

  const showRepository =
    !validPos ||
    warmingUp ||
    inRepository ||
    (inCarrel && (carrelPortalOpen || basePos.z > 4.6)) ||
    (inCorridor &&
      (basePos.x < 5.3 ||
        (basePos.x < 20.6 &&
          basePos.z > 6.5 &&
          basePos.z < 13.8 &&
          isPortalInFrustum(PORTAL_REPO_TO_CORRIDOR, camera)))) ||
    (inWestCorridor &&
      (basePos.x > -5.3 ||
        (basePos.x > -20.6 &&
          basePos.z > 6.1 &&
          basePos.z < 13.4 &&
          isPortalInFrustum(PORTAL_REPO_TO_WEST_CORRIDOR, camera))));

  const showCorridorShell =
    !validPos ||
    warmingUp ||
    inCorridor ||
    // The double doors are glazed, so a closed pair is not an opaque occluder: whenever the
    // doorway is in view from inside the Repository, the corridor behind the glass is kept
    // alive. This is still conservative - the portal box has to be in the frustum, so the
    // corridor is only rendered when the player is actually looking through the aperture.
    (inRepository &&
      ((repoCorridorPortalOpen && basePos.x > 3.6) ||
        isPortalInFrustum(PORTAL_REPO_TO_CORRIDOR, camera))) ||
    (inCarrel &&
      carrelPortalOpen &&
      repoCorridorPortalOpen &&
      isPortalInFrustum(PORTAL_CARREL_TO_REPO, camera) &&
      isPortalInFrustum(PORTAL_REPO_TO_CORRIDOR, camera)) ||
    (inRecords && (recordsDoorOpen || basePos.z > 0.2 || camera.position.z > 0.2)) ||
    (inStairwell &&
      inMainFloor &&
      (stairwellDoorOpen || basePos.z < 20.2 || camera.position.z < 20.2));

  const showRecords =
    !validPos ||
    warmingUp ||
    inRecords ||
    (inMainFloor &&
      (recordsDoorOpen || basePos.z < 2.2 || camera.position.z < 2.2) &&
      basePos.x > 19.2 &&
      !inStairwell &&
      (basePos.z < 2.4 || isPortalInFrustum(PORTAL_TJUNCTION_TO_RECORDS, camera)));

  const showStairwell =
    !validPos ||
    warmingUp ||
    inStairwell ||
    ((stairwellDoorOpen || basePos.z > 18.1 || camera.position.z > 18.1) &&
      basePos.x > 19.2 &&
      !inRecords &&
      (basePos.z > 18.1 || isPortalInFrustum(PORTAL_TJUNCTION_TO_STAIRWELL, camera)));

  const showWestCorridorShell =
    !validPos ||
    warmingUp ||
    inWestCorridor ||
    (inRepository &&
      ((westRepoCorridorPortalOpen && basePos.x < -3.6) ||
        isPortalInFrustum(PORTAL_REPO_TO_WEST_CORRIDOR, camera))) ||
    (inCarrel &&
      carrelPortalOpen &&
      westRepoCorridorPortalOpen &&
      isPortalInFrustum(PORTAL_CARREL_TO_REPO, camera) &&
      isPortalInFrustum(PORTAL_REPO_TO_WEST_CORRIDOR, camera));

  const showTjuncRadiators = !validPos || warmingUp || (showCorridorShell && (basePos.x >= 9.0 || inRecords || inStairwell));
  const showMainCorrRadiators = !validPos || warmingUp || showCorridorShell;
  const showWestTjuncRadiators = !validPos || warmingUp || (showWestCorridorShell && basePos.x <= -9.0);
  const showWestMainCorrRadiators = !validPos || warmingUp || showWestCorridorShell;

  setZoneRenderablesVisible(resolveZoneRoot(scene, culling, "archive-carrel-zone-root"), showCarrel, getZoneState(culling, "carrel-zone"));
  setZoneRenderablesVisible(resolveZoneRoot(scene, culling, "archive-architecture-root"), showCarrel, getZoneState(culling, "carrel-arch"));
  // The doorway assembly is the Repository's view into the Carrel: a closed leaf
  // must stay an opaque, shaded surface rather than leaving the opening black.
  setZoneRenderablesVisible(
    resolveZoneRoot(scene, culling, "archive-carrel-doorway-assembly"),
    showCarrel || showRepository,
    getZoneState(culling, "carrel-doorway"),
  );
  setZoneRenderablesVisible(resolveZoneRoot(scene, culling, "archive-radiator-carrel"), showCarrel, getZoneState(culling, "rad-carrel"));

  setZoneRenderablesVisible(resolveZoneRoot(scene, culling, "archive-repository-zone-root"), showRepository, getZoneState(culling, "repo-zone"));
  setZoneRenderablesVisible(resolveZoneRoot(scene, culling, "archive-radiator-repository"), showRepository, getZoneState(culling, "rad-repo"));

  setZoneRenderablesVisible(resolveZoneRoot(scene, culling, "corridor-shell-subscene-group"), showCorridorShell, getZoneState(culling, "corridor-shell"));
  setZoneRenderablesVisible(resolveZoneRoot(scene, culling, "archive-radiator-corridor"), showMainCorrRadiators, getZoneState(culling, "rad-corridor"));
  setZoneRenderablesVisible(resolveZoneRoot(scene, culling, "archive-radiator-tjunction"), showTjuncRadiators, getZoneState(culling, "rad-tjunc"));

  setZoneRenderablesVisible(resolveZoneRoot(scene, culling, "west-corridor-shell-subscene-group"), showWestCorridorShell, getZoneState(culling, "west-corridor-shell"));
  setZoneRenderablesVisible(resolveZoneRoot(scene, culling, "west-stairwell-portal-group"), showWestCorridorShell, getZoneState(culling, "west-stair-portal"));
  setZoneRenderablesVisible(resolveZoneRoot(scene, culling, "west-records-portal-group"), showWestCorridorShell, getZoneState(culling, "west-records-portal"));
  setZoneRenderablesVisible(resolveZoneRoot(scene, culling, "archive-radiator-west-corridor"), showWestMainCorrRadiators, getZoneState(culling, "rad-west-corridor"));
  setZoneRenderablesVisible(resolveZoneRoot(scene, culling, "archive-radiator-west-tjunction"), showWestTjuncRadiators, getZoneState(culling, "rad-west-tjunc"));

  setZoneRenderablesVisible(
    resolveZoneRoot(scene, culling, "stairwell-portal-group"),
    showCorridorShell || showStairwell,
    getZoneState(culling, "stair-portal"),
  );
  setZoneRenderablesVisible(
    resolveZoneRoot(scene, culling, "records-portal-group"),
    showCorridorShell || showRecords,
    getZoneState(culling, "records-portal"),
  );

  setZoneRenderablesVisible(resolveZoneRoot(scene, culling, "records-room-subscene-group"), showRecords, getZoneState(culling, "records-room"));
  setZoneRenderablesVisible(resolveZoneRoot(scene, culling, "archive-radiator-records"), showRecords, getZoneState(culling, "rad-records"));

  setZoneRenderablesVisible(resolveZoneRoot(scene, culling, "stairwell-subscene-group"), showStairwell, getZoneState(culling, "stairwell"));
  setZoneRenderablesVisible(resolveZoneRoot(scene, culling, "archive-radiator-stairwell"), showStairwell, getZoneState(culling, "rad-stairwell"));
  setZoneRenderablesVisible(
    resolveZoneRoot(scene, culling, "archive-floor4-zone-root"),
    !validPos || warmingUp || inFloor4 || (atFloor4Landing && isPortalInFrustum(PORTAL_STAIRWELL_TO_FLOOR4, camera)),
    getZoneState(culling, "floor4"),
  );

  const showFloor1 =
    !validPos ||
    warmingUp ||
    inFloor1 ||
    (atFloor1Landing && isPortalInFrustum(PORTAL_STAIRWELL_TO_FLOOR1, camera)) ||
    (inStairwell && isPortalInFrustum(PORTAL_STAIRWELL_TO_FLOOR1, camera));
  setZoneRenderablesVisible(
    resolveZoneRoot(scene, culling, "archive-floor1-zone-root"),
    showFloor1,
    getZoneState(culling, "floor1"),
  );
  for (const target of FLOOR1_ROOM_ROOTS) {
    const room = FLOOR1_ROOMS_BY_ID.get(target.roomId);
    if (!room) continue;
    const [minX, minZ, maxX, maxZ] = room.worldBounds;
    const occupied =
      inFloor1 &&
      basePos.x >= minX &&
      basePos.x <= maxX &&
      basePos.z >= minZ &&
      basePos.z <= maxZ;
    const visibleThroughDoor = target.doorKeys.some(
      (key) =>
        openDoors?.has(key) === true &&
        FLOOR1_DOOR_PORTALS.has(key) &&
        isPortalInFrustum(FLOOR1_DOOR_PORTALS.get(key)!, camera),
    );
    const visibleThroughOpenPassage =
      target.roomId === "floor1-reception-hall" &&
      inFloor1 &&
      isPortalInFrustum(PORTAL_FLOOR1_RECEPTION_TO_CORRIDOR, camera);
    setZoneRenderablesVisible(
      resolveZoneRoot(scene, culling, `archive-floor1-room-${target.roomId}-root`),
      !validPos || warmingUp || occupied || visibleThroughDoor || visibleThroughOpenPassage,
      getZoneState(culling, target.roomId),
    );
  }

  const showFloor2 =
    !validPos ||
    warmingUp ||
    inFloor2 ||
    (atFloor2Landing && isPortalInFrustum(PORTAL_STAIRWELL_TO_FLOOR2, camera)) ||
    (inStairwell && isPortalInFrustum(PORTAL_STAIRWELL_TO_FLOOR2, camera));
  setZoneRenderablesVisible(
    resolveZoneRoot(scene, culling, "archive-floor2-zone-root"),
    showFloor2,
    getZoneState(culling, "floor2"),
  );
  for (const target of FLOOR2_ROOM_ROOTS) {
    const room = FLOOR2_ROOMS_BY_ID.get(target.roomId);
    if (!room) continue;
    const [minX, minZ, maxX, maxZ] = room.worldBounds;
    const occupied =
      inFloor2 &&
      basePos.x >= minX &&
      basePos.x <= maxX &&
      basePos.z >= minZ &&
      basePos.z <= maxZ;
    const doorOpen = target.doorKey ? openDoors?.has(target.doorKey) ?? false : false;
    const visibleThroughDoor = doorOpen && isPortalInFrustum(target.portal, camera);
    setZoneRenderablesVisible(
      resolveZoneRoot(scene, culling, target.rootName),
      !validPos || warmingUp || occupied || visibleThroughDoor,
      getZoneState(culling, target.roomId),
    );
  }
}
