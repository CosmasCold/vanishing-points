import * as THREE from "three";
import {
  ARCHIVE_DEPARTMENT_CORRIDOR_ORIGINS,
  ARCHIVE_DEPARTMENT_ROOMS,
  archiveDepartmentBounds,
  archiveDepartmentDoorKey,
} from "./archiveDepartmentLayout";
import { ARCHIVE_FLOOR1_ROOMS, ARCHIVE_FLOOR1_ORIGIN, ARCHIVE_FLOOR1_DOORS, ARCHIVE_FLOOR1_DOORS_LIST, ARCHIVE_FLOOR1_WORLD_BOUNDS } from "./archiveFloor1Layout";
import {
  ARCHIVE_FLOOR2_ROOMS,
  ARCHIVE_FLOOR2_ORIGIN,
  ARCHIVE_FLOOR2_DOORS,
  ARCHIVE_FLOOR2_WORLD_BOUNDS,
  ARCHIVE_FLOOR2_REAR_WALL_Z,
  ARCHIVE_FLOOR2_REAR_DOOR_Z,
  ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH,
} from "./archiveFloor2Layout";
import { ARCHIVE_FLOOR4_ORIGIN, ARCHIVE_FLOOR4_WORLD_BOUNDS } from "./archiveFloor4Layout";
import { BASEMENT_BOUNDS, BASEMENT_ORIGIN, BASEMENT_ROOMS } from "./archiveBasementLayout";

/**
 * Authoritative Archive Spatial Hierarchy & Portal Graph
 *
 * Separates spatial occupancy and portal connectivity from Three.js scene graph
 * lookups and per-mesh culling mechanics.
 *
 * Hierarchy: Building -> Floor (1/2/3/4) -> Wing (Carrel/Repo/East/West/Records/Stairwell) -> Room -> RenderRoot
 */

export const ARCHIVE_MANAGED_ZONE_ROOT_NAMES: ReadonlySet<string> = new Set([
  "archive-carrel-zone-root",
  "archive-architecture-root",
  "archive-carrel-doorway-assembly",
  "archive-radiator-carrel",
  "archive-repository-zone-root",
  "archive-radiator-repository",
  "archive-corridor-network-root",
  "corridor-shell-subscene-group",
  "stairwell-portal-group",
  "stairwell-subscene-group",
  "records-portal-group",
  "records-room-subscene-group",
  "archive-radiator-corridor",
  "archive-radiator-tjunction",
  "archive-radiator-records",
  "archive-radiator-stairwell",
  "archive-west-corridor-network-root",
  "west-corridor-shell-subscene-group",
  "west-stairwell-portal-group",
  "west-records-portal-group",
  "archive-radiator-west-corridor",
  "archive-radiator-west-tjunction",
  ...ARCHIVE_DEPARTMENT_ROOMS.east.map((r) => `archive-department-room-${r.id}`),
  ...ARCHIVE_DEPARTMENT_ROOMS.west.map((r) => `archive-department-room-${r.id}`),
  "archive-floor1-zone-root",
  ...ARCHIVE_FLOOR1_ROOMS.map((r) => `archive-floor1-room-${r.id}-root`),
  "archive-floor2-zone-root",
  ...ARCHIVE_FLOOR2_ROOMS.map((r) => `archive-${r.id}-root`),
  "archive-floor4-zone-root",
  "archive-basement-zone-root",
]);

// Actual aperture in the Carrel/Repository divider, shared with the authored
// door and wall dimensions. This is a plane, not a proximity/occupancy volume.
export const CARREL_DOOR_APERTURE = { centerX: 0, width: 1.39, height: 2.72, z: 6 } as const;
export const PORTAL_CARREL_TO_REPO = new THREE.Box3(
  new THREE.Vector3(CARREL_DOOR_APERTURE.centerX - CARREL_DOOR_APERTURE.width / 2, 0, CARREL_DOOR_APERTURE.z),
  new THREE.Vector3(CARREL_DOOR_APERTURE.centerX + CARREL_DOOR_APERTURE.width / 2, CARREL_DOOR_APERTURE.height, CARREL_DOOR_APERTURE.z),
);

export const PORTAL_REPO_TO_CORRIDOR = new THREE.Box3(
  new THREE.Vector3(4.46, 0, 10.2 - (2.5778 * CARREL_DOOR_APERTURE.height / 2.46) / 2),
  new THREE.Vector3(4.46, CARREL_DOOR_APERTURE.height, 10.2 + (2.5778 * CARREL_DOOR_APERTURE.height / 2.46) / 2),
);

export const PORTAL_REPO_TO_WEST_CORRIDOR = new THREE.Box3(
  new THREE.Vector3(-4.46, 0, 9.8 - (2.5778 * CARREL_DOOR_APERTURE.height / 2.46) / 2),
  new THREE.Vector3(-4.46, CARREL_DOOR_APERTURE.height, 9.8 + (2.5778 * CARREL_DOOR_APERTURE.height / 2.46) / 2),
);

export const PORTAL_TJUNCTION_TO_RECORDS = new THREE.Box3(
  new THREE.Vector3(20.4, -0.2, 0.7),
  new THREE.Vector3(22.9, 2.9, 1.75),
);

export const PORTAL_TJUNCTION_TO_STAIRWELL = new THREE.Box3(
  new THREE.Vector3(20.4, -0.2, 18.65),
  new THREE.Vector3(22.9, 2.9, 19.75),
);

export const PORTAL_STAIRWELL_TO_FLOOR4 = new THREE.Box3(
  new THREE.Vector3(20.8, 3.8, 18.65),
  new THREE.Vector3(22.5, 6.6, 19.8),
);

export const PORTAL_STAIRWELL_TO_FLOOR2 = new THREE.Box3(
  new THREE.Vector3(20.8, -4.1, 18.65),
  new THREE.Vector3(22.5, -1.4, 19.8),
);

export const PORTAL_STAIRWELL_TO_FLOOR1 = new THREE.Box3(
  new THREE.Vector3(20.8, -8.1, 18.65),
  new THREE.Vector3(22.5, -5.4, 19.8),
);

export const PORTAL_STAIRWELL_TO_BASEMENT = new THREE.Box3(
  new THREE.Vector3(20.8, -12.1, 18.65),
  new THREE.Vector3(22.5, -9.4, 19.8),
);

export const PORTAL_FLOOR1_RECEPTION_TO_CORRIDOR = new THREE.Box3(
  new THREE.Vector3(ARCHIVE_FLOOR1_ORIGIN.x - 3.2, ARCHIVE_FLOOR1_ORIGIN.elevation - 0.1, ARCHIVE_FLOOR1_ORIGIN.z - 7.9),
  new THREE.Vector3(ARCHIVE_FLOOR1_ORIGIN.x + 3.2, ARCHIVE_FLOOR1_ORIGIN.elevation + 3.05, ARCHIVE_FLOOR1_ORIGIN.z - 7.3),
);

export const FLOOR2_ROOM_TARGETS: readonly Readonly<{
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
      new THREE.Vector3(ARCHIVE_FLOOR2_ORIGIN.x - 1.05, -3.45, ARCHIVE_FLOOR2_ORIGIN.z + ARCHIVE_FLOOR2_REAR_WALL_Z - 0.35),
      new THREE.Vector3(ARCHIVE_FLOOR2_ORIGIN.x + 1.05, -0.55, ARCHIVE_FLOOR2_ORIGIN.z + ARCHIVE_FLOOR2_REAR_WALL_Z + 0.35),
    ),
  },
  {
    roomId: "floor2-conservation",
    rootName: "archive-floor2-conservation-root",
    doorKey: ARCHIVE_FLOOR2_DOORS.conservation,
    portal: new THREE.Box3(new THREE.Vector3(13.35, -3.45, 5.65), new THREE.Vector3(14.95, -0.55, 6.35)),
  },
  {
    roomId: "floor2-photographic",
    rootName: "archive-floor2-photographic-root",
    doorKey: ARCHIVE_FLOOR2_DOORS.photographic,
    portal: new THREE.Box3(new THREE.Vector3(18.35, -3.45, 5.65), new THREE.Vector3(19.95, -0.55, 6.35)),
  },
  {
    roomId: "floor2-microfilm",
    rootName: "archive-floor2-microfilm-root",
    doorKey: ARCHIVE_FLOOR2_DOORS.microfilm,
    portal: new THREE.Box3(new THREE.Vector3(23.35, -3.45, 5.65), new THREE.Vector3(24.95, -0.55, 6.35)),
  },
  {
    roomId: "floor2-intake",
    rootName: "archive-floor2-intake-root",
    doorKey: ARCHIVE_FLOOR2_DOORS.intake,
    portal: new THREE.Box3(new THREE.Vector3(28.35, -3.45, 5.65), new THREE.Vector3(29.95, -0.55, 6.35)),
  },
  {
    roomId: "floor2-research",
    rootName: "archive-floor2-research-root",
    doorKey: ARCHIVE_FLOOR2_DOORS.research,
    portal: new THREE.Box3(
      new THREE.Vector3(ARCHIVE_FLOOR2_ORIGIN.x - ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH - 0.3, -3.45, ARCHIVE_FLOOR2_ORIGIN.z + ARCHIVE_FLOOR2_REAR_DOOR_Z - 0.6),
      new THREE.Vector3(ARCHIVE_FLOOR2_ORIGIN.x - ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH + 0.3, -0.55, ARCHIVE_FLOOR2_ORIGIN.z + ARCHIVE_FLOOR2_REAR_DOOR_Z + 0.6),
    ),
  },
  {
    roomId: "floor2-preservation",
    rootName: "archive-floor2-preservation-root",
    doorKey: ARCHIVE_FLOOR2_DOORS.preservation,
    portal: new THREE.Box3(
      new THREE.Vector3(ARCHIVE_FLOOR2_ORIGIN.x + ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH - 0.3, -3.45, ARCHIVE_FLOOR2_ORIGIN.z + ARCHIVE_FLOOR2_REAR_DOOR_Z - 0.6),
      new THREE.Vector3(ARCHIVE_FLOOR2_ORIGIN.x + ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH + 0.3, -0.55, ARCHIVE_FLOOR2_ORIGIN.z + ARCHIVE_FLOOR2_REAR_DOOR_Z + 0.6),
    ),
  },
];

export const FLOOR1_ROOM_TARGETS: readonly Readonly<{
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

export const FLOOR1_DOOR_PORTALS = new Map(
  ARCHIVE_FLOOR1_DOORS_LIST.map((door) => {
    const [localX, localZ] = door.localCenter;
    const x = ARCHIVE_FLOOR1_ORIGIN.x + localX;
    const z = ARCHIVE_FLOOR1_ORIGIN.z + localZ;
    const half = door.width / 2 + 0.25;
    return [
      door.key,
      new THREE.Box3(
        new THREE.Vector3(x - (door.axis === "x" ? half : 0.3), ARCHIVE_FLOOR1_ORIGIN.elevation - 0.1, z - (door.axis === "z" ? half : 0.3)),
        new THREE.Vector3(x + (door.axis === "x" ? half : 0.3), ARCHIVE_FLOOR1_ORIGIN.elevation + 3.0, z + (door.axis === "z" ? half : 0.3)),
      ),
    ] as const;
  }),
);

export const DEPARTMENT_VISIBILITY_TARGETS = (["east", "west"] as const).flatMap((wing) => {
  const origin = ARCHIVE_DEPARTMENT_CORRIDOR_ORIGINS[wing];
  return ARCHIVE_DEPARTMENT_ROOMS[wing].map((room) => {
    const localDoorZ = room.side === "north" ? 1.547 : -1.547;
    const doorCenter = wing === "east"
      ? { x: origin.x + room.centerX, z: origin.z + localDoorZ }
      : { x: origin.x - room.centerX, z: origin.z - localDoorZ };
    return {
      room,
      wing,
      bounds: archiveDepartmentBounds(room, wing),
      doorKey: archiveDepartmentDoorKey(room, wing),
      rootName: `archive-department-room-${room.id}`,
      zoneKey: `department-${room.id}`,
      portal: new THREE.Box3(
        new THREE.Vector3(doorCenter.x - 0.8, -0.2, doorCenter.z - 0.3),
        new THREE.Vector3(doorCenter.x + 0.8, 3.0, doorCenter.z + 0.3),
      ),
    };
  });
});

export const FLOOR1_ROOMS_BY_ID = new Map(ARCHIVE_FLOOR1_ROOMS.map((room) => [room.id, room] as const));
export const FLOOR2_ROOMS_BY_ID = new Map(ARCHIVE_FLOOR2_ROOMS.map((room) => [room.id, room] as const));

export function getStoreyOccupancy(basePos: THREE.Vector3) {
  const validPos =
    Number.isFinite(basePos.x) &&
    Number.isFinite(basePos.y) &&
    Number.isFinite(basePos.z);

  const inStairwell = validPos && basePos.x >= 19.5 && basePos.z > 19.15;

  const inFloor4 =
    validPos &&
    !inStairwell &&
    basePos.y >= 2.2 &&
    basePos.x >= ARCHIVE_FLOOR4_WORLD_BOUNDS.minX &&
    basePos.x <= ARCHIVE_FLOOR4_WORLD_BOUNDS.maxX &&
    basePos.z >= ARCHIVE_FLOOR4_WORLD_BOUNDS.minZ &&
    basePos.z <= ARCHIVE_FLOOR4_WORLD_BOUNDS.maxZ + 0.28;

  const inFloor2 =
    validPos &&
    !inStairwell &&
    basePos.y >= -5.8 &&
    basePos.y < -1.8 &&
    basePos.x >= ARCHIVE_FLOOR2_WORLD_BOUNDS.minX &&
    basePos.x <= ARCHIVE_FLOOR2_WORLD_BOUNDS.maxX &&
    basePos.z >= ARCHIVE_FLOOR2_WORLD_BOUNDS.minZ &&
    basePos.z <= ARCHIVE_FLOOR2_WORLD_BOUNDS.maxZ + 0.28;

  const inFloor1 =
    validPos &&
    !inStairwell &&
    basePos.y >= -9.8 &&
    basePos.y < -5.8 &&
    basePos.x >= ARCHIVE_FLOOR1_WORLD_BOUNDS.minX &&
    basePos.x <= ARCHIVE_FLOOR1_WORLD_BOUNDS.maxX &&
    basePos.z >= ARCHIVE_FLOOR1_WORLD_BOUNDS.minZ &&
    basePos.z <= ARCHIVE_FLOOR1_WORLD_BOUNDS.maxZ + 0.28;

  const inBasement =
    validPos &&
    !inStairwell &&
    basePos.y < -9.8 &&
    basePos.x >= BASEMENT_ORIGIN.x + BASEMENT_BOUNDS[0] &&
    basePos.x <= BASEMENT_ORIGIN.x + BASEMENT_BOUNDS[2] &&
    basePos.z >= BASEMENT_ORIGIN.z + BASEMENT_BOUNDS[1] &&
    basePos.z <= BASEMENT_ORIGIN.z + BASEMENT_BOUNDS[3] + 0.28;

  const inMainFloor = validPos && !inStairwell && basePos.y >= -1.8 && basePos.y < 2.2 && !inFloor1 && !inFloor2 && !inFloor4 && !inBasement;

  const inCarrel = inMainFloor && basePos.x > -4.45 && basePos.x < 4.45 && basePos.z < CARREL_DOOR_APERTURE.z;
  const inRepository = inMainFloor && basePos.x > -4.45 && basePos.x < 4.45 && basePos.z >= CARREL_DOOR_APERTURE.z;
  const inRecords = inMainFloor && basePos.x >= 15.5 && basePos.z < 1.25;

  const nearFloor4Threshold =
    validPos && basePos.y >= 2.2 && Math.abs(basePos.x - 21.64) <= 1.5 && basePos.z >= 18.0 && basePos.z <= 21.0;
  const nearFloor2Threshold =
    validPos && basePos.y >= -5.8 && basePos.y < -1.8 && Math.abs(basePos.x - 21.64) <= 1.5 && basePos.z >= 18.0 && basePos.z <= 21.0;
  const nearFloor1Threshold =
    validPos && basePos.y >= -9.8 && basePos.y < -5.8 && Math.abs(basePos.x - 21.64) <= 1.5 && basePos.z >= 18.0 && basePos.z <= 21.0;
  const nearBasementThreshold =
    validPos && basePos.y < -9.8 && Math.abs(basePos.x - 21.64) <= 1.5 && basePos.z >= 18.0 && basePos.z <= 21.0;

  const inWestCorridor = inMainFloor && basePos.x <= -4.45;
  const inCorridor =
    !validPos ||
    (inMainFloor && !inCarrel && !inRepository && !inRecords && !inStairwell && !inWestCorridor);

  const floorNumber =
    basePos.y >= 2.2 ? 4 : basePos.y < -9.8 ? 0 : basePos.y < -5.8 ? 1 : basePos.y < -1.8 ? 2 : 3;

  return {
    validPos,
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
    floorNumber,
  };
}

/** Authoritative 3D camera/player zone label used by diagnostics and perf HUD. */
export function classifyArchiveZoneLabel(pos: THREE.Vector3): string {
  if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z)) {
    return "Carrel 7-B";
  }
  if (pos.x >= 19.5 && pos.z > 19.15) {
    return "Stairwell";
  }
  if (pos.y < -9.8) {
    const lx = pos.x - BASEMENT_ORIGIN.x;
    const lz = pos.z - BASEMENT_ORIGIN.z;
    const room = BASEMENT_ROOMS.find(
      (r) => lx >= r.bounds[0] && lx <= r.bounds[2] && lz >= r.bounds[1] && lz <= r.bounds[3],
    );
    return room ? `Basement B · ${room.label}` : "Basement B";
  }
  if (pos.y < -5.8) {
    const room = ARCHIVE_FLOOR1_ROOMS.find(
      (r) => pos.x >= r.worldBounds[0] && pos.x <= r.worldBounds[2] && pos.z >= r.worldBounds[1] && pos.z <= r.worldBounds[3],
    );
    return room ? `Floor 1 · ${room.label}` : "Floor 1";
  }
  if (pos.y < -1.8) {
    const room = ARCHIVE_FLOOR2_ROOMS.find(
      (r) => pos.x >= r.worldBounds[0] && pos.x <= r.worldBounds[2] && pos.z >= r.worldBounds[1] && pos.z <= r.worldBounds[3],
    );
    return room ? `Floor 2 · ${room.label}` : "Floor 2";
  }
  if (pos.y >= 2.2) {
    return "Floor 4 · Observatory";
  }
  if (pos.x > 18.0 && pos.z < 2.0) {
    return "Records Annex";
  }
  if (pos.x > 18.0) {
    return "T-Junction";
  }
  if (pos.x > 4.4) {
    return "Corridor East";
  }
  if (pos.x <= -4.4) {
    return "Corridor West";
  }
  if (pos.z >= 5.85) {
    return "Central Repository";
  }
  return "Carrel 7-B";
}
