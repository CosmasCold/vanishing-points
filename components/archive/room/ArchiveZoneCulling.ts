import * as THREE from "three";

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

const _frustum = new THREE.Frustum();
const _projScreen = new THREE.Matrix4();
const _portalCenter = new THREE.Vector3();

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

function resolveDoorLeaves(scene: THREE.Scene, culling: ArchiveZoneCullingState): void {
  if (culling.recordsDoorLeaf && culling.stairwellDoorLeaf) return;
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
  const cached = culling.roots[name];
  if (cached && cached.parent) return cached;
  const found = scene.getObjectByName(name) ?? null;
  if (found) culling.roots[name] = found;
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

  resolveDoorLeaves(scene, culling);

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

  const inCarrel = validPos && basePos.x > -4.45 && basePos.x < 4.45 && basePos.z < 5.4;
  const inRepository = validPos && basePos.x > -4.45 && basePos.x < 4.45 && basePos.z >= 5.4;
  const inRecords = validPos && basePos.x >= 15.5 && basePos.z < 1.25;
  const inStairwell = validPos && basePos.x >= 19.5 && basePos.z > 19.15;
  const inWestCorridor = validPos && basePos.x <= -4.45;
  const inCorridor = !validPos || (!inCarrel && !inRepository && !inRecords && !inStairwell && !inWestCorridor);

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
    (inStairwell && (stairwellDoorOpen || basePos.z < 20.2 || camera.position.z < 20.2));

  const showRecords =
    !validPos ||
    warmingUp ||
    inRecords ||
    ((recordsDoorOpen || basePos.z < 2.2 || camera.position.z < 2.2) &&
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
}
