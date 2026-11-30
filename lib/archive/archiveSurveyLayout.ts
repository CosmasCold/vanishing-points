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
  stairwell: { width: 2.2, length: 4.64, origin: [21.64, 19.2] as ArchiveSurveyPoint, storeyRise: 3.2 },
} as const;

export const ARCHIVE_SURVEY_FLOORS: readonly ArchiveSurveyFloor[] = [
  { id: "upper", label: "Observatory & Attic", elevation: 3.2, underground: false, discovery: ON_FLOOR },
  { id: "ground", label: "Archive Corridor", elevation: 0, underground: false, discovery: KNOWN },
  { id: "sublevel-1", label: "Sublevel Archives", elevation: -3.2, underground: true, discovery: ON_FLOOR },
  { id: "sublevel-2", label: "Restricted Records", elevation: -6.4, underground: true, discovery: ON_FLOOR },
  { id: "sublevel-3", label: "Archival Vault", elevation: -9.6, underground: true, discovery: ON_FLOOR },
];

const groundZones: ArchiveSurveyZone[] = [
  zone("carrel-7b", "Carrel 7-B", "room", "ground", 0, [-3.5, -1.9, 3.5, 6], "ArchiveRoomShared ROOM_*", KNOWN),
  zone("repository", "Central Repository", "room", "ground", 0, [-4.5, 6, 4.5, 14], "ArchiveRoomShared REPOSITORY_*", KNOWN),
  zone("east-main-corridor", "East Main Corridor", "corridor", "ground", 0, [4.55, 8.775, 20.44, 11.625], "east ArchiveCorridorNetwork transform", KNOWN),
  zone("east-transverse", "East Transverse Corridor", "corridor", "ground", 0, [20.44, 1.3, 22.84, 19.1], "east ArchiveCorridorNetwork T-junction", ON_ENTRY),
  zone("west-main-corridor", "West Main Corridor", "corridor", "ground", 0, [-20.44, 8.375, -4.55, 11.225], "west ArchiveCorridorNetwork transform", KNOWN),
  zone("west-transverse", "West Transverse Corridor", "corridor", "ground", 0, [-22.84, 0.9, -20.44, 18.7], "west ArchiveCorridorNetwork T-junction", ON_ENTRY),
  zone("records-room", "Records Room", "room", "ground", 0, [16.24, -27.6, 27.04, 1.2], "ArchiveRecordsRoom transformed bounds", ON_DOOR),
  zone("east-stairwell", "Archive Stairwell", "stairwell", "ground", 0, [20.54, 19.2, 22.74, 23.84], "ArchiveStairwellSubscene shaft", ON_DOOR),
];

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

const portalZones = portalSpecs.map(([id, label, [x, z], ,]) =>
  zone(id, label, "portal", "ground", 0, [x - 0.52, z - 0.2, x + 0.52, z + 0.2], "ArchiveRoomBlockout doorway collision pocket", ON_DOOR, UNIMPLEMENTED),
);

const landingZones = ARCHIVE_SURVEY_FLOORS.map((floor) =>
  zone(`stair-landing-${floor.id}`, `${floor.label} Landing`, "landing", floor.id, floor.elevation, [20.54, 19.2, 22.74, 20.4], "ArchiveStairwellSubscene floor landing", floor.discovery),
);

export const ARCHIVE_SURVEY_ZONES: readonly ArchiveSurveyZone[] = [...groundZones, ...portalZones, ...landingZones];

const door = (
  id: string, label: string, center: ArchiveSurveyPoint, axis: "x" | "z",
  from: string, to: string, restriction: ArchiveRestriction = OPEN, defaultOpen = false,
  floorId = "ground", width = 1.26,
): ArchiveSurveyDoor => ({ id, label, floorId, center, axis, width, connects: [from, to], defaultOpen, discovery: restriction === OPEN ? ON_DOOR : ON_ENTRY, restriction });

export const ARCHIVE_SURVEY_DOORS: readonly ArchiveSurveyDoor[] = [
  door("archive-door", "Repository Door", [0, 6], "x", "carrel-7b", "repository", OPEN),
  door("repository-corridor-door", "East Repository Doors", [4.5, 10.2], "z", "repository", "east-main-corridor", OPEN, true, "ground", 2.8502),
  door("repository-west-corridor-door", "West Repository Doors", [-4.5, 9.8], "z", "repository", "west-main-corridor", OPEN, true, "ground", 2.8502),
  ...portalSpecs.map(([id, label, [x, z], parent]) => door(`hallway-door:${id}`, label, [x, z], parent.includes("main") ? "x" : "z", parent, id, UNIMPLEMENTED)),
  door("hallway-door:records-room", "Records Room", [21.64, 1.2], "x", "east-transverse", "records-room", OPEN),
  door("hallway-door:stairwell", "Stairwell", [21.64, 19.2], "x", "east-transverse", "east-stairwell", OPEN),
  door("upper-archive-door", "Observatory & Attic Door", [21.64, 19.2], "x", "stair-landing-upper", "upper-portal", CLOSED, false, "upper", 0.98),
  door("sublevel-archive-door", "Sublevel Archives Door", [21.64, 19.2], "x", "stair-landing-sublevel-1", "sublevel-1-portal", CLOSED, false, "sublevel-1", 0.98),
  door("restricted-records-door", "Restricted Records Door", [21.64, 19.2], "x", "stair-landing-sublevel-2", "sublevel-2-portal", CLOSED, false, "sublevel-2", 0.98),
  door("basement-vault-door", "Archival Vault Door", [21.64, 19.2], "x", "stair-landing-sublevel-3", "sublevel-3-portal", CLOSED, false, "sublevel-3", 0.98),
];

export const ARCHIVE_SURVEY_STAIRS: readonly ArchiveSurveyStair[] = [
  ["upper", "ground", 3.2, 1.6, 0],
  ["ground", "sublevel-1", 0, -1.6, -3.2],
  ["sublevel-1", "sublevel-2", -3.2, -4.8, -6.4],
  ["sublevel-2", "sublevel-3", -6.4, -8, -9.6],
].map(([fromFloorId, toFloorId, fromElevation, intermediateElevation, toElevation], index) => ({
  id: `archive-switchback-${index + 1}`,
  stairwellZoneId: "east-stairwell",
  fromFloorId: String(fromFloorId), toFloorId: String(toFloorId),
  fromElevation: Number(fromElevation), intermediateElevation: Number(intermediateElevation), toElevation: Number(toElevation),
  footprint: rect([20.54, 19.2, 22.74, 23.84]), direction: "switchback" as const, discovery: ON_FLOOR,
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
addWalkEdge("east-stairwell", "stair-landing-ground");
export const ARCHIVE_SURVEY_GRAPH_EDGES: readonly ArchiveSurveyGraphEdge[] = edges;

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
  return { floorId: floor.id, elevation: floor.elevation, bounds, footprints };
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
      if (edge.restriction.kind === "unimplemented-beyond" && !options.includeRestricted) continue;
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

