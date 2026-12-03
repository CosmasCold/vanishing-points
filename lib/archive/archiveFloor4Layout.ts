export const ARCHIVE_FLOOR4_ORIGIN = {
  x: 21.64,
  z: 19.2,
  elevation: 4,
} as const;

export const ARCHIVE_FLOOR4_LOCAL_BOUNDS = {
  minX: -11,
  maxX: 11,
  minZ: -13.5,
  maxZ: 0,
} as const;

export const ARCHIVE_FLOOR4_WORLD_BOUNDS = {
  minX: ARCHIVE_FLOOR4_ORIGIN.x + ARCHIVE_FLOOR4_LOCAL_BOUNDS.minX,
  maxX: ARCHIVE_FLOOR4_ORIGIN.x + ARCHIVE_FLOOR4_LOCAL_BOUNDS.maxX,
  minZ: ARCHIVE_FLOOR4_ORIGIN.z + ARCHIVE_FLOOR4_LOCAL_BOUNDS.minZ,
  maxZ: ARCHIVE_FLOOR4_ORIGIN.z + ARCHIVE_FLOOR4_LOCAL_BOUNDS.maxZ,
} as const;

export const ARCHIVE_FLOOR4_DOORS = {
  upper: "UPPER ARCHIVE",
  research: "FLOOR 4 RESEARCH",
  workshop: "FLOOR 4 WORKSHOP",
  records: "FLOOR 4 RECORDS",
  eastService: "FLOOR 4 EAST SERVICE",
  westService: "FLOOR 4 WEST SERVICE",
} as const;

const OBSERVATORY_CENTER = { x: 0, z: -5.7 };
const OBSERVATORY_RADIUS = 4.5;
const SERVICE_PARTITION_Z = -10.2;
const PLAYER_RADIUS = 0.28;

interface Point2 {
  x: number;
  z: number;
}

interface Floor4Obstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const FLOOR4_OBSTACLES: readonly Floor4Obstacle[] = [
  { minX: -0.8, maxX: 0.8, minZ: -6.55, maxZ: -4.85 },
  { minX: 5.6, maxX: 8.1, minZ: -6.55, maxZ: -5.2 },
  { minX: -8.35, maxX: -5.85, minZ: -5.65, maxZ: -4.35 },
  { minX: 10.48, maxX: 10.96, minZ: -12.58, maxZ: -11.12 },
  { minX: -1.45, maxX: 1.45, minZ: -12.35, maxZ: -11.1 },
  { minX: 5.9, maxX: 8.6, minZ: -12.4, maxZ: -11.1 },
  { minX: -8.6, maxX: -5.9, minZ: -12.4, maxZ: -11.1 },
];

function toLocal(point: Point2): Point2 {
  return {
    x: point.x - ARCHIVE_FLOOR4_ORIGIN.x,
    z: point.z - ARCHIVE_FLOOR4_ORIGIN.z,
  };
}

function insideBounds(point: Point2, radius = 0): boolean {
  return (
    point.x >= ARCHIVE_FLOOR4_LOCAL_BOUNDS.minX - radius &&
    point.x <= ARCHIVE_FLOOR4_LOCAL_BOUNDS.maxX + radius &&
    point.z >= ARCHIVE_FLOOR4_LOCAL_BOUNDS.minZ - radius &&
    point.z <= ARCHIVE_FLOOR4_LOCAL_BOUNDS.maxZ + radius
  );
}

function angleDistance(a: number, b: number): number {
  const delta = Math.abs(a - b) % (Math.PI * 2);
  return Math.min(delta, Math.PI * 2 - delta);
}

function openingAtObservatoryWall(point: Point2, openDoors: ReadonlySet<string>): boolean {
  const angle = Math.atan2(point.x - OBSERVATORY_CENTER.x, point.z - OBSERVATORY_CENTER.z);
  const halfWidth = 0.18;
  if (angleDistance(angle, 0) <= halfWidth) return true;
  if (angleDistance(angle, Math.PI / 2) <= halfWidth) return openDoors.has(ARCHIVE_FLOOR4_DOORS.research);
  if (angleDistance(angle, -Math.PI / 2) <= halfWidth) return openDoors.has(ARCHIVE_FLOOR4_DOORS.workshop);
  if (angleDistance(angle, Math.PI) <= halfWidth) return openDoors.has(ARCHIVE_FLOOR4_DOORS.records);
  return false;
}

function crossesLine(from: number, to: number, line: number): boolean {
  return (from - line) * (to - line) <= 0 && Math.abs(from - to) > 0.0001;
}

function resolveWallCrossing(
  current: Point2,
  target: Point2,
  openDoors: ReadonlySet<string>,
  radius: number,
): Point2 {
  let x = target.x;
  let z = target.z;

  for (const wallX of [-OBSERVATORY_RADIUS, OBSERVATORY_RADIUS]) {
    if (!crossesLine(current.x, x, wallX)) continue;
    const doorKey = wallX > 0 ? ARCHIVE_FLOOR4_DOORS.research : ARCHIVE_FLOOR4_DOORS.workshop;
    const hasClearance =
      openDoors.has(doorKey) &&
      Math.abs(z - OBSERVATORY_CENTER.z) <= 0.7 - radius;
    if (!hasClearance) x = current.x < wallX ? wallX - radius : wallX + radius;
  }

  if (crossesLine(current.z, z, SERVICE_PARTITION_Z)) {
    const doorKey =
      x > 4.5
        ? ARCHIVE_FLOOR4_DOORS.eastService
        : x < -4.5
          ? ARCHIVE_FLOOR4_DOORS.westService
          : ARCHIVE_FLOOR4_DOORS.records;
    const doorCenterX = doorKey === ARCHIVE_FLOOR4_DOORS.eastService
      ? 8
      : doorKey === ARCHIVE_FLOOR4_DOORS.westService
        ? -8
        : 0;
    const hasClearance =
      openDoors.has(doorKey) &&
      Math.abs(x - doorCenterX) <= 0.7 - radius;
    if (!hasClearance) z = current.z > SERVICE_PARTITION_Z ? SERVICE_PARTITION_Z + radius : SERVICE_PARTITION_Z - radius;
  }

  return { x, z };
}

function resolveObservatoryWall(
  current: Point2,
  target: Point2,
  openDoors: ReadonlySet<string>,
  radius: number,
): Point2 {
  const dx = target.x - OBSERVATORY_CENTER.x;
  const dz = target.z - OBSERVATORY_CENTER.z;
  const nextDistance = Math.hypot(dx, dz);
  if (nextDistance < 0.001) return target;

  const currentDistance = Math.hypot(
    current.x - OBSERVATORY_CENTER.x,
    current.z - OBSERVATORY_CENTER.z,
  );
  const innerLimit = OBSERVATORY_RADIUS - radius;
  const outerLimit = OBSERVATORY_RADIUS + radius;
  const crossesBoundary =
    (currentDistance <= innerLimit && nextDistance > innerLimit) ||
    (currentDistance >= outerLimit && nextDistance < outerLimit);

  if (!crossesBoundary || openingAtObservatoryWall(target, openDoors)) return target;

  const stopRadius = currentDistance <= innerLimit ? innerLimit : outerLimit;
  return {
    x: OBSERVATORY_CENTER.x + (dx / nextDistance) * stopRadius,
    z: OBSERVATORY_CENTER.z + (dz / nextDistance) * stopRadius,
  };
}

function containsObstacle(point: Point2, obstacle: Floor4Obstacle, radius: number): boolean {
  return (
    point.x > obstacle.minX - radius &&
    point.x < obstacle.maxX + radius &&
    point.z > obstacle.minZ - radius &&
    point.z < obstacle.maxZ + radius
  );
}

function resolveObstacles(
  current: Point2,
  target: Point2,
  radius: number,
): Point2 {
  let result = target;
  for (const obstacle of FLOOR4_OBSTACLES) {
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
    ].filter((candidate) =>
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

/** Returns a constrained movement result only while entering or traversing Floor 4. */
export function resolveArchiveFloor4Movement({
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

  const minX = ARCHIVE_FLOOR4_LOCAL_BOUNDS.minX + radius;
  const maxX = ARCHIVE_FLOOR4_LOCAL_BOUNDS.maxX - radius;
  const minZ = ARCHIVE_FLOOR4_LOCAL_BOUNDS.minZ + radius;
  const maxZ = ARCHIVE_FLOOR4_LOCAL_BOUNDS.maxZ - radius;
  const upperBoundary = ARCHIVE_FLOOR4_LOCAL_BOUNDS.maxZ;
  let resolved = {
    x: Math.min(maxX, Math.max(minX, to.x)),
    z: Math.min(upperBoundary + radius, Math.max(minZ, to.z)),
  };

  const upperDoorClear =
    openDoors.has(ARCHIVE_FLOOR4_DOORS.upper) &&
    Math.abs(resolved.x) <= 0.64 - radius;
  if (crossesLine(from.z, resolved.z, upperBoundary) && !upperDoorClear) {
    resolved.z = from.z > upperBoundary ? upperBoundary + radius : upperBoundary - radius;
  }

  resolved = resolveWallCrossing(from, resolved, openDoors, radius);
  resolved = resolveObservatoryWall(from, resolved, openDoors, radius);
  resolved = resolveObstacles(from, resolved, radius);

  resolved.x = Math.min(maxX, Math.max(minX, resolved.x));
  resolved.z = Math.min(upperBoundary + radius, Math.max(minZ, resolved.z));
  if (resolved.z > upperBoundary + radius && !upperDoorClear) resolved.z = upperBoundary;

  return {
    x: ARCHIVE_FLOOR4_ORIGIN.x + resolved.x,
    z: ARCHIVE_FLOOR4_ORIGIN.z + resolved.z,
  };
}

export function isArchiveFloor4Position(x: number, z: number): boolean {
  const point = toLocal({ x, z });
  return (
    point.x >= ARCHIVE_FLOOR4_LOCAL_BOUNDS.minX &&
    point.x <= ARCHIVE_FLOOR4_LOCAL_BOUNDS.maxX &&
    point.z >= ARCHIVE_FLOOR4_LOCAL_BOUNDS.minZ &&
    point.z <= ARCHIVE_FLOOR4_LOCAL_BOUNDS.maxZ + PLAYER_RADIUS
  );
}
