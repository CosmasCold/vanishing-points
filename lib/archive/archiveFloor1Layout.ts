export const ARCHIVE_FLOOR1_ORIGIN = {
  x: 21.64,
  z: 19.2,
  elevation: -8,
} as const;

export const ARCHIVE_FLOOR1_LOCAL_BOUNDS = {
  minX: -11,
  maxX: 11,
  minZ: -19.2,
  maxZ: 0,
} as const;

export const ARCHIVE_FLOOR1_WORLD_BOUNDS = {
  minX: ARCHIVE_FLOOR1_ORIGIN.x + ARCHIVE_FLOOR1_LOCAL_BOUNDS.minX,
  maxX: ARCHIVE_FLOOR1_ORIGIN.x + ARCHIVE_FLOOR1_LOCAL_BOUNDS.maxX,
  minZ: ARCHIVE_FLOOR1_ORIGIN.z + ARCHIVE_FLOOR1_LOCAL_BOUNDS.minZ,
  maxZ: ARCHIVE_FLOOR1_ORIGIN.z + ARCHIVE_FLOOR1_LOCAL_BOUNDS.maxZ,
} as const;

export const ARCHIVE_FLOOR1_DOORS = {
  stair: "FLOOR 1 ENTRANCE",
  vestibule: "FLOOR 1 VESTIBULE",
  boardroom: "FLOOR 1 BOARDROOM",
  director: "FLOOR 1 DIRECTOR OFFICE",
  secretariat: "FLOOR 1 SECRETARIAT",
  personnel: "FLOOR 1 PERSONNEL RECORDS",
  correspondence: "FLOOR 1 CORRESPONDENCE",
  administration: "FLOOR 1 ADMINISTRATION",
  security: "FLOOR 1 SECURITY OFFICE",
  examination: "FLOOR 1 DOCUMENT EXAMINATION",
  restrictedRepository: "FLOOR 1 RESTRICTED REPOSITORY",
  exterior: "FLOOR 1 MAIN ENTRANCE",
} as const;

export interface ArchiveFloor1Room {
  id: string;
  label: string;
  localBounds: readonly [minX: number, minZ: number, maxX: number, maxZ: number];
  worldBounds: readonly [minX: number, minZ: number, maxX: number, maxZ: number];
  restricted?: boolean;
}

function room(
  id: string,
  label: string,
  localBounds: ArchiveFloor1Room["localBounds"],
  restricted = false,
): ArchiveFloor1Room {
  const [minX, minZ, maxX, maxZ] = localBounds;
  return {
    id,
    label,
    localBounds,
    worldBounds: [
      ARCHIVE_FLOOR1_ORIGIN.x + minX,
      ARCHIVE_FLOOR1_ORIGIN.z + minZ,
      ARCHIVE_FLOOR1_ORIGIN.x + maxX,
      ARCHIVE_FLOOR1_ORIGIN.z + maxZ,
    ],
    restricted,
  };
}

export const ARCHIVE_FLOOR1_ROOMS: readonly ArchiveFloor1Room[] = [
  room("floor1-entrance-vestibule", "Entrance Vestibule", [-11, -19.2, 11, -15.8]),
  room("floor1-reception-hall", "Reception Hall", [-3.8, -15.8, 3.8, -7.6]),
  room("floor1-boardroom", "Boardroom", [-11, -15.8, -3.8, -7.6]),
  room("floor1-director-office", "Director's Office", [3.8, -15.8, 11, -7.6]),
  room("floor1-admin-corridor", "Administrative Corridor", [-3, -7.6, 3, 0]),
  room("floor1-secretariat", "Secretariat", [-6.8, -7.6, -3, -3.8]),
  room("floor1-personnel-records", "Personnel Records Office", [-6.8, -3.8, -3, 0]),
  room("floor1-correspondence", "Institutional Correspondence", [-11, -7.6, -6.8, -3.8]),
  room("floor1-administration", "Administrative Workroom", [-11, -3.8, -6.8, 0]),
  room("floor1-security-office", "Security Office", [3, -7.6, 7, 0]),
  room("floor1-document-examination", "Restricted Document Examination", [7, -7.6, 11, -3.8]),
  room("floor1-restricted-repository", "Restricted Records Repository", [7, -3.8, 11, 0], true),
  room("floor1-exterior-portal", "Main Entrance — Locked", [-1.6, -20.1, 1.6, -19.2], true),
];

export interface ArchiveFloor1Door {
  id: string;
  key: string;
  label: string;
  localCenter: readonly [x: number, z: number];
  axis: "x" | "z";
  width: number;
  from: string;
  to: string;
  locked?: boolean;
}

export const ARCHIVE_FLOOR1_DOORS_LIST: readonly ArchiveFloor1Door[] = [
  {
    id: "restricted-records-door",
    key: ARCHIVE_FLOOR1_DOORS.stair,
    label: "Floor 1 — Restricted Records & Administration",
    localCenter: [0, 0],
    axis: "x",
    width: 1.26,
    from: "stair-landing-floor-1",
    to: "floor1-entrance-vestibule",
  },
  {
    id: "floor1-door:vestibule",
    key: ARCHIVE_FLOOR1_DOORS.vestibule,
    label: "Reception Hall",
    localCenter: [0, -15.8],
    axis: "x",
    width: 2.4,
    from: "floor1-entrance-vestibule",
    to: "floor1-reception-hall",
  },
  {
    id: "floor1-door:boardroom",
    key: ARCHIVE_FLOOR1_DOORS.boardroom,
    label: "Boardroom",
    localCenter: [-3.8, -11.2],
    axis: "z",
    width: 1.35,
    from: "floor1-reception-hall",
    to: "floor1-boardroom",
  },
  {
    id: "floor1-door:director",
    key: ARCHIVE_FLOOR1_DOORS.director,
    label: "Director's Office",
    localCenter: [3.8, -11.2],
    axis: "z",
    width: 1.35,
    from: "floor1-reception-hall",
    to: "floor1-director-office",
  },
  {
    id: "floor1-door:secretariat",
    key: ARCHIVE_FLOOR1_DOORS.secretariat,
    label: "Secretariat",
    localCenter: [-3, -5.7],
    axis: "z",
    width: 1.2,
    from: "floor1-admin-corridor",
    to: "floor1-secretariat",
  },
  {
    id: "floor1-door:personnel",
    key: ARCHIVE_FLOOR1_DOORS.personnel,
    label: "Personnel Records Office",
    localCenter: [-3, -1.9],
    axis: "z",
    width: 1.2,
    from: "floor1-admin-corridor",
    to: "floor1-personnel-records",
  },
  {
    id: "floor1-door:correspondence",
    key: ARCHIVE_FLOOR1_DOORS.correspondence,
    label: "Institutional Correspondence",
    localCenter: [-6.8, -5.7],
    axis: "z",
    width: 1.2,
    from: "floor1-secretariat",
    to: "floor1-correspondence",
  },
  {
    id: "floor1-door:administration",
    key: ARCHIVE_FLOOR1_DOORS.administration,
    label: "Administrative Workroom",
    localCenter: [-6.8, -1.9],
    axis: "z",
    width: 1.2,
    from: "floor1-personnel-records",
    to: "floor1-administration",
  },
  {
    id: "floor1-door:security",
    key: ARCHIVE_FLOOR1_DOORS.security,
    label: "Security Office",
    localCenter: [3, -3.8],
    axis: "z",
    width: 1.2,
    from: "floor1-admin-corridor",
    to: "floor1-security-office",
  },
  {
    id: "floor1-door:examination",
    key: ARCHIVE_FLOOR1_DOORS.examination,
    label: "Restricted Document Examination",
    localCenter: [7, -5.7],
    axis: "z",
    width: 1.2,
    from: "floor1-security-office",
    to: "floor1-document-examination",
  },
  {
    id: "floor1-door:restricted-repository",
    key: ARCHIVE_FLOOR1_DOORS.restrictedRepository,
    label: "Restricted Records Repository",
    localCenter: [9, -3.8],
    axis: "x",
    width: 1.35,
    from: "floor1-document-examination",
    to: "floor1-restricted-repository",
    locked: true,
  },
  {
    id: "floor1-exterior-door",
    key: ARCHIVE_FLOOR1_DOORS.exterior,
    label: "Main Entrance — Locked",
    localCenter: [0, -19.2],
    axis: "x",
    width: 3.2,
    from: "floor1-entrance-vestibule",
    to: "floor1-exterior-portal",
    locked: true,
  },
];

interface Point2 {
  x: number;
  z: number;
}

interface WallSegment {
  axis: "x" | "z";
  line: number;
  min: number;
  max: number;
  doorways?: readonly { center: number; width: number; key: string; locked?: boolean }[];
}

interface Obstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const PLAYER_RADIUS = 0.28;
const FLOOR1_STAIR_DOOR_WIDTH =
  ARCHIVE_FLOOR1_DOORS_LIST.find((door) => door.key === ARCHIVE_FLOOR1_DOORS.stair)?.width ?? 0;
const FLOOR1_WALLS: readonly WallSegment[] = [
  { axis: "z", line: -19.2, min: -11, max: 11, doorways: [{ center: 0, width: 3.2, key: ARCHIVE_FLOOR1_DOORS.exterior, locked: true }] },
  { axis: "z", line: 0, min: -11, max: 11, doorways: [{ center: 0, width: 1.26, key: ARCHIVE_FLOOR1_DOORS.stair }] },
  { axis: "z", line: -15.8, min: -11, max: 11, doorways: [{ center: 0, width: 2.4, key: ARCHIVE_FLOOR1_DOORS.vestibule }] },
  { axis: "z", line: -7.6, min: -11, max: -3 },
  { axis: "z", line: -7.6, min: 3, max: 11 },
  { axis: "x", line: -3.8, min: -15.8, max: -7.6, doorways: [{ center: -11.2, width: 1.35, key: ARCHIVE_FLOOR1_DOORS.boardroom }] },
  { axis: "x", line: 3.8, min: -15.8, max: -7.6, doorways: [{ center: -11.2, width: 1.35, key: ARCHIVE_FLOOR1_DOORS.director }] },
  { axis: "x", line: -3, min: -7.6, max: 0, doorways: [
    { center: -5.7, width: 1.2, key: ARCHIVE_FLOOR1_DOORS.secretariat },
    { center: -1.9, width: 1.2, key: ARCHIVE_FLOOR1_DOORS.personnel },
  ] },
  { axis: "x", line: -6.8, min: -7.6, max: 0, doorways: [
    { center: -5.7, width: 1.2, key: ARCHIVE_FLOOR1_DOORS.correspondence },
    { center: -1.9, width: 1.2, key: ARCHIVE_FLOOR1_DOORS.administration },
  ] },
  { axis: "z", line: -3.8, min: -11, max: -3 },
  { axis: "x", line: 3, min: -7.6, max: 0, doorways: [{ center: -3.8, width: 1.2, key: ARCHIVE_FLOOR1_DOORS.security }] },
  { axis: "x", line: 7, min: -7.6, max: -3.8, doorways: [{ center: -5.7, width: 1.2, key: ARCHIVE_FLOOR1_DOORS.examination }] },
  { axis: "x", line: 7, min: -3.8, max: 0 },
  { axis: "z", line: -3.8, min: 7, max: 11, doorways: [{ center: 9, width: 1.35, key: ARCHIVE_FLOOR1_DOORS.restrictedRepository, locked: true }] },
];

const FLOOR1_OBSTACLES: readonly Obstacle[] = [
  { minX: -1.45, maxX: 1.45, minZ: -10.65, maxZ: -9.75 },
  { minX: -2.78, maxX: -1.92, minZ: -15.42, maxZ: -14.58 },
  { minX: 1.92, maxX: 2.78, minZ: -15.42, maxZ: -14.58 },
  { minX: -2.78, maxX: -1.92, minZ: -14.02, maxZ: -13.18 },
  { minX: 1.92, maxX: 2.78, minZ: -14.02, maxZ: -13.18 },
  { minX: -9.1, maxX: -8.5, minZ: -17.85, maxZ: -17.15 },
  { minX: 8.5, maxX: 9.1, minZ: -17.85, maxZ: -17.15 },
  { minX: -9.1, maxX: -8.5, minZ: -8.65, maxZ: -7.95 },
  { minX: 8.5, maxX: 9.1, minZ: -8.65, maxZ: -7.95 },
  { minX: -8.95, maxX: -5.25, minZ: -12.35, maxZ: -10.55 },
  { minX: 5.85, maxX: 8.25, minZ: -12.45, maxZ: -11.1 },
  { minX: 9.55, maxX: 10.55, minZ: -14.5, maxZ: -8.8 },
  { minX: -10.35, maxX: -7.35, minZ: -6.85, maxZ: -4.75 },
  { minX: -6.15, maxX: -3.85, minZ: -6.45, maxZ: -5.55 },
  { minX: -6.45, maxX: -4.0, minZ: -2.25, maxZ: -1.1 },
  { minX: -10.55, maxX: -9.55, minZ: -2.9, maxZ: -0.55 },
  { minX: 3.55, maxX: 5.95, minZ: -5.25, maxZ: -3.45 },
  { minX: 3.1, maxX: 4.2, minZ: -1.3, maxZ: -0.4 },
  { minX: -10.65, maxX: -9.65, minZ: -4.95, maxZ: -3.95 },
  { minX: 8.25, maxX: 9.75, minZ: -7.1, maxZ: -6.0 },
  { minX: 7.65, maxX: 10.55, minZ: -2.9, maxZ: -0.55 },
  { minX: -9.15, maxX: -8.25, minZ: -18.8, maxZ: -16.3 },
  { minX: 8.25, maxX: 9.15, minZ: -18.8, maxZ: -16.3 },
];

function toLocal(point: Point2): Point2 {
  return {
    x: point.x - ARCHIVE_FLOOR1_ORIGIN.x,
    z: point.z - ARCHIVE_FLOOR1_ORIGIN.z,
  };
}

function insideBounds(point: Point2, radius = 0): boolean {
  return (
    point.x >= ARCHIVE_FLOOR1_LOCAL_BOUNDS.minX - radius &&
    point.x <= ARCHIVE_FLOOR1_LOCAL_BOUNDS.maxX + radius &&
    point.z >= ARCHIVE_FLOOR1_LOCAL_BOUNDS.minZ - radius &&
    point.z <= ARCHIVE_FLOOR1_LOCAL_BOUNDS.maxZ + radius
  );
}

function crossesLine(from: number, to: number, line: number): boolean {
  return (from - line) * (to - line) <= 0 && Math.abs(from - to) > 0.0001;
}

function resolveWall(
  current: Point2,
  target: Point2,
  wall: WallSegment,
  openDoors: ReadonlySet<string>,
  radius: number,
): Point2 {
  const from = wall.axis === "x" ? current.x : current.z;
  const to = wall.axis === "x" ? target.x : target.z;
  if (!crossesLine(from, to, wall.line)) return target;

  const along = wall.axis === "x" ? target.z : target.x;
  if (along < wall.min - radius || along > wall.max + radius) return target;

  const doorway = wall.doorways?.find(
    (candidate) =>
      Math.abs(along - candidate.center) <= candidate.width / 2 - radius &&
      !candidate.locked &&
      openDoors.has(candidate.key),
  );
  if (doorway) return target;

  const resolved = { ...target };
  if (wall.axis === "x") {
    resolved.x = current.x < wall.line ? wall.line - radius : wall.line + radius;
  } else {
    resolved.z = current.z < wall.line ? wall.line - radius : wall.line + radius;
  }
  return resolved;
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
  for (const obstacle of FLOOR1_OBSTACLES) {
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
      Math.hypot(candidate.x - current.x, candidate.z - current.z) <
      Math.hypot(nearest.x - current.x, nearest.z - current.z)
        ? candidate
        : nearest,
    );
  }
  return result;
}

export function resolveArchiveFloor1Movement({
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
  if (!insideBounds(from, radius) && !insideBounds(to, radius)) return undefined;
  if (
    from.z >= ARCHIVE_FLOOR1_LOCAL_BOUNDS.maxZ - radius &&
    to.z > ARCHIVE_FLOOR1_LOCAL_BOUNDS.maxZ + radius &&
    to.z > from.z &&
    Math.abs(to.x) <= FLOOR1_STAIR_DOOR_WIDTH / 2 - radius &&
    openDoors.has(ARCHIVE_FLOOR1_DOORS.stair)
  ) {
    return undefined;
  }

  const minX = ARCHIVE_FLOOR1_LOCAL_BOUNDS.minX + radius;
  const maxX = ARCHIVE_FLOOR1_LOCAL_BOUNDS.maxX - radius;
  const minZ = ARCHIVE_FLOOR1_LOCAL_BOUNDS.minZ + radius;
  const maxZ = ARCHIVE_FLOOR1_LOCAL_BOUNDS.maxZ;
  let resolved = {
    x: Math.min(maxX, Math.max(minX, to.x)),
    z: Math.min(maxZ + radius, Math.max(minZ, to.z)),
  };

  for (const wall of FLOOR1_WALLS) {
    resolved = resolveWall(from, resolved, wall, openDoors, radius);
  }
  resolved.x = Math.min(maxX, Math.max(minX, resolved.x));
  resolved.z = Math.min(maxZ + radius, Math.max(minZ, resolved.z));
  resolved = resolveObstacles(from, resolved, radius);

  return {
    x: ARCHIVE_FLOOR1_ORIGIN.x + resolved.x,
    z: ARCHIVE_FLOOR1_ORIGIN.z + resolved.z,
  };
}

export function isArchiveFloor1Position(x: number, z: number): boolean {
  const point = toLocal({ x, z });
  return (
    point.x >= ARCHIVE_FLOOR1_LOCAL_BOUNDS.minX &&
    point.x <= ARCHIVE_FLOOR1_LOCAL_BOUNDS.maxX &&
    point.z >= ARCHIVE_FLOOR1_LOCAL_BOUNDS.minZ &&
    point.z <= ARCHIVE_FLOOR1_LOCAL_BOUNDS.maxZ + PLAYER_RADIUS
  );
}
