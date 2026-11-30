import {
  SURVEY_BUILDINGS,
  inRing,
  inBuilding,
  PIER,
  type Point,
} from "./hashimaSurvey";
import { rockHeight, gsiHeight, RETAINING_PATCHES } from "./hashimaTopography";
import { LADDER } from "./hashimaLighthousePlan";
import { hasBuildingPlan, PLAN_COLLIDERS } from "./hashimaBuildingPlans";
import {
  INTERIOR_FLOOR_H,
  INTERIOR_STAIRS,
  INTERIOR_WALLS,
  isOnAccessibleInteriorSurface,
  onInteriorStair,
  resolveMultiLevelHeight,
  segmentInPortal,
} from "./hashimaInteriors";

export type { Point };
export const BLOCKS = SURVEY_BUILDINGS;

// Seawall generalized just inside the geographic coastline, excluding offshore
// rocks / breakwaters. Metres are preserved, not normalized to a schematic.
export const PERIMETER: readonly Point[] = [
  [94, 150],
  [96, 110],
  [93, 55],
  [90, 0],
  [86, -80],
  [77, -150],
  [68, -204],
  [59, -223],
  [16, -240],
  [-38, -231],
  [-70, -213],
  [-76, -175],
  [-74, -104],
  [-71, -65],
  [-66, -1],
  [-71, 25],
  [-58, 83],
  [-55, 116],
  [-41, 137],
  [-29, 154],
  [-47, 177],
  [-54, 192],
  [-51, 222],
  [-36, 236],
  [-13, 244],
  [8, 240],
  [34, 193],
  [70, 180],
  [80, 164],
];

export const insideIsland = (x: number, z: number) => inRing(x, z, PERIMETER);

export interface Surface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
  endY?: number;
}

export interface Flight {
  a: Point;
  b: Point;
  y0: number;
  y1: number;
  width: number;
}

// Actual mapped southern residential stair polyline (OSM way 507180731).
// Reconstructed as an authentic 2.1m-wide reinforced concrete stair & terrace
// network with level rest/turnaround landings connecting directly into the upper
// ridge promenade, Hashima Shrine, and Beacon overlook.
export const EAST_FLIGHTS: readonly Flight[] = [
  // Flight 0: Colliery Apron -> Lower Terrace Landing (running seaward east of the central divider wall)
  { a: [25.65, 48.06], b: [18.30, 28.00], y0: 4.0, y1: 17.50, width: 1.90 },
  // Flight 1: Lower Terrace Landing -> Mid-Saddle Terrace Landing (running hillside west of the central divider wall)
  { a: [16.00, 28.00], b: [16.00, 34.00], y0: 17.50, y1: 21.20, width: 1.90 },
  // Flight 2: Mid-Saddle Terrace Landing -> Upper Ridge Arrival Plaza
  {
    a: [14.80, 34.00],
    b: [5.57, 30.63],
    y0: 21.20,
    y1: gsiHeight(0, 30.63),
    width: 2.00,
  },
];

/**
 * Historically surveyed Stairway to Hell (Jigokudan 地獄段, OSM way 507180727).
 * Reconstructed in its documented location between Building 16 (日給社宅) and
 * Building 59 (宮ノ下社宅), traversing the collapsed Building 57 foundation terrace,
 * ascending along the bedrock cliff past Building 56 directly to 端島神社
 * (Hashima Shrine, Building 1) arrival terrace and Torii gate on the summit knoll.
 */
export const JIGOKUDAN_FLIGHTS: readonly Flight[] = [
  // Flight 0: Lower street canyon entrance between B59 and B16 -> Intermediate Landing 1 (Bidamaba Terrace)
  { a: [-48.00, -93.00], b: [-33.56, -96.00], y0: 4.0, y1: 12.0, width: 1.50 },
  // Flight 1: Intermediate Landing 1 -> Intermediate Landing 2 (Cliff Terrace, passing cleanly between B16 & B56)
  { a: [-33.56, -96.00], b: [-21.16, -83.50], y0: 12.0, y1: 20.2, width: 1.36 },
  // Flight 2: Intermediate Landing 2 -> Hashima Shrine Arrival Terrace in front of Torii Gate
  { a: [-21.16, -83.50], b: [-6.00, -75.50], y0: 20.2, y1: 28.4, width: 1.50 },
];

export interface CentralLanding {
  id: string;
  x: number;
  z: number;
  rx: number;
  rz: number;
  y: number;
  /** Optional Y-axis rotation (radians) to align terrace & parapets with diagonal flights */
  ry?: number;
  /** Railings open on arrival/departure edges (in local frame); drawn only on drop-off sides */
  openSides: readonly ("n" | "s" | "e" | "w")[];
}

const FLIGHT0_RY = -Math.atan2(28.00 - 48.06, 18.30 - 25.65);

export const JIGOKUDAN_LANDINGS: readonly CentralLanding[] = [
  {
    id: "jigo-entry-plaza",
    x: -48.00,
    z: -93.00,
    rx: 1.8,
    rz: 1.8,
    y: 4.0,
    openSides: ["n", "s", "e", "w"],
  },
  {
    id: "jigo-mid1",
    x: -33.56,
    z: -96.00,
    rx: 1.6,
    rz: 1.6,
    y: 12.0,
    openSides: ["n", "s", "e", "w"],
  },
  {
    id: "jigo-mid2",
    x: -21.16,
    z: -83.50,
    rx: 1.20,
    rz: 1.20,
    y: 20.2,
    openSides: ["n", "s", "e", "w"],
  },
  {
    id: "jigo-shrine-arrival",
    x: -6.00,
    z: -75.50,
    rx: 2.2,
    rz: 2.2,
    y: 28.4,
    openSides: ["n", "s", "e", "w"],
  },
  {
    id: "jigo-shrine-approach",
    x: -4.80,
    z: -80.50,
    rx: 2.2,
    rz: 3.2,
    y: 28.4,
    openSides: ["n", "s", "e", "w"],
  },
  {
    id: "jigo-shrine-sanctuary",
    x: -4.14,
    z: -84.79,
    rx: 3.6,
    rz: 3.8,
    y: 28.4,
    openSides: ["n", "s", "e", "w"],
  },
];

export const CENTRAL_LANDINGS: readonly CentralLanding[] = [
  {
    id: "east-entry-plaza",
    x: 25.65,
    z: 48.06,
    rx: 2.8,
    rz: 2.8,
    y: 4.0,
    openSides: ["n", "s", "e", "w"],
  },
  {
    id: "east-mid-rest",
    x: 21.975,
    z: 38.03,
    rx: 1.4,
    rz: 1.8,
    y: 10.75,
    ry: FLIGHT0_RY,
    openSides: ["e", "w"],
  },
  {
    id: "east-switchback-lower",
    x: 17.15,
    z: 26.40,
    rx: 2.45,
    rz: 1.60,
    y: 17.50,
    openSides: ["s"],
  },
  {
    id: "east-switchback-mid",
    x: 15.40,
    z: 35.50,
    rx: 2.20,
    rz: 1.50,
    y: 21.20,
    openSides: ["n", "w"],
  },
  {
    id: "east-upper-plaza",
    x: 4.8,
    z: 30.63,
    rx: 2.4,
    rz: 3.2,
    y: gsiHeight(0, 30.63),
    openSides: ["n", "s", "e", "w"],
  },
  ...JIGOKUDAN_LANDINGS,
];

// Mapped northern switchback (OSM 507180729, 五十段). Plan position is
// documented; rises and width are reconstruction estimates near the DEM toe.
export const NORTH_FLIGHTS: readonly Flight[] = [
  { a: [-12.77, -113.09], b: [-21.97, -114.68], y0: 4, y1: 4.4, width: 2.0 },
  { a: [-21.97, -114.68], b: [-6.04, -109.20], y0: 4.4, y1: 12.2, width: 1.8 },
];
export const FLIGHTS: readonly Flight[] = [
  ...EAST_FLIGHTS,
  ...NORTH_FLIGHTS,
  ...JIGOKUDAN_FLIGHTS,
];

// Walkable weathered masonry/rubble scramble shortcuts (rendered in HashimaIndustrialAndLandmarks)
export const RUBBLE_RAMPS: readonly Flight[] = [
  // Shortcut 1: South-West Building 25 hillside rubble scramble (ground y=4 -> B25 NW terrace y=11.0)
  { a: [-24.0, 94.0], b: [-22.0, 82.0], y0: 4.0, y1: 11.0, width: 2.8 },
  // Shortcut 2: East Colliery Filter -> Lower Switchback rubble side-ascent
  { a: [35.0, 4.0], b: [24.5, 14.5], y0: 4.0, y1: 12.6, width: 2.8 },
  { a: [24.5, 14.5], b: [18.3, 24.0], y0: 12.6, y1: 17.5, width: 2.8 },
  // Shortcut 3: Northern Switchback (五十段) upper stone-and-rubble scramble to Hashima Shrine!
  { a: [-6.04, -108.21], b: [-6.2, -94.0], y0: 12.2, y1: 22.0, width: 2.8 },
  { a: [-6.2, -94.0], b: [-5.2, -83.0], y0: 22.0, y1: 28.4, width: 2.8 },
];

// Walkable industrial catwalks and inspection stairs (rendered in HashimaIndustrialAndLandmarks)
export const INDUSTRIAL_CATWALKS: readonly Flight[] = [
  // Thickener West Rim Access Stair (ground y=4.0 -> catwalk rim y=6.42)
  { a: [45.9, 40.6], b: [50.3, 40.6], y0: 4.0, y1: 6.42, width: 1.35 },
  // Thickener Center Rake Catwalk Bridge (rim y=6.42 -> center drive y=6.42)
  { a: [50.3, 40.6], b: [60.7, 40.6], y0: 6.42, y1: 6.42, width: 1.35 },

];

const WALKABLE_FLIGHTS: readonly Flight[] = [
  ...FLIGHTS,
  ...RUBBLE_RAMPS,
  ...INDUSTRIAL_CATWALKS,
];

export function onFlight(x: number, z: number, s: Flight, margin = 0.45) {
  const dx = s.b[0] - s.a[0];
  const dz = s.b[1] - s.a[1];
  const length = Math.hypot(dx, dz);
  const t = ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / (length * length);
  const distance = Math.abs((x - s.a[0]) * dz - (z - s.a[1]) * dx) / length;
  return t >= -0.08 && t <= 1.08 && distance <= s.width / 2 + margin
    ? Math.max(0, Math.min(1, t))
    : null;
}

export function onCentralLanding(x: number, z: number, margin = 0.35) {
  for (const l of CENTRAL_LANDINGS) {
    const dx = x - l.x;
    const dz = z - l.z;
    let lx = dx;
    let lz = dz;
    if (l.ry) {
      const c = Math.cos(l.ry);
      const s = Math.sin(l.ry);
      lx = dx * c - dz * s;
      lz = dx * s + dz * c;
    }
    if (Math.abs(lx) <= l.rx + margin && Math.abs(lz) <= l.rz + margin) {
      return l;
    }
  }
  return null;
}

// A plan cliff line carries no heights. Keep it separate from independent DEM
// samples and photo-estimated construction cuts.
export {
  CLIFF_EDGE as EAST_CLIFF_LINE,
  cliffEdgeX as eastCliffToe,
} from "./hashimaTopography";
export function terrainHeight(x: number, z: number, previous?: number) {
  const base = rockHeight(x, z);

  // 1. Gather stair flights & rubble scrambles (with 0.45m margin to prevent edge fall-off)
  const flightCands: { y: number; dist: number }[] = [];
  for (const s of WALKABLE_FLIGHTS) {
    const t = onFlight(x, z, s, 0.45);
    if (t === null) continue;
    const dx = s.b[0] - s.a[0];
    const dz = s.b[1] - s.a[1];
    const distance =
      Math.abs((x - s.a[0]) * dz - (z - s.a[1]) * dx) / Math.hypot(dx, dz);
    let fy = s.y0 + (s.y1 - s.y0) * t;
    // Gentle architectural mid-flight rest plateau on Flight 0 (t in [0.45..0.55] -> flat 10.75m rest)
    if (s === EAST_FLIGHTS[0]) {
      if (t >= 0.45 && t <= 0.55) {
        fy = 10.75;
      } else if (t < 0.45) {
        fy = 4.0 + (t / 0.45) * 6.75;
      } else {
        fy = 10.75 + ((t - 0.55) / 0.45) * 6.75;
      }
    }
    flightCands.push({ y: fy, dist: distance });
  }

  // When walking, prioritize smooth stair flight continuity within walker step threshold
  if (previous !== undefined && flightCands.length) {
    let bestF: { y: number; dist: number } | null = null;
    for (const c of flightCands) {
      if (Math.abs(c.y - previous) <= 0.54) {
        if (bestF === null || c.dist < bestF.dist - 0.05) {
          bestF = c;
        }
      }
    }
    if (bestF !== null) return bestF.y;
  }

  // 2. Check level central landings
  const landing = onCentralLanding(x, z, 0.35);
  if (landing !== null && landing.id !== "east-mid-rest") {
    if (previous === undefined || Math.abs(landing.y - previous) <= 0.58) {
      return landing.y;
    }
  }

  if (flightCands.length) {
    flightCands.sort((a, b) => a.dist - b.dist);
    return flightCands[0].y;
  }

  if (landing !== null && landing.id !== "east-mid-rest") {
    return landing.y;
  }

  return base;
}

/** Multi-level floor height resolver combining natural terrain, mapped exterior stairs,
 * central architectural landings, upper-spine promenade, Jigokudan western rock-spine
 * stairs, interior building floors, stairwells & skybridges. */
export const floorHeight = (x: number, z: number, previous = 4) =>
  resolveMultiLevelHeight(x, z, terrainHeight(x, z, previous), previous);

export const TERRACES: readonly Surface[] = [];
export const STAIRWAYS: readonly Surface[] = [];
export const ROOFS: readonly Surface[] = [];

export interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

export const is30Passage = (x: number, z: number) =>
  x > -8.5 && x < 12 && z > 125.5 && z < 129;

const ACCESSIBLE_BUILDINGS = new Set([
  "30",
  "65",
  "school-70",
  "17",
  "18",
  "winder",
  "3",
  "68",
  "69",
  "blower",
  "507180749",
  "dolphin-south",
  "507180772",
  "shaft2-bunker",
  "507180764",
  "seawall-workshop",
  "507180773",
  "management",
  "507180766",
  "meeting",
  "507180767",
  "prow-hall-507180774",
  "507180774",
]);

export const COLLIDERS: Collider[] = RETAINING_PATCHES.map((p) => ({
  minX: p.x - (p.sx + 0.2) / 2,
  maxX: p.x + (p.sx + 0.2) / 2,
  minZ: Math.min(p.z - p.sz / 2, p.z + p.capOffsetZ - (p.sz + 0.2) / 2),
  maxZ: Math.max(p.z + p.sz / 2, p.z + p.capOffsetZ + (p.sz + 0.2) / 2),
  minY: p.bottom,
  maxY: p.top + 0.3,
}));

// 1. Exterior building perimeter colliders (split per floor for buildings with cut doorway/skybridge portals)
for (const b of BLOCKS) {
  // Building 1 (Shrine), Filter (Oliver Filter Room), Tanks (Industrial Reservoirs), Shaft 4, Wind Tunnel, Fan House, Compressor House, and Coal Prep are open-air industrial / landmark structures
  // whose bespoke columns, plinths, and railings are registered in INTERIOR_WALLS!
  if (
    b.id === "1" ||
    b.id === "filter" ||
    b.id === "tanks" ||
    b.id === "507180754" ||
    b.id === "fire-tanks-507180754" ||
    b.id === "fourth-shaft" ||
    b.id === "507180752" ||
    b.id === "compressor" ||
    b.id === "507180751" ||
    b.id === "fan" ||
    b.id === "507180753" ||
    b.id === "coal-washing-200928874" ||
    b.id === "200928874" ||
    b.id === "gym-71" ||
    b.id === "190946507" ||
    b.id === "dolphin-south" ||
    b.id === "507180772" ||
    b.id === "shaft2-bunker" ||
    b.id === "507180764" ||
    b.id === "seawall-workshop" ||
    b.id === "507180773" ||
    b.id === "management" ||
    b.id === "507180766" ||
    b.id === "meeting" ||
    b.id === "507180767" ||
    b.id === "prow-hall-507180774" ||
    b.id === "507180774" ||
    b.id === "3" ||
    b.id === "190946506" ||
    b.id === "8" ||
    b.id === "507180736"
  )
    continue;
  const hasPortals = ACCESSIBLE_BUILDINGS.has(b.id) || hasBuildingPlan(b.id);
  for (const ring of [b.footprint, ...b.holes]) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const c = ring[(i + 1) % ring.length];
      const length = Math.hypot(c[0] - a[0], c[1] - a[1]);
      // The mapped northern stair skirts Building 56's acute diagonal corner.
      // Coarse 2.2m AABBs protruded into that real passage: refine the proxy,
      // not the building footprint or stair position.
      const n = Math.max(
        1,
        Math.ceil(length / (b.id === "56" || hasPortals ? 0.35 : 2.2)),
      );
      for (let k = 0; k < n; k++) {
        // For ruined buildings, leave open ground-floor bays for pass-through exploration!
        const isRuinDoorway =
          b.ruined && (k === Math.floor(n / 2) || (n > 4 && k === 1));
        const x0 = a[0] + ((c[0] - a[0]) * k) / n;
        const z0 = a[1] + ((c[1] - a[1]) * k) / n;
        const x1 = a[0] + ((c[0] - a[0]) * (k + 1)) / n;
        const z1 = a[1] + ((c[1] - a[1]) * (k + 1)) / n;
        const boxBase = {
          minX: Math.min(x0, x1) - 0.06,
          maxX: Math.max(x0, x1) + 0.06,
          minZ: Math.min(z0, z1) - 0.06,
          maxZ: Math.max(z0, z1) + 0.06,
        };

        if (hasPortals) {
          // Split lower floors individually so ground doorways & skybridge portals stay open!
          const splitFloors = b.floors;
          for (let fl = 0; fl < splitFloors; fl++) {
            if (segmentInPortal(b.id, x0, z0, x1, z1, fl)) continue;
            COLLIDERS.push({
              ...boxBase,
              minY: b.base + fl * INTERIOR_FLOOR_H,
              maxY: b.base + (fl + 1) * INTERIOR_FLOOR_H,
            });
          }
          if (b.floors > splitFloors) {
            COLLIDERS.push({
              ...boxBase,
              minY: b.base + splitFloors * INTERIOR_FLOOR_H,
              maxY: b.base + b.floors * INTERIOR_FLOOR_H,
            });
          }
          continue;
        }

        if (b.ruined) {
          if (isRuinDoorway) {
            // Ground floor is open pass-through! Upper floors (if any) have light colliders
            if (b.floors > 1) {
              COLLIDERS.push({
                ...boxBase,
                minY: b.base + INTERIOR_FLOOR_H,
                maxY: b.base + b.floors * INTERIOR_FLOOR_H,
              });
            }
            continue;
          }
          COLLIDERS.push({
            ...boxBase,
            minY: b.base,
            maxY: b.base + b.floors * INTERIOR_FLOOR_H,
          });
          continue;
        }
      }
    }
  }
}

// 2. Interior structural walls, room partitions, gallery parapets & skybridge railings
for (const w of INTERIOR_WALLS) {
  if (!w.solid) continue;
  COLLIDERS.push({
    minX: w.minX,
    maxX: w.maxX,
    minZ: w.minZ,
    maxZ: w.maxZ,
    minY: w.minY,
    maxY: w.maxY,
  });
}
COLLIDERS.push(...PLAN_COLLIDERS);

// Case-local broad phase: preserve the shared movement solver, but do not scan
// every apartment wall on the island for each 20cm locomotion substep.
const collisionBins = new Map<string, Collider[]>();
for (const c of COLLIDERS) {
  for (
    let x = Math.floor((c.minX - 0.22) / 12);
    x <= Math.floor((c.maxX + 0.22) / 12);
    x++
  )
    for (
      let z = Math.floor((c.minZ - 0.22) / 12);
      z <= Math.floor((c.maxZ + 0.22) / 12);
      z++
    )
      for (
        let y = Math.floor(((c.minY ?? 0) - 1.85) / 6);
        y <= Math.floor((c.maxY ?? 60) / 6);
        y++
      ) {
        const key = `${x},${z},${y}`,
          bin = collisionBins.get(key) ?? [];
        bin.push(c);
        collisionBins.set(key, bin);
      }
}
function interiorCollision(x: number, z: number, y: number) {
  const nearby =
    collisionBins.get(
      `${Math.floor(x / 12)},${Math.floor(z / 12)},${Math.floor(y / 6)}`,
    ) ?? [];
  return nearby.some(
    (c) =>
      y < (c.maxY ?? Infinity) &&
      y + 1.85 > (c.minY ?? -Infinity) &&
      x > c.minX - 0.21 &&
      x < c.maxX + 0.21 &&
      z > c.minZ - 0.21 &&
      z < c.maxZ + 0.21,
  );
}

export interface TightSpaceInfo {
  leftDist: number;
  rightDist: number;
  frontDist: number;
  minWallDist: number;
  passageWidth: number;
  onRubble: boolean;
}

export function queryTightSpace(
  x: number,
  z: number,
  feetY = 4,
  yaw = 0,
): TightSpaceInfo {
  const onRubble = RUBBLE_RAMPS.some((r) => onFlight(x, z, r, 0.4) !== null);
  const binKey = `${Math.floor(x / 12)},${Math.floor(z / 12)},${Math.floor(feetY / 6)}`;
  const nearby = collisionBins.get(binKey) ?? [];

  const fwdX = -Math.sin(yaw),
    fwdZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw),
    rightZ = -Math.sin(yaw);

  let leftDist = 4.0;
  let rightDist = 4.0;
  let frontDist = 4.0;

  for (const c of nearby) {
    if (feetY >= (c.maxY ?? Infinity) || feetY + 1.85 <= (c.minY ?? -Infinity))
      continue;
    const cx = Math.max(c.minX, Math.min(x, c.maxX));
    const cz = Math.max(c.minZ, Math.min(z, c.maxZ));
    const dx = cx - x;
    const dz = cz - z;
    const dist = Math.hypot(dx, dz);
    if (dist >= 4.0) continue;

    const sideDot = dx * rightX + dz * rightZ;
    const fwdDot = dx * fwdX + dz * fwdZ;

    if (fwdDot > 0 && Math.abs(sideDot) < 0.6) {
      if (fwdDot < frontDist) frontDist = fwdDot;
    }
    if (sideDot > 0 && Math.abs(fwdDot) < 0.8) {
      if (sideDot < rightDist) rightDist = sideDot;
    } else if (sideDot < 0 && Math.abs(fwdDot) < 0.8) {
      const dL = -sideDot;
      if (dL < leftDist) leftDist = dL;
    }
  }

  const minWallDist = Math.min(leftDist, rightDist, frontDist);
  const passageWidth = leftDist + rightDist;

  return {
    leftDist,
    rightDist,
    frontDist,
    minWallDist,
    passageWidth,
    onRubble,
  };
}

const land = (x: number, z: number) =>
  insideIsland(x, z) ||
  inRing(x, z, PIER) ||
  (x >= 89 && x <= 122 && z >= 54.5 && z <= 60.5);

function occupy(x: number, z: number, feetY = 4) {
  // Multi-level interior decks, stairwells, skybridges, catwalks & Jigokudan exterior stairs
  if (isOnAccessibleInteriorSurface(x, z, feetY)) return true;

  if (!land(x, z)) return false;
  // Intact buildings without interior access are blocked; ruined open-frame structures
  // and Building 30's lightwell passage are fully open for exploration!
  if (
    BLOCKS.some(
      (b) =>
        b.id !== "1" &&
        !b.ruined &&
        inBuilding(x, z, b) &&
        !(b.id === "30" && is30Passage(x, z)),
    )
  ) {
    return false;
  }
  const h = terrainHeight(x, z, feetY);
  // Steep rock retaining slopes require actual staircases, rubble ramps, or built terrace landings
  if (
    h > 4.15 &&
    !onCentralLanding(x, z, 0.45) &&
    !WALKABLE_FLIGHTS.some((s) => onFlight(x, z, s, 0.45) !== null) &&
    !INTERIOR_STAIRS.some(
      (s) => s.exterior && onInteriorStair(x, z, s, 0.35) !== null,
    )
  ) {
    const gradient =
      Math.max(
        Math.abs(terrainHeight(x + 0.1, z, feetY) - h),
        Math.abs(terrainHeight(x, z + 0.1, feetY) - h),
      ) / 0.1;
    if (gradient > 0.72) return false;
  }
  return true;
}

export const SPAWN = { x: 110, z: 58, yaw: Math.PI / 2, pitch: 0.015 };
export const LAMP_POSITION: [number, number, number] = [0, 4, 169];

export const LANDMARKS = [
  { id: "hashima-lamp", name: "Return to Archive", x: 0, z: 169, y: 4 },
  {
    id: "hashima-30",
    name: "Block 30 · light well & apartments",
    x: -4,
    z: 127,
    y: 4,
  },
  {
    id: "hashima-65",
    name: "Block 65 · U-courtyard & residential wings",
    x: -23,
    z: -153,
    y: 4,
  },
  {
    id: "hashima-terrace",
    name: "Central Eastern Stair · Upper Ridge Spine",
    x: 5.57,
    z: 30.63,
    y: EAST_FLIGHTS[2].y1,
  },
  { id: "hashima-pier", name: "Dolphin Pier", x: 110, z: 58, y: 4 },
  {
    id: "hashima-school70",
    name: "Block 70 · Hashima School classrooms",
    x: 27.5,
    z: -157,
    y: 4,
  },
  {
    id: "hashima-bridge65",
    name: "3F Skybridge · Block 65 ↔ School 70",
    x: 9.2,
    z: -159.5,
    y: 10.3,
  },
  {
    id: "hashima-canyon",
    name: "3F Canyon Skybridge · Blocks 18 ↔ 17",
    x: -31.6,
    z: -63.0,
    y: 10.3,
  },
  {
    id: "hashima-jigokudan",
    name: "Jigokudan (地獄段) · Stairway to Hell",
    x: -48.00,
    z: -93.00,
    y: 4.0,
  },
  {
    id: "hashima-jigokudan-mid",
    name: "Jigokudan · Cliff Terrace (B16 / B56 Link)",
    x: -33.00,
    z: -96.00,
    y: 12.0,
  },
  {
    id: "hashima-winder",
    name: "Shaft 2 · Brick Winding Hall",
    x: 11.5,
    z: 155.5,
    y: 4,
  },
  {
    id: "hashima-shrine",
    name: "Hashima Shrine · Upper Ridge Sanctuary",
    x: -6.00,
    z: -75.50,
    y: 28.4,
  },
  {
    id: "hashima-conveyor-tower",
    name: "Eastern Conveyor Ruins · Concrete Portals & Rubble",
    x: 74.8,
    z: 48.5,
    y: 4.0,
  },
  {
    id: "hashima-beacon",
    name: "South Peak · Lighthouse Beacon Overlook",
    x: 0.5,
    z: 81.0,
    y: 34.2,
  },
] as const;

export const WALKER_CONFIG = {
  caseId: "case-09",
  height: floorHeight,
  // Collision is evaluated below using the spatial index, with the same body
  // radius and vertical envelope as the shared TerrainLocomotion solver.
  colliders: [] as readonly Collider[],
  bounds: { minX: -100, maxX: 125, minZ: -260, maxZ: 260 },
  spawn: SPAWN,
  maxStep: 0.46,
  maxDrop: 0.58,
  canOccupy: (x: number, z: number, feetY = 4) =>
    !interiorCollision(x, z, feetY) &&
    (isOnAccessibleInteriorSurface(x, z, feetY)
      ? true
      : occupy(x, z, feetY) &&
        land(x - 0.22, z) &&
        land(x + 0.22, z) &&
        land(x, z - 0.22) &&
        land(x, z + 0.22)),
  // Maintenance ladder of the 1998 lighthouse: climb from the summit terrace
  // to the gallery deck. Exploratory concession — the real gallery is closed.
  climb: {
    x: LADDER.x,
    z: LADDER.bodyZ,
    baseY: LADDER.baseY,
    topY: LADDER.topY,
    exit: { x: LADDER.exitX, z: LADDER.exitZ, y: LADDER.exitY },
    faceYaw: Math.PI,
    attachRadius: 1.15,
    speed: 1.25,
  },
};
