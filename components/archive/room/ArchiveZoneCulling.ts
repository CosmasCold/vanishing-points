import * as THREE from "three";
import { getCameraViewDirection } from "@/components/shared/ArchitecturalKeystoneProjection";
import {
  ARCHIVE_MANAGED_ZONE_ROOT_NAMES,
  DEPARTMENT_VISIBILITY_TARGETS,
  FLOOR1_DOOR_PORTALS,
  FLOOR1_ROOMS_BY_ID,
  FLOOR1_ROOM_TARGETS,
  FLOOR2_ROOMS_BY_ID,
  FLOOR2_ROOM_TARGETS,
  getStoreyOccupancy,
  PORTAL_CARREL_TO_REPO,
  PORTAL_FLOOR1_RECEPTION_TO_CORRIDOR,
  PORTAL_REPO_TO_CORRIDOR,
  PORTAL_REPO_TO_WEST_CORRIDOR,
  PORTAL_STAIRWELL_TO_BASEMENT,
  PORTAL_STAIRWELL_TO_FLOOR1,
  PORTAL_STAIRWELL_TO_FLOOR2,
  PORTAL_STAIRWELL_TO_FLOOR4,
  PORTAL_TJUNCTION_TO_RECORDS,
  PORTAL_TJUNCTION_TO_STAIRWELL,
} from "@/lib/archive/spatialHierarchy";
import { ARCHIVE_FLOOR1_DOORS } from "@/lib/archive/archiveFloor1Layout";
import { ARCHIVE_FLOOR2_DOORS } from "@/lib/archive/archiveFloor2Layout";
import { ARCHIVE_FLOOR4_DOORS } from "@/lib/archive/archiveFloor4Layout";
import { STOREY_RISE } from "@/lib/archive/archiveStairwellLayout";
import { observeSubtreeTopology } from "@/lib/engine/trackedTransforms";
import { isArchivePortalPathVisible } from "./ArchiveRepositoryPortal";

// Storey elevations, derived from the authoritative switchback rise.
const FLOOR4_ELEVATION = STOREY_RISE;
const FLOOR2_ELEVATION = -STOREY_RISE;
const FLOOR1_ELEVATION = -STOREY_RISE * 2;
const BASEMENT_ELEVATION = -STOREY_RISE * 3;

/** A storey's shell is mounted once the investigator is within one switchback
 * storey of its landing, so the destination floor is already built when the
 * flight toward it begins. The margin keeps the shell resident across the
 * landing threshold instead of blinking at the doorway. */
const STAIRWELL_APPROACH_MARGIN = 0.8;
const STAIRWELL_APPROACH_BAND = STOREY_RISE + STAIRWELL_APPROACH_MARGIN;

export interface ZoneRenderState {
  root: THREE.Object3D | null;
  topologyDirty: boolean;
  disposeObserver: (() => void) | null;
  visible: boolean;
  objects: Map<THREE.Object3D, boolean>;
  lightAncestors: Set<THREE.Object3D>;
  lightAncestorRestorers: Map<THREE.Object3D, () => void>;
}

export interface ArchiveZoneCullingState {
  /** Diagnostic configuration: keep the entire occupied storey resident instead
   * of activating rooms by proximity. Aggressive culling remains the default. */
  relaxedFloor: boolean;
  initialized: boolean;
  occupiedRoom: string | null;
  carrelCloseHoldUntil: number;
  corridorDoorCloseHoldUntil: number;
  westCorridorDoorCloseHoldUntil: number;
  lastDoorOpen: boolean;
  lastCorridorDoorOpen: boolean;
  lastWestCorridorDoorOpen: boolean;
  recordsDoorLeaf: THREE.Object3D | null;
  stairwellDoorLeaf: THREE.Object3D | null;
  roots: Record<string, THREE.Object3D | null>;
  rootRetryAfter: Map<string, number>;
  lastUpdateAt: number;
  zones: Map<string, ZoneRenderState>;
  authoredVisibility: WeakMap<THREE.Object3D, boolean>;
  objectOwner: WeakMap<THREE.Object3D, string>;
  lastPublishedSignature: string;
}

const _projScreenMatrix = new THREE.Matrix4();
const _frustum = new THREE.Frustum();
const _portalCenter = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const ROOT_DISCOVERY_RETRY_MS = 250;

/** Diagnostic zone-culling configuration. `?archiveZoneCulling=floor` keeps the
 * whole occupied storey render-enabled and removes proximity-driven room
 * activation; ordinary Three.js frustum culling and the other storeys' portal
 * logic are untouched. Default remains the aggressive per-room configuration. */
export function readArchiveZoneCullingMode(): boolean {
  const search = typeof window === "undefined" ? undefined : window.location?.search;
  if (!search) return false;
  const value = new URLSearchParams(search).get("archiveZoneCulling");
  return value === "floor" || value === "relaxed";
}

export const ZONE_INDEPENDENT_KEY = "archiveZoneIndependent";

function isPortalInFrustum(portal: THREE.Box3, camera: THREE.Camera): boolean {
  portal.getCenter(_portalCenter);
  if (camera.position.distanceToSquared(_portalCenter) < 6.25) return true;
  return _frustum.intersectsBox(portal);
}

function isManagedBoundary(root: THREE.Object3D, obj: THREE.Object3D): boolean {
  if (obj === root) return false;
  if (obj.userData?.[ZONE_INDEPENDENT_KEY]) return true;
  return Boolean(obj.name && ARCHIVE_MANAGED_ZONE_ROOT_NAMES.has(obj.name));
}

function closestZoneRootName(obj: THREE.Object3D): string | null {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur.userData?.[ZONE_INDEPENDENT_KEY] || (cur.name && ARCHIVE_MANAGED_ZONE_ROOT_NAMES.has(cur.name))) {
      return cur.name || "__independent__";
    }
    cur = cur.parent;
  }
  return null;
}

function isDescendantOf(obj: THREE.Object3D, ancestor: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur === ancestor) return true;
    cur = cur.parent;
  }
  return false;
}

function isAttachedToScene(obj: THREE.Object3D, scene: THREE.Scene): boolean {
  return isDescendantOf(obj, scene);
}

function collectZoneRenderables(root: THREE.Object3D, out: THREE.Object3D[]): void {
  out.length = 0;
  const stack: THREE.Object3D[] = [root];
  while (stack.length > 0) {
    const obj = stack.pop()!;
    if (isManagedBoundary(root, obj)) continue;
    const renderable = obj as THREE.Mesh;
    if (renderable.isMesh || (obj as THREE.Points).isPoints || (obj as THREE.Line).isLine || (obj as THREE.Sprite).isSprite) {
      out.push(obj);
    }
    const children = obj.children;
    for (let i = children.length - 1; i >= 0; i--) {
      stack.push(children[i]);
    }
  }
}

const _renderablesScratch: THREE.Object3D[] = [];

function getZoneState(culling: ArchiveZoneCullingState, key: string): ZoneRenderState {
  let state = culling.zones.get(key);
  if (!state) {
    state = { root: null, topologyDirty: true, disposeObserver: null, visible: true, objects: new Map(), lightAncestors: new Set(), lightAncestorRestorers: new Map() };
    culling.zones.set(key, state);
  }
  return state;
}

function applyRenderableVisibility(state: ZoneRenderState, obj: THREE.Object3D, authored: boolean) {
  // Three's projectObject stops at visible=false, including light descendants.
  // Reject the fixture's *mesh* early without hiding its native light binding.
  if (state.lightAncestors.has(obj)) {
    obj.visible = authored;
    if (!state.lightAncestorRestorers.has(obj)) {
      const marker = obj.userData.archiveNativeLightAncestorHidden;
      const frustumCulled = obj.frustumCulled;
      state.lightAncestorRestorers.set(obj, () => {
        if (marker === undefined) delete obj.userData.archiveNativeLightAncestorHidden;
        else obj.userData.archiveNativeLightAncestorHidden = marker;
        obj.frustumCulled = frustumCulled;
      });
    }
    obj.frustumCulled = true;
    obj.userData.archiveNativeLightAncestorHidden = !state.visible;
  } else obj.visible = state.visible ? authored : false;
}

function applyZoneVisibility(
  scene: THREE.Scene,
  culling: ArchiveZoneCullingState,
  zoneKey: string,
  root: THREE.Object3D | null,
  visible: boolean,
): void {
  const state = getZoneState(culling, zoneKey);
  if (!root) {
    state.disposeObserver?.();
    state.disposeObserver = null;
    state.visible = visible;
    state.root = null;
    state.topologyDirty = true;
    for (const restore of state.lightAncestorRestorers.values()) restore();
    state.lightAncestorRestorers.clear(); state.lightAncestors.clear();
    if (state.objects.size > 0) {
      state.objects.forEach((_, obj) => {
        if (culling.objectOwner.get(obj) === zoneKey) {
          const authored = culling.authoredVisibility.get(obj);
          if (authored !== undefined && !isAttachedToScene(obj, scene)) {
            obj.visible = authored;
          }
          culling.objectOwner.delete(obj);
        }
      });
      state.objects.clear();
    }
    return;
  }

  // Fast path: persistent membership with unchanged root & nested topology.
  // Only toggle visibility when portal/spatial visibility actually changes.
  if (state.root === root && !state.topologyDirty && state.objects.size > 0) {
    if (state.visible === visible) return;
    state.visible = visible;
    for (const [obj, authored] of state.objects) {
      applyRenderableVisibility(state, obj, authored);
    }
    return;
  }

  if (state.root !== root) {
    state.disposeObserver?.();
    state.disposeObserver = observeSubtreeTopology(root, () => {
      state.topologyDirty = true;
    });
  }

  state.visible = visible;
  state.root = root;
  state.topologyDirty = false;
  for (const restore of state.lightAncestorRestorers.values()) restore();
  state.lightAncestorRestorers.clear(); state.lightAncestors.clear();
  root.traverse(object => {
    if (!(object as THREE.Light).isLight) return;
    let ancestor = object.parent;
    while (ancestor && ancestor !== root) { state.lightAncestors.add(ancestor); ancestor = ancestor.parent; }
  });

  // Reconcile any cached objects that were detached from the scene or reparented elsewhere
  if (state.objects.size > 0) {
    for (const [obj] of state.objects) {
      if (!isDescendantOf(obj, root) || !isAttachedToScene(obj, scene)) {
        const ownerMatches = culling.objectOwner.get(obj) === zoneKey;
        if (ownerMatches) {
          const authored = culling.authoredVisibility.get(obj);
          if (authored !== undefined && !isAttachedToScene(obj, scene)) {
            obj.visible = authored;
          }
          culling.objectOwner.delete(obj);
        }
        state.objects.delete(obj);
      }
    }
  }

  collectZoneRenderables(root, _renderablesScratch);
  for (let i = 0; i < _renderablesScratch.length; i++) {
    const obj = _renderablesScratch[i];
    const prevOwner = culling.objectOwner.get(obj);
    if (!culling.authoredVisibility.has(obj)) {
      culling.authoredVisibility.set(obj, obj.visible);
    }
    if (prevOwner && prevOwner !== zoneKey) {
      const prevState = culling.zones.get(prevOwner);
      prevState?.objects.delete(obj);
    }
    culling.objectOwner.set(obj, zoneKey);
    const authored = culling.authoredVisibility.get(obj) ?? true;
    state.objects.set(obj, authored);

    applyRenderableVisibility(state, obj, authored);
  }
}

export function createArchiveZoneCullingState(relaxedFloor = readArchiveZoneCullingMode()): ArchiveZoneCullingState {
  return {
    relaxedFloor,
    initialized: false,
    occupiedRoom: null,
    carrelCloseHoldUntil: 0,
    corridorDoorCloseHoldUntil: 0,
    westCorridorDoorCloseHoldUntil: 0,
    lastDoorOpen: false,
    lastCorridorDoorOpen: true,
    lastWestCorridorDoorOpen: true,
    recordsDoorLeaf: null,
    stairwellDoorLeaf: null,
    roots: {},
    rootRetryAfter: new Map(),
    lastUpdateAt: -Infinity,
    zones: new Map(),
    authoredVisibility: new WeakMap(),
    objectOwner: new WeakMap(),
    lastPublishedSignature: "",
  };
}

export function disposeArchiveZoneCulling(culling: ArchiveZoneCullingState): void {
  for (const state of culling.zones.values()) {
    state.disposeObserver?.();
    for (const restore of state.lightAncestorRestorers.values()) restore();
    for (const object of state.objects.keys()) {
      const authored = culling.authoredVisibility.get(object);
      if (authored !== undefined) object.visible = authored;
    }
    state.lightAncestorRestorers.clear(); state.lightAncestors.clear(); state.objects.clear();
  }
  culling.zones.clear(); culling.roots = {}; culling.rootRetryAfter.clear();
}

function resolveDoorLeaves(scene: THREE.Scene, culling: ArchiveZoneCullingState, now: number): void {
  if (culling.recordsDoorLeaf?.parent && culling.stairwellDoorLeaf?.parent) return;
  const net = resolveZoneRoot(scene, culling, "archive-corridor-network-root", now);
  if (!net) return;
  net.traverse((obj) => {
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
  now: number,
): THREE.Object3D | null {
  const cached = culling.roots[name];
  if (cached && cached.parent && isAttachedToScene(cached, scene)) return cached;
  if (cached) culling.roots[name] = null;

  const retryAt = culling.rootRetryAfter.get(name);
  if (retryAt !== undefined && now < retryAt) return null;

  const found = scene.getObjectByName(name) ?? null;
  if (found) {
    culling.roots[name] = found;
    culling.rootRetryAfter.delete(name);
  } else {
    culling.rootRetryAfter.set(name, now + ROOT_DISCOVERY_RETRY_MS);
  }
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
  culling.lastUpdateAt = now;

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

  const carrelPortalOpen = doorOpen || now < culling.carrelCloseHoldUntil;
  const repoCorridorPortalOpen = corridorDoorOpen || now < culling.corridorDoorCloseHoldUntil;
  const westRepoCorridorPortalOpen = westCorridorDoorOpen || now < culling.westCorridorDoorCloseHoldUntil;

  camera.updateMatrixWorld();
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  getCameraViewDirection(camera, _camDir);
  _projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _frustum.setFromProjectionMatrix(_projScreenMatrix, camera.coordinateSystem, camera.reversedDepth);

  resolveDoorLeaves(scene, culling, now);
  const recordsDoorOpen =
    (openDoors?.has("RECORDS ROOM") ?? false) ||
    Math.abs(culling.recordsDoorLeaf?.rotation.y ?? 0) > 0.005;
  const stairwellDoorOpen =
    (openDoors?.has("STAIRWELL") ?? false) ||
    Math.abs(culling.stairwellDoorLeaf?.rotation.y ?? 0) > 0.005;
  const floor1StairDoorOpen = openDoors?.has(ARCHIVE_FLOOR1_DOORS.stair) ?? false;
  const floor2StairDoorOpen = openDoors?.has(ARCHIVE_FLOOR2_DOORS.entrance) ?? false;
  const floor4StairDoorOpen = openDoors?.has(ARCHIVE_FLOOR4_DOORS.upper) ?? false;

  const occ = getStoreyOccupancy(basePos);
  const validPos = occ.validPos && Number.isFinite(camera.position.x) && Number.isFinite(camera.position.z);

  const stairwellNearFloor = (floorY: number) =>
    inStairwell && Math.abs(basePos.y - floorY) <= STAIRWELL_APPROACH_BAND;

  const {
    inFloor4,
    inFloor1,
    inFloor2,
    inBasement,
    inMainFloor,
    inCarrel,
    inRepository,
    inRecords,
    inStairwell,
    inWestCorridor,
    inCorridor,
    nearFloor4Threshold,
    nearFloor2Threshold,
    nearFloor1Threshold,
    nearBasementThreshold,
  } = occ;

  // Resolve exact spatial occupied room (department / floor sub-room overrides shell)
  let occupiedDepartmentRoomId: string | null = null;
  let occupiedFloor1RoomId: string | null = null;
  let occupiedFloor2RoomId: string | null = null;

  const deptVisibility = DEPARTMENT_VISIBILITY_TARGETS.map((target) => {
    const { bounds, doorKey, portal } = target;
    const occupied =
      inMainFloor &&
      basePos.x >= bounds.minX &&
      basePos.x <= bounds.maxX &&
      basePos.z >= bounds.minZ &&
      basePos.z <= bounds.maxZ;
    if (occupied) occupiedDepartmentRoomId = target.zoneKey;
    const roomDoorOpen = openDoors?.has(doorKey) ?? false;
    const visibleThroughDoor = roomDoorOpen && isPortalInFrustum(portal, camera);
    return {
      ...target,
      occupied,
      visible: !validPos || warmingUp || occupied || visibleThroughDoor,
    };
  });

  const floor1RoomVisibility = FLOOR1_ROOM_TARGETS.map((target) => {
    const room = FLOOR1_ROOMS_BY_ID.get(target.roomId);
    if (!room) return null;
    const [minX, minZ, maxX, maxZ] = room.worldBounds;
    const occupied =
      inFloor1 &&
      basePos.x >= minX &&
      basePos.x <= maxX &&
      basePos.z >= minZ &&
      basePos.z <= maxZ;
    if (occupied) occupiedFloor1RoomId = target.roomId;
    const visibleThroughDoor = target.doorKeys.some(
      (key) =>
        openDoors?.has(key) === true &&
        FLOOR1_DOOR_PORTALS.has(key) &&
        isPortalInFrustum(FLOOR1_DOOR_PORTALS.get(key)!, camera),
    );
    const visibleThroughOpenPassage =
      target.roomId === "floor1-reception-hall" &&
      inFloor1 &&
      (basePos.z < 12.2 || isPortalInFrustum(PORTAL_FLOOR1_RECEPTION_TO_CORRIDOR, camera));
    return {
      roomId: target.roomId,
      rootName: `archive-floor1-room-${target.roomId}-root`,
      occupied,
      visibleThroughDoor,
      visibleThroughOpenPassage,
    };
  }).filter((v): v is NonNullable<typeof v> => v !== null);

  const floor2RoomVisibility = FLOOR2_ROOM_TARGETS.map((target) => {
    const room = FLOOR2_ROOMS_BY_ID.get(target.roomId);
    if (!room) return null;
    const [minX, minZ, maxX, maxZ] = room.worldBounds;
    const occupied =
      inFloor2 &&
      basePos.x >= minX &&
      basePos.x <= maxX &&
      basePos.z >= minZ &&
      basePos.z <= maxZ;
    if (occupied) occupiedFloor2RoomId = target.roomId;
    const roomDoorOpen = target.doorKey ? (openDoors?.has(target.doorKey) ?? false) : false;
    const visibleThroughDoor = roomDoorOpen && isPortalInFrustum(target.portal, camera);
    return {
      roomId: target.roomId,
      rootName: target.rootName,
      occupied,
      visibleThroughDoor,
    };
  }).filter((v): v is NonNullable<typeof v> => v !== null);

  culling.occupiedRoom = !validPos
    ? null
    : occupiedFloor1RoomId ??
      occupiedFloor2RoomId ??
      occupiedDepartmentRoomId ??
      (inBasement
        ? "basement"
        : inFloor1
          ? "floor1"
          : inFloor2
            ? "floor2"
            : inFloor4
              ? "floor4"
              : inStairwell
                ? "stairwell"
                : inCarrel
                  ? "carrel-zone"
                  : inRepository
                    ? "repo-zone"
                    : inRecords
                      ? "records-room"
                      : inWestCorridor
                        ? "west-corridor-shell"
                        : inCorridor
                          ? "corridor-shell"
                          : null);

  // Conservative, bi-directional, viewport-independent portal graph visibility
  const eastCorridorSightlineToRepo =
    inCorridor &&
    (basePos.x < 6.0 ||
      (_camDir.x < -0.1 && basePos.z >= 6.8 && basePos.z <= 13.6) ||
      isPortalInFrustum(PORTAL_REPO_TO_CORRIDOR, camera));

  const westCorridorSightlineToRepo =
    inWestCorridor &&
    (basePos.x > -6.0 ||
      (_camDir.x > 0.1 && basePos.z >= 6.4 && basePos.z <= 13.2) ||
      isPortalInFrustum(PORTAL_REPO_TO_WEST_CORRIDOR, camera));

  const showCarrel =
    !validPos ||
    warmingUp ||
    inCarrel ||
    (inRepository && (carrelPortalOpen || basePos.z < 6.6)) ||
    (inCorridor &&
      carrelPortalOpen &&
      repoCorridorPortalOpen &&
      basePos.x < 10.0 &&
      isPortalInFrustum(PORTAL_CARREL_TO_REPO, camera)) ||
    (inWestCorridor &&
      carrelPortalOpen &&
      westRepoCorridorPortalOpen &&
      basePos.x > -10.0 &&
      isPortalInFrustum(PORTAL_CARREL_TO_REPO, camera));

  const showRepository =
    !validPos ||
    warmingUp ||
    inRepository ||
    // The Carrel leaf is opaque. Proximity to the closed leaf alone does not
    // reveal the Repository; keep the resident meshes culled until it opens.
    (inCarrel && carrelPortalOpen && isPortalInFrustum(PORTAL_CARREL_TO_REPO, camera)) ||
    eastCorridorSightlineToRepo ||
    westCorridorSightlineToRepo;

  // Glazed double doors connect Repository <-> East/West Corridors in both directions
  const showCorridorShell =
    !validPos ||
    warmingUp ||
    inCorridor ||
    (inRepository &&
      (repoCorridorPortalOpen || basePos.x > 2.2 || isPortalInFrustum(PORTAL_REPO_TO_CORRIDOR, camera))) ||
    (inCarrel &&
      carrelPortalOpen &&
      isArchivePortalPathVisible(camera, [PORTAL_CARREL_TO_REPO, PORTAL_REPO_TO_CORRIDOR])) ||
    (inRecords && (recordsDoorOpen || basePos.z > -1.0 || camera.position.z > -1.0)) ||
    (inStairwell && basePos.y >= -1.8 && basePos.y <= 2.2 && (stairwellDoorOpen || basePos.z < 20.6 || camera.position.z < 20.6));

  const showWestCorridorShell =
    !validPos ||
    warmingUp ||
    inWestCorridor ||
    (inRepository &&
      (westRepoCorridorPortalOpen || basePos.x < -2.2 || isPortalInFrustum(PORTAL_REPO_TO_WEST_CORRIDOR, camera))) ||
    (inCarrel &&
      carrelPortalOpen &&
      isArchivePortalPathVisible(camera, [PORTAL_CARREL_TO_REPO, PORTAL_REPO_TO_WEST_CORRIDOR]));

  // A department door being in the camera frustum does not make it visible
  // through the Repository's opaque walls. Propagate the surviving aperture
  // sightline before activating any remote department or network root.
  for (const target of deptVisibility) {
    if (!validPos || warmingUp || target.occupied || !target.visible) continue;
    const sidePortal = target.wing === 'east' ? PORTAL_REPO_TO_CORRIDOR : PORTAL_REPO_TO_WEST_CORRIDOR;
    if (inCarrel) target.visible = carrelPortalOpen && isArchivePortalPathVisible(camera, [PORTAL_CARREL_TO_REPO, sidePortal, target.portal]);
    else if (inRepository) target.visible = isArchivePortalPathVisible(camera, [sidePortal, target.portal]);
  }

  const showRecords =
    !validPos ||
    warmingUp ||
    inRecords ||
    (inCorridor &&
      basePos.x > 18.8 &&
      (recordsDoorOpen || basePos.z < 2.6 || camera.position.z < 2.6 || isPortalInFrustum(PORTAL_TJUNCTION_TO_RECORDS, camera)));

  // Stairwell is visible from inside Stairwell AND bi-directionally from ANY floor threshold when looking back
  const showBasement =
    !validPos ||
    warmingUp ||
    inBasement ||
    nearBasementThreshold ||
    stairwellNearFloor(BASEMENT_ELEVATION) ||
    (inStairwell && isPortalInFrustum(PORTAL_STAIRWELL_TO_BASEMENT, camera));
  const showStairwell =
    !validPos ||
    warmingUp ||
    inStairwell || inBasement ||
    (inCorridor &&
      basePos.x > 18.8 &&
      !inRecords &&
      (stairwellDoorOpen || basePos.z > 17.8 || camera.position.z > 17.8 || isPortalInFrustum(PORTAL_TJUNCTION_TO_STAIRWELL, camera))) ||
    (inFloor4 && (floor4StairDoorOpen || (Math.abs(basePos.x - 21.64) <= 2.4 && basePos.z >= 17.0))) ||
    (inFloor2 && (floor2StairDoorOpen || (Math.abs(basePos.x - 21.64) <= 2.4 && basePos.z >= 17.0))) ||
    (inFloor1 && (floor1StairDoorOpen || (Math.abs(basePos.x - 21.64) <= 2.4 && basePos.z >= 17.0)));

  const showFloor4 =
    !validPos ||
    warmingUp ||
    inFloor4 ||
    stairwellNearFloor(FLOOR4_ELEVATION) ||
    (nearFloor4Threshold && (floor4StairDoorOpen || isPortalInFrustum(PORTAL_STAIRWELL_TO_FLOOR4, camera)));

  const showFloor2 =
    !validPos ||
    warmingUp ||
    inFloor2 ||
    stairwellNearFloor(FLOOR2_ELEVATION) ||
    (nearFloor2Threshold && (floor2StairDoorOpen || isPortalInFrustum(PORTAL_STAIRWELL_TO_FLOOR2, camera)));

  const showFloor1 =
    !validPos ||
    warmingUp ||
    inFloor1 ||
    stairwellNearFloor(FLOOR1_ELEVATION) ||
    (nearFloor1Threshold && (floor1StairDoorOpen || isPortalInFrustum(PORTAL_STAIRWELL_TO_FLOOR1, camera)));

  // Diagnostic relaxed configuration: keep the occupied storey fully resident.
  // This removes proximity-driven room activation and deactivation inside that
  // storey, so its lights, receiver bindings and materials stop churning. Other
  // storeys keep their portal/sightline logic, and ordinary Three.js object-level
  // frustum culling still rejects everything outside the view.
  const storeyResident = (storey: number) => culling.relaxedFloor && occ.floorNumber === storey;
  const mainFloorResident = storeyResident(3);
  const floor4Resident = storeyResident(4);
  const floor2Resident = storeyResident(2);
  const floor1Resident = storeyResident(1);
  const basementResident = storeyResident(0);
  // The stairwell is the vertical connector for every occupied storey.
  const connectorResident = culling.relaxedFloor;
  if (mainFloorResident) {
    for (const target of deptVisibility) target.visible = true;
  }

  const showTjuncRadiators = !validPos || warmingUp || (showCorridorShell && (basePos.x >= 9.0 || inRecords || inStairwell)) || mainFloorResident;
  const showMainCorrRadiators = !validPos || warmingUp || showCorridorShell || mainFloorResident;
  const showWestTjuncRadiators = !validPos || warmingUp || (showWestCorridorShell && basePos.x <= -9.0) || mainFloorResident;
  const showWestMainCorrRadiators = !validPos || warmingUp || showWestCorridorShell || mainFloorResident;

  // Apply Carrel & Repository FIRST so primary rooms establish predictable Map order
  applyZoneVisibility(scene, culling, "carrel-zone", resolveZoneRoot(scene, culling, "archive-carrel-zone-root", now), showCarrel || mainFloorResident);
  applyZoneVisibility(scene, culling, "carrel-arch", resolveZoneRoot(scene, culling, "archive-architecture-root", now), showCarrel || mainFloorResident);
  applyZoneVisibility(scene, culling, "carrel-doorway", resolveZoneRoot(scene, culling, "archive-carrel-doorway-assembly", now), showCarrel || showRepository || mainFloorResident);
  applyZoneVisibility(scene, culling, "rad-carrel", resolveZoneRoot(scene, culling, "archive-radiator-carrel", now), showCarrel || mainFloorResident);

  applyZoneVisibility(scene, culling, "repo-zone", resolveZoneRoot(scene, culling, "archive-repository-zone-root", now), showRepository || mainFloorResident);
  applyZoneVisibility(scene, culling, "rad-repo", resolveZoneRoot(scene, culling, "archive-radiator-repository", now), showRepository || mainFloorResident);

  // Corridor Wing Networks & Portals
  applyZoneVisibility(
    scene,
    culling,
    "corridor-network-root",
    resolveZoneRoot(scene, culling, "archive-corridor-network-root", now),
    showCorridorShell || showStairwell || showRecords || mainFloorResident || deptVisibility.some((d) => d.wing === "east" && d.visible),
  );
  applyZoneVisibility(scene, culling, "corridor-shell", resolveZoneRoot(scene, culling, "corridor-shell-subscene-group", now), showCorridorShell || mainFloorResident);
  applyZoneVisibility(scene, culling, "rad-corridor", resolveZoneRoot(scene, culling, "archive-radiator-corridor", now), showMainCorrRadiators);
  applyZoneVisibility(scene, culling, "rad-tjunc", resolveZoneRoot(scene, culling, "archive-radiator-tjunction", now), showTjuncRadiators);

  applyZoneVisibility(
    scene,
    culling,
    "west-corridor-network-root",
    resolveZoneRoot(scene, culling, "archive-west-corridor-network-root", now),
    showWestCorridorShell || mainFloorResident || deptVisibility.some((d) => d.wing === "west" && d.visible),
  );
  applyZoneVisibility(scene, culling, "west-corridor-shell", resolveZoneRoot(scene, culling, "west-corridor-shell-subscene-group", now), showWestCorridorShell || mainFloorResident);
  applyZoneVisibility(scene, culling, "west-stair-portal", resolveZoneRoot(scene, culling, "west-stairwell-portal-group", now), showWestCorridorShell || mainFloorResident);
  applyZoneVisibility(scene, culling, "west-records-portal", resolveZoneRoot(scene, culling, "west-records-portal-group", now), showWestCorridorShell || mainFloorResident);
  applyZoneVisibility(scene, culling, "rad-west-corridor", resolveZoneRoot(scene, culling, "archive-radiator-west-corridor", now), showWestMainCorrRadiators);
  applyZoneVisibility(scene, culling, "rad-west-tjunc", resolveZoneRoot(scene, culling, "archive-radiator-west-tjunction", now), showWestTjuncRadiators);

  applyZoneVisibility(scene, culling, "stair-portal", resolveZoneRoot(scene, culling, "stairwell-portal-group", now), showCorridorShell || showStairwell || connectorResident);
  applyZoneVisibility(scene, culling, "records-portal", resolveZoneRoot(scene, culling, "records-portal-group", now), showCorridorShell || showRecords || mainFloorResident);

  applyZoneVisibility(scene, culling, "records-room", resolveZoneRoot(scene, culling, "records-room-subscene-group", now), showRecords || mainFloorResident);
  applyZoneVisibility(scene, culling, "rad-records", resolveZoneRoot(scene, culling, "archive-radiator-records", now), showRecords || mainFloorResident);

  applyZoneVisibility(scene, culling, "stairwell", resolveZoneRoot(scene, culling, "stairwell-subscene-group", now), showStairwell || connectorResident);
  applyZoneVisibility(scene, culling, "rad-stairwell", resolveZoneRoot(scene, culling, "archive-radiator-stairwell", now), showStairwell || connectorResident);

  // Departments
  for (const target of deptVisibility) {
    applyZoneVisibility(scene, culling, target.zoneKey, resolveZoneRoot(scene, culling, target.rootName, now), target.visible || mainFloorResident);
  }

  // Floor 4
  // The landing-facing facade belongs to the stairwell view, independently
  // of the observatory interior. Never reveal the whole floor just for a door.
  applyZoneVisibility(scene, culling, "floor4-stair-entrance", resolveZoneRoot(scene, culling, "archive-floor4-stair-entrance", now), showStairwell || showFloor4 || floor4Resident);
  applyZoneVisibility(scene, culling, "floor4", resolveZoneRoot(scene, culling, "archive-floor4-zone-root", now), showFloor4 || floor4Resident);

  // Conservative whole-floor visibility; spatial batches still frustum-cull.
  // Keep the basement landing facade visible while descending the last flight.
  applyZoneVisibility(scene, culling, "basement", resolveZoneRoot(scene, culling, "archive-basement-zone-root", now), showBasement || basementResident);

  // Floor 1 shell + nested rooms
  applyZoneVisibility(scene, culling, "floor1", resolveZoneRoot(scene, culling, "archive-floor1-zone-root", now), showFloor1 || floor1Resident);
  for (const target of floor1RoomVisibility) {
    applyZoneVisibility(
      scene,
      culling,
      target.roomId,
      resolveZoneRoot(scene, culling, target.rootName, now),
      !validPos || warmingUp || target.occupied || floor1Resident || (showFloor1 && (target.visibleThroughDoor || target.visibleThroughOpenPassage)),
    );
  }

  // Floor 2 shell + nested rooms
  applyZoneVisibility(scene, culling, "floor2-stair-entrance", resolveZoneRoot(scene, culling, "archive-floor2-stair-entrance", now), showStairwell || showFloor2 || floor2Resident);
  applyZoneVisibility(scene, culling, "floor2", resolveZoneRoot(scene, culling, "archive-floor2-zone-root", now), showFloor2 || floor2Resident);
  for (const target of floor2RoomVisibility) {
    applyZoneVisibility(
      scene,
      culling,
      target.roomId,
      resolveZoneRoot(scene, culling, target.rootName, now),
      !validPos || warmingUp || target.occupied || floor2Resident || (showFloor2 && target.visibleThroughDoor),
    );
  }

  // Clean up unused/reparened helper suppression if caller passed untracked roots in tests
  void closestZoneRootName;

  if (typeof window !== "undefined") {
    const activeRooms = Array.from(culling.zones.entries())
      .filter(([, zone]) => zone.visible && zone.root !== null)
      .map(([key]) => key);
    // Publish door and floor changes even when the set of visible roots is unchanged.
    const signature = `${culling.occupiedRoom ?? ""}:${occ.floorNumber}:${Number(carrelPortalOpen)}${Number(repoCorridorPortalOpen)}${Number(westRepoCorridorPortalOpen)}${Number(recordsDoorOpen)}${Number(stairwellDoorOpen)}:${activeRooms.join("|")}`;
    if (signature !== culling.lastPublishedSignature) {
      culling.lastPublishedSignature = signature;
      (window as unknown as { __archiveVisibilityState?: unknown }).__archiveVisibilityState = {
        zoneCullingMode: culling.relaxedFloor ? "relaxed-floor" : "aggressive",
        activeZones: activeRooms.length,
        occupiedRoom: culling.occupiedRoom,
        activeRooms,
        floor: occ.floorNumber,
        doors: {
          carrel: carrelPortalOpen,
          corridor: repoCorridorPortalOpen,
          westCorridor: westRepoCorridorPortalOpen,
          records: recordsDoorOpen,
          stairwell: stairwellDoorOpen,
        },
        updatedAt: now,
      };
      const events = ((window as unknown as { __archiveVisibilityEvents?: unknown[] }).__archiveVisibilityEvents ??= []);
      events.push({ t: now, occupiedRoom: culling.occupiedRoom, activeZones: activeRooms.length, floor: occ.floorNumber });
      if (events.length > 256) events.shift();
    }
  }
}
