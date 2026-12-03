export const ARCHIVE_FLOOR2_ORIGIN = {
  x: 21.64,
  z: 19.2,
  elevation: -4,
} as const;

export const ARCHIVE_FLOOR2_LOCAL_BOUNDS = {
  minX: -11,
  maxX: 11,
  minZ: -19.2,
  maxZ: 0,
} as const;

export const ARCHIVE_FLOOR2_WORLD_BOUNDS = {
  minX: ARCHIVE_FLOOR2_ORIGIN.x + ARCHIVE_FLOOR2_LOCAL_BOUNDS.minX,
  maxX: ARCHIVE_FLOOR2_ORIGIN.x + ARCHIVE_FLOOR2_LOCAL_BOUNDS.maxX,
  minZ: ARCHIVE_FLOOR2_ORIGIN.z + ARCHIVE_FLOOR2_LOCAL_BOUNDS.minZ,
  maxZ: ARCHIVE_FLOOR2_ORIGIN.z + ARCHIVE_FLOOR2_LOCAL_BOUNDS.maxZ,
} as const;

/** Rear corridor wall. The research office and preservation store are a
 * deeper wing than the original four-metre strip: both are working rooms with
 * furniture, racking and environmental plant, not cupboards. */
export const ARCHIVE_FLOOR2_REAR_WALL_Z = -6.4;

/** The vestibule is the passage around the stair entrance; the collections
 * rooms take the rest of the rear wing. */
export const ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH = 2.2;

/** Side doors from the vestibule into the research office and the
 * preservation store. */
export const ARCHIVE_FLOOR2_REAR_DOOR_Z = -3.2;

export const ARCHIVE_FLOOR2_DOORS = {
  entrance: "FLOOR 2 ENTRANCE",
  repository: "FLOOR 2 REPOSITORY",
  conservation: "FLOOR 2 CONSERVATION",
  photographic: "FLOOR 2 PHOTOGRAPHIC ARCHIVE",
  microfilm: "FLOOR 2 MICROFILM",
  intake: "FLOOR 2 DOCUMENT INTAKE",
  research: "FLOOR 2 RESEARCH OFFICE",
  preservation: "FLOOR 2 PRESERVATION STORAGE",
} as const;

export interface ArchiveFloor2Room {
  id: string;
  label: string;
  localBounds: readonly [minX: number, minZ: number, maxX: number, maxZ: number];
  worldBounds: readonly [minX: number, minZ: number, maxX: number, maxZ: number];
}

function room(
  id: string,
  label: string,
  localBounds: ArchiveFloor2Room["localBounds"],
): ArchiveFloor2Room {
  const [minX, minZ, maxX, maxZ] = localBounds;
  return {
    id,
    label,
    localBounds,
    worldBounds: [
      ARCHIVE_FLOOR2_ORIGIN.x + minX,
      ARCHIVE_FLOOR2_ORIGIN.z + minZ,
      ARCHIVE_FLOOR2_ORIGIN.x + maxX,
      ARCHIVE_FLOOR2_ORIGIN.z + maxZ,
    ],
  };
}

export const ARCHIVE_FLOOR2_ROOMS: readonly ArchiveFloor2Room[] = [
  room("floor2-repository", "General Archive Repository", [-11, -13.2, 11, ARCHIVE_FLOOR2_REAR_WALL_Z]),
  room("floor2-conservation", "Document Conservation Laboratory", [-11, -18.7, -5.5, -13.2]),
  room("floor2-photographic", "Photographic Archive", [-5.5, -18.7, 0, -13.2]),
  room("floor2-microfilm", "Microfilm Department", [0, -18.7, 5.5, -13.2]),
  room("floor2-intake", "Document Intake & Sorting", [5.5, -18.7, 11, -13.2]),
  room("floor2-research", "Research Office", [-11, ARCHIVE_FLOOR2_REAR_WALL_Z, -ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH, 0]),
  room("floor2-vestibule", "Repository Vestibule", [-ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH, ARCHIVE_FLOOR2_REAR_WALL_Z, ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH, 0]),
  room("floor2-preservation", "Controlled Preservation Store", [ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH, ARCHIVE_FLOOR2_REAR_WALL_Z, 11, 0]),
];

/** Shelving is arranged back to back in pairs. Two paired runs leave the
 * central aisle clear from the repository door to the catalogue desk, and one
 * wide aisle along each side wall, so the whole repository is walkable. */
export const ARCHIVE_FLOOR2_SHELF_PAIRS = [-5.0, 5.0] as const;
export const ARCHIVE_FLOOR2_SHELF_ROWS = [-5.45, -4.55, 4.55, 5.45] as const;
export const ARCHIVE_FLOOR2_SHELF_SEGMENTS = [-7.9, -9.1, -10.3, -11.5] as const;
export const ARCHIVE_FLOOR2_FRONT_DOORS = [
  { key: ARCHIVE_FLOOR2_DOORS.conservation, centerX: -7.5, roomId: "floor2-conservation" },
  { key: ARCHIVE_FLOOR2_DOORS.photographic, centerX: -2.5, roomId: "floor2-photographic" },
  { key: ARCHIVE_FLOOR2_DOORS.microfilm, centerX: 2.5, roomId: "floor2-microfilm" },
  { key: ARCHIVE_FLOOR2_DOORS.intake, centerX: 7.5, roomId: "floor2-intake" },
] as const;

interface Point2 {
  x: number;
  z: number;
}

interface Obstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const PLAYER_RADIUS = 0.28;
const ENTRANCE_HALF_WIDTH = 0.63;
const REPOSITORY_DOOR_HALF_WIDTH = 0.8;
const FRONT_DOOR_HALF_WIDTH = 0.65;
const REAR_DOOR_HALF_WIDTH = 0.6;

/** Half the depth of a bookcase, measured across the shelving run. */
const SHELF_HALF_DEPTH = 0.42;
/** Half the length of one shelving bay, measured along the run. */
const SHELF_HALF_LENGTH = 0.6;

const SHELF_OBSTACLES: readonly Obstacle[] = ARCHIVE_FLOOR2_SHELF_ROWS.map((x) => ({
  minX: x - SHELF_HALF_DEPTH,
  maxX: x + SHELF_HALF_DEPTH,
  minZ: ARCHIVE_FLOOR2_SHELF_SEGMENTS[ARCHIVE_FLOOR2_SHELF_SEGMENTS.length - 1] - SHELF_HALF_LENGTH,
  maxZ: ARCHIVE_FLOOR2_SHELF_SEGMENTS[0] + SHELF_HALF_LENGTH,
}));

const PRESERVATION_RACK_OBSTACLES: readonly Obstacle[] = [4.2, 8.6].map((x) => ({
  minX: x - 0.45,
  maxX: x + 0.45,
  minZ: -5.35,
  maxZ: -1.25,
}));

const RESEARCH_OBSTACLES: readonly Obstacle[] = [
  // Writing desk, clerical desk, plans cabinet and the shared reading table.
  { minX: -7.85, maxX: -6.95, minZ: -4.6, maxZ: -2.6 },
  { minX: -4.85, maxX: -3.95, minZ: -5.4, maxZ: -3.4 },
  { minX: -10.45, maxX: -9.55, minZ: -4.0, maxZ: -3.0 },
  { minX: -9.85, maxX: -7.95, minZ: -2.06, maxZ: -1.14 },
];

const FLOOR2_OBSTACLES: readonly Obstacle[] = [
  ...SHELF_OBSTACLES,
  // Catalogue desk in the central aisle.
  { minX: -1.05, maxX: 1.05, minZ: -9.0, maxZ: -7.4 },
  ...PRESERVATION_RACK_OBSTACLES,
  ...RESEARCH_OBSTACLES,
  { minX: -9.4, maxX: -6.6, minZ: -17.5, maxZ: -15.7 },
  { minX: -4.5, maxX: -1.2, minZ: -17.55, maxZ: -15.75 },
  { minX: 1.2, maxX: 4.5, minZ: -17.55, maxZ: -15.75 },
  { minX: 6.6, maxX: 9.5, minZ: -17.5, maxZ: -15.7 },
];

function toLocal(point: Point2): Point2 {
  return {
    x: point.x - ARCHIVE_FLOOR2_ORIGIN.x,
    z: point.z - ARCHIVE_FLOOR2_ORIGIN.z,
  };
}

function insideBounds(point: Point2, radius = 0): boolean {
  return (
    point.x >= ARCHIVE_FLOOR2_LOCAL_BOUNDS.minX - radius &&
    point.x <= ARCHIVE_FLOOR2_LOCAL_BOUNDS.maxX + radius &&
    point.z >= ARCHIVE_FLOOR2_LOCAL_BOUNDS.minZ - radius &&
    point.z <= ARCHIVE_FLOOR2_LOCAL_BOUNDS.maxZ + radius
  );
}

function crossesLine(from: number, to: number, line: number): boolean {
  return (from - line) * (to - line) <= 0 && Math.abs(from - to) > 0.0001;
}

function resolveZWall(
  current: Point2,
  target: Point2,
  line: number,
  centerX: number,
  halfWidth: number,
  doorKey: string,
  openDoors: ReadonlySet<string>,
  radius: number,
): Point2 {
  if (!crossesLine(current.z, target.z, line)) return target;
  if (
    openDoors.has(doorKey) &&
    Math.abs(target.x - centerX) <= halfWidth - radius
  ) {
    return target;
  }
  return {
    ...target,
    z: current.z > line ? line + radius : line - radius,
  };
}

function resolveXWall(
  current: Point2,
  target: Point2,
  line: number,
  centerZ: number,
  halfWidth: number,
  doorKey: string,
  openDoors: ReadonlySet<string>,
  radius: number,
): Point2 {
  if (!crossesLine(current.x, target.x, line)) return target;
  if (
    openDoors.has(doorKey) &&
    Math.abs(target.z - centerZ) <= halfWidth - radius
  ) {
    return target;
  }
  return {
    ...target,
    x: current.x < line ? line - radius : line + radius,
  };
}

function containsObstacle(point: Point2, obstacle: Obstacle, radius: number): boolean {
  return (
    point.x > obstacle.minX - radius &&
    point.x < obstacle.maxX + radius &&
    point.z > obstacle.minZ - radius &&
    point.z < obstacle.maxZ + radius
  );
}

function resolveObstacles(current: Point2, target: Point2, radius: number): Point2 {
  let result = target;
  for (const obstacle of FLOOR2_OBSTACLES) {
    if (!containsObstacle(result, obstacle, radius)) continue;
    const expanded = {
      minX: obstacle.minX - radius,
      maxX: obstacle.maxX + radius,
      minZ: obstacle.minZ - radius,
      maxZ: obstacle.maxZ + radius,
    };
    const candidates = [
      { x: expanded.minX, z: result.z },
      { x: expanded.maxX, z: result.z },
      { x: result.x, z: expanded.minZ },
      { x: result.x, z: expanded.maxZ },
    ].filter(
      (candidate) =>
        insideBounds(candidate) &&
        !containsObstacle(candidate, obstacle, 0.001),
    );
    if (candidates.length === 0) {
      result = { ...current };
      continue;
    }
    result = candidates.reduce((nearest, candidate) =>
      Math.hypot(candidate.x - target.x, candidate.z - target.z) <
      Math.hypot(nearest.x - target.x, nearest.z - target.z)
        ? candidate
        : nearest,
    );
  }
  return result;
}

/** Returns constrained movement only while the investigator is on Floor 2. */
export function resolveArchiveFloor2Movement({
  current,
  next,
  openDoors,
  radius = PLAYER_RADIUS,
}: {
  current: Point2;
  next: Point2;
  openDoors: ReadonlySet<string>;
  radius?: number;
}): Point2 | undefined {
  const from = toLocal(current);
  const to = toLocal(next);
  if (!insideBounds(from) && !insideBounds(to)) return undefined;

  const minX = ARCHIVE_FLOOR2_LOCAL_BOUNDS.minX + radius;
  const maxX = ARCHIVE_FLOOR2_LOCAL_BOUNDS.maxX - radius;
  const minZ = ARCHIVE_FLOOR2_LOCAL_BOUNDS.minZ + radius;
  const maxZ = ARCHIVE_FLOOR2_LOCAL_BOUNDS.maxZ;
  let resolved = {
    x: Math.min(maxX, Math.max(minX, to.x)),
    // Allow the entrance wall resolver to see a genuine crossing into the
    // landing; clamping to zero first traps the player behind an open door.
    z: Math.min(maxZ + radius, Math.max(minZ, to.z)),
  };

  resolved = resolveZWall(
    from,
    resolved,
    0,
    0,
    ENTRANCE_HALF_WIDTH,
    ARCHIVE_FLOOR2_DOORS.entrance,
    openDoors,
    radius,
  );
  resolved.z = Math.min(maxZ + radius, resolved.z);

  resolved = resolveZWall(
    from,
    resolved,
    ARCHIVE_FLOOR2_REAR_WALL_Z,
    0,
    REPOSITORY_DOOR_HALF_WIDTH,
    ARCHIVE_FLOOR2_DOORS.repository,
    openDoors,
    radius,
  );
  const frontDoor = ARCHIVE_FLOOR2_FRONT_DOORS.reduce((nearest, candidate) =>
    Math.abs(candidate.centerX - resolved.x) < Math.abs(nearest.centerX - resolved.x)
      ? candidate
      : nearest,
  );
  resolved = resolveZWall(
    from,
    resolved,
    -13.2,
    frontDoor.centerX,
    FRONT_DOOR_HALF_WIDTH,
    frontDoor.key,
    openDoors,
    radius,
  );

  for (const wallX of [-5.5, 0, 5.5]) {
    if (
      crossesLine(from.x, resolved.x, wallX) &&
      resolved.z < -13.2 + radius
    ) {
      resolved.x = from.x < wallX ? wallX - radius : wallX + radius;
    }
  }

  resolved = resolveXWall(
    from,
    resolved,
    -ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH,
    ARCHIVE_FLOOR2_REAR_DOOR_Z,
    REAR_DOOR_HALF_WIDTH,
    ARCHIVE_FLOOR2_DOORS.research,
    openDoors,
    radius,
  );
  resolved = resolveXWall(
    from,
    resolved,
    ARCHIVE_FLOOR2_VESTIBULE_HALF_WIDTH,
    ARCHIVE_FLOOR2_REAR_DOOR_Z,
    REAR_DOOR_HALF_WIDTH,
    ARCHIVE_FLOOR2_DOORS.preservation,
    openDoors,
    radius,
  );

  resolved.x = Math.min(maxX, Math.max(minX, resolved.x));
  resolved.z = Math.min(maxZ + radius, Math.max(minZ, resolved.z));
  resolved = resolveObstacles(from, resolved, radius);

  return {
    x: ARCHIVE_FLOOR2_ORIGIN.x + resolved.x,
    z: ARCHIVE_FLOOR2_ORIGIN.z + resolved.z,
  };
}

export function isArchiveFloor2Position(x: number, z: number): boolean {
  const point = toLocal({ x, z });
  return (
    point.x >= ARCHIVE_FLOOR2_LOCAL_BOUNDS.minX &&
    point.x <= ARCHIVE_FLOOR2_LOCAL_BOUNDS.maxX &&
    point.z >= ARCHIVE_FLOOR2_LOCAL_BOUNDS.minZ &&
    point.z <= ARCHIVE_FLOOR2_LOCAL_BOUNDS.maxZ + PLAYER_RADIUS
  );
}
