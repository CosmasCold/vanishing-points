export type ArchiveDepartmentWing = "east" | "west";
export type ArchiveDepartmentSide = "north" | "south";

export type ArchiveDepartmentKind =
  | "carrels"
  | "cartography"
  | "conservation"
  | "reading"
  | "office"
  | "secure-computing"
  | "photographic"
  | "communications"
  | "staff-common"
  | "reference"
  | "equipment";

export interface ArchiveDepartmentRoom {
  id: string;
  surveyId: string;
  doorKey: string;
  label: string;
  department: string;
  kind: ArchiveDepartmentKind;
  side: ArchiveDepartmentSide;
  centerX: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const room = (
  id: string,
  surveyId: string,
  doorKey: string,
  label: string,
  department: string,
  kind: ArchiveDepartmentKind,
  side: ArchiveDepartmentSide,
  centerX: number,
  minX: number,
  maxX: number,
): ArchiveDepartmentRoom => ({
  id,
  surveyId,
  doorKey,
  label,
  department,
  kind,
  side,
  centerX,
  minX,
  maxX,
  minZ: side === "north" ? 1.425 : -8.0,
  maxZ: side === "north" ? 8.0 : -1.425,
});

export const ARCHIVE_DEPARTMENT_ROOMS: Readonly<Record<ArchiveDepartmentWing, readonly ArchiveDepartmentRoom[]>> = {
  east: [
    room("east-reading-carrels", "east-carrel-8a", "CARREL 8-A", "Reading Carrels", "Individual reading", "carrels", "north", 3.5, 1, 6),
    room("east-cartography", "east-cataloguing", "CATALOGUING", "Cartography & Surveying", "Cartography and field survey", "cartography", "north", 8.5, 6, 11),
    room("east-conservation", "east-conservation", "CONSERVATION", "Document Examination", "Document examination and conservation", "conservation", "north", 13.5, 11, 16),
    room("east-communal-reading", "east-carrel-8b", "CARREL 8-B", "Communal Reading Room", "Shared reference reading", "reading", "south", 4.5, 2, 7),
    room("east-research-offices", "east-inspection-2", "INSPECTION 2", "Institutional Research Offices", "Research and case comparison", "office", "south", 9.5, 7, 12),
    room("east-equipment-computing", "east-storage-wing", "STORAGE WING", "Expedition Equipment", "Field equipment and restricted computing", "secure-computing", "south", 14, 12, 16),
  ],
  west: [
    room("west-photographic-archive", "west-carrel-8a", "CARREL 8-A", "Photographic Archive", "Photographic and negative storage", "photographic", "north", 3.5, 1, 6),
    room("west-communications", "west-cataloguing", "CATALOGUING", "Communications Office", "Institutional communications", "communications", "north", 8.5, 6, 11),
    room("west-staff-common", "west-conservation", "CONSERVATION", "Staff Common Room", "Staff facilities", "staff-common", "north", 13.5, 11, 16),
    room("west-research-offices", "west-carrel-8b", "CARREL 8-B", "Research Offices", "Institutional research", "office", "south", 4.5, 2, 7),
    room("west-reference-library", "west-inspection-2", "INSPECTION 2", "Reference Library", "General reference collections", "reference", "south", 9.5, 7, 12),
    room("west-expedition-stores", "west-storage-wing", "STORAGE WING", "Expedition Stores", "Field equipment and consumables", "equipment", "south", 14, 12, 16),
  ],
};

export const ARCHIVE_DEPARTMENT_CORRIDOR_ORIGINS = {
  east: { x: 4.44, z: 10.2 },
  west: { x: -4.44, z: 9.8 },
} as const;

export interface ArchiveDepartmentBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function archiveDepartmentBounds(
  room: ArchiveDepartmentRoom,
  wing: ArchiveDepartmentWing,
): ArchiveDepartmentBounds {
  if (wing === "east") {
    const origin = ARCHIVE_DEPARTMENT_CORRIDOR_ORIGINS.east;
    return {
      minX: origin.x + room.minX,
      maxX: origin.x + room.maxX,
      minZ: origin.z + room.minZ,
      maxZ: origin.z + room.maxZ,
    };
  }
  const origin = ARCHIVE_DEPARTMENT_CORRIDOR_ORIGINS.west;
  return {
    minX: origin.x - room.maxX,
    maxX: origin.x - room.minX,
    minZ: origin.z - room.maxZ,
    maxZ: origin.z - room.minZ,
  };
}

export function archiveDepartmentDoorKey(room: ArchiveDepartmentRoom, wing: ArchiveDepartmentWing): string {
  return wing === "west" ? `west/${room.doorKey}` : room.doorKey;
}

function toEastCoordinates(x: number, z: number, wing: ArchiveDepartmentWing) {
  return wing === "west" ? { x: -x, z: 20 - z } : { x, z };
}

function fromEastCoordinates(x: number, z: number, wing: ArchiveDepartmentWing) {
  return wing === "west" ? { x: -x, z: 20 - z } : { x, z };
}

function contains(bounds: ArchiveDepartmentBounds, x: number, z: number): boolean {
  return x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
}

interface DepartmentObstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function departmentObstacles(room: ArchiveDepartmentRoom): DepartmentObstacle[] {
  const obstacles: DepartmentObstacle[] = [];
  const middleZ = (room.minZ + room.maxZ) / 2;
  const direction = room.side === "north" ? 1 : -1;
  const add = (x: number, depth: number, halfX: number, halfZ: number) => {
    const centerX = 4.44 + room.centerX + x;
    const centerZ = 10.2 + middleZ + depth * direction;
    obstacles.push({
      minX: centerX - halfX,
      maxX: centerX + halfX,
      minZ: centerZ - halfZ,
      maxZ: centerZ + halfZ,
    });
  };
  const shelf = (x: number, depth = 1.8) => add(x, depth, 0.56, 0.34);
  const desk = (x = 0, depth = 0.45) => add(x, depth, 0.72, 0.43);
  const chair = (x = 0, depth = -0.55) => add(x, depth, 0.31, 0.31);
  const table = (x: number, depth: number) => add(x, depth, 0.86, 0.52);

  switch (room.kind) {
    case "carrels":
      shelf(-1.92);
      desk(-0.88, 0.25);
      desk(0.88, 0.25);
      chair(-0.88, -0.7);
      chair(0.88, -0.7);
      break;
    case "cartography":
      shelf(-2);
      table(0.15, 0.35);
      chair(-0.25, -0.75);
      break;
    case "conservation":
      shelf(-1.98);
      desk(0.18, 0.15);
      chair(0.1, -0.75);
      break;
    case "reading":
      shelf(-2.02);
      table(-0.85, -0.1);
      table(0.95, 1.7);
      chair(-1.15, -1);
      chair(0.25, -1);
      chair(1.2, 1);
      break;
    case "office":
      shelf(-1.98, 1.5);
      desk(-0.15, 1);
      chair(-0.15, 0.05);
      break;
    case "photographic":
      shelf(-1.95);
      desk(0.2, 0.55);
      add(1.82, 1.7, 0.48, 0.36);
      break;
    case "communications":
      shelf(-1.95);
      desk(-0.05, 0.6);
      chair(-0.05, -0.35);
      break;
    case "staff-common":
      shelf(-1.95, 1.6);
      table(0.15, 0.3);
      chair(-1.1, -0.6);
      chair(1.2, 1.1);
      break;
    case "reference":
      shelf(-1.9, 1.3);
      shelf(1.9, 1.3);
      table(0, 0.15);
      chair(0, -0.9);
      break;
    case "equipment":
      shelf(-1.95, 1.7);
      add(0.85, 1.75, 0.35, 0.35);
      add(0.95, 2.55, 0.3, 0.3);
      break;
    case "secure-computing":
      break;
  }
  return obstacles;
}

const DEPARTMENT_OBSTACLES = new Map<string, DepartmentObstacle[]>();
for (const wing of ["east", "west"] as const) {
  for (const room of ARCHIVE_DEPARTMENT_ROOMS[wing]) {
    DEPARTMENT_OBSTACLES.set(room.id, departmentObstacles(room));
  }
}

function resolveDepartmentFurniture(
  room: ArchiveDepartmentRoom,
  x: number,
  z: number,
  bounds: ArchiveDepartmentBounds,
  radius: number,
): { x: number; z: number } {
  let resolvedX = x;
  let resolvedZ = z;
  const safeBounds = {
    minX: bounds.minX + radius,
    maxX: bounds.maxX - radius,
    minZ: bounds.minZ + radius,
    maxZ: bounds.maxZ - radius,
  };
  for (const obstacle of DEPARTMENT_OBSTACLES.get(room.id) ?? []) {
    const expanded = {
      minX: obstacle.minX - radius,
      maxX: obstacle.maxX + radius,
      minZ: obstacle.minZ - radius,
      maxZ: obstacle.maxZ + radius,
    };
    if (!contains(expanded, resolvedX, resolvedZ)) continue;
    const candidates = [
      { x: expanded.minX - 0.01, z: resolvedZ },
      { x: expanded.maxX + 0.01, z: resolvedZ },
      { x: resolvedX, z: expanded.minZ - 0.01 },
      { x: resolvedX, z: expanded.maxZ + 0.01 },
    ].map((candidate) => ({
      x: THREEClamp(candidate.x, safeBounds.minX, safeBounds.maxX),
      z: THREEClamp(candidate.z, safeBounds.minZ, safeBounds.maxZ),
    }));
    const validCandidates = candidates.filter(
      (candidate) => !contains(expanded, candidate.x, candidate.z),
    );
    if (validCandidates.length === 0) continue;
    const nearest = validCandidates.reduce((best, candidate) =>
      Math.hypot(candidate.x - resolvedX, candidate.z - resolvedZ) <
      Math.hypot(best.x - resolvedX, best.z - resolvedZ)
        ? candidate
        : best,
    );
    resolvedX = nearest.x;
    resolvedZ = nearest.z;
  }
  return { x: resolvedX, z: resolvedZ };
}

function resolveInnerGlassBarrier(
  room: ArchiveDepartmentRoom,
  x: number,
  z: number,
  bounds: ArchiveDepartmentBounds,
  radius: number,
): { x: number; z: number } {
  if (room.kind !== "secure-computing") return { x, z };

  const barrier = {
    minX: 4.44 + room.centerX - 1.25,
    maxX: 4.44 + room.centerX + 1.25,
    minZ: 10.2 - 7.62,
    maxZ: 10.2 - 3.05,
  };
  const expanded = {
    minX: barrier.minX - radius,
    maxX: barrier.maxX + radius,
    minZ: barrier.minZ - radius,
    maxZ: barrier.maxZ + radius,
  };
  if (!contains(expanded, x, z)) return { x, z };

  const safeBounds = {
    minX: bounds.minX + radius,
    maxX: bounds.maxX - radius,
    minZ: bounds.minZ + radius,
    maxZ: bounds.maxZ - radius,
  };
  const candidates = [
    { x: expanded.minX - 0.01, z: THREEClamp(z, safeBounds.minZ, safeBounds.maxZ) },
    { x: expanded.maxX + 0.01, z: THREEClamp(z, safeBounds.minZ, safeBounds.maxZ) },
    { x: THREEClamp(x, safeBounds.minX, safeBounds.maxX), z: expanded.minZ - 0.01 },
    { x: THREEClamp(x, safeBounds.minX, safeBounds.maxX), z: expanded.maxZ + 0.01 },
  ].filter((candidate) =>
    candidate.x >= safeBounds.minX &&
    candidate.x <= safeBounds.maxX &&
    candidate.z >= safeBounds.minZ &&
    candidate.z <= safeBounds.maxZ &&
    !contains(expanded, candidate.x, candidate.z),
  );
  const safeCandidates = candidates.length > 0
    ? candidates
    : [
        { x: safeBounds.minX, z: safeBounds.maxZ },
        { x: safeBounds.maxX, z: safeBounds.maxZ },
      ];
  return safeCandidates.reduce((nearest, candidate) =>
    Math.hypot(candidate.x - x, candidate.z - z) < Math.hypot(nearest.x - x, nearest.z - z)
      ? candidate
      : nearest,
  );
}

export interface ArchiveDepartmentMovement {
  current: { x: number; z: number };
  next: { x: number; z: number };
  wing: ArchiveDepartmentWing;
  openDoors: ReadonlySet<string>;
  radius?: number;
}

/** Returns a constrained movement result only when the player is using a department room. */
export function resolveArchiveDepartmentMovement({
  current,
  next,
  wing,
  openDoors,
  radius = 0.28,
}: ArchiveDepartmentMovement): { x: number; z: number; roomId: string } | undefined {
  const from = toEastCoordinates(current.x, current.z, wing);
  const to = toEastCoordinates(next.x, next.z, wing);
  const rooms = ARCHIVE_DEPARTMENT_ROOMS[wing];
  const currentRoom = rooms.find((candidate) => contains(archiveDepartmentBounds(candidate, "east"), from.x, from.z));
  const targetRoom = rooms.find((candidate) => contains(archiveDepartmentBounds(candidate, "east"), to.x, to.z));
  const room = currentRoom ?? targetRoom;
  if (!room) return undefined;

  const bounds = archiveDepartmentBounds(room, "east");
  const doorOpen = openDoors.has(archiveDepartmentDoorKey(room, wing));
  if (!currentRoom && (!doorOpen || Math.abs(from.x - (4.44 + room.centerX)) > 0.63 - radius)) return undefined;

  const minX = bounds.minX + radius;
  const maxX = bounds.maxX - radius;
  const doorwayX = 4.44 + room.centerX;
  const doorwayClearance = 0.63 - radius;
  const canPassDoor = doorOpen && Math.abs(to.x - doorwayX) <= doorwayClearance;
  const minZ = room.side === "north" && canPassDoor ? 8.95 : bounds.minZ + radius;
  const maxZ = room.side === "south" && canPassDoor ? 11.45 : bounds.maxZ - radius;
  const x = THREEClamp(to.x, minX, maxX);
  let z = THREEClamp(to.z, minZ, maxZ);

  if (room.side === "north" && to.z < bounds.minZ + radius && !canPassDoor) {
    z = bounds.minZ + radius;
  }
  if (room.side === "south" && to.z > bounds.maxZ - radius && !canPassDoor) {
    z = bounds.maxZ - radius;
  }

  const outsideGlass = resolveInnerGlassBarrier(room, x, z, bounds, radius);
  const safe = resolveDepartmentFurniture(room, outsideGlass.x, outsideGlass.z, bounds, radius);
  const result = fromEastCoordinates(safe.x, safe.z, wing);
  return { ...result, roomId: room.id };
}

function THREEClamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
