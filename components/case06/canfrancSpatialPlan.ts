/**
 * CANFRANC INTERNATIONAL STATION — AUTHORITATIVE SPATIAL PLAN
 *
 * Every room boundary, door opening, stair flight, landing and walkable
 * elevation used by the renderer, the collision solver and the validation
 * scripts is declared here once. Geometry and collision are generated from
 * these arrays so a wall cannot exist visually without blocking, and a floor
 * cannot be walked on without a matching structure.
 *
 * Coordinates (metres, world space):
 *   +X  east  (railway platforms and tracks)
 *   -X  west  (forecourt, road, International Bridge approach)
 *   +Z  south terminal pavilion
 *   -Z  north terminal pavilion
 *   +Y  up
 *
 * The 241 m passenger building spans Z = -120.5 .. +120.5.
 */

export type PartitionAxis = "x" | "z";
export type PartitionMaterial = "plaster" | "oak" | "tile";

export interface DoorOpening {
  /** Centre of the opening along the partition axis. */
  at: number;
  width: number;
  height: number;
}

export interface PartitionSpec {
  id: string;
  /** Axis the wall runs ALONG. "z" = wall at constant X. */
  axis: PartitionAxis;
  /** Fixed coordinate of the wall (X when axis === "z", Z when axis === "x"). */
  at: number;
  start: number;
  end: number;
  thickness: number;
  /** Elevation of the wall base (floor level of its storey). */
  base: number;
  height: number;
  doors: DoorOpening[];
  material: PartitionMaterial;
}

export interface SolidSegment {
  x: number;
  z: number;
  sx: number;
  sz: number;
  y: number;
  h: number;
}

export interface StairFlight {
  core: "north" | "south";
  id: "A" | "B" | "C" | "D";
  x0: number;
  x1: number;
  /** Start of the flight (low end). */
  z0: number;
  /** End of the flight (high end). */
  z1: number;
  y0: number;
  y1: number;
}

export interface StairLanding {
  core: "north" | "south";
  level: number;
  y: number;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export interface RoomZone {
  id: string;
  name: string;
  level: "ground" | "first" | "attic" | "underpass";
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** Representative navigable point used by the coverage tests. */
  centre: [number, number];
  accessible: boolean;
  note?: string;
}

export const CANFRANC_LEVELS = {
  underpass: -4.2,
  ground: 0.0,
  platform: 0.3,
  track: -0.15,
  first: 6.0,
  attic: 11.5,
} as const;

export const BUILDING = {
  zMin: -120.5,
  zMax: 120.5,
  xMin: -6.25,
  xMax: 6.25,
  interiorX: 5.45,
  wingInnerZ: 16,
  wingOuterZ: 118,
  terminalOuterZ: 120.2,
} as const;

export const CORRIDOR_HALF = 1.15;
export const PARTITION_THICKNESS = 0.16;
export const GROUND_CLEAR_HEIGHT = 5.86;
export const FIRST_CLEAR_HEIGHT = 5.34; // 6.00 -> 11.34 attic slab underside

// ---------------------------------------------------------------------------
// Stair towers (terminal pavilions). Each tower is a stacked switchback:
//   A west  0.0 -> 3.0   entry -> far
//   B east  3.0 -> 6.0   far   -> entry
//   C west  6.0 -> 9.0   entry -> far
//   D east  9.0 -> 11.5  far   -> entry
// The entry edge faces the wing corridor; the landings sit at the far edge.
// ---------------------------------------------------------------------------

export const STAIR_CORE_HALF_WIDTH = 2.7;
export const STAIR_FLIGHT_HALF = 1.125;
export const STAIR_LANDING_DEPTH = 2.4;
/** Half-landing at the switchback turn (6.0 m and 11.5 m). */
export const ENTRY_LANDING_DEPTH = 1.6;

export const STAIR_CORES = [
  { core: "north" as const, zc: -105, dir: -1 },
  { core: "south" as const, zc: 105, dir: 1 },
];

export const STAIR_FLIGHTS: StairFlight[] = STAIR_CORES.flatMap(({ core, zc, dir }) => {
  const entry = zc - dir * 4.2;
  const farEdge = zc + dir * 4.2;
  const flightEnd = farEdge - dir * STAIR_LANDING_DEPTH;
  // The upper flights start one landing depth in from the entry edge, leaving
  // a real half-landing at 6.0 m / 11.5 m where the switchback turns onto the
  // next flight and onto the wing floor.
  const upperEntry = entry + dir * ENTRY_LANDING_DEPTH;
  return [
    { core, id: "A" as const, x0: -STAIR_CORE_HALF_WIDTH + 0.2, x1: -0.25, z0: entry, z1: flightEnd, y0: 0, y1: 3 },
    { core, id: "B" as const, x0: 0.25, x1: STAIR_CORE_HALF_WIDTH - 0.2, z0: flightEnd, z1: entry, y0: 3, y1: 6 },
    { core, id: "C" as const, x0: -STAIR_CORE_HALF_WIDTH + 0.2, x1: -0.25, z0: upperEntry, z1: flightEnd, y0: 6, y1: 9 },
    { core, id: "D" as const, x0: 0.25, x1: STAIR_CORE_HALF_WIDTH - 0.2, z0: flightEnd, z1: upperEntry, y0: 9, y1: 11.5 },
  ];
});

export const STAIR_LANDINGS: StairLanding[] = STAIR_CORES.flatMap(({ core, zc, dir }) => {
  const farEdge = zc + dir * 4.2;
  const inner = farEdge - dir * STAIR_LANDING_DEPTH;
  const entry = zc - dir * 4.2;
  const upperEntry = entry + dir * ENTRY_LANDING_DEPTH;
  const z0 = Math.min(inner, farEdge);
  const z1 = Math.max(inner, farEdge);
  const e0 = Math.min(entry, upperEntry);
  const e1 = Math.max(entry, upperEntry);
  return [
    { core, level: 1, y: 3.0, x0: -STAIR_CORE_HALF_WIDTH, x1: STAIR_CORE_HALF_WIDTH, z0, z1 },
    { core, level: 2, y: 9.0, x0: -STAIR_CORE_HALF_WIDTH, x1: STAIR_CORE_HALF_WIDTH, z0, z1 },
    { core, level: 3, y: 6.0, x0: -STAIR_CORE_HALF_WIDTH, x1: STAIR_CORE_HALF_WIDTH, z0: e0, z1: e1 },
    { core, level: 4, y: 11.5, x0: -STAIR_CORE_HALF_WIDTH, x1: STAIR_CORE_HALF_WIDTH, z0: e0, z1: e1 },
  ];
});

/** Footprint of a stair tower (used for slab openings and balustrades). */
export function stairCoreFootprint(core: "north" | "south") {
  const spec = STAIR_CORES.find((c) => c.core === core)!;
  return {
    x0: -STAIR_CORE_HALF_WIDTH,
    x1: STAIR_CORE_HALF_WIDTH,
    z0: Math.min(spec.zc - 4.2, spec.zc + 4.2),
    z1: Math.max(spec.zc - 4.2, spec.zc + 4.2),
    entry: spec.zc - spec.dir * 4.2,
    far: spec.zc + spec.dir * 4.2,
  };
}

// ---------------------------------------------------------------------------
// Central vestibule monumental stair (V10 re-registration).
//
// Evidence: the 1990 and 2013 archival interiors of the vestibulo show a broad
// rectangular opening CENTRED on the hall axis, hard against one end wall, its
// near and two side edges closed by a continuous pale marble balustrade of
// turned balusters with square piers. The only open edge is the far one, where
// the flight leaves the hall floor. The 1990 photograph shows the white glazed
// tile lining of the well and the original enamelled "salida" sign at the
// bottom landing. The 2017 Pliego de Prescripciones Tecnicas records the
// "balaustrada de marmol del acceso al paso subterraneo" with missing marble
// balusters replaced by timber, and marble steps made dangerous by damp: the
// stair is therefore polished marble, not stone or concrete.
//
// Reconstruction: a compact north-south stair sits against the north end of
// the vestibule. The previous east-west interpretation consumed nearly the
// full hall width and made the landing open into a wall rather than into the
// underpass. The corrected flight keeps the grand marble treatment but uses a
// 3.4 m clear width and a direct north landing into the cross-underpass.
//
// Confidence: position and form photographically inferred; well plan derived
// from the visible balustrade runs and the portal/end-wall constraints; the
// 4.2 m fall is the documented underpass-to-hall relationship; tread count and
// lined tile well are photographically counted.
// ---------------------------------------------------------------------------

export const VESTIBULE_STAIR = {
  /** Compact clear plan: 2.6 m wide, 5.4 m north-south. */
  x0: 2.55,
  x1: 5.15,
  z0: -12.2,
  z1: -6.8,
  yTop: 0.0,
  yBottom: -4.2,
  steps: 24,
  /** The top is south, facing the hall; the bottom is north, in the tunnel. */
  topZ: -7.0,
  bottomZ: -11.6,
  landing: { x0: 2.55, x1: 5.15, z0: -12.2, z1: -11.6, y: CANFRANC_LEVELS.underpass },
} as const;

// ---------------------------------------------------------------------------
// Underpass network
// ---------------------------------------------------------------------------

export const MAIN_UNDERPASS = {
  xMin: -27.5,
  xMax: 12.8,
  /**
   * V10 re-registration: the north passenger underpass runs under the north
   * end of the vestibule, directly below the monumental stair well, so the
   * flight lands in the passage instead of doubling back through a side
   * corridor. Side walls run along Z at these two coordinates.
   */
  zNorth: -15.8,
  zSouth: -12.0,
  width: 3.8,
  floor: -4.2,
  ceiling: -1.05,
  /** Western surface stair (rises towards the Antigua Puerta). */
  westStair: { xBottom: -22.5, xTop: -27.5, width: 3.6, yBottom: -4.2, yTop: 0.0 },
  /** Eastern platform stair: rises southwards through a headhouse. */
  eastStair: { x0: 9.6, x1: 12.8, zBottom: -10.7, zTop: -5.6, yBottom: -4.2, yTop: 0.3 },
} as const;

export const NORTH_UNDERPASS = {
  xMin: 5.45,
  xMax: 26.5,
  z0: -69.8,
  z1: -66.2,
  floor: -4.2,
  ceiling: -1.05,
  /** Descends southwards inside the baggage hall (floor hole below). */
  westStair: { x0: 3.8, x1: 5.45, zTop: -62.5, zBottom: -68.0, yTop: 0.0, yBottom: -4.2 },
  westLanding: { x0: 3.8, x1: 5.45, z0: -69.8, z1: -68.0, y: -4.2 },
  /** Rises eastwards through the freight apron to the yard. */
  eastStair: { xBottom: 21.0, xTop: 26.5, yBottom: -4.2, yTop: 0.0 },
  flat: { x0: 5.45, x1: 21.0, z0: -69.8, z1: -66.2, y: -4.2 },
} as const;

/** Rectangular floor hole cut through the wing ground-floor slab. */
export const NORTH_UNDERPASS_ENTRY = {
  x0: 3.7,
  x1: 5.45,
  z0: -68.0,
  z1: -62.5,
} as const;

// ---------------------------------------------------------------------------
// Ground floor: rooms and partitions
// ---------------------------------------------------------------------------

const wall = (
  id: string,
  axis: PartitionAxis,
  at: number,
  start: number,
  end: number,
  doors: DoorOpening[] = [],
  material: PartitionMaterial = "plaster",
  base: number = CANFRANC_LEVELS.ground,
  height: number = GROUND_CLEAR_HEIGHT,
): PartitionSpec => ({ id, axis, at, start, end, thickness: PARTITION_THICKNESS, base, height, doors, material });

const W = BUILDING.interiorX;

export const GROUND_PARTITIONS: PartitionSpec[] = [
  // Records office south wall (matches the existing oak door surround).
  wall("g-records-wall", "x", -27.44, -W, W, [{ at: 0, width: 4.4, height: 4.32 }]),

  // North: police / border administration, entered from the vestibule side.
  wall("g-n-office-w", "z", -CORRIDOR_HALF, -35, -27.44, [{ at: -31.2, width: 1.0, height: 2.4 }]),
  wall("g-n-office-e", "z", CORRIDOR_HALF, -35, -27.44, [{ at: -31.2, width: 1.0, height: 2.4 }]),
  wall("g-n-wall-35", "x", -35, -W, W, [{ at: 0, width: 2.6, height: 2.9 }]),

  // French customs hall (full width) and baggage hall.
  wall("g-n-wall-50", "x", -50, -W, W, [{ at: 0, width: 2.6, height: 2.9 }]),
  wall("g-n-wall-70", "x", -70, -W, W, [{ at: 0, width: 2.6, height: 2.9 }]),

  // Waiting rooms: corridor with a door into each class.
  wall("g-n-wait-w", "z", -CORRIDOR_HALF, -95, -70, [
    { at: -74.5, width: 1.0, height: 2.4 },
    { at: -90.0, width: 1.0, height: 2.4 },
  ]),
  wall("g-n-wait-e", "z", CORRIDOR_HALF, -95, -70, [
    { at: -74.5, width: 1.0, height: 2.4 },
    { at: -90.0, width: 1.0, height: 2.4 },
  ]),
  wall("g-n-wall-82", "x", -82, -W, W, [{ at: 0, width: 2.4, height: 2.9 }]),
  wall("g-n-wall-95", "x", -95, -W, W, [{ at: 0, width: 2.4, height: 2.9 }]),

  // Railway administration, telegraph and postal rooms. The corridor is
  // interrupted by the north stair tower, so the walls stop at its sides.
  wall("g-n-admin-w-s", "z", -CORRIDOR_HALF, -100.8, -95, [{ at: -98.2, width: 1.0, height: 2.4 }]),
  wall("g-n-admin-e-s", "z", CORRIDOR_HALF, -100.8, -95, [{ at: -98.2, width: 1.0, height: 2.4 }]),
  wall("g-n-admin-w-n", "z", -CORRIDOR_HALF, -118, -109.2, [{ at: -113.0, width: 1.0, height: 2.4 }]),
  wall("g-n-admin-e-n", "z", CORRIDOR_HALF, -118, -109.2, [{ at: -113.0, width: 1.0, height: 2.4 }]),

  // South: hotel reception and lavatory block.
  wall("g-s-wall-36", "x", 36, -W, W, [{ at: 0, width: 2.6, height: 2.9 }]),
  wall("g-s-wc-x", "z", 2.6, 30, 35.6, [{ at: 32.5, width: 0.9, height: 2.2 }]),
  wall("g-s-wc-z0", "x", 30, 2.6, W, [{ at: 4.0, width: 0.9, height: 2.2 }]),
  wall("g-s-wc-z1", "x", 35.6, 2.6, W),

  // Grand dining room and kitchen/service wing.
  wall("g-s-wall-76", "x", 76, -W, W, [
    { at: 0, width: 2.6, height: 2.9 },
    { at: 4.0, width: 1.2, height: 2.3 },
  ]),
  wall("g-s-wall-96", "x", 96, -W, W, [
    { at: 0, width: 2.4, height: 2.9 },
    { at: 4.1, width: 1.2, height: 2.3 },
  ]),

  // Station master / terminal administration beyond the south stair hall.
  wall("g-s-wall-112", "x", 112, -W, 2.7, [{ at: 0, width: 1.6, height: 2.4 }]),
  wall("g-n-wall-118", "x", -118, -W, W, [{ at: 0, width: 1.6, height: 2.4 }]),
];

// ---------------------------------------------------------------------------
// Upper floors: repeatable 5.1 m bays each side of a central corridor.
// ---------------------------------------------------------------------------

const FIRST_BAY = 5.1;

function upperWing(dir: -1 | 1): PartitionSpec[] {
  const inner = dir * BUILDING.wingInnerZ;
  const stairEdge = dir * 100.8;
  const parts: PartitionSpec[] = [];

  // Bays are laid out from the inner (hall) end outward so they line up with
  // the room schedule in FIRST_ROOMS. The last partial bay abuts the stair core.
  const start = inner;
  const end = stairEdge;
  const bays = Math.floor(Math.abs(end - start) / FIRST_BAY);

  // Corridor walls with one door per bay on each side.
  for (const at of [-CORRIDOR_HALF, CORRIDOR_HALF]) {
    const doors: DoorOpening[] = [];
    for (let i = 0; i < bays; i++) {
      doors.push({ at: start + dir * (i + 0.5) * FIRST_BAY, width: 0.95, height: 2.2 });
    }
    // Stop the corridor wall 0.4 m short of the stair head so the landing edge
    // and the doorway jamb have real clearance for a walking body.
    const wallEnd = end - dir * 0.4;
    parts.push(wall(`u-${dir}-corr-${at}`, "z", at, Math.min(start, wallEnd), Math.max(start, wallEnd), doors, "plaster", CANFRANC_LEVELS.first, FIRST_CLEAR_HEIGHT));
  }

  // Transverse room partitions, split around the corridor.
  for (let i = 0; i <= bays; i++) {
    const z = start + dir * i * FIRST_BAY;
    for (const [x0, x1] of [
      [-W, -CORRIDOR_HALF],
      [CORRIDOR_HALF, W],
    ]) {
      parts.push(
        wall(`u-${dir}-trans-${i}-${x0}`, "x", z, x0, x1, [], "plaster", CANFRANC_LEVELS.first, FIRST_CLEAR_HEIGHT),
      );
    }
  }

  // Terminal end rooms beyond the stair tower (reached by the east gallery).
  const terminalStart = dir * 109.2;
  const terminalEnd = dir * BUILDING.terminalOuterZ;
  const tz0 = Math.min(terminalStart, terminalEnd);
  const tz1 = Math.max(terminalStart, terminalEnd);
  parts.push(
    wall(`u-${dir}-terminal-x`, "z", 2.9, tz0, tz1, [{ at: dir * 115, width: 0.95, height: 2.2 }], "plaster", CANFRANC_LEVELS.first, FIRST_CLEAR_HEIGHT),
    wall(`u-${dir}-terminal-z`, "x", dir * 115, -W, 2.9, [], "plaster", CANFRANC_LEVELS.first, FIRST_CLEAR_HEIGHT),
    wall(`u-${dir}-terminal-end`, "x", dir * 118.4, -W, W, [{ at: 4.0, width: 0.95, height: 2.2 }], "plaster", CANFRANC_LEVELS.first, FIRST_CLEAR_HEIGHT),
    // Gallery balustrade alongside the open stair well, stopping at the entry
    // so the stair head opens onto the gallery.
    wall(`u-${dir}-gallery-rail`, "z", 2.72, Math.min(dir * 103, dir * 109.2), Math.max(dir * 103, dir * 109.2), [], "oak", CANFRANC_LEVELS.first, 1.1),
  );
  return parts;
}

export const UPPER_PARTITIONS: PartitionSpec[] = [...upperWing(-1), ...upperWing(1)];

// ---------------------------------------------------------------------------
// Room schedule used by coverage tests and the report.
// ---------------------------------------------------------------------------

export const GROUND_ROOMS: RoomZone[] = [
  { id: "hall", name: "Great central vestibule", level: "ground", x0: -5.45, x1: 5.45, z0: -15.6, z1: 15.6, centre: [0, 0], accessible: true },
  { id: "n-records", name: "Archival records room", level: "ground", x0: -5.45, x1: 5.45, z0: -27.4, z1: -16.2, centre: [0, -24], accessible: true },
  { id: "n-police-w", name: "Railway police / border administration (west)", level: "ground", x0: -5.45, x1: -1.15, z0: -35, z1: -27.44, centre: [-3.2, -31.2], accessible: true },
  { id: "n-police-e", name: "Railway police / border administration (east)", level: "ground", x0: 1.15, x1: 5.45, z0: -35, z1: -27.44, centre: [3.2, -31.2], accessible: true },
  { id: "n-customs", name: "French customs hall", level: "ground", x0: -5.45, x1: 5.45, z0: -50, z1: -35, centre: [0, -42.5], accessible: true },
  { id: "n-baggage", name: "Baggage inspection and handling", level: "ground", x0: -5.45, x1: 5.45, z0: -70, z1: -50, centre: [0, -60], accessible: true },
  { id: "n-waiting-1", name: "First-class waiting room", level: "ground", x0: -5.45, x1: 5.45, z0: -82, z1: -70, centre: [0, -74.5], accessible: true },
  { id: "n-waiting-2", name: "Second-class waiting room", level: "ground", x0: -5.45, x1: 5.45, z0: -95, z1: -82, centre: [0, -90], accessible: true },
  { id: "n-telegraph", name: "Telegraph and postal office", level: "ground", x0: 1.15, x1: 5.45, z0: -106, z1: -95, centre: [3.3, -100], accessible: true },
  { id: "n-admin", name: "Railway administration offices", level: "ground", x0: -5.45, x1: 5.45, z0: -118, z1: -95, centre: [-3.2, -112], accessible: true },
  { id: "s-reception", name: "Hotel Internacional reception", level: "ground", x0: -5.45, x1: 5.45, z0: 16.2, z1: 36, centre: [-3.2, 26], accessible: true },
  { id: "s-wc", name: "Passenger lavatories", level: "ground", x0: 2.6, x1: 5.45, z0: 30, z1: 35.6, centre: [4.0, 33], accessible: true },
  { id: "s-dining", name: "Hotel dining room", level: "ground", x0: -5.45, x1: 5.45, z0: 36, z1: 76, centre: [0, 57.5], accessible: true },
  { id: "s-kitchen", name: "Hotel kitchen and service pantry", level: "ground", x0: -5.45, x1: 5.45, z0: 76, z1: 96, centre: [0, 85], accessible: true },
  { id: "s-terminal", name: "Station master's office", level: "ground", x0: -5.45, x1: 2.7, z0: 112, z1: 120.2, centre: [-1.5, 116], accessible: true },
  { id: "vestibule-stair", name: "Monumental vestibule stair to the north underpass", level: "underpass", x0: 2.55, x1: 5.15, z0: -12.2, z1: -6.8, centre: [3.85, -9.5], accessible: true, note: "2.6 m compact north-south marble stair, 24 risers, direct tunnel landing" },
  { id: "west-underpass", name: "Western pedestrian underpass", level: "underpass", x0: -22.5, x1: 16.5, z0: -15.7, z1: -12.1, centre: [-5, -13.9], accessible: true },
  { id: "north-underpass", name: "Northern pedestrian underpass", level: "underpass", x0: 10.5, x1: 15.4, z0: -69.6, z1: -66.4, centre: [13, -68], accessible: true },
];

export const FIRST_ROOMS: RoomZone[] = ([-1, 1] as const).flatMap((dir) => {
  const wing = dir < 0 ? "north" : "south";
  const zones: RoomZone[] = [];
  const start = dir * BUILDING.wingInnerZ;
  const end = dir * 100.8;
  const n = Math.floor(Math.abs(end - start) / FIRST_BAY);
  for (let i = 0; i < n; i++) {
    const za = start + dir * i * FIRST_BAY;
    const zb = start + dir * (i + 1) * FIRST_BAY;
    const z0 = Math.min(za, zb);
    const z1 = Math.max(za, zb);
    const mid = (z0 + z1) / 2;
    zones.push({
      id: `${wing}-f1-w-${i}`,
      name: dir < 0 ? `Railway office ${i + 1}` : `Hotel room ${101 + i}`,
      level: "first",
      x0: -5.45,
      x1: -1.15,
      z0,
      z1,
      centre: [-3.3, mid],
      accessible: true,
    });
    zones.push({
      id: `${wing}-f1-e-${i}`,
      name: dir < 0 ? `Drafting office ${i + 1}` : `Hotel room ${201 + i}`,
      level: "first",
      x0: 1.15,
      x1: 5.45,
      z0,
      z1,
      centre: [3.3, mid],
      accessible: true,
    });
  }
  zones.push({
    id: `${wing}-f1-terminal`,
    name: dir < 0 ? "North terminal staff accommodation" : "South terminal staff accommodation",
    level: "first",
    x0: -5.45,
    x1: 2.9,
    z0: Math.min(dir * 109.2, dir * 118.4),
    z1: Math.max(dir * 109.2, dir * 118.4),
    centre: [-1.3, dir * 114],
    accessible: true,
  });
  return zones;
});

export const ATTIC_ROOMS: RoomZone[] = [
  { id: "n-attic", name: "North mansard attic and service stores", level: "attic", x0: -5.45, x1: 5.45, z0: -118, z1: -16, centre: [0, -60], accessible: true },
  { id: "s-attic", name: "South mansard attic and staff quarters", level: "attic", x0: -5.45, x1: 5.45, z0: 16, z1: 118, centre: [0, 60], accessible: true },
];

// ---------------------------------------------------------------------------
// Derived solids
// ---------------------------------------------------------------------------

/** Solid wall segments between door openings. */
export function partitionSolids(p: PartitionSpec): SolidSegment[] {
  const solids: SolidSegment[] = [];
  const doors = [...p.doors].sort((a, b) => a.at - b.at);
  let cursor = p.start;
  const push = (a: number, b: number) => {
    if (b - a < 0.02) return;
    const centre = (a + b) / 2;
    const length = b - a;
    solids.push(
      p.axis === "z"
        ? { x: p.at, z: centre, sx: p.thickness, sz: length, y: p.base, h: p.height }
        : { x: centre, z: p.at, sx: length, sz: p.thickness, y: p.base, h: p.height },
    );
  };
  for (const d of doors) {
    const d0 = Math.max(p.start, d.at - d.width / 2);
    const d1 = Math.min(p.end, d.at + d.width / 2);
    if (d0 > cursor) push(cursor, d0);
    cursor = Math.max(cursor, d1);
  }
  if (cursor < p.end) push(cursor, p.end);
  return solids;
}

/** Lintel above each door, from the door head up to the wall top. */
export function partitionLintels(p: PartitionSpec): SolidSegment[] {
  const out: SolidSegment[] = [];
  for (const d of p.doors) {
    const h = p.height - d.height;
    if (h <= 0.02) continue;
    out.push(
      p.axis === "z"
        ? { x: p.at, z: d.at, sx: p.thickness, sz: d.width, y: p.base + d.height, h }
        : { x: d.at, z: p.at, sx: d.width, sz: p.thickness, y: p.base + d.height, h },
    );
  }
  return out;
}

// ---------------------------------------------------------------------------
// Floor height solver
// ---------------------------------------------------------------------------

export interface Surface {
  y: number;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  kind: "ground" | "first" | "attic" | "underpass" | "stair" | "platform" | "track" | "landing";
}

const inside = (s: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number) =>
  x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1;

/** Elevation of a stair flight at a point, or null if outside it. */
export function stairElevation(f: StairFlight, x: number, z: number): number | null {
  if (x < f.x0 || x > f.x1) return null;
  const z0 = Math.min(f.z0, f.z1);
  const z1 = Math.max(f.z0, f.z1);
  if (z < z0 || z > z1) return null;
  const span = f.z1 - f.z0;
  const t = span === 0 ? 0 : Math.max(0, Math.min(1, (z - f.z0) / span));
  return f.y0 + t * (f.y1 - f.y0);
}

function slabOpenings(): { x0: number; x1: number; z0: number; z1: number }[] {
  return STAIR_CORES.map((c) => {
    const fp = stairCoreFootprint(c.core);
    return { x0: fp.x0, x1: fp.x1, z0: fp.z0, z1: fp.z1 };
  });
}

/** True when (x,z) lies on a first-floor / attic slab rather than its stair void. */
function onUpperSlab(x: number, z: number, dir: -1 | 1): boolean {
  if (Math.abs(x) > 5.45) return false;
  const inner = dir * BUILDING.wingInnerZ;
  const outer = dir * BUILDING.terminalOuterZ;
  const z0 = Math.min(inner, outer);
  const z1 = Math.max(inner, outer);
  if (z < z0 || z > z1) return false;
  for (const hole of slabOpenings()) {
    if (x >= hole.x0 && x <= hole.x1 && z >= hole.z0 && z <= hole.z1) return false;
  }
  return true;
}

/** Walkable elevations at a point. Ordered low to high. */
export function canfrancSurfaces(x: number, z: number): Surface[] {
  const surfaces: Surface[] = [];
  const push = (y: number, x0: number, x1: number, z0: number, z1: number, kind: Surface["kind"]) => {
    // Only surfaces the point actually lies on. Without this filter every
    // landing in the world would be a candidate at every coordinate.
    if (x < x0 || x > x1 || z < z0 || z > z1) return;
    surfaces.push({ y, x0, x1, z0, z1, kind });
  };

  // Open stair wells cut through the ground surface. Without these holes the
  // ground plane would win the nearest-surface test and the player would
  // never descend.
  const vs = VESTIBULE_STAIR;
  const nuEntry = NORTH_UNDERPASS_ENTRY;
  // The hall slab is cut over the whole well, including the bottom landing.
  const inVestibuleStair =
    x >= vs.x0 && x <= vs.x1 && z >= vs.z0 && z <= vs.z1;
  const inNorthEntry = x >= nuEntry.x0 && x <= nuEntry.x1 && z >= nuEntry.z0 && z <= nuEntry.z1;
  const inUnderpassWell =
    x >= NORTH_UNDERPASS.xMin && x <= NORTH_UNDERPASS.xMax && z >= NORTH_UNDERPASS.z0 && z <= NORTH_UNDERPASS.z1;
  const esPlan = MAIN_UNDERPASS.eastStair;
  const eastStairWell =
    x >= esPlan.x0 && x <= esPlan.x1 && z >= esPlan.zBottom && z <= esPlan.zTop;

  // Ground / forecourt / platform / track bed.
  const inBuilding = x > -6.25 && x <= 6.25 && Math.abs(z) <= 120.5;
  if (x <= -6.25) push(0.0, -1e3, -6.25, -1e3, 1e3, "ground");
  else if (inBuilding) {
    if (!inVestibuleStair && !inNorthEntry && !inUnderpassWell) push(0.0, -6.25, 6.25, -120.5, 120.5, "ground");
  } else if (x > 6.25 && x <= 13.5) {
    if (!inUnderpassWell && !eastStairWell) push(0.3, 6.25, 13.5, -1e3, 1e3, "platform");
  } else if (x > 13.5) {
    if (!inUnderpassWell) push(-0.15, 13.5, 1e3, -1e3, 1e3, "track");
  }
  // Covered forecourt promenade sits at the forecourt grade.
  push(0.0, -13.5, -6.25, -120.5, 120.5, "ground");

  // Upper floors.
  for (const dir of [-1, 1] as const) {
    if (onUpperSlab(x, z, dir)) {
      push(6.0, -5.45, 5.45, Math.min(dir * 16, dir * 120.2), Math.max(dir * 16, dir * 120.2), "first");
      push(11.5, -5.45, 5.45, Math.min(dir * 16, dir * 118.4), Math.max(dir * 16, dir * 118.4), "attic");
    }
  }

  // Stair towers.
  for (const f of STAIR_FLIGHTS) {
    const y = stairElevation(f, x, z);
    if (y !== null) push(y, f.x0, f.x1, Math.min(f.z0, f.z1), Math.max(f.z0, f.z1), "stair");
  }
  for (const l of STAIR_LANDINGS) push(l.y, l.x0, l.x1, l.z0, l.z1, "landing");

  // Vestibule monumental stair: compact north-south flight with a direct
  // landing into the cross-underpass.
  if (x >= vs.x0 && x <= vs.x1 && z >= vs.bottomZ && z <= vs.topZ) {
    const t = (vs.topZ - z) / (vs.topZ - vs.bottomZ);
    push(vs.yTop + t * (vs.yBottom - vs.yTop), vs.x0, vs.x1, vs.bottomZ, vs.topZ, "stair");
  }
  if (z >= vs.z0 && z <= vs.z1) {
    push(vs.landing.y, vs.landing.x0, vs.landing.x1, vs.landing.z0, vs.landing.z1, "landing");
  }

  // Main underpass tunnel.
  const mu = MAIN_UNDERPASS;
  if (x >= mu.xMin && x <= mu.xMax && z >= mu.zNorth + 0.05 && z <= mu.zSouth - 0.05) {
    push(mu.floor, mu.xMin, mu.xMax, mu.zNorth, mu.zSouth, "underpass");
  }
  // Western stair, on the re-registered underpass centre line.
  const ws = mu.westStair;
  const muZc = (mu.zNorth + mu.zSouth) / 2;
  if (x >= ws.xTop && x <= ws.xBottom && Math.abs(z - muZc) <= ws.width / 2) {
    const t = (x - ws.xBottom) / (ws.xTop - ws.xBottom);
    push(ws.yBottom + t * (ws.yTop - ws.yBottom), ws.xTop, ws.xBottom, muZc - ws.width / 2, muZc + ws.width / 2, "stair");
  }
  // Eastern platform stair (rises southwards out of the tunnel).
  if (x >= esPlan.x0 && x <= esPlan.x1 && z >= esPlan.zBottom && z <= esPlan.zTop) {
    const t = (z - esPlan.zBottom) / (esPlan.zTop - esPlan.zBottom);
    push(esPlan.yBottom + t * (esPlan.yTop - esPlan.yBottom), esPlan.x0, esPlan.x1, esPlan.zBottom, esPlan.zTop, "stair");
  }

  // Northern underpass.
  const nu = NORTH_UNDERPASS;
  if (z >= nu.z0 && z <= nu.z1) {
    push(nu.floor, nu.flat.x0, nu.flat.x1, nu.z0, nu.z1, "underpass");
    if (x >= nu.eastStair.xBottom && x <= nu.eastStair.xTop) {
      const t = (x - nu.eastStair.xBottom) / (nu.eastStair.xTop - nu.eastStair.xBottom);
      push(
        nu.eastStair.yBottom + t * (nu.eastStair.yTop - nu.eastStair.yBottom),
        nu.eastStair.xBottom,
        nu.eastStair.xTop,
        nu.z0,
        nu.z1,
        "stair",
      );
    }
  }
  // The west stair and its landing run north of the tunnel mouth, inside the
  // baggage hall, so they must not be clipped to the tunnel's z range.
  push(nu.westLanding.y, nu.westLanding.x0, nu.westLanding.x1, nu.westLanding.z0, nu.westLanding.z1, "landing");
  const nuWest = nu.westStair;
  if (x >= nuWest.x0 && x <= nuWest.x1 && z >= nuWest.zBottom && z <= nuWest.zTop) {
    const t = (nuWest.zTop - z) / (nuWest.zTop - nuWest.zBottom);
    push(nuWest.yTop + t * (nuWest.yBottom - nuWest.yTop), nuWest.x0, nuWest.x1, nuWest.zBottom, nuWest.zTop, "stair");
  }

  return surfaces;
}

/**
 * Resolve the walkable floor elevation at (x,z), given the elevation the
 * player currently stands on. The nearest candidate within one storey wins,
 * which lets ramps, landings and stacked floors coexist without the old
 * tier-gating bug that made every upper floor unreachable from the ground.
 */
export function canfrancFloorHeight(x: number, z: number, currentFloor = 0): number {
  const surfaces = canfrancSurfaces(x, z);
  // Ramps win over the flat floor beneath them, so walking onto a stair foot
  // climbs instead of gliding under the flight at the lower level.
  let ramp: number | null = null;
  let rampDistance = Infinity;
  for (const s of surfaces) {
    if (s.kind !== "stair" && s.kind !== "landing") continue;
    const d = Math.abs(s.y - currentFloor);
    if (d < rampDistance) {
      rampDistance = d;
      ramp = s.y;
    }
  }
  if (ramp !== null && rampDistance <= 0.8) return ramp;

  let best: number | null = null;
  let bestDistance = Infinity;
  for (const s of surfaces) {
    const d = Math.abs(s.y - currentFloor);
    if (d < bestDistance) {
      bestDistance = d;
      best = s.y;
    }
  }
  // A candidate more than a storey away is a different level: hold position
  // (solid geometry, not a teleport down a shaft).
  if (best === null || bestDistance > 1.45) return currentFloor;
  return best;
}

/** Ceiling above a given floor elevation at a point (for headroom checks). */
export function canfrancCeiling(x: number, z: number, floorY: number): number {
  const candidates: number[] = [];
  for (const s of canfrancSurfaces(x, z)) if (s.y > floorY + 0.4) candidates.push(s.y);
  // Structural ceiling of the ground floor.
  if (floorY < 3 && Math.abs(x) <= 5.45 && Math.abs(z) <= 120.5 && !(Math.abs(x) < 5.45 && Math.abs(z) < 15.6)) {
    candidates.push(5.9);
  }
  // The vestibule well is open through the hall slab, so its stair is lit and
  // ventilated by the double-height hall, not by the tunnel soffit.
  const vsOpen = VESTIBULE_STAIR;
  const inVestibuleShaft =
    x >= vsOpen.x0 && x <= vsOpen.x1 && z >= vsOpen.z0 && z <= vsOpen.z1;
  if (!inVestibuleShaft && floorY < -2) candidates.push(MAIN_UNDERPASS.ceiling);
  if (floorY >= 6 && floorY < 9) candidates.push(11.34);
  const above = candidates.filter((y) => y > floorY + 0.4).sort((a, b) => a - b);
  return above.length ? above[0] : floorY + 99;
}
