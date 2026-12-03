import { SHAFT_CLEAR_LENGTH, STOREY_RISE } from "./archiveStairwellLayout";
import { BASEMENT_ROOMS, BASEMENT_DOORS, BASEMENT_EQUIPMENT, BASEMENT_ORIGIN } from "./archiveBasementLayout";
import {
  ARCHIVE_DEPARTMENT_CORRIDOR_ORIGINS,
  ARCHIVE_DEPARTMENT_ROOMS,
  archiveDepartmentBounds,
} from "./archiveDepartmentLayout";
import {
  ARCHIVE_FLOOR2_DOORS,
  ARCHIVE_FLOOR2_FRONT_DOORS,
  ARCHIVE_FLOOR2_ORIGIN,
  ARCHIVE_FLOOR2_REAR_DOOR_Z,
  ARCHIVE_FLOOR2_REAR_WALL_Z,
  ARCHIVE_FLOOR2_ROOMS,
  ARCHIVE_FLOOR2_SHELF_ROWS,
  ARCHIVE_FLOOR2_SHELF_SEGMENTS,
  ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH,
} from "./archiveFloor2Layout";
import {
  ARCHIVE_FLOOR1_DOORS_LIST,
  ARCHIVE_FLOOR1_ORIGIN,
  ARCHIVE_FLOOR1_ROOMS,
} from "./archiveFloor1Layout";

/**
 * Authoritative, renderer-independent 2D survey of the implemented Greater Archive.
 *
 * Coordinates are world metres in the Three.js X/Z plane. Elevations are feet Y.
 * The values are audited from ArchiveRoomShared, ArchiveRoomBlockout's collision
 * solver, ArchiveCorridorNetwork, ArchiveRecordsRoom and ArchiveStairwellSubscene.
 * This module deliberately describes only implemented/traversable fabric: labelled
 * doors with no room behind them terminate at a restricted portal node.
 */

export type ArchiveSurveyPoint = readonly [x: number, z: number];
export type ArchiveSurveyBounds = readonly [minX: number, minZ: number, maxX: number, maxZ: number];

export type ArchiveDiscovery = Readonly<{
  initiallyKnown: boolean;
  reveal: "always" | "enter-zone" | "open-door" | "reach-floor";
}>;

export type ArchiveRestriction = Readonly<{
  kind: "none" | "closed-door" | "unimplemented-beyond";
  traversable: boolean;
  note?: string;
}>;

export interface ArchiveSurveyFloor {
  id: string;
  label: string;
  elevation: number;
  underground: boolean;
  discovery: ArchiveDiscovery;
}

export interface ArchiveSurveyZone {
  id: string;
  label: string;
  kind: "room" | "corridor" | "stairwell" | "landing" | "portal";
  floorId: string;
  elevation: number;
  polygon: readonly ArchiveSurveyPoint[];
  bounds: ArchiveSurveyBounds;
  discovery: ArchiveDiscovery;
  restriction: ArchiveRestriction;
  source: string;
}

export interface ArchiveSurveyDoor {
  id: string;
  label: string;
  floorId: string;
  center: ArchiveSurveyPoint;
  width: number;
  axis: "x" | "z";
  connects: readonly [fromZoneId: string, toZoneId: string];
  defaultOpen: boolean;
  discovery: ArchiveDiscovery;
  restriction: ArchiveRestriction;
}

export interface ArchiveSurveyStair {
  id: string;
  stairwellZoneId: string;
  fromFloorId: string;
  toFloorId: string;
  fromElevation: number;
  intermediateElevation: number;
  toElevation: number;
  footprint: readonly ArchiveSurveyPoint[];
  direction: "switchback";
  discovery: ArchiveDiscovery;
}

export interface ArchiveSurveyGraphNode {
  id: string;
  zoneId: string;
  floorId: string;
  position: ArchiveSurveyPoint;
  elevation: number;
  kind: "zone" | "door" | "landing";
}

export interface ArchiveSurveyGraphEdge {
  id: string;
  from: string;
  to: string;
  kind: "walk" | "door" | "stair";
  bidirectional: true;
  distance: number;
  doorId?: string;
  stairId?: string;
  restriction: ArchiveRestriction;
}

export interface ArchiveSurveyFloorPlan {
  floorId: string;
  elevation: number;
  bounds: ArchiveSurveyBounds;
  footprints: readonly Readonly<{ zoneId: string; polygon: readonly ArchiveSurveyPoint[] }>[];
  features: readonly ArchiveSurveyFeature[];
}

export interface ArchiveSurveyFeature {
  id: string;
  kind: "circle" | "line" | "restricted";
  center?: ArchiveSurveyPoint;
  radius?: number;
  start?: ArchiveSurveyPoint;
  end?: ArchiveSurveyPoint;
  polygon?: readonly ArchiveSurveyPoint[];
  label?: string;
}

const KNOWN: ArchiveDiscovery = { initiallyKnown: true, reveal: "always" };
const ON_ENTRY: ArchiveDiscovery = { initiallyKnown: false, reveal: "enter-zone" };
const ON_DOOR: ArchiveDiscovery = { initiallyKnown: false, reveal: "open-door" };
const ON_FLOOR: ArchiveDiscovery = { initiallyKnown: false, reveal: "reach-floor" };
const OPEN: ArchiveRestriction = { kind: "none", traversable: true };
const CLOSED: ArchiveRestriction = { kind: "closed-door", traversable: false };
const UNIMPLEMENTED: ArchiveRestriction = {
  kind: "unimplemented-beyond",
  traversable: false,
  note: "A labelled architectural portal exists, but no traversable room is instantiated beyond it.",
};
const SECURITY_GLASS: ArchiveRestriction = {
  kind: "closed-door",
  traversable: false,
  note: "Reinforced security-glass enclosure; access reader active.",
};

const rect = (bounds: ArchiveSurveyBounds): readonly ArchiveSurveyPoint[] => {
  const [minX, minZ, maxX, maxZ] = bounds;
  return [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]];
};
const zone = (
  id: string,
  label: string,
  kind: ArchiveSurveyZone["kind"],
  floorId: string,
  elevation: number,
  bounds: ArchiveSurveyBounds,
  source: string,
  discovery: ArchiveDiscovery = ON_ENTRY,
  restriction: ArchiveRestriction = OPEN,
): ArchiveSurveyZone => ({ id, label, kind, floorId, elevation, bounds, polygon: rect(bounds), source, discovery, restriction });

export const ARCHIVE_SURVEY_METRICS = {
  room: { width: 7, backZ: -1.9, frontZ: 6 },
  repository: { width: 9, frontZ: 6, backZ: 14, centerZ: 10 },
  corridor: { width: 2.85, length: 16, tJunctionDepth: 2.4, tJunctionWidth: 18 },
  recordsRoom: { width: 10.8, length: 28.8, center: [21.64, -13.2] as ArchiveSurveyPoint },
  stairwell: { width: 2.2, length: SHAFT_CLEAR_LENGTH, origin: [21.64, 19.2] as ArchiveSurveyPoint, storeyRise: STOREY_RISE },
} as const;

export const ARCHIVE_SURVEY_FLOORS: readonly ArchiveSurveyFloor[] = [
  { id: "floor-4", label: "Floor 4 — Observatory & Attic", elevation: 4, underground: false, discovery: ON_FLOOR },
  { id: "floor-3", label: "Floor 3 — Main Archive", elevation: 0, underground: false, discovery: KNOWN },
  { id: "floor-2", label: "Floor 2 — General Archives", elevation: -4, underground: false, discovery: ON_FLOOR },
  { id: "floor-1", label: "Floor 1 — Restricted Records & Administration", elevation: -8, underground: false, discovery: ON_FLOOR },
  { id: "basement-b", label: "Basement B — Basement & Archival Vault", elevation: -12, underground: true, discovery: ON_FLOOR },
];

const mainArchiveZones: ArchiveSurveyZone[] = [
  zone("carrel-7b", "Carrel 7-B", "room", "floor-3", 0, [-3.5, -1.9, 3.5, 6], "ArchiveRoomShared ROOM_*", KNOWN),
  zone("repository", "Central Repository", "room", "floor-3", 0, [-4.5, 6, 4.5, 14], "ArchiveRoomShared REPOSITORY_*", KNOWN),
  zone("east-main-corridor", "East Main Corridor", "corridor", "floor-3", 0, [4.55, 8.775, 20.44, 11.625], "east ArchiveCorridorNetwork transform", KNOWN),
  zone("east-transverse", "East Transverse Corridor", "corridor", "floor-3", 0, [20.44, 1.3, 22.84, 19.1], "east ArchiveCorridorNetwork T-junction", ON_ENTRY),
  zone("west-main-corridor", "West Main Corridor", "corridor", "floor-3", 0, [-20.44, 8.375, -4.55, 11.225], "west ArchiveCorridorNetwork transform", KNOWN),
  zone("west-transverse", "West Transverse Corridor", "corridor", "floor-3", 0, [-22.84, 0.9, -20.44, 18.7], "west ArchiveCorridorNetwork T-junction", ON_ENTRY),
  zone("records-room", "Records Room", "room", "floor-3", 0, [16.24, -27.6, 27.04, 1.2], "ArchiveRecordsRoom transformed bounds", ON_DOOR),
  zone("east-stairwell", "Archive Stairwell", "stairwell", "floor-3", 0, [20.54, 19.2, 22.74, 19.2 + SHAFT_CLEAR_LENGTH], "ArchiveStairwellSubscene shaft", ON_DOOR),
];

const departmentSurveyIds = new Set<string>();
const departmentZones: ArchiveSurveyZone[] = [];
for (const wing of ["east", "west"] as const) {
  for (const room of ARCHIVE_DEPARTMENT_ROOMS[wing]) {
    const bounds = archiveDepartmentBounds(room, wing);
    departmentSurveyIds.add(room.surveyId);
    departmentZones.push(
      zone(
        room.surveyId,
        room.label,
        "room",
        "floor-3",
        0,
        [bounds.minX, bounds.minZ, bounds.maxX, bounds.maxZ],
        `ArchiveDepartmentRooms ${room.id}`,
        ON_DOOR,
      ),
    );
  }
}
const secureComputingBounds: ArchiveSurveyBounds = [17.19, 2.58, 19.69, 7.15];
departmentZones.push(
  zone(
    "east-secure-computing",
    "Secure Computing Facility",
    "room",
    "floor-3",
    0,
    secureComputingBounds,
    "ArchiveDepartmentRooms SecureComputingEnclosure",
    ON_DOOR,
    SECURITY_GLASS,
  ),
);

const portalSpecs = [
  ["east-carrel-8a", "Carrel 8-A", [7.94, 12.15], "east-main-corridor"],
  ["east-cataloguing", "Cataloguing", [12.94, 12.15], "east-main-corridor"],
  ["east-conservation", "Conservation", [17.94, 12.15], "east-main-corridor"],
  ["east-carrel-8b", "Carrel 8-B", [8.94, 8.25], "east-main-corridor"],
  ["east-inspection-2", "Inspection 2", [13.94, 8.25], "east-main-corridor"],
  ["east-storage-wing", "Storage Wing", [18.44, 8.25], "east-main-corridor"],
  ["east-records-annex", "Records Annex", [19.85, 15.2], "east-transverse"],
  ["east-file-vault", "File Vault", [19.85, 5.2], "east-transverse"],
  ["west-carrel-8a", "Carrel 8-A", [-7.94, 7.85], "west-main-corridor"],
  ["west-cataloguing", "Cataloguing", [-12.94, 7.85], "west-main-corridor"],
  ["west-conservation", "Conservation", [-17.94, 7.85], "west-main-corridor"],
  ["west-carrel-8b", "Carrel 8-B", [-8.94, 11.75], "west-main-corridor"],
  ["west-inspection-2", "Inspection 2", [-13.94, 11.75], "west-main-corridor"],
  ["west-storage-wing", "Storage Wing", [-18.44, 11.75], "west-main-corridor"],
  ["west-records-annex", "Records Annex", [-19.85, 4.8], "west-transverse"],
  ["west-file-vault", "File Vault", [-19.85, 14.8], "west-transverse"],
  ["west-records-room", "Records Room Portal", [-21.64, 18.8], "west-transverse"],
  ["west-stairwell", "Stairwell Portal", [-21.64, 0.8], "west-transverse"],
] as const;

const corridorPortalSpecs = portalSpecs.filter(([id]) => !departmentSurveyIds.has(id));
const portalZones = corridorPortalSpecs.map(([id, label, [x, z], ,]) =>
  zone(id, label, "portal", "floor-3", 0, [x - 0.52, z - 0.2, x + 0.52, z + 0.2], "ArchiveRoomBlockout doorway collision pocket", ON_DOOR, UNIMPLEMENTED),
);

const landingZones = ARCHIVE_SURVEY_FLOORS.map((floor) =>
  zone(`stair-landing-${floor.id}`, `${floor.label} Landing`, "landing", floor.id, floor.elevation, [20.54, 19.2, 22.74, 20.4], "ArchiveStairwellSubscene floor landing", floor.discovery),
);
const floor4Zones: ArchiveSurveyZone[] = [
  zone("floor4-entrance", "Upper Landing Vestibule", "corridor", "floor-4", 4, [21.09, 18, 22.19, 19.2], "ArchiveFloor4 upper stair threshold"),
  zone("floor4-observatory", "Central Observatory", "room", "floor-4", 4, [17.14, 9, 26.14, 18], "ArchiveFloor4 domed observation chamber"),
  zone("floor4-research-office", "Astronomical Research Office", "room", "floor-4", 4, [26.14, 9, 32.64, 19.2], "ArchiveFloor4 east research office"),
  zone("floor4-optical-workshop", "Optical Instrument Workshop", "room", "floor-4", 4, [10.64, 9, 17.14, 19.2], "ArchiveFloor4 west instrument workshop"),
  zone("floor4-records", "Observation Records Room", "room", "floor-4", 4, [15.89, 5.7, 27.39, 9], "ArchiveFloor4 records stacks"),
  zone("floor4-attic-storage", "Attic Storage", "room", "floor-4", 4, [10.64, 5.7, 15.89, 9], "ArchiveFloor4 west attic storage"),
  zone("floor4-mechanical-bay", "Roof Mechanism & Service Bay", "room", "floor-4", 4, [27.39, 5.7, 32.64, 9], "ArchiveFloor4 east mechanical bay"),
];

const floor2Zones: ArchiveSurveyZone[] = ARCHIVE_FLOOR2_ROOMS.map((floor2Room) =>
  zone(
    floor2Room.id,
    floor2Room.label,
    floor2Room.id === "floor2-vestibule" ? "corridor" : "room",
    "floor-2",
    ARCHIVE_FLOOR2_ORIGIN.elevation,
    floor2Room.worldBounds,
    `ArchiveFloor2 ${floor2Room.id}`,
    ON_ENTRY,
  ),
);

const floor1Zones: ArchiveSurveyZone[] = ARCHIVE_FLOOR1_ROOMS.map((floor1Room) =>
  zone(
    floor1Room.id,
    floor1Room.label,
    floor1Room.id === "floor1-exterior-portal"
      ? "portal"
      : floor1Room.id === "floor1-entrance-vestibule" || floor1Room.id === "floor1-admin-corridor"
        ? "corridor"
        : "room",
    "floor-1",
    ARCHIVE_FLOOR1_ORIGIN.elevation,
    floor1Room.worldBounds,
    `ArchiveFloor1 ${floor1Room.id}`,
    ON_FLOOR,
    floor1Room.restricted ? CLOSED : OPEN,
  ),
);

export const ARCHIVE_SURVEY_ZONES: readonly ArchiveSurveyZone[] = [
  ...mainArchiveZones,
  ...departmentZones,
  ...portalZones,
  ...landingZones,
  ...floor4Zones,
  ...floor2Zones,
  ...floor1Zones,
  ...BASEMENT_ROOMS.map(r => zone(r.id, r.label, r.kind === "corridor" ? "corridor" : "room", "basement-b", -12,
    [r.bounds[0]+BASEMENT_ORIGIN.x,r.bounds[1]+BASEMENT_ORIGIN.z,r.bounds[2]+BASEMENT_ORIGIN.x,r.bounds[3]+BASEMENT_ORIGIN.z],
    "ArchiveBasement shared architectural layout", ON_ENTRY, r.restricted ? CLOSED : OPEN)),
];

const door = (
  id: string, label: string, center: ArchiveSurveyPoint, axis: "x" | "z",
  from: string, to: string, restriction: ArchiveRestriction = OPEN, defaultOpen = false,
  floorId = "floor-3", width = 1.26,
): ArchiveSurveyDoor => ({ id, label, floorId, center, axis, width, connects: [from, to], defaultOpen, discovery: restriction === OPEN ? ON_DOOR : ON_ENTRY, restriction });

export const ARCHIVE_SURVEY_DOORS: readonly ArchiveSurveyDoor[] = [
  door("archive-door", "Repository Door", [0, 6], "x", "carrel-7b", "repository", OPEN),
  door("repository-corridor-door", "East Repository Doors", [4.5, 10.2], "z", "repository", "east-main-corridor", OPEN, true, "floor-3", 2.8502),
  door("repository-west-corridor-door", "West Repository Doors", [-4.5, 9.8], "z", "repository", "west-main-corridor", OPEN, true, "floor-3", 2.8502),
  ...(["east", "west"] as const).flatMap((wing) =>
    ARCHIVE_DEPARTMENT_ROOMS[wing].map((room) => {
      const localDoorZ = room.side === "north" ? 1.547 : -1.547;
      const origin = ARCHIVE_DEPARTMENT_CORRIDOR_ORIGINS[wing];
      const center: ArchiveSurveyPoint = wing === "east"
        ? [origin.x + room.centerX, origin.z + localDoorZ]
        : [origin.x - room.centerX, origin.z - localDoorZ];
      return door(
        `hallway-door:${room.surveyId}`,
        room.label,
        center,
        "x",
        `${wing}-main-corridor`,
        room.surveyId,
        OPEN,
        false,
        "floor-3",
      );
    }),
  ),
  door("security-door:east-computing", "Secure Computing Facility", [18.44, 7.15], "x", "east-storage-wing", "east-secure-computing", SECURITY_GLASS, false, "floor-3", 2.5),
  ...corridorPortalSpecs.map(([id, label, [x, z], parent]) => door(`hallway-door:${id}`, label, [x, z], parent.includes("main") ? "x" : "z", parent, id, UNIMPLEMENTED, false, "floor-3")),
  door("hallway-door:records-room", "Records Room", [21.64, 1.2], "x", "east-transverse", "records-room", OPEN),
  door("hallway-door:stairwell", "Stairwell", [21.64, 19.2], "x", "east-transverse", "east-stairwell", OPEN),
  door("upper-archive-door", "Floor 4 — Observatory & Attic", [21.64, 19.2], "x", "stair-landing-floor-4", "floor4-entrance", OPEN, false, "floor-4", 1.1),
  door("hallway-door:floor4-research", "Astronomical Research Office", [26.14, 13.5], "z", "floor4-observatory", "floor4-research-office", OPEN, false, "floor-4", 1.4),
  door("hallway-door:floor4-workshop", "Optical Instrument Workshop", [17.14, 13.5], "z", "floor4-observatory", "floor4-optical-workshop", OPEN, false, "floor-4", 1.4),
  door("hallway-door:floor4-records", "Observation Records Room", [21.64, 9], "x", "floor4-observatory", "floor4-records", OPEN, false, "floor-4", 1.4),
  door("hallway-door:floor4-east-service", "Roof Mechanism Service Door", [29.64, 9], "x", "floor4-records", "floor4-mechanical-bay", OPEN, false, "floor-4", 1.4),
  door("hallway-door:floor4-west-service", "Attic Storage Service Door", [13.64, 9], "x", "floor4-records", "floor4-attic-storage", OPEN, false, "floor-4", 1.4),
  door("sublevel-archive-door", "Floor 2 — General Archives", [21.64, 19.2], "x", "stair-landing-floor-2", "floor2-vestibule", OPEN, false, "floor-2", 0.98),
  door(
    "hallway-door:floor2-repository",
    "Central Repository",
    [ARCHIVE_FLOOR2_ORIGIN.x, ARCHIVE_FLOOR2_ORIGIN.z + ARCHIVE_FLOOR2_REAR_WALL_Z],
    "x",
    "floor2-vestibule",
    "floor2-repository",
    OPEN,
    false,
    "floor-2",
    1.6,
  ),
  ...ARCHIVE_FLOOR2_FRONT_DOORS.map((floor2Door) => {
    return door(
      `hallway-door:${floor2Door.roomId}`,
      floor2Door.key,
      [ARCHIVE_FLOOR2_ORIGIN.x + floor2Door.centerX, ARCHIVE_FLOOR2_ORIGIN.z - 13.2],
      "x",
      "floor2-repository",
      floor2Door.roomId,
      OPEN,
      false,
      "floor-2",
      1.3,
    );
  }),
  door(
    "hallway-door:floor2-research",
    ARCHIVE_FLOOR2_DOORS.research,
    [ARCHIVE_FLOOR2_ORIGIN.x - ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH, ARCHIVE_FLOOR2_ORIGIN.z + ARCHIVE_FLOOR2_REAR_DOOR_Z],
    "z",
    "floor2-vestibule",
    "floor2-research",
    OPEN,
    false,
    "floor-2",
    1.2,
  ),
  door(
    "hallway-door:floor2-preservation",
    ARCHIVE_FLOOR2_DOORS.preservation,
    [ARCHIVE_FLOOR2_ORIGIN.x + ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH, ARCHIVE_FLOOR2_ORIGIN.z + ARCHIVE_FLOOR2_REAR_DOOR_Z],
    "z",
    "floor2-vestibule",
    "floor2-preservation",
    OPEN,
    false,
    "floor-2",
    1.2,
  ),
  ...ARCHIVE_FLOOR1_DOORS_LIST.map((floor1Door) =>
    door(
      floor1Door.id,
      floor1Door.label,
      [
        ARCHIVE_FLOOR1_ORIGIN.x + floor1Door.localCenter[0],
        ARCHIVE_FLOOR1_ORIGIN.z + floor1Door.localCenter[1],
      ],
      floor1Door.axis,
      floor1Door.from,
      floor1Door.to,
      floor1Door.locked ? CLOSED : OPEN,
      false,
      "floor-1",
      floor1Door.width,
    ),
  ),
  ...BASEMENT_DOORS.map(d => door(d.id,d.label,[BASEMENT_ORIGIN.x+d.x,BASEMENT_ORIGIN.z+d.z],d.axis,d.from,d.to,d.locked?CLOSED:OPEN,false,"basement-b",d.width)),
];

export const ARCHIVE_SURVEY_STAIRS: readonly ArchiveSurveyStair[] = [
  ["floor-4", "floor-3", 4, 2, 0],
  ["floor-3", "floor-2", 0, -2, -4],
  ["floor-2", "floor-1", -4, -6, -8],
  ["floor-1", "basement-b", -8, -10, -12],
].map(([fromFloorId, toFloorId, fromElevation, intermediateElevation, toElevation], index) => ({
  id: `archive-switchback-${index + 1}`,
  stairwellZoneId: "east-stairwell",
  fromFloorId: String(fromFloorId), toFloorId: String(toFloorId),
  fromElevation: Number(fromElevation), intermediateElevation: Number(intermediateElevation), toElevation: Number(toElevation),
  footprint: rect([20.54, 19.2, 22.74, 19.2 + SHAFT_CLEAR_LENGTH]), direction: "switchback" as const, discovery: ON_FLOOR,
}));

const centerOf = (bounds: ArchiveSurveyBounds): ArchiveSurveyPoint => [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2];
const nodes: ArchiveSurveyGraphNode[] = ARCHIVE_SURVEY_ZONES.map((z) => ({ id: `zone:${z.id}`, zoneId: z.id, floorId: z.floorId, position: centerOf(z.bounds), elevation: z.elevation, kind: z.kind === "landing" ? "landing" : "zone" }));
const knownZoneIds = new Set(nodes.map((n) => n.zoneId));
for (const d of ARCHIVE_SURVEY_DOORS) {
  nodes.push({ id: `door:${d.id}`, zoneId: d.connects[0], floorId: d.floorId, position: d.center, elevation: ARCHIVE_SURVEY_FLOORS.find((f) => f.id === d.floorId)?.elevation ?? 0, kind: "door" });
}
export const ARCHIVE_SURVEY_GRAPH_NODES: readonly ArchiveSurveyGraphNode[] = nodes;

const distance = (a: ArchiveSurveyPoint, b: ArchiveSurveyPoint) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const nodeById = new Map(nodes.map((n) => [n.id, n]));
const edges: ArchiveSurveyGraphEdge[] = [];
for (const d of ARCHIVE_SURVEY_DOORS) {
  const doorNode = nodeById.get(`door:${d.id}`)!;
  for (const zoneId of d.connects) {
    if (!knownZoneIds.has(zoneId)) continue;
    const zoneNode = nodeById.get(`zone:${zoneId}`)!;
    edges.push({ id: `${doorNode.id}->${zoneNode.id}`, from: doorNode.id, to: zoneNode.id, kind: "door", bidirectional: true, distance: distance(doorNode.position, zoneNode.position), doorId: d.id, restriction: d.restriction });
  }
}
for (const s of ARCHIVE_SURVEY_STAIRS) {
  const from = `zone:stair-landing-${s.fromFloorId}`;
  const to = `zone:stair-landing-${s.toFloorId}`;
  edges.push({ id: `${from}->${to}`, from, to, kind: "stair", bidirectional: true, distance: 2 * Math.hypot(2.24, 1.6) + 1.2, stairId: s.id, restriction: OPEN });
}
const addWalkEdge = (fromZoneId: string, toZoneId: string) => {
  const from = nodeById.get(`zone:${fromZoneId}`)!;
  const to = nodeById.get(`zone:${toZoneId}`)!;
  edges.push({ id: `zone:${fromZoneId}->zone:${toZoneId}`, from: from.id, to: to.id, kind: "walk", bidirectional: true, distance: distance(from.position, to.position), restriction: OPEN });
};
addWalkEdge("east-main-corridor", "east-transverse");
addWalkEdge("west-main-corridor", "west-transverse");
addWalkEdge("east-stairwell", "stair-landing-floor-3");
addWalkEdge("floor4-entrance", "floor4-observatory");
addWalkEdge("floor1-reception-hall", "floor1-admin-corridor");
export const ARCHIVE_SURVEY_GRAPH_EDGES: readonly ArchiveSurveyGraphEdge[] = edges;

const floor4SurveyFeatures: readonly ArchiveSurveyFeature[] = [
  { id: "observatory-inner-wall", kind: "circle", center: [21.64, 13.5], radius: 4.5, label: "Domed observation chamber" },
  { id: "observation-circuit", kind: "circle", center: [21.64, 13.5], radius: 3.5, label: "Circular instrument access" },
  { id: "telescope-base", kind: "circle", center: [21.64, 13.5], radius: 1.2, label: "Equatorial telescope mount" },
  { id: "dome-slit-track", kind: "line", start: [21.64, 13.5], end: [21.64, 17.85], label: "Closed observation shutter" },
  { id: "roof-truss-west", kind: "line", start: [10.9, 6.2], end: [17.0, 18.6], label: "Exposed roof truss" },
  { id: "roof-truss-east", kind: "line", start: [32.35, 6.2], end: [26.3, 18.6], label: "Exposed roof truss" },
  {
    id: "restricted-roof-access",
    kind: "restricted",
    polygon: [[31.55, 6.45], [32.35, 6.45], [32.35, 8.25], [31.55, 8.25]],
    label: "Restricted roof hatch",
  },
];

const floor2SurveyFeatures: readonly ArchiveSurveyFeature[] = [
  ...ARCHIVE_FLOOR2_SHELF_ROWS.map((x, index) => ({
    id: `floor2-shelf-aisle-${String.fromCharCode(65 + index)}`,
    kind: "line" as const,
    start: [ARCHIVE_FLOOR2_ORIGIN.x + x, ARCHIVE_FLOOR2_ORIGIN.z + ARCHIVE_FLOOR2_SHELF_SEGMENTS[0] + 0.6] as ArchiveSurveyPoint,
    end: [ARCHIVE_FLOOR2_ORIGIN.x + x, ARCHIVE_FLOOR2_ORIGIN.z + ARCHIVE_FLOOR2_SHELF_SEGMENTS[ARCHIVE_FLOOR2_SHELF_SEGMENTS.length - 1] - 0.6] as ArchiveSurveyPoint,
    label: `Dense repository shelving aisle ${String.fromCharCode(65 + index)}`,
  })),
  {
    id: "floor2-catalogue-station",
    kind: "circle",
    center: [ARCHIVE_FLOOR2_ORIGIN.x, ARCHIVE_FLOOR2_ORIGIN.z - 8.2],
    radius: 0.9,
    label: "Central retrieval and cataloguing station",
  },
  ...[-8.25, -2.75, 2.75, 8.25].map((x, index) => ({
    id: `floor2-night-window-${index + 1}`,
    kind: "line" as const,
    start: [ARCHIVE_FLOOR2_ORIGIN.x + x - 0.9, ARCHIVE_FLOOR2_ORIGIN.z - 19.08] as ArchiveSurveyPoint,
    end: [ARCHIVE_FLOOR2_ORIGIN.x + x + 0.9, ARCHIVE_FLOOR2_ORIGIN.z - 19.08] as ArchiveSurveyPoint,
    label: "Rain-facing night window",
  })),
];

const floor1SurveyFeatures: readonly ArchiveSurveyFeature[] = [
  { id: "floor1-principal-entrance", kind: "line", start: [ARCHIVE_FLOOR1_ORIGIN.x - 1.6, 0.16], end: [ARCHIVE_FLOOR1_ORIGIN.x + 1.6, 0.16], label: "Locked principal entrance" },
  ...[-7.6, -4.0, 4.0, 7.6].map((x, index) => ({
    id: `floor1-rain-window-${index + 1}`,
    kind: "line" as const,
    start: [ARCHIVE_FLOOR1_ORIGIN.x + x - 1.02, 0.2] as ArchiveSurveyPoint,
    end: [ARCHIVE_FLOOR1_ORIGIN.x + x + 1.02, 0.2] as ArchiveSurveyPoint,
    label: "Rain-facing city window",
  })),
  { id: "floor1-reception-desk", kind: "circle", center: [ARCHIVE_FLOOR1_ORIGIN.x, ARCHIVE_FLOOR1_ORIGIN.z - 10.55], radius: 1.55, label: "Visitor registration desk" },
  { id: "floor1-security-station", kind: "circle", center: [ARCHIVE_FLOOR1_ORIGIN.x + 5, ARCHIVE_FLOOR1_ORIGIN.z - 3.55], radius: 1.25, label: "Legacy surveillance and access-control station" },
  {
    id: "floor1-restricted-repository",
    kind: "restricted",
    polygon: [[28.64, 15.4], [32.64, 15.4], [32.64, 19.2], [28.64, 19.2]],
    label: "Restricted records repository",
  },
];

export const ARCHIVE_SURVEY_FLOOR_PLANS: readonly ArchiveSurveyFloorPlan[] = ARCHIVE_SURVEY_FLOORS.map((floor) => {
  const zones = ARCHIVE_SURVEY_ZONES.filter((candidate) => candidate.floorId === floor.id);
  const stairFootprints = ARCHIVE_SURVEY_STAIRS
    .filter((stair) => stair.fromFloorId === floor.id || stair.toFloorId === floor.id)
    .map((stair) => ({ zoneId: stair.id, polygon: stair.footprint }));
  const footprints = [...zones.map((candidate) => ({ zoneId: candidate.id, polygon: candidate.polygon })), ...stairFootprints];
  const points = footprints.flatMap((footprint) => footprint.polygon);
  const bounds: ArchiveSurveyBounds = [
    Math.min(...points.map((point) => point[0])),
    Math.min(...points.map((point) => point[1])),
    Math.max(...points.map((point) => point[0])),
    Math.max(...points.map((point) => point[1])),
  ];
  return {
    floorId: floor.id,
    elevation: floor.elevation,
    bounds,
    footprints,
    features:
      floor.id === "floor-4"
        ? floor4SurveyFeatures
        : floor.id === "floor-2"
          ? floor2SurveyFeatures
          : floor.id === "floor-1"
            ? floor1SurveyFeatures
            : floor.id === "basement-b" ? BASEMENT_EQUIPMENT.map(e => ({
              id: `basement-equipment:${e.id}`, kind: "line" as const,
              start: [BASEMENT_ORIGIN.x+e.x-e.w/2,BASEMENT_ORIGIN.z+e.z] as ArchiveSurveyPoint,
              end: [BASEMENT_ORIGIN.x+e.x+e.w/2,BASEMENT_ORIGIN.z+e.z] as ArchiveSurveyPoint,
              label: e.id.replaceAll("-", " "),
            })) : [],
  };
});

/** Boundary-inclusive point-in-polygon lookup for survey hit-testing. */
export function archiveSurveyPointInPolygon(point: ArchiveSurveyPoint, polygon: readonly ArchiveSurveyPoint[]): boolean {
  const [x, z] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, zi] = polygon[i];
    const [xj, zj] = polygon[j];
    const cross = (x - xi) * (zj - zi) - (z - zi) * (xj - xi);
    if (Math.abs(cross) < 1e-9 && x >= Math.min(xi, xj) && x <= Math.max(xi, xj) && z >= Math.min(zi, zj) && z <= Math.max(zi, zj)) return true;
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function archiveSurveyFloorAt(elevation: number, tolerance = 0.25): ArchiveSurveyFloor | undefined {
  if (!Number.isFinite(elevation)) return undefined;
  return ARCHIVE_SURVEY_FLOORS.find((floor) => Math.abs(floor.elevation - elevation) <= tolerance);
}

/** UI-facing exact floor lookup from player feet Y. */
export function archiveFloorAt(feetY: number): ArchiveSurveyFloor | undefined {
  return archiveSurveyFloorAt(feetY);
}

export function archiveSurveyZonesAt(point: ArchiveSurveyPoint, elevation = 0, tolerance = 0.25): readonly ArchiveSurveyZone[] {
  const floor = archiveSurveyFloorAt(elevation, tolerance);
  if (!floor) return [];
  return ARCHIVE_SURVEY_ZONES.filter((candidate) => candidate.floorId === floor.id && archiveSurveyPointInPolygon(point, candidate.polygon));
}

export function archiveSurveyRoomAt(point: ArchiveSurveyPoint, elevation = 0, tolerance = 0.25): ArchiveSurveyZone | undefined {
  return archiveSurveyZonesAt(point, elevation, tolerance).find((candidate) => candidate.kind === "room");
}

/** Highest-specificity zone at X/Z on a known floor. */
export function archiveZoneAt(x: number, z: number, floorId: string): ArchiveSurveyZone | undefined {
  const candidates = ARCHIVE_SURVEY_ZONES.filter((candidate) => candidate.floorId === floorId && archiveSurveyPointInPolygon([x, z], candidate.polygon));
  const priority: Record<ArchiveSurveyZone["kind"], number> = { portal: 5, landing: 4, room: 3, corridor: 2, stairwell: 1 };
  return candidates.sort((a, b) => priority[b.kind] - priority[a.kind])[0];
}

export interface ArchiveSurveyRouteOptions {
  /** Include closed or unimplemented connections. Defaults to false. */
  includeRestricted?: boolean;
  /** Dynamic door state. Omitted means implemented doors use their authored restriction. */
  isDoorOpen?: (door: ArchiveSurveyDoor) => boolean;
}

export interface ArchiveSurveyRoute {
  nodeIds: readonly string[];
  edgeIds: readonly string[];
  distance: number;
}

/** Dijkstra route over the exported graph; accepts either graph node IDs or zone IDs. */
export function archiveSurveyRoute(
  from: string,
  to: string,
  options: ArchiveSurveyRouteOptions = {},
): ArchiveSurveyRoute | undefined {
  const resolveNode = (id: string) => nodeById.has(id) ? id : nodeById.has(`zone:${id}`) ? `zone:${id}` : undefined;
  const start = resolveNode(from);
  const goal = resolveNode(to);
  if (!start || !goal) return undefined;
  const costs = new Map<string, number>([[start, 0]]);
  const previous = new Map<string, { nodeId: string; edgeId: string }>();
  const pending = new Set<string>([start]);
  while (pending.size) {
    let current = "";
    let currentCost = Infinity;
    for (const id of pending) {
      const cost = costs.get(id) ?? Infinity;
      if (cost < currentCost) { current = id; currentCost = cost; }
    }
    pending.delete(current);
    if (current === goal) break;
    for (const edge of ARCHIVE_SURVEY_GRAPH_EDGES) {
      const edgeDoor = edge.doorId ? ARCHIVE_SURVEY_DOORS.find((door) => door.id === edge.doorId) : undefined;
      if (!edge.restriction.traversable && !options.includeRestricted) continue;
      if (edgeDoor && !edgeDoor.defaultOpen && options.isDoorOpen && !options.isDoorOpen(edgeDoor)) continue;
      if (!edgeDoor && !options.includeRestricted && !edge.restriction.traversable) continue;
      const neighbor = edge.from === current ? edge.to : edge.bidirectional && edge.to === current ? edge.from : undefined;
      if (!neighbor) continue;
      const nextCost = currentCost + edge.distance;
      if (nextCost >= (costs.get(neighbor) ?? Infinity)) continue;
      costs.set(neighbor, nextCost);
      previous.set(neighbor, { nodeId: current, edgeId: edge.id });
      pending.add(neighbor);
    }
  }
  const total = costs.get(goal);
  if (total === undefined) return undefined;
  const nodeIds = [goal];
  const edgeIds: string[] = [];
  while (nodeIds[0] !== start) {
    const step = previous.get(nodeIds[0]);
    if (!step) return undefined;
    nodeIds.unshift(step.nodeId);
    edgeIds.unshift(step.edgeId);
  }
  return { nodeIds, edgeIds, distance: total };
}

export function archiveRouteBetweenZones(
  fromZoneId: string,
  toZoneId: string,
  isDoorOpen?: (door: ArchiveSurveyDoor) => boolean,
): ArchiveSurveyRoute | undefined {
  return archiveSurveyRoute(fromZoneId, toZoneId, { isDoorOpen });
}

export const ARCHIVE_SURVEY_LAYOUT = {
  coordinateSystem: "world-xz-metres" as const,
  floors: ARCHIVE_SURVEY_FLOORS,
  zones: ARCHIVE_SURVEY_ZONES,
  doors: ARCHIVE_SURVEY_DOORS,
  stairs: ARCHIVE_SURVEY_STAIRS,
  floorPlans: ARCHIVE_SURVEY_FLOOR_PLANS,
  graph: { nodes: ARCHIVE_SURVEY_GRAPH_NODES, edges: ARCHIVE_SURVEY_GRAPH_EDGES },
};

