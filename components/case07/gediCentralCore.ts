/**
 * Gedi (case-07) — P3 Central Architectural Core (The Palace Complex & Great Mosque).
 *
 * Spatial authority for the two Tier-1 monuments built on the Class A-relative
 * NMK/Zamani survey footprints (UNESCO doc 200793, sheets p6 & p7):
 * - The Palace Complex (`gedi-pad-palace`, 42 × 28 m at (-110, 121), plus
 *   `gedi-sunken-palace` at (-98, 124)): monumental south street archway,
 *   Men's Court, Women's Court, audience verandah & reception hall, domestic
 *   suites with documented indoor drop-toilet chambers, stepped Sunken Court,
 *   and two sealed stone-lined wells + sump.
 * - The Great Mosque (`gedi-pad-great-mosque`, 40 × 30 m at (-32, 164)):
 *   ~30 × 19 m prayer hall (19 m E–W × 29 m N–S) with projecting north Mihrab,
 *   12 coral-rag pillars in 3 × 4 arcades, Western Anteroom, Eastern Courtyard
 *   with two arched entrances (incl. decorated arch door & porcelain insets),
 *   and NE sealed stone-lined well + raised water conduit + trough + sump.
 *   (Distinct from the First Great Mosque (22) at (118, 71), which remains a
 *   separate reserved pad.)
 *
 * All heights, roof/lintel clearances and wall survival profiles are flagged
 * game interpretations (no elevations exist in the UNESCO annex).
 */

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type ArchFinish =
  | "coralOuter"
  | "coralOuterAlt"
  | "coralInner"
  | "coralDark"
  | "trim"
  | "padStone"
  | "limePlaster"
  | "porcelainInset"
  | "timber";

export interface ArchBoxSpec {
  id: string;
  complex: string;
  finish: ArchFinish;
  x: number;
  z: number;
  w: number;
  d: number;
  /** Bottom offset relative to groundHeight(x, z), or absolute Y when `absY` is set. */
  botOffset: number;
  /** Top offset relative to groundHeight(x, z), or absolute Y when `absY` is set. */
  topOffset: number;
  /** If true, botOffset/topOffset are absolute world Y values (e.g. sunken court). */
  absY?: boolean;
  /** Whether this box generates a player collider. */
  collide: boolean;
  /** Optional eroded/stepped top variation seed. */
  ruinTop?: boolean;
}

export interface ArchCylinderSpec {
  id: string;
  complex: string;
  finish: ArchFinish;
  x: number;
  z: number;
  radiusTop: number;
  radiusBot: number;
  height: number;
  yOffset?: number;
  radialSegments?: number;
  openEnded?: boolean;
  collide: boolean;
}

export interface ArchDiscSpec {
  id: string;
  complex: string;
  finish: ArchFinish;
  x: number;
  yOffset: number;
  z: number;
  radius: number;
  rotY?: number;
}

export interface CentralCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export interface CentralDoorwayDef {
  id: string;
  complex: "palace" | "great-mosque";
  label: string;
  x: number;
  z: number;
  axis: "x" | "z";
  width: number;
}

/**
 * Helper to add a wall run along X or Z with optional doorway openings,
 * dressed jambs, and overhead lintel/archway.
 */
export function addWallWithOpenings(
  boxes: ArchBoxSpec[],
  specs: {
    id: string;
    complex: string;
    finish: ArchFinish;
    /** Fixed coordinate perpendicular to wall run. */
    perp: number;
    axis: "x" | "z";
    start: number;
    end: number;
    thick: number;
    height: number;
    botOffset?: number;
    openings?: { center: number; width: number; lintelBot?: number; lintelTop?: number; jambs?: boolean }[];
    plasterSide?: -1 | 1 | 0;
  },
) {
  const {
    id,
    complex,
    finish,
    perp,
    axis,
    start,
    end,
    thick,
    height,
    botOffset = -0.6,
    openings = [],
    plasterSide = 0,
  } = specs;
  const sorted = [...openings].sort((a, b) => a.center - b.center);
  let cur = start;
  let segIdx = 0;

  const pushSeg = (s0: number, s1: number, bOff: number, tOff: number, segFinish: ArchFinish, collide: boolean, suffix: string) => {
    const len = s1 - s0;
    if (len < 0.08) return;
    const mid = (s0 + s1) / 2;
    boxes.push({
      id: `${id}-${suffix}-${segIdx++}`,
      complex,
      finish: segFinish,
      x: axis === "x" ? mid : perp,
      z: axis === "x" ? perp : mid,
      w: axis === "x" ? len : thick,
      d: axis === "x" ? thick : len,
      botOffset: bOff,
      topOffset: tOff,
      collide,
      ruinTop: tOff === height,
    });
    if (plasterSide !== 0 && collide) {
      const pOff = plasterSide * (thick / 2 + 0.02);
      boxes.push({
        id: `${id}-plaster-${suffix}-${segIdx}`,
        complex,
        finish: "limePlaster",
        x: axis === "x" ? mid : perp + pOff,
        z: axis === "x" ? perp + pOff : mid,
        w: axis === "x" ? Math.max(0.2, len - 0.15) : 0.04,
        d: axis === "x" ? 0.04 : Math.max(0.2, len - 0.15),
        botOffset: 0.1,
        topOffset: Math.max(1.2, tOff - 0.45),
        collide: false,
      });
    }
  };

  for (const op of sorted) {
    const o0 = op.center - op.width / 2;
    const o1 = op.center + op.width / 2;
    if (o0 > cur) pushSeg(cur, o0, botOffset, height, finish, true, "wall");
    if (op.jambs !== false) {
      const jw = 0.28;
      pushSeg(o0 - jw * 0.5, o0 + jw * 0.5, -0.2, (op.lintelBot ?? 2.45) + 0.15, "trim", false, "jambL");
      pushSeg(o1 - jw * 0.5, o1 + jw * 0.5, -0.2, (op.lintelBot ?? 2.45) + 0.15, "trim", false, "jambR");
    }
    if (op.lintelBot !== undefined) {
      const lTop = op.lintelTop ?? Math.min(height, op.lintelBot + 0.75);
      // Lintel has minY well above player eye/head height (2.45 m+) so it never blocks walking.
      pushSeg(o0 - 0.2, o1 + 0.2, op.lintelBot, lTop, "trim", true, "lintel");
    }
    // Stone threshold slab at floor level
    pushSeg(o0, o1, -0.15, 0.06, "padStone", false, "thresh");
    cur = Math.max(cur, o1);
  }
  if (cur < end) pushSeg(cur, end, botOffset, height, finish, true, "wall");
}

// ===========================================================================
// 1. THE PALACE COMPLEX (x: -131..-89, z: 107..135; sunken court at (-98, 124))
// ===========================================================================
// Survey reference: p7 detail plan ("THE PALACE" south of E-W street).
// South street frontage at z = 134.5 faces Central East-West Street (z ~ 138..140).

export const PALACE_DOORWAYS: readonly CentralDoorwayDef[] = [
  { id: "palace-monumental-arch", complex: "palace", label: "Palace Monumental Archway", x: -114, z: 134.5, axis: "x", width: 2.8 },
  { id: "palace-mens-to-audience", complex: "palace", label: "Audience Hall Entrance", x: -112, z: 117.0, axis: "x", width: 2.6 },
  { id: "palace-mens-to-womens", complex: "palace", label: "Women's Court Passage", x: -120.5, z: 124.0, axis: "z", width: 2.2 },
  { id: "palace-womens-to-suite", complex: "palace", label: "West Domestic Suite", x: -125.5, z: 117.5, axis: "x", width: 2.0 },
  { id: "palace-mens-to-east", complex: "palace", label: "East Gallery Passage", x: -104.0, z: 113.0, axis: "z", width: 2.2 },
  { id: "palace-east-to-sunken", complex: "palace", label: "Sunken Court Stairway", x: -104.5, z: 124.0, axis: "z", width: 2.4 },
];

function buildPalaceSpecs(): {
  boxes: ArchBoxSpec[];
  cylinders: ArchCylinderSpec[];
  discs: ArchDiscSpec[];
} {
  const boxes: ArchBoxSpec[] = [];
  const cylinders: ArchCylinderSpec[] = [];
  const discs: ArchDiscSpec[] = [];
  const c = "palace" as const;

  // --- Outer perimeter walls (x: -130.5..-89.5, z: 107.5..134.5) ---
  // South frontage (facing Central E-W Street) with Monumental Entrance Archway at x = -114
  addWallWithOpenings(boxes, {
    id: "palace-south",
    complex: c,
    finish: "coralInner",
    perp: 134.5,
    axis: "x",
    start: -130.5,
    end: -89.5,
    thick: 0.72,
    height: 3.9,
    openings: [{ center: -114, width: 2.8, lintelBot: 2.95, lintelTop: 4.1 }],
  });
  // Monumental archway projecting gate piers (p7 archway prominence)
  for (const sx of [-1, 1] as const) {
    boxes.push({
      id: `palace-arch-pier-${sx}`,
      complex: c,
      finish: "trim",
      x: -114 + sx * 1.85,
      z: 135.15,
      w: 0.9,
      d: 1.0,
      botOffset: -0.4,
      topOffset: 4.3,
      collide: true,
    });
  }
  boxes.push({
    id: "palace-arch-crest",
    complex: c,
    finish: "trim",
    x: -114,
    z: 135.15,
    w: 4.4,
    d: 0.85,
    botOffset: 3.1,
    topOffset: 4.35,
    collide: true,
  });

  // North wall (rear of Northern/Audience reception suite)
  addWallWithOpenings(boxes, {
    id: "palace-north",
    complex: c,
    finish: "coralInner",
    perp: 107.5,
    axis: "x",
    start: -130.5,
    end: -89.5,
    thick: 0.72,
    height: 3.7,
    plasterSide: 1,
  });
  // West wall (Women's Court & domestic wing)
  addWallWithOpenings(boxes, {
    id: "palace-west",
    complex: c,
    finish: "coralInner",
    perp: -130.5,
    axis: "z",
    start: 107.5,
    end: 134.5,
    thick: 0.7,
    height: 3.5,
    plasterSide: 1,
  });
  // East wall (east of Sunken Court)
  addWallWithOpenings(boxes, {
    id: "palace-east",
    complex: c,
    finish: "coralInner",
    perp: -89.5,
    axis: "z",
    start: 107.5,
    end: 134.5,
    thick: 0.7,
    height: 3.5,
    openings: [{ center: 124.0, width: 2.0, lintelBot: 2.55 }],
  });

  // --- Internal divisions ---
  // Partition between Women's Court (west, x < -120.5) and Men's Court / Audience Hall
  addWallWithOpenings(boxes, {
    id: "palace-west-div",
    complex: c,
    finish: "coralInner",
    perp: -120.5,
    axis: "z",
    start: 107.5,
    end: 134.5,
    thick: 0.56,
    height: 3.3,
    openings: [
      { center: 124.0, width: 2.2, lintelBot: 2.45 },
      { center: 112.5, width: 2.0, lintelBot: 2.45 },
    ],
    plasterSide: 1,
  });

  // Partition between Men's Court (z: 117..134.5) and Audience / Principal Rooms (z: 107.5..117)
  addWallWithOpenings(boxes, {
    id: "palace-audience-div",
    complex: c,
    finish: "coralInner",
    perp: 117.0,
    axis: "x",
    start: -130.5,
    end: -89.5,
    thick: 0.58,
    height: 3.5,
    openings: [
      { center: -125.5, width: 2.0, lintelBot: 2.45 },
      { center: -112.0, width: 2.8, lintelBot: 2.65 },
      { center: -97.0, width: 2.2, lintelBot: 2.45 },
    ],
    plasterSide: -1,
  });

  // Audience verandah piers inside Men's Court (north side of Men's Court, z = 119.5)
  for (const px of [-114.5, -109.5]) {
    boxes.push({
      id: `palace-verandah-pier-${px}`,
      complex: c,
      finish: "trim",
      x: px,
      z: 119.5,
      w: 0.72,
      d: 0.72,
      botOffset: -0.2,
      topOffset: 3.3,
      collide: true,
    });
  }
  boxes.push({
    id: "palace-verandah-beam",
    complex: c,
    finish: "timber",
    x: -112.0,
    z: 119.5,
    w: 7.5,
    d: 0.36,
    botOffset: 2.75,
    topOffset: 3.1,
    collide: true,
  });

  // Partition between Men's Court (x: -120.5..-104.5) and Sunken Court / East Wing (x > -104.5)
  addWallWithOpenings(boxes, {
    id: "palace-east-div",
    complex: c,
    finish: "coralInner",
    perp: -104.5,
    axis: "z",
    start: 107.5,
    end: 134.5,
    thick: 0.58,
    height: 3.4,
    openings: [
      { center: 112.5, width: 2.2, lintelBot: 2.45 },
      { center: 124.0, width: 2.6, lintelBot: 2.65 },
    ],
  });

  // Domestic rooms & documented Indoor Drop Toilet chamber (NW corner of Women's wing)
  addWallWithOpenings(boxes, {
    id: "palace-toilet-south",
    complex: c,
    finish: "coralDark",
    perp: 111.2,
    axis: "x",
    start: -130.5,
    end: -126.5,
    thick: 0.42,
    height: 2.8,
    openings: [{ center: -128.0, width: 1.35, lintelBot: 2.35 }],
  });
  addWallWithOpenings(boxes, {
    id: "palace-toilet-east",
    complex: c,
    finish: "coralDark",
    perp: -126.5,
    axis: "z",
    start: 107.5,
    end: 111.2,
    thick: 0.42,
    height: 2.8,
  });
  // Drop-toilet stone bench/plinth (documented feature)
  boxes.push({
    id: "palace-toilet-plinth",
    complex: c,
    finish: "padStone",
    x: -129.4,
    z: 108.7,
    w: 1.2,
    d: 0.75,
    botOffset: -0.1,
    topOffset: 0.42,
    collide: true,
  });

  // Courtyard paving aprons (Men's Court & Audience Hall floor)
  boxes.push({
    id: "palace-mens-paving",
    complex: c,
    finish: "padStone",
    x: -112.5,
    z: 125.5,
    w: 14.0,
    d: 14.0,
    botOffset: -0.15,
    topOffset: 0.04,
    collide: false,
  });
  boxes.push({
    id: "palace-audience-paving",
    complex: c,
    finish: "padStone",
    x: -112.5,
    z: 112.2,
    w: 14.5,
    d: 8.5,
    botOffset: -0.15,
    topOffset: 0.05,
    collide: false,
  });

  // --- Sunken Court (centered at (-98, 124), width 14 -> x:-105..-91, depth 10 -> z:119..129) ---
  // Note: groundHeight drops ~1.15m inside (-98, 124). Retaining kerbs + stepped entry on west side!
  // North and south retaining walls of the sunken court
  addWallWithOpenings(boxes, {
    id: "palace-sunken-north-wall",
    complex: c,
    finish: "coralDark",
    perp: 119.0,
    axis: "x",
    start: -104.2,
    end: -91.2,
    thick: 0.5,
    height: 1.5,
  });
  addWallWithOpenings(boxes, {
    id: "palace-sunken-south-wall",
    complex: c,
    finish: "coralDark",
    perp: 129.0,
    axis: "x",
    start: -104.2,
    end: -91.2,
    thick: 0.5,
    height: 1.5,
  });
  // Visual stepped stone stair matching the groundHeight sunken-court descent (x: -108..-105 -> -1.15 m).
  // Walkable support is provided by the authoritative groundHeight(x, z) field.
  boxes.push({
    id: "palace-sunken-landing",
    complex: c,
    finish: "padStone",
    x: -108.1,
    z: 124.0,
    w: 1.0,
    d: 2.6,
    botOffset: -0.4,
    topOffset: 0.02,
    collide: false,
  });
  for (let s = 0; s < 5; s++) {
    const sx = -107.45 + s * 0.52;
    boxes.push({
      id: `palace-sunken-step-${s}`,
      complex: c,
      finish: "trim",
      x: sx,
      z: 124.0,
      w: 0.56,
      d: 2.5,
      botOffset: -1.6,
      topOffset: -0.19 * (s + 1),
      collide: false,
    });
  }
  // Sump basin in NW corner of Sunken Court (documented on p7)
  boxes.push({
    id: "palace-sunken-sump",
    complex: c,
    finish: "coralDark",
    x: -102.2,
    z: 120.4,
    w: 1.3,
    d: 1.3,
    botOffset: -0.2,
    topOffset: 0.35,
    collide: true,
  });

  // --- Two documented Palace Wells (sealed shafts with stone collars) ---
  // 1. Well east of Sunken Court (-90.8, 124)
  cylinders.push({
    id: "palace-well-east-collar",
    complex: c,
    finish: "trim",
    x: -90.8,
    z: 124.0,
    radiusTop: 1.1,
    radiusBot: 1.2,
    height: 0.95,
    openEnded: false,
    collide: true,
  });
  // 2. Well in SW Women's Courtyard (-126.5, 130.5)
  cylinders.push({
    id: "palace-well-sw-collar",
    complex: c,
    finish: "trim",
    x: -126.5,
    z: 130.5,
    radiusTop: 1.05,
    radiusBot: 1.15,
    height: 0.9,
    openEnded: false,
    collide: true,
  });

  return { boxes, cylinders, discs };
}

// ===========================================================================
// 2. THE GREAT MOSQUE (x: -32, z: 164; pad 40 × 30 m: x -52..-12, z 149..179)
// ===========================================================================
// Survey reference: p6 detail plan ("GREAT MOSQUE").
// - Main Prayer Hall: 19 m E-W (x: -41.5..-22.5) × 29 m N-S (z: 149.5..178.5) (~30 × 19 m)
// - Projecting Mihrab on north Qibla wall (x: -32, z: 149.5 -> 147.2)
// - 12 square coral-rag pillars (3 E-W × 4 N-S aisles)
// - Western Anteroom (x: -46.0..-41.5, z: 151.5..176.5)
// - Eastern Courtyard (x: -22.5..-13.0, z: 151.0..177.0) with Decorated Arch Door
// - NE Well (-10.2, 152.0) + Water Conduit -> Water Trough + Sump

export const GREAT_MOSQUE_DOORWAYS: readonly CentralDoorwayDef[] = [
  { id: "mosque-east-decorated-arch", complex: "great-mosque", label: "Great Mosque Decorated Arch Door", x: -22.5, z: 157.5, axis: "z", width: 2.3 },
  { id: "mosque-east-south-arch", complex: "great-mosque", label: "Great Mosque South East Arch", x: -22.5, z: 170.5, axis: "z", width: 2.2 },
  { id: "mosque-courtyard-north-gate", complex: "great-mosque", label: "Mosque Courtyard North Entrance", x: -17.8, z: 151.0, axis: "x", width: 2.6 },
  { id: "mosque-anteroom-west-entry", complex: "great-mosque", label: "Mosque Anteroom Entrance", x: -46.0, z: 164.0, axis: "z", width: 2.4 },
  { id: "mosque-anteroom-to-hall-n", complex: "great-mosque", label: "Anteroom North Passage", x: -41.5, z: 157.5, axis: "z", width: 2.2 },
  { id: "mosque-anteroom-to-hall-s", complex: "great-mosque", label: "Anteroom South Passage", x: -41.5, z: 170.5, axis: "z", width: 2.2 },
];

function buildGreatMosqueSpecs(): {
  boxes: ArchBoxSpec[];
  cylinders: ArchCylinderSpec[];
  discs: ArchDiscSpec[];
} {
  const boxes: ArchBoxSpec[] = [];
  const cylinders: ArchCylinderSpec[] = [];
  const discs: ArchDiscSpec[] = [];
  const c = "great-mosque" as const;

  // --- Main Prayer Hall (19 m E-W: x -41.5..-22.5; 29 m N-S: z 149.5..178.5) ---
  // North Qibla Wall with central Mihrab opening (x = -32, width = 2.6)
  addWallWithOpenings(boxes, {
    id: "mosque-qibla-north",
    complex: c,
    finish: "coralInner",
    perp: 149.5,
    axis: "x",
    start: -41.5,
    end: -22.5,
    thick: 0.78,
    height: 4.5,
    openings: [{ center: -32.0, width: 2.6, lintelBot: 3.1, lintelTop: 4.6 }],
    plasterSide: 1,
  });

  // Projecting Mihrab Apse (x: -33.7..-30.3, z: 147.2..149.5)
  addWallWithOpenings(boxes, {
    id: "mosque-mihrab-back",
    complex: c,
    finish: "trim",
    perp: 147.3,
    axis: "x",
    start: -33.7,
    end: -30.3,
    thick: 0.65,
    height: 4.7,
    plasterSide: 1,
  });
  addWallWithOpenings(boxes, {
    id: "mosque-mihrab-west",
    complex: c,
    finish: "trim",
    perp: -33.6,
    axis: "z",
    start: 147.3,
    end: 149.5,
    thick: 0.55,
    height: 4.6,
  });
  addWallWithOpenings(boxes, {
    id: "mosque-mihrab-east",
    complex: c,
    finish: "trim",
    perp: -30.4,
    axis: "z",
    start: 147.3,
    end: 149.5,
    thick: 0.55,
    height: 4.6,
  });
  // Stepped minbar / mihrab floor plinth
  boxes.push({
    id: "mosque-mihrab-plinth",
    complex: c,
    finish: "padStone",
    x: -32.0,
    z: 148.4,
    w: 2.6,
    d: 1.8,
    botOffset: -0.1,
    topOffset: 0.22,
    collide: true,
  });

  // Porcelain sherd insets around the Mihrab arch (documented signature detail)
  for (const [dx, dy] of [
    [-1.45, 2.75], [-1.25, 3.25], [-0.75, 3.65], [0, 3.8],
    [0.75, 3.65], [1.25, 3.25], [1.45, 2.75],
  ]) {
    discs.push({
      id: `mosque-mihrab-porcelain-${dx}-${dy}`,
      complex: c,
      finish: "porcelainInset",
      x: -32.0 + dx,
      yOffset: dy,
      z: 149.91,
      radius: 0.11,
      rotY: 0,
    });
  }

  // South wall of Prayer Hall
  addWallWithOpenings(boxes, {
    id: "mosque-hall-south",
    complex: c,
    finish: "coralInner",
    perp: 178.5,
    axis: "x",
    start: -41.5,
    end: -22.5,
    thick: 0.75,
    height: 3.9,
    openings: [{ center: -32.0, width: 2.4, lintelBot: 2.65 }],
    plasterSide: -1,
  });

  // East wall of Prayer Hall (separating Hall from Eastern Courtyard) with two Arch Doors
  addWallWithOpenings(boxes, {
    id: "mosque-hall-east",
    complex: c,
    finish: "coralInner",
    perp: -22.5,
    axis: "z",
    start: 149.5,
    end: 178.5,
    thick: 0.74,
    height: 4.3,
    openings: [
      { center: 157.5, width: 2.3, lintelBot: 2.75, lintelTop: 4.2 },
      { center: 170.5, width: 2.2, lintelBot: 2.65, lintelTop: 4.0 },
    ],
    plasterSide: -1,
  });

  // Decorated Arch Door porcelain insets (facing Eastern Courtyard at x = -22.1)
  for (const [dz, dy] of [
    [-1.15, 2.55], [-0.75, 3.05], [0, 3.25], [0.75, 3.05], [1.15, 2.55],
  ]) {
    discs.push({
      id: `mosque-archdoor-porcelain-${dz}-${dy}`,
      complex: c,
      finish: "porcelainInset",
      x: -22.11,
      yOffset: dy,
      z: 157.5 + dz,
      radius: 0.1,
      rotY: Math.PI / 2,
    });
  }

  // West wall of Prayer Hall (separating Hall from Western Anteroom)
  addWallWithOpenings(boxes, {
    id: "mosque-hall-west",
    complex: c,
    finish: "coralInner",
    perp: -41.5,
    axis: "z",
    start: 149.5,
    end: 178.5,
    thick: 0.72,
    height: 4.0,
    openings: [
      { center: 157.5, width: 2.2, lintelBot: 2.6 },
      { center: 170.5, width: 2.2, lintelBot: 2.6 },
    ],
    plasterSide: 1,
  });

  // --- 12 Square Coral-Rag Pillars (3 E-W columns × 4 N-S rows) + Arcade Beams ---
  const pillarXs = [-37.0, -32.0, -27.0];
  const pillarZs = [154.5, 160.8, 167.2, 173.5];
  for (const px of pillarXs) {
    for (const pz of pillarZs) {
      boxes.push({
        id: `mosque-pillar-${px}-${pz}`,
        complex: c,
        finish: "trim",
        x: px,
        z: pz,
        w: 0.96,
        d: 0.96,
        botOffset: -0.25,
        topOffset: 3.75,
        collide: true,
      });
    }
    // N-S arcade lintel beams spanning each column line overhead (clear headroom 2.95 m)
    boxes.push({
      id: `mosque-arcade-ns-${px}`,
      complex: c,
      finish: "coralOuter",
      x: px,
      z: 164.0,
      w: 0.62,
      d: 28.0,
      botOffset: 2.95,
      topOffset: 3.7,
      collide: true,
    });
  }

  // Prayer Hall stone floor slab
  boxes.push({
    id: "mosque-hall-floor",
    complex: c,
    finish: "padStone",
    x: -32.0,
    z: 164.0,
    w: 18.6,
    d: 28.4,
    botOffset: -0.15,
    topOffset: 0.05,
    collide: false,
  });

  // --- Western Anteroom (x: -46.0..-41.5, z: 151.5..176.5) ---
  addWallWithOpenings(boxes, {
    id: "mosque-ante-west",
    complex: c,
    finish: "coralOuter",
    perp: -46.0,
    axis: "z",
    start: 151.5,
    end: 176.5,
    thick: 0.62,
    height: 3.3,
    openings: [{ center: 164.0, width: 2.4, lintelBot: 2.55 }],
  });
  addWallWithOpenings(boxes, {
    id: "mosque-ante-north",
    complex: c,
    finish: "coralOuter",
    perp: 151.5,
    axis: "x",
    start: -46.0,
    end: -41.5,
    thick: 0.6,
    height: 3.3,
  });
  addWallWithOpenings(boxes, {
    id: "mosque-ante-south",
    complex: c,
    finish: "coralOuter",
    perp: 176.5,
    axis: "x",
    start: -46.0,
    end: -41.5,
    thick: 0.6,
    height: 3.2,
  });

  // --- Eastern Courtyard (x: -22.5..-13.0, z: 151.0..177.0) ---
  addWallWithOpenings(boxes, {
    id: "mosque-court-north",
    complex: c,
    finish: "coralOuter",
    perp: 151.0,
    axis: "x",
    start: -22.5,
    end: -13.0,
    thick: 0.65,
    height: 3.1,
    openings: [{ center: -17.8, width: 2.6, lintelBot: 2.55 }],
  });
  addWallWithOpenings(boxes, {
    id: "mosque-court-east",
    complex: c,
    finish: "coralOuter",
    perp: -13.0,
    axis: "z",
    start: 151.0,
    end: 177.0,
    thick: 0.65,
    height: 3.0,
    openings: [{ center: 164.0, width: 2.4 }],
  });
  addWallWithOpenings(boxes, {
    id: "mosque-court-south",
    complex: c,
    finish: "coralOuter",
    perp: 177.0,
    axis: "x",
    start: -22.5,
    end: -13.0,
    thick: 0.65,
    height: 2.9,
  });

  // --- Great Mosque Well, Raised Water Conduit, Trough & Sump (p6 NE of courtyard) ---
  // Large deepened circular stone-lined well (sealed at rim for safety)
  cylinders.push({
    id: "mosque-well-collar",
    complex: c,
    finish: "trim",
    x: -10.2,
    z: 152.2,
    radiusTop: 1.45,
    radiusBot: 1.6,
    height: 1.05,
    openEnded: false,
    collide: true,
  });
  // Raised coral-rag water conduit running from the well SW toward the courtyard trough
  boxes.push({
    id: "mosque-water-conduit",
    complex: c,
    finish: "trim",
    x: -11.5,
    z: 154.5,
    w: 0.65,
    d: 4.8,
    botOffset: -0.1,
    topOffset: 0.55,
    collide: true,
  });
  // Ablution water trough along the east courtyard wall
  boxes.push({
    id: "mosque-water-trough",
    complex: c,
    finish: "padStone",
    x: -12.1,
    z: 157.8,
    w: 1.1,
    d: 3.4,
    botOffset: -0.1,
    topOffset: 0.65,
    collide: true,
  });
  // Sump beside the trough
  boxes.push({
    id: "mosque-sump",
    complex: c,
    finish: "coralDark",
    x: -11.4,
    z: 151.5,
    w: 1.1,
    d: 1.1,
    botOffset: -0.15,
    topOffset: 0.35,
    collide: true,
  });

  return { boxes, cylinders, discs };
}

const PALACE_SPECS = buildPalaceSpecs();
const MOSQUE_SPECS = buildGreatMosqueSpecs();

export const CENTRAL_BOXES: readonly ArchBoxSpec[] = [
  ...PALACE_SPECS.boxes,
  ...MOSQUE_SPECS.boxes,
];
export const CENTRAL_CYLINDERS: readonly ArchCylinderSpec[] = [
  ...PALACE_SPECS.cylinders,
  ...MOSQUE_SPECS.cylinders,
];
export const CENTRAL_DISCS: readonly ArchDiscSpec[] = [
  ...PALACE_SPECS.discs,
  ...MOSQUE_SPECS.discs,
];

function resolveBoxY(
  b: ArchBoxSpec,
  groundHeightFn: (x: number, z: number) => number,
): { bot: number; top: number } {
  if (b.absY) return { bot: b.botOffset, top: b.topOffset };
  const isSunkenStep = b.id === "palace-sunken-landing" || b.id.startsWith("palace-sunken-step-");
  const gy = isSunkenStep ? groundHeightFn(-108.5, 124.0) : groundHeightFn(b.x, b.z);
  return { bot: gy + b.botOffset, top: gy + b.topOffset };
}

export function buildCollidersFromSpecs(
  boxes: readonly ArchBoxSpec[],
  cylinders: readonly ArchCylinderSpec[],
  groundHeightFn: (x: number, z: number) => number,
): CentralCollider[] {
  const out: CentralCollider[] = [];
  for (const b of boxes) {
    if (!b.collide) continue;
    const { bot, top } = resolveBoxY(b, groundHeightFn);
    out.push({
      minX: b.x - b.w / 2,
      maxX: b.x + b.w / 2,
      minZ: b.z - b.d / 2,
      maxZ: b.z + b.d / 2,
      minY: bot,
      maxY: top,
    });
  }
  for (const cy of cylinders) {
    if (!cy.collide) continue;
    const gy = groundHeightFn(cy.x, cy.z);
    const r = Math.max(cy.radiusTop, cy.radiusBot);
    const base = gy + (cy.yOffset ?? -0.1);
    out.push({
      minX: cy.x - r,
      maxX: cy.x + r,
      minZ: cy.z - r,
      maxZ: cy.z + r,
      minY: base - 1.0,
      maxY: base + cy.height + 1.5,
    });
  }
  return out;
}

/** Build AABB colliders using the authoritative groundHeight function. */
export function buildCentralCoreColliders(
  groundHeightFn: (x: number, z: number) => number,
): CentralCollider[] {
  return buildCollidersFromSpecs(CENTRAL_BOXES, CENTRAL_CYLINDERS, groundHeightFn);
}

export function buildGeometriesFromSpecs(
  boxes: readonly ArchBoxSpec[],
  cylinders: readonly ArchCylinderSpec[],
  discs: readonly ArchDiscSpec[],
  groundHeightFn: (x: number, z: number) => number,
): Partial<Record<ArchFinish, THREE.BufferGeometry>> {
  const batches = new Map<ArchFinish, THREE.BufferGeometry[]>();
  const push = (finish: ArchFinish, g: THREE.BufferGeometry) => {
    if (!batches.has(finish)) batches.set(finish, []);
    batches.get(finish)!.push(g);
  };

  for (const b of boxes) {
    const { bot, top: rawTop } = resolveBoxY(b, groundHeightFn);
    let top = rawTop;
    if (b.ruinTop) {
      const wave = Math.sin(b.x * 0.45 + b.z * 0.37) * 0.22;
      top += wave;
    }
    const h = Math.max(0.08, top - bot);
    const g = new THREE.BoxGeometry(b.w, h, b.d);
    const uv = g.attributes.uv;
    if (uv) {
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * Math.max(1, Math.max(b.w, b.d) * 0.45), uv.getY(i) * Math.max(1, h * 0.45));
      }
    }
    g.translate(b.x, (bot + top) / 2, b.z);
    push(b.finish, g);
  }

  for (const cy of cylinders) {
    const gy = groundHeightFn(cy.x, cy.z);
    const g = new THREE.CylinderGeometry(
      cy.radiusTop,
      cy.radiusBot,
      cy.height,
      cy.radialSegments ?? 18,
      1,
      cy.openEnded ?? false,
    );
    g.translate(cy.x, gy + (cy.yOffset ?? -0.1) + cy.height / 2, cy.z);
    push(cy.finish, g);
  }

  for (const d of discs) {
    const gy = groundHeightFn(d.x, d.z);
    const g = new THREE.CylinderGeometry(d.radius, d.radius, 0.05, 14);
    g.rotateX(Math.PI / 2);
    if (d.rotY) g.rotateY(d.rotY);
    g.translate(d.x, gy + d.yOffset, d.z);
    push(d.finish, g);
  }

  const out: Partial<Record<ArchFinish, THREE.BufferGeometry>> = {};
  for (const [finish, gs] of batches) {
    if (!gs.length) continue;
    const merged = gs.length === 1 ? gs[0] : mergeGeometries(gs)!;
    if (gs.length > 1) for (const g of gs) g.dispose();
    merged.computeBoundingSphere();
    out[finish] = merged;
  }
  return out;
}

/** Build merged BufferGeometries grouped by finish for one complex ("palace" | "great-mosque"). */
export function buildComplexGeometries(
  complex: "palace" | "great-mosque",
  groundHeightFn: (x: number, z: number) => number,
): Partial<Record<ArchFinish, THREE.BufferGeometry>> {
  return buildGeometriesFromSpecs(
    CENTRAL_BOXES.filter((b) => b.complex === complex),
    CENTRAL_CYLINDERS.filter((c) => c.complex === complex),
    CENTRAL_DISCS.filter((d) => d.complex === complex),
    groundHeightFn,
  );
}
