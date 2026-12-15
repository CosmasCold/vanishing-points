/**
 * Goli Otok (case-10) — Phase 2 Layout, Karst Terrain, Road Spine & Period Pads.
 *
 * Coordinate frame (metres, layout-local):
 * - Origin (0, 0): Tatinja Cove harbour landing threshold (SW coast).
 * - Vertical datum: y = 0 at Adriatic mean sea level (quay deck at y = +0.85 m).
 * - +X east inland (up the SW karst slopes toward compounds & quarries).
 * - -X west offshore (Adriatic channel toward neighbouring Sveti Grgur).
 * - -Z north (toward Old Wire north terrace, Glavina ridge 227 m, ~200 m cliffs).
 * - +Z south (toward southern coastal shelf and industrial terrace).
 *
 * Elevation provenance:
 * - No site DEM is included in GOLI_OTOK_RESEARCH.md. Documented anchors
 *   (sea level 0 m at Tatinja, Glavina 227 m, ~200 m N/E cliffs) are used to
 *   build a carefully interpolated karst limestone relief. All intermediate
 *   elevations and pad centres are flagged Phase 2 spatial interpretations.
 */

import type { TerrainWalkerConfig } from "../shared/terrainCollision";
import { createTraversalAdapterFromWalker } from "../shared/traversal/createTraversalAdapterFromTerrain";
import { buildPhase3Colliders } from "./goliOtokPhase3Architecture";

export type Point = readonly [number, number];
export type HistoricalPeriod = "1949-1956" | "1956-1988";

export const SEA_LEVEL = 0;
export const QUAY_HEIGHT = 0.85;

// Deterministic value noise for karst micro-relief
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function vnoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function smooth(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Irregular SW coastline X(z):
 * - Tatinja Cove indents inland around z in [-55, +45] to x ≈ +4 m.
 * - Sheltered by north headland (z ≈ -140, x ≈ -80) and south headland (z ≈ +120, x ≈ -65).
 */
export function coastlineX(z: number): number {
  const tatinjaBay = 68 * Math.exp(-Math.pow((z + 4) / 42, 2));
  const northHeadland = -46 * Math.exp(-Math.pow((z + 145) / 58, 2));
  const southHeadland = -38 * Math.exp(-Math.pow((z - 125) / 62, 2));
  const northOuter = z < -280 ? (z + 280) * -0.45 : 0;
  const southOuter = z > 270 ? (z - 270) * 0.55 : 0;
  const rockyWobble =
    9 * Math.sin(z * 0.032 + 0.7) + 4.5 * Math.cos(z * 0.085);
  return -38 + tatinjaBay + northHeadland + southHeadland + northOuter + southOuter + rockyWobble;
}

// ---------------------------------------------------------------------------
// Prisoner-built road spine (~12 km network context; SW playable sector)
// ---------------------------------------------------------------------------

export interface RoadSegment {
  id: string;
  name: string;
  width: number;
  points: readonly Point[];
}

export const ROADS: readonly RoadSegment[] = [
  {
    id: "road-harbour-quarry-spine",
    name: "Tatinja Harbour — Quarry Spine",
    width: 5.5,
    points: [
      [2, 0],
      [28, -4],
      [70, -14],
      [115, -20],
      [165, -2],
      [195, 22],
      [235, 6],
      [270, -18],
      [345, -45],
      [415, -60],
      [475, -95],
      [525, -135],
    ],
  },
  {
    id: "road-old-wire-spur",
    name: "Old Wire (Stara žica) Terrace Spur",
    width: 4.0,
    points: [
      [115, -20],
      [125, -55],
      [135, -105],
      [120, -155],
      [92, -195],
    ],
  },
  {
    id: "road-south-industrial",
    name: "South Compound & Cove Track",
    width: 4.2,
    points: [
      [195, 22],
      [230, 72],
      [225, 140],
      [190, 200],
      [145, 240],
    ],
  },
];

export function segmentDistance(x: number, z: number, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return Math.hypot(x - a[0], z - a[1]);
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / lenSq));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

export function roadDistance(x: number, z: number): number {
  let d = Infinity;
  for (const r of ROADS) {
    for (let i = 1; i < r.points.length; i++) {
      d = Math.min(d, segmentDistance(x, z, r.points[i - 1], r.points[i]) - r.width / 2);
    }
  }
  return d;
}

/** Nearest point on any road centreline (for smooth road grading). */
export function nearestRoadCentre(x: number, z: number): Point {
  let best: Point = ROADS[0].points[0];
  let bestD = Infinity;
  for (const r of ROADS) {
    for (let i = 1; i < r.points.length; i++) {
      const a = r.points[i - 1];
      const b = r.points[i];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const lenSq = dx * dx + dz * dz;
      const t =
        lenSq < 1e-6 ? 0 : Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / lenSq));
      const px = a[0] + t * dx;
      const pz = a[1] + t * dz;
      const d = Math.hypot(x - px, z - pz);
      if (d < bestD) {
        bestD = d;
        best = [px, pz];
      }
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Reserved historical construction pads (strictly period-separated)
// ---------------------------------------------------------------------------

export interface ReservedPad {
  id: string;
  label: string;
  period: HistoricalPeriod;
  x: number;
  z: number;
  width: number;
  depth: number;
  confidence: "HIGH" | "MODERATE" | "LOW";
  note: string;
}

export const PADS: readonly ReservedPad[] = [
  // 1949–1956 Camp Period (Stara žica / Old Wire & early stone transition)
  {
    id: "goli-pad-stara-zica-landing",
    label: "Stara žica — Tatinja Landing Trace",
    period: "1949-1956",
    x: 52,
    z: -22,
    width: 32,
    depth: 22,
    confidence: "MODERATE",
    note: "Initial 1949 Tatinja cove fenced landing zone; exact barrack footprints unmapped.",
  },
  {
    id: "goli-pad-old-wire-barracks-1",
    label: "Old Wire — Timber Barrack Terrace A",
    period: "1949-1956",
    x: 126,
    z: -48,
    width: 44,
    depth: 30,
    confidence: "LOW",
    note: "Provisional 1949–56 fenced timber-barrack terrace above Tatinja.",
  },
  {
    id: "goli-pad-old-wire-barracks-2",
    label: "Old Wire — North Terrace B",
    period: "1949-1956",
    x: 124,
    z: -132,
    width: 40,
    depth: 28,
    confidence: "LOW",
    note: "Northern Old Wire expansion pad along the coast spur.",
  },
  {
    id: "goli-pad-early-stonework",
    label: "Early Stonework & Wire Yard (1949–56)",
    period: "1949-1956",
    x: 175,
    z: -82,
    width: 36,
    depth: 26,
    confidence: "LOW",
    note: "Transitional prisoner-built limestone terrace distinct from 1956+ prison.",
  },

  // 1956–1988 Prison Period (walled penal-industrial institution & quarries)
  {
    id: "goli-pad-harbour-works",
    label: "Developed Harbour Works (1956–88)",
    period: "1956-1988",
    x: 20,
    z: 20,
    width: 24,
    depth: 18,
    confidence: "MODERATE",
    note: "Later stone quay service & storage apron south of Tatinja landing.",
  },
  {
    id: "goli-pad-prison-compound-main",
    label: "Main Walled Penal Compound (1956–88)",
    period: "1956-1988",
    x: 268,
    z: -52,
    width: 60,
    depth: 36,
    confidence: "MODERATE",
    note: "Walled 1956–88 compound terrace north of road spine (adjusted in P3 audit so south gate opens onto road).",
  },
  {
    id: "goli-pad-workshops-admin",
    label: "Penal-Industrial Workshops & Admin (1956–88)",
    period: "1956-1988",
    x: 252,
    z: 66,
    width: 52,
    depth: 38,
    confidence: "MODERATE",
    note: "Industrial workshop & administrative compound zone.",
  },
  {
    id: "goli-pad-south-industrial",
    label: "Southern Industrial Enclosure (1956–88)",
    period: "1956-1988",
    x: 242,
    z: 146,
    width: 44,
    depth: 34,
    confidence: "LOW",
    note: "Southern penal work enclosure east of south cove track (adjusted in P3 audit for west gate access).",
  },
  {
    id: "goli-pad-quarry-lower",
    label: "Lower Limestone Quarry Bench",
    period: "1956-1988",
    x: 415,
    z: -60,
    width: 60,
    depth: 44,
    confidence: "MODERATE",
    note: "Primary limestone extraction bench along the harbour-to-quarry spine.",
  },
  {
    id: "goli-pad-quarry-upper",
    label: "Upper Quarry Extraction Zone",
    period: "1956-1988",
    x: 525,
    z: -135,
    width: 54,
    depth: 40,
    confidence: "LOW",
    note: "Upper karst quarry bench overlooking the eastern ridge.",
  },
];

function rectOutside(
  x: number,
  z: number,
  r: { minX: number; maxX: number; minZ: number; maxZ: number },
): number {
  return Math.hypot(
    Math.max(r.minX - x, 0, x - r.maxX),
    Math.max(r.minZ - z, 0, z - r.maxZ),
  );
}

/**
 * Natural karst limestone relief before road/pad/quay grading:
 * - Drops below sea level west of coastlineX(z).
 * - Rises steadily inland (+X) and northward (-Z) toward the ~200-227 m Glavina massif.
 * - Includes stepped quarry bench cuts around (415, -60) and (525, -135).
 */
export function baseKarstHeight(x: number, z: number): number {
  const coast = coastlineX(z);
  const inland = x - coast;
  if (inland <= 0) {
    // Sea bed dropping to -18 m offshore
    return Math.max(-18, inland * 0.24);
  }

  // Coastal shelf rising to sloped karst terraces, steeper toward Glavina (NE)
  const shelf = 1.2 * smooth(0, 14, inland);
  const slope = Math.pow(Math.max(0, inland), 1.08) * 0.085;
  const glavinRise =
    135 *
    Math.exp(-Math.pow((x - 860) / 360, 2) - Math.pow((z + 420) / 340, 2));
  const ridge =
    7.5 * Math.sin(x * 0.014 + 0.4) * Math.cos(z * 0.017 - 0.3) +
    3.2 * (vnoise(x * 0.025, z * 0.025) - 0.5) +
    0.85 * (vnoise(x * 0.09, z * 0.09) - 0.5);

  let h = shelf + slope + glavinRise + ridge * smooth(8, 55, inland);

  // Quarry extraction scars: carved flat benches with steep back walls
  const q1 = Math.hypot((x - 415) / 34, (z + 60) / 26);
  if (q1 < 1.35) {
    const t = smooth(0.85, 1.35, q1);
    h = 33.5 * (1 - t) + h * t;
  }
  const q2 = Math.hypot((x - 525) / 30, (z + 135) / 24);
  if (q2 < 1.35) {
    const t = smooth(0.85, 1.35, q2);
    h = 46.5 * (1 - t) + h * t;
  }

  return h;
}

/** Terrain height before road grading (karst + quay/mole + pad terraces). */
function terrainHeightWithoutRoads(x: number, z: number): number {
  let h = baseKarstHeight(x, z);

  // Tatinja harbour quay deck (x: -16..14, z: -12..12). The underwater
  // blend runs 12 m out (Phase 5: the previous 4 m blend was a ~70-degree
  // cliff that swim exits fell through; 12 m gives a walkable ~35-degree
  // stone-and-shingle slope a swimmer can wade back up onto the deck).
  const quayDist = rectOutside(x, z, { minX: -16, maxX: 14, minZ: -12, maxZ: 12 });
  if (quayDist < 12) {
    h = h + (QUAY_HEIGHT - h) * (1 - smooth(0, 12, quayDist));
  }

  // Harbour breakwater spit (x: -36..-12, z: 12..20), 8 m underwater blend.
  const moleDist = rectOutside(x, z, { minX: -36, maxX: -12, minZ: 12, maxZ: 20 });
  if (moleDist < 8) {
    h = h + (QUAY_HEIGHT + 0.15 - h) * (1 - smooth(0, 8, moleDist));
  }

  // Smooth pad terraces into the slope
  for (const p of PADS) {
    const d = rectOutside(x, z, {
      minX: p.x - p.width / 2,
      maxX: p.x + p.width / 2,
      minZ: p.z - p.depth / 2,
      maxZ: p.z + p.depth / 2,
    });
    if (d < 8) {
      const target = baseKarstHeight(p.x, p.z);
      h += (target - h) * (1 - smooth(0, 8, d));
    }
  }

  // Tatinja harbour apron (Phase 5): the reclaimed landhead east of the
  // quay (x: 14..48, z: -14..30) that the harbour road, shed apron and
  // retaining-wall gate actually stand on. Without it the road from the
  // quay crossed open seabed — the Tatinja bay coastline at z ~ -4 lies
  // near x = 38, so the old terrain there was submerged. Target height
  // ramps from quay level at the seam to 1.35 m at the east edge, blended
  // 14 m out on every side so the fill meets seabed and hillside fairly.
  const apronDist = rectOutside(x, z, { minX: 14, maxX: 48, minZ: -14, maxZ: 30 });
  if (apronDist < 14) {
    const apronTarget = QUAY_HEIGHT + 0.5 * smooth(14, 40, x);
    h = h + (apronTarget - h) * (1 - smooth(0, 14, apronDist));
  }

  return h;
}

/** Authoritative terrain & quay height at (x, z). */
export function groundHeight(x: number, z: number): number {
  let h = terrainHeightWithoutRoads(x, z);

  // Grade roads toward the height of the nearest centreline point,
  // blended out over 3.5 m beyond the ribbon edge. The centreline
  // profile is continuous, so the graded surface has no terraces or
  // ledges (the previous 0.5 m-quantised datum stepped ~0.16 m at every
  // rounding boundary). Cross-slope is flattened near the centreline
  // while the blend keeps pad/quay heights authoritative where they meet.
  const rd = roadDistance(x, z);
  if (rd < 3.5) {
    const [cx, cz] = nearestRoadCentre(x, z);
    const centreH = terrainHeightWithoutRoads(cx, cz);
    h += (centreH - h) * 0.85 * (1 - smooth(0, 3.5, rd));
  }

  return h;
}

// ---------------------------------------------------------------------------
// Colliders, Spawn, Bounds, Landmarks
// ---------------------------------------------------------------------------

export const SPAWN = { x: -4, z: 0, yaw: -Math.PI / 2 } as const;

/** SW playable sector: 900 m (E-W: -120..780) × 700 m (N-S: -350..350). */
export const WALK_BOUNDS = {
  minX: -120,
  maxX: 780,
  minZ: -350,
  maxZ: 350,
} as const;

export interface KarstBoulder {
  id: string;
  x: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
}

export const BOULDERS: readonly KarstBoulder[] = [
  { id: "boulder-cov-n", x: 18, z: -36, rx: 1.9, ry: 1.2, rz: 1.6 },
  { id: "boulder-cov-s", x: 24, z: 42, rx: 2.2, ry: 1.4, rz: 1.8 },
  { id: "boulder-spur-1", x: 96, z: -78, rx: 2.1, ry: 1.5, rz: 1.9 },
  { id: "boulder-comp-w", x: 218, z: -48, rx: 2.4, ry: 1.6, rz: 2.0 },
  { id: "boulder-quarry-1", x: 382, z: -42, rx: 2.6, ry: 1.8, rz: 2.2 },
  { id: "boulder-quarry-2", x: 452, z: -82, rx: 2.3, ry: 1.7, rz: 2.1 },
];

export const COLLIDERS: TerrainWalkerConfig["colliders"] = [
  // Harbour quay mooring bollards
  ...[-12, -2, 8].map((bx) => {
    const gy = groundHeight(bx, -10.5);
    return {
      minX: bx - 0.35,
      maxX: bx + 0.35,
      minZ: -10.85,
      maxZ: -10.15,
      minY: gy - 0.5,
      maxY: gy + 1.1,
    };
  }),
  // Harbour breakwater outer end-wall
  {
    minX: -36.5,
    maxX: -34.5,
    minZ: 12,
    maxZ: 20,
    minY: -1,
    maxY: QUAY_HEIGHT + 1.1,
  },
  // Karst boulder outcrops
  ...BOULDERS.map((b) => {
    const gy = groundHeight(b.x, b.z);
    return {
      minX: b.x - b.rx * 0.85,
      maxX: b.x + b.rx * 0.85,
      minZ: b.z - b.rz * 0.85,
      maxZ: b.z + b.rz * 0.85,
      minY: gy - 1,
      maxY: gy + b.ry * 1.4,
    };
  }),
  // Phase 3 architectural colliders (harbour, Old Wire, prison compound, quarry)
  ...buildPhase3Colliders(groundHeight),
];

export interface GoliOtokLandmark {
  id: string;
  letter: string;
  name: string;
  position: readonly [number, number];
  classification: string;
  description: string;
}

export const LANDMARKS: readonly GoliOtokLandmark[] = [
  {
    id: "goli-tatinja-quay",
    letter: "A",
    name: "Tatinja Cove Quay",
    position: [2, 0],
    classification: "Documented harbour — 1949 landing & 1956+ quay",
    description:
      "Sheltered south-western cove where the makeshift summer 1949 landing stage was erected before later limestone harbour works expanded the quay.",
  },
  {
    id: "goli-stara-zica",
    letter: "B",
    name: "Stara žica (Old Wire, 1949–56)",
    position: [126, -48],
    classification: "Documented camp zone — 1949–1956 period",
    description:
      "Lower fenced camp terrace above Tatinja cove. Timber barracks shipped from the mainland stood here within barbed-wire perimeters before stone construction replaced them.",
  },
  {
    id: "goli-main-compound",
    letter: "C",
    name: "Main Penal Compound (1956–88)",
    position: [268, -52],
    classification: "Documented prison zone — 1956–1988 period",
    description:
      "Reserved terrace for the reorganized walled penal-industrial complex. Physically distinct from the earlier 1949–1956 camp below.",
  },
  {
    id: "goli-lower-quarry",
    letter: "D",
    name: "Lower Limestone Quarry",
    position: [415, -60],
    classification: "Documented extraction zone — 1949–1988",
    description:
      "Prisoner-worked limestone quarry benches linked to Tatinja harbour by the prisoner-built haul road network.",
  },
  {
    id: "goli-return",
    letter: "E",
    name: "Return to the Archive",
    position: [-12, 0],
    classification: "Archive field connection",
    description:
      "Close the field connection at Tatinja landing and return to the Archive.",
  },
];

export const GOLI_OTOK_WALKER: TerrainWalkerConfig = {
  caseId: "case-10",
  height: groundHeight,
  // Adriatic volume (Phase 5 parity with Borovsko/Ani): the shared terrain
  // controller owns wading, surface swimming and diving; depth derives
  // from groundHeight so physics and the visible seabed agree. ~20 C
  // Adriatic water — no cold-shock response.
  water: {
    surfaceY: SEA_LEVEL,
    depthAt: (x, z) => Math.max(0, SEA_LEVEL - groundHeight(x, z)),
    temperatureC: 20,
  },
  colliders: COLLIDERS,
  spawn: SPAWN,
  bounds: WALK_BOUNDS,
};

export const GOLI_OTOK_TRAVERSAL = createTraversalAdapterFromWalker(
  GOLI_OTOK_WALKER,
  {
    notes:
      "SW playable sector (900x700 m): Tatinja Cove harbour, karst limestone slopes, road spine to quarries, period-separated camp/prison pads",
  },
);
