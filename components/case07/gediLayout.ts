/**
 * Gedi (case-07) layout authority — Phase 3 / P2 terrain + wall rings.
 *
 * Project coordinate frame (metres, layout-local):
 * - Origin: the North Gate (33) threshold on the outer wall's northern
 *   bastion. Source position UTM 37S (WGS 84, sheet p2 grid): E 612932,
 *   N 9634249 (grid-interpolated from the printed p2 gridlines, ±8 m).
 * - +X east, +Z south (Ani convention; town extends mainly to −X/+Z).
 *   Derivation: x = E − 612932, z = 9634249 − N.
 * - Vertical datum: y = 0 at the (interpreted) groundHeight of the origin.
 *   The source annex contains NO elevations; every height in this module is
 *   a designed game interpretation (see SITE_PLAN_PROVENANCE.md).
 *
 * Datum handling: p2/p3 whole-town sheets are WGS 84 UTM 37S; the p6/p7
 * central detail sheets are Arc 1960 UTM 37S. The two are never mixed by
 * absolute coordinate conversion. Wall circuits are traced from p2's own
 * printed grid (relative geometry), and p6/p7 features were registered onto
 * the p2 frame by feature matching (label anchors read off the p2 grid,
 * similarity fit; residuals 6–17 m). Absolute UTM values below are retained
 * for provenance only; all placement is relative to the origin above, so
 * the Arc 1960 ↔ WGS 84 shift is absorbed by the registration.
 *
 * Confidence classes (per SITE_PLAN_PROVENANCE.md):
 * - Class B: wall circuits and gates (historical plans + handheld GNSS,
 *   ±10–25 m). Inner-wall line machine-traced from the p2 orange trace;
 *   outer-wall line from grey-trace scans + grid reads.
 * - Class A-relative: central building footprints (laser scan plans,
 *   internally precise; absolute registration to p2 ±10–15 m).
 *
 * Known interpretation points (flagged, to revisit in P3+):
 * - NE wall junction: on p2 the inner wall's NE corner meets the outer
 *   wall's bastion return, sealing the North Gate strip. P2 keeps a gate
 *   gap at that junction segment ("gedi-inner-ne-gate") so the documented
 *   North Gate route functions; the sheet shows the walls joined.
 * - First Great Mosque (22) sits in the exterior salient pocket north of
 *   the outer wall's east-running segment; its access is unresolved.
 * - Wall heights/thicknesses and breach pattern are game interpretations:
 *   the annex surveys no elevations or per-segment survival.
 * - Terrain undulation, settlement dome, street grading and the palace
 *   sunken-court depression are designed interpretations, not surveyed data.
 */

import { buildCentralCoreColliders } from "./gediCentralCore";
import { buildP4Colliders } from "./gediP4Fabric";
import { buildP5Colliders } from "./gediP5FirstGreatMosque";
import {
  LONG_CONDUIT_WELL,
  buildLongConduitClimb,
  buildP5AColliders,
  buildP5ACoverCollider,
  isInsideSubterraneanFootprint,
  subterraneanFloorY,
} from "./gediP5AWellDiscovery";

export type Point = readonly [number, number];

/** Project origin in source UTM (WGS 84, p2 grid). */
export const ORIGIN_UTM = { E: 612932, N: 9634249 } as const;
export function utmToProject(E: number, N: number): Point {
  return [E - ORIGIN_UTM.E, ORIGIN_UTM.N - N] as const;
}

// ---------------------------------------------------------------------------
// Wall circuits (traced polylines, project coords, metres)
// ---------------------------------------------------------------------------

/**
 * Outer circuit (UTM source points in comments). ~560×540 m overall extent;
 * deliberately NOT a rectangle: bastion at the North Gate, NE salient
 * enclosing feature 22, eastern bulge, stepped southern frontage, western
 * bow. Class B (±10–25 m).
 */
export const OUTER_WALL_UTM: readonly (readonly [number, number])[] = [
  [612752, 9634246], [612840, 9634248], [612853, 9634267], [612935, 9634262],
  [612948, 9634235], [612948, 9634200], [612950, 9634135], [612968, 9634119],
  [613110, 9634115], [613145, 9634138], [613185, 9634090], [613193, 9634000],
  [613185, 9633950], [613152, 9633852], [613050, 9633832], [612950, 9633848],
  [612850, 9633754], [612760, 9633790], [612719, 9633850], [612677, 9633950],
  [612700, 9634050], [612700, 9634150], [612720, 9634220],
];
/** Outer circuit, project coords. */
export const OUTER_WALL: readonly Point[] = OUTER_WALL_UTM.map(([E, N]) => utmToProject(E, N));

/**
 * Inner circuit (orange trace on p2, machine-scanned runs). ~345×325 m.
 * The NE diagonal from the north edge to the east edge follows the traced
 * jog; the segment from the junction (612948,9634165) to the east edge top
 * (613075,9634115) is the sheet's shared/junction line (class C there).
 */
export const INNER_WALL_UTM: readonly (readonly [number, number])[] = [
  [612765, 9633928], [612768, 9634000], [612771, 9634055], [612772, 9634130],
  [612772, 9634180], [612800, 9634205], [612836, 9634218], [612880, 9634212],
  [612905, 9634215], [612928, 9634180], [612948, 9634165], [613075, 9634115],
  [613080, 9634055], [613082, 9634000], [613078, 9633955], [613050, 9633939],
  [613000, 9633928], [612950, 9633912], [612900, 9633906], [612860, 9633902],
];
/** Inner circuit, project coords. */
export const INNER_WALL: readonly Point[] = INNER_WALL_UTM.map(([E, N]) => utmToProject(E, N));

// ---------------------------------------------------------------------------
// Gates (documented openings; gaps cut into the wall chunking below)
// ---------------------------------------------------------------------------

export interface GateDef {
  id: string;
  name: string;
  circuit: "outer" | "inner";
  /** Centre of the opening, project coords. */
  x: number;
  z: number;
  /** Wall direction at the gate (unnormalised). */
  dirX: number;
  dirZ: number;
  width: number;
  /** Jamb height above local ground (interpretation). */
  jambHeight: number;
  note: string;
}

export const GATES: readonly GateDef[] = [
  {
    id: "gedi-north-gate-33",
    name: "North Gate (33)",
    circuit: "outer",
    // On segment (612935,9634262)->(612948,9634235), at the p2 marker.
    x: 9, z: 0, dirX: 13, dirZ: 27, width: 5, jambHeight: 5.6,
    note: "Historic north gate in the outer bastion (p2 #33). Project origin.",
  },
  {
    id: "gedi-inner-ne-gate",
    name: "North-east inner gate",
    circuit: "inner",
    // Junction segment (612928,9634180)->(612948,9634165): sheet shows walls
    // joined here; P2 opens the junction corner so the North Gate route
    // functions (flagged interpretation, revisit at P3 survey review).
    // Project dir: dE=+20, dN=-15 -> dz=+15 (project +Z is south).
    x: 12, z: 81, dirX: 20, dirZ: 15, width: 4, jambHeight: 4.6,
    note: "Interpretation: NE wall junction opening (see module header).",
  },
  {
    id: "gedi-east-gate-25",
    name: "East Gate (25)",
    circuit: "inner",
    // p2 #25 marker at UTM ~(613082,9633995) on the inner east edge.
    x: 150, z: 254, dirX: -4, dirZ: 45, width: 4, jambHeight: 4.8,
    note: "Formal inner-city gate from the between-walls east band (p2 #25).",
  },
  {
    id: "gedi-south-inner-gate-36",
    name: "South Inner Gate (36)",
    circuit: "inner",
    // p2 #36 at UTM ~(612960,9633915) on the south inner frontage.
    x: 28, z: 334, dirX: -50, dirZ: 16, width: 4, jambHeight: 4.4,
    note: "South inner gate (p2 #36).",
  },
] as const;

// ---------------------------------------------------------------------------
// Streets (graded desire lines; central grid aligned to the p6/p7 streets)
// ---------------------------------------------------------------------------

export interface Street {
  name: string;
  points: readonly Point[];
  width: number;
}

export const STREETS: readonly Street[] = [
  {
    name: "Northeastern approach",
    points: [[285, 70], [240, 20], [120, -25], [30, -18], [9, -2]],
    width: 5,
  },
  { name: "Barbican lane", points: [[9, 2], [8, 45], [10, 74]], width: 3.5 },
  {
    name: "Inner spine",
    points: [[2, 88], [-30, 110], [-48, 140], [-40, 165]],
    width: 4,
  },
  {
    name: "Central east-west street",
    points: [[-150, 138], [-90, 140], [-30, 142], [60, 150], [140, 148]],
    width: 4,
  },
  {
    name: "Central north-south street",
    points: [[-52, 60], [-55, 95], [-52, 140], [-50, 200], [-45, 260]],
    width: 3.5,
  },
  {
    name: "NE inner lane",
    points: [[30, 138], [80, 150], [120, 200], [145, 245], [150, 254]],
    width: 3.5,
  },
  {
    name: "East between-walls lane",
    points: [[152, 254], [175, 245], [190, 220], [195, 185]],
    width: 3,
  },
  { name: "South inner lane", points: [[28, 334], [0, 320], [-60, 335], [-120, 330]], width: 3 },
  { name: "West inner lane", points: [[-150, 80], [-148, 180], [-145, 280]], width: 3 },
];

export function segmentDistance(x: number, z: number, a: Point, b: Point) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1];
  const t = Math.max(
    0,
    Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)),
  );
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

export function streetDistance(x: number, z: number) {
  let d = Infinity;
  for (const r of STREETS)
    for (let i = 1; i < r.points.length; i++)
      d = Math.min(
        d,
        segmentDistance(x, z, r.points[i - 1], r.points[i]) - r.width / 2,
      );
  return d;
}

// ---------------------------------------------------------------------------
// Reserved building footprints (P2 pads; architecture arrives in later phases)
// ---------------------------------------------------------------------------

export interface PadDef {
  id: string;
  label: string;
  x: number;
  z: number;
  width: number;
  depth: number;
}

/**
 * Class A-relative footprints registered from the NMK/Zamani p6/p7 detail
 * plans onto the p2 frame (see module header). Sizes are complex extents
 * (walls + courts) read from the sheets (±20%); centres ±10–15 m.
 */
export const PADS: readonly PadDef[] = [
  { id: "gedi-pad-great-mosque", label: "Great Mosque", x: -32, z: 164, width: 40, depth: 30 },
  { id: "gedi-pad-long-court", label: "House of the Long Court", x: -41, z: 138, width: 34, depth: 24 },
  { id: "gedi-pad-long-conduit", label: "Mosque of the Long Conduit", x: -27, z: 81, width: 30, depth: 20 },
  { id: "gedi-pad-unnamed", label: "Unnamed House", x: -62, z: 90, width: 20, depth: 14 },
  { id: "gedi-pad-sunken-court-house", label: "House of the Sunken Court", x: -64, z: 79, width: 22, depth: 15 },
  { id: "gedi-pad-cowries", label: "House of the Cowries", x: -57, z: 64, width: 24, depth: 16 },
  { id: "gedi-pad-cistern", label: "House of the Cistern", x: -72, z: 118, width: 20, depth: 15 },
  { id: "gedi-pad-panelled", label: "House of the Panelled Walls", x: -70, z: 107, width: 22, depth: 15 },
  { id: "gedi-pad-chinese-cash", label: "House of the Chinese Cash", x: -94, z: 119, width: 24, depth: 16 },
  { id: "gedi-pad-iron-lamp", label: "House of the Iron Lamp", x: -88, z: 90, width: 20, depth: 13 },
  { id: "gedi-pad-ivory-box", label: "House of the Ivory Box", x: -88, z: 81, width: 22, depth: 14 },
  { id: "gedi-pad-venetian-bead", label: "House of the Venetian Bead", x: -92, z: 101, width: 20, depth: 12 },
  { id: "gedi-pad-porcelaine", label: "House of the Porcelaine Bowl", x: -90, z: 130, width: 22, depth: 14 },
  { id: "gedi-pad-scissors", label: "House of the Scissors", x: -77, z: 61, width: 26, depth: 15 },
  { id: "gedi-pad-palace", label: "The Palace", x: -110, z: 121, width: 42, depth: 28 },
  { id: "gedi-pad-northern-palace", label: "Northern Palace Complex", x: -107, z: 104, width: 36, depth: 24 },
  // Features documented only on the whole-town sheets (class B positions):
  { id: "gedi-pad-first-great-mosque", label: "First Great Mosque (22)", x: 118, z: 71, width: 28, depth: 20 },
  { id: "gedi-pad-mosque-between-walls", label: "Mosque between Walls (26)", x: 243, z: 207, width: 16, depth: 12 },
  { id: "gedi-pad-fort", label: "Fort (28)", x: 132, z: 306, width: 14, depth: 12 },
  { id: "gedi-pad-house-in-the-wall", label: "House in the Wall (34)", x: -132, z: 304, width: 18, depth: 14 },
];

/** Documented sunken courts (p6/p7): terrain depressions inside pads. */
export const SUNKEN_COURTS: readonly {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  drop: number;
}[] = [
  // Palace sunken court, SE portion of the palace complex (p7).
  { id: "gedi-sunken-palace", x: -98, z: 124, width: 14, depth: 10, drop: 1.15 },
  // House of the Sunken Court / Scissors courts (p6/p7 labels); shallow.
  { id: "gedi-sunken-scissors", x: -84, z: 66, width: 9, depth: 7, drop: 0.9 },
];

// ---------------------------------------------------------------------------
// Terrain (designed interpretation — no elevation survey exists)
// ---------------------------------------------------------------------------

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, t: number) => {
  const q = clamp01((t - a) / (b - a));
  return q * q * (3 - 2 * q);
};
function hash2(ix: number, iz: number) {
  const s = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, z: number) {
  const ix = Math.floor(x),
    iz = Math.floor(z),
    fx = x - ix,
    fz = z - iz,
    sx = fx * fx * (3 - 2 * fx),
    sz = fz * fz * (3 - 2 * fz),
    a = hash2(ix, iz),
    b = hash2(ix + 1, iz),
    c = hash2(ix, iz + 1),
    d = hash2(ix + 1, iz + 1);
  return (a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz) * 2 - 1;
}

/** Even-odd point-in-polygon for a closed wall polyline. */
export function pointInWallCircuit(x: number, z: number, poly: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1];
    const xj = poly[j][0], zj = poly[j][1];
    const hit =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

/** Minimum distance from (x,z) to a closed wall polyline. */
export function wallDistance(x: number, z: number, poly: readonly Point[]): number {
  let d = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      b = poly[(i + 1) % poly.length];
    d = Math.min(d, segmentDistance(x, z, a, b));
  }
  return d;
}

export function baseHeight(x: number, z: number) {
  const undulation =
    1.05 * Math.sin(x * 0.004 + 1.7) * Math.sin(z * 0.0035 + 0.6) +
    0.5 * Math.sin(x * 0.011) * Math.sin(z * 0.014 + 0.6) +
    vnoise(x * 0.02, z * 0.02) * 0.5;
  // Gentle settlement rise (interpretation: coral-rag town platform).
  const dome =
    1.6 * Math.exp(-Math.pow((x + 40) / 280, 2) - Math.pow((z - 220) / 300, 2));
  let h = undulation + dome;
  const inOuter = pointInWallCircuit(x, z, OUTER_WALL);
  const inInner = inOuter && pointInWallCircuit(x, z, INNER_WALL);
  if (inInner) {
    // Coral-rag pavement city: flatten toward the dome datum.
    h = dome + undulation * 0.42;
  } else if (inOuter) {
    h = dome + undulation * 0.7;
  } else {
    // Forest floor: rougher, root-and-hollow micro-relief (walkable).
    h += vnoise(x * 0.055, z * 0.055) * 0.22 + undulation * 0.12;
  }
  return h;
}

function rectOutside(
  x: number,
  z: number,
  r: { minX: number; maxX: number; minZ: number; maxZ: number },
) {
  return Math.hypot(
    Math.max(r.minX - x, 0, x - r.maxX),
    Math.max(r.minZ - z, 0, z - r.maxZ),
  );
}

export function surfaceGroundHeight(x: number, z: number) {
  let h = baseHeight(x, z);
  // Street grading (shared technique): pull toward a gently stepped datum.
  const road = streetDistance(x, z);
  if (road < 2)
    h += (Math.round(baseHeight(x, z) * 4) / 4 - h) * 0.55 * (1 - smooth(0, 2, road));
  // Pad grading: level building plots.
  for (const p of PADS) {
    const r = {
      minX: p.x - p.width / 2,
      maxX: p.x + p.width / 2,
      minZ: p.z - p.depth / 2,
      maxZ: p.z + p.depth / 2,
    };
    const d = rectOutside(x, z, r);
    if (d < 4) h += (baseHeight(p.x, p.z) - h) * (1 - smooth(0, 4, d));
  }
  // Sunken courts (documented feature type; depths are interpretation).
  for (const c of SUNKEN_COURTS) {
    const r = {
      minX: c.x - c.width / 2,
      maxX: c.x + c.width / 2,
      minZ: c.z - c.depth / 2,
      maxZ: c.z + c.depth / 2,
    };
    const d = rectOutside(x, z, r);
    if (d < 3) h -= c.drop * (1 - smooth(0, 3, d));
  }
  return h;
}

const SURFACE_WELL_Y = surfaceGroundHeight(LONG_CONDUIT_WELL.x, LONG_CONDUIT_WELL.z);

export const LONG_CONDUIT_CLIMB = buildLongConduitClimb(SURFACE_WELL_Y);

export function groundHeight(x: number, z: number, currentFloor?: number) {
  const surfaceH = surfaceGroundHeight(x, z);
  if (
    currentFloor !== undefined &&
    currentFloor < surfaceH - 2.0 &&
    isInsideSubterraneanFootprint(x, z)
  ) {
    return subterraneanFloorY(x, z, SURFACE_WELL_Y);
  }
  return surfaceH;
}

// ---------------------------------------------------------------------------
// Wall chunking (segments with gate gaps cut, per-segment heights)
// ---------------------------------------------------------------------------

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface WallChunk {
  id: string;
  circuit: "outer" | "inner";
  x: number;
  z: number;
  /** Direction of travel along the circuit (radians, atan2(dz,dx)). */
  yaw: number;
  len: number;
  thick: number;
  /** Top height above groundHeight at the chunk centre (interpretation). */
  height: number;
  baseY: number;
  /** True for seeded breach (ruined low) chunks. */
  breach: boolean;
  /** Survey confidence for this reach. */
  confidence: "B" | "C";
}

/** Wall thickness per circuit (metres; game interpretation). */
export const CIRCUIT_THICK: Record<"outer" | "inner", number> = {
  outer: 1.3,
  inner: 1.1,
};
const CIRCUIT_CFG = {
  outer: { thick: 1.3, baseHeightM: 4.4, breachRate: 0.12, prefix: "gedi-wall-o" },
  inner: { thick: 1.1, baseHeightM: 3.6, breachRate: 0.16, prefix: "gedi-wall-i" },
} as const;

function buildChunks(
  poly: readonly Point[],
  circuit: "outer" | "inner",
  gates: readonly GateDef[],
  rng: () => number,
): WallChunk[] {
  const cfg = CIRCUIT_CFG[circuit];
  const chunks: WallChunk[] = [];
  let arch = 0; // arc length along circuit (for the height profile)
  const gateById = new Map(gates.map((g) => [g.id, g]));
  // Precompute gate intervals per edge index.
  const edgeGates = new Map<number, [number, number][]>();
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / len;
    const uz = (b[1] - a[1]) / len;
    for (const g of gates) {
      const along = (g.x - a[0]) * ux + (g.z - a[1]) * uz;
      const perp = Math.abs(-(g.z - a[1]) * ux + (g.x - a[0]) * uz);
      if (along > -2 && along < len + 2 && perp < 4) {
        // Cut margin beyond the nominal width: at diagonal gates the
        // axis-aligned chunk colliders of the end chunks bulge across
        // the passage (rotated-rect AABB corners). The jambs visually
        // cover the extra cut; the nominal clear width remains >= width
        // between jamb faces.
        const iv: [number, number] = [
          Math.max(0, along - g.width / 2 - 1.6),
          Math.min(len, along + g.width / 2 + 1.6),
        ];
        if (!edgeGates.has(i)) edgeGates.set(i, []);
        edgeGates.get(i)!.push(iv);
      }
    }
    void gateById;
  });

  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / len;
    const uz = (b[1] - a[1]) / len;
    const yaw = Math.atan2(uz, ux);
    // Spans of this edge with gate gaps removed.
    const cuts = (edgeGates.get(i) ?? []).sort((p, q) => p[0] - q[0]);
    const spans: [number, number][] = [];
    let cur = 0;
    for (const [s0, s1] of cuts) {
      if (s0 > cur) spans.push([cur, s0]);
      cur = Math.max(cur, s1);
    }
    if (cur < len) spans.push([cur, len]);
    // Confidence: inner NE junction reach is class C (sheet junction).
    const conf: WallChunk["confidence"] =
      circuit === "inner" && i >= 9 && i <= 11 ? "C" : "B";
    for (const [s0, s1] of spans) {
      const spanLen = s1 - s0;
      if (spanLen < 0.8) continue;
      // Shorter chunks near gates: their AABB corners protrude least
      // into the passage (verified in-browser at the NE junction gate).
      const spanMidX = a[0] + ux * ((s0 + s1) / 2);
      const spanMidZ = a[1] + uz * ((s0 + s1) / 2);
      const nearGateSpan = gates.some(
        (g) => Math.hypot(g.x - spanMidX, g.z - spanMidZ) < spanLen / 2 + 15,
      );
      const n = Math.max(1, Math.ceil(spanLen / (nearGateSpan ? 4 : 11)));
      const step = spanLen / n;
      for (let k = 0; k < n; k++) {
        const sm = s0 + step * (k + 0.5);
        const cx = a[0] + ux * sm;
        const cz = a[1] + uz * sm;
        const arcMid = arch + sm;
        // Smooth ruined-top profile (deterministic per circuit).
        let hgt =
          cfg.baseHeightM *
          (0.86 + 0.2 * Math.sin(arcMid * 0.045 + (circuit === "outer" ? 1.3 : 4.1)) +
            0.1 * Math.sin(arcMid * 0.011 + 2.2));
        // Breaches: seeded, never within 14 m of a gate centre.
        let breach = false;
        const nearGate = gates.some(
          (g) => Math.hypot(g.x - cx, g.z - cz) < 14,
        );
        if (!nearGate && rng() < cfg.breachRate) {
          hgt *= 0.42 + rng() * 0.14;
          breach = true;
        }
        chunks.push({
          id: `${cfg.prefix}-${String(chunks.length).padStart(3, "0")}`,
          circuit,
          x: cx,
          z: cz,
          yaw,
          len: step + 0.06, // hair overlap: no light leaks at joints
          thick: cfg.thick,
          height: hgt,
          baseY: groundHeight(cx, cz),
          breach,
          confidence: conf,
        });
      }
    }
    arch += len;
  });
  return chunks;
}

const rngOuter = mulberry32(7101);
const rngInner = mulberry32(7102);
export const OUTER_CHUNKS: readonly WallChunk[] = buildChunks(
  OUTER_WALL,
  "outer",
  GATES.filter((g) => g.circuit === "outer"),
  rngOuter,
);
export const INNER_CHUNKS: readonly WallChunk[] = buildChunks(
  INNER_WALL,
  "inner",
  GATES.filter((g) => g.circuit === "inner"),
  rngInner,
);
export const WALL_CHUNKS: readonly WallChunk[] = [...OUTER_CHUNKS, ...INNER_CHUNKS];

/** Gate jamb positions (visual + collider), derived from gate defs. */
export interface GateJamb {
  gateId: string;
  x: number;
  z: number;
  yaw: number;
  side: -1 | 1;
}
export const GATE_JAMBS: readonly GateJamb[] = GATES.flatMap((g) => {
  const L = Math.hypot(g.dirX, g.dirZ);
  const ux = g.dirX / L;
  const uz = g.dirZ / L;
  const px = -uz;
  const pz = ux;
  return [-1, 1].map((side) => ({
    gateId: g.id,
    x: g.x + ux * side * (g.width / 2 + 0.95),
    z: g.z + uz * side * (g.width / 2 + 0.95),
    yaw: Math.atan2(uz, ux),
    side: side as -1 | 1,
    _px: px,
    _pz: pz,
  })) as unknown as GateJamb[];
});

// ---------------------------------------------------------------------------
// Colliders (AABB of rotated masses, Ani convention: base−3 … height+3)
// ---------------------------------------------------------------------------

export interface GroundCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

function chunkCollider(c: WallChunk): GroundCollider {
  const cos = Math.abs(Math.cos(c.yaw));
  const sin = Math.abs(Math.sin(c.yaw));
  const hx = (c.len * cos + c.thick * sin) / 2;
  const hz = (c.len * sin + c.thick * cos) / 2;
  return {
    minX: c.x - hx,
    maxX: c.x + hx,
    minZ: c.z - hz,
    maxZ: c.z + hz,
    minY: c.baseY - 3,
    maxY: c.baseY + c.height + 3,
  };
}

/** Modern entrance posts (visual gate furniture, colliders included). */
export const ENTRANCE_POSTS: readonly { x: number; z: number; yaw: number }[] = [
  { x: 279, z: 63, yaw: 0.73 },
  { x: 291, z: 78, yaw: 0.73 },
];

const BASE_COLLIDERS: GroundCollider[] = [
  ...WALL_CHUNKS.map(chunkCollider),
  ...GATE_JAMBS.map((j) => {
    const g = GATES.find((gg) => gg.id === j.gateId)!;
    const gy = groundHeight(j.x, j.z);
    // Rotated-rect AABB of the jamb footprint (thick+0.5 square, sides
    // along/perpendicular to the wall). A plain square AABB at diagonal
    // gates bulges across the passage and seals it; this bounds the
    // actual rotated footprint instead.
    const L = Math.hypot(g.dirX, g.dirZ);
    const ux = g.dirX / L,
      uz = g.dirZ / L,
      px = -uz,
      pz = ux;
    const half = (CIRCUIT_CFG[g.circuit].thick + 0.5) / 2;
    const hx = half * (Math.abs(ux) + Math.abs(px));
    const hz = half * (Math.abs(uz) + Math.abs(pz));
    return {
      minX: j.x - hx,
      maxX: j.x + hx,
      minZ: j.z - hz,
      maxZ: j.z + hz,
      minY: gy - 3,
      maxY: gy + g.jambHeight + 3,
    };
  }),
  ...ENTRANCE_POSTS.map((p) => {
    const gy = groundHeight(p.x, p.z);
    return {
      minX: p.x - 0.35, maxX: p.x + 0.35, minZ: p.z - 0.35, maxZ: p.z + 0.35,
      minY: gy - 3, maxY: gy + 2.6 + 3,
    };
  }),
  ...buildCentralCoreColliders(groundHeight),
  ...buildP4Colliders(surfaceGroundHeight),
  ...buildP5Colliders(surfaceGroundHeight),
  ...buildP5AColliders(surfaceGroundHeight),
];

export const COLLIDERS: GroundCollider[] = [
  ...BASE_COLLIDERS,
  buildP5ACoverCollider(SURFACE_WELL_Y, false),
];

export const COLLIDERS_WELL_OPEN: GroundCollider[] = [
  ...BASE_COLLIDERS,
  buildP5ACoverCollider(SURFACE_WELL_Y, true),
];

// ---------------------------------------------------------------------------
// Spawn, bounds, landmarks
// ---------------------------------------------------------------------------

/** Northeastern modern-entrance approach (spawn looks along the path). */
export const SPAWN = { x: 285, z: 70, yaw: 0.732, pitch: 0 };
export const WALK_BOUNDS = { minX: -292, maxX: 308, minZ: -48, maxZ: 538 };

export interface Landmark {
  id: string;
  letter: string;
  name: string;
  position: Point;
  classification: string;
  description: string;
}

export const LANDMARKS: readonly Landmark[] = [
  {
    id: "gedi-arrival",
    letter: "A",
    name: "Modern visitor entrance",
    position: [282, 66],
    classification: "Modern entrance — northeastern approach",
    description:
      "The present-day visitor entrance in the forest north-east of the walls, near the interpretation centre. The graded approach leads west to the historic North Gate; the player begins here.",
  },
  {
    id: "gedi-north-gate",
    letter: "B",
    name: "North Gate (33)",
    position: [12, -8],
    classification: "Documented gate — outer circuit",
    description:
      "The historic North Gate in the outer wall's northern bastion, the principal documented entrance from the north. The project origin stands in this threshold.",
  },
  {
    id: "gedi-barbican",
    letter: "C",
    name: "Bastion strip",
    position: [10, 52],
    classification: "Between-walls passage",
    description:
      "A narrow strip between the outer bastion return and the inner wall's north-eastern corner. On the survey sheet the inner wall joins the outer wall here; the blockout opens the junction corner as a gate passage (flagged interpretation).",
  },
  {
    id: "gedi-ne-inner-gate",
    letter: "D",
    name: "North-east inner gate",
    position: [0, 92],
    classification: "Junction gate — interpretation",
    description:
      "Passage from the bastion strip into the inner city at the north-eastern wall junction. The whole-town plan shows the circuits joined at this corner without a drawn opening; this gate is a P2 interpretation to keep the North Gate route walkable.",
  },
  {
    id: "gedi-great-mosque",
    letter: "E",
    name: "Great Mosque",
    position: [-32, 164],
    classification: "Documented mosque — southern great mosque",
    description:
      "The second Great Mosque, laser-scanned in the NMK/Zamani central plans (p6): ~30 x 19 m prayer hall with 12 coral-rag pillars, north Mihrab with porcelain insets, western anteroom, eastern courtyard with decorated arch door, and NE well with conduit and trough.",
  },
  {
    id: "gedi-palace",
    letter: "F",
    name: "The Palace",
    position: [-110, 121],
    classification: "Documented palace complex",
    description:
      "The Palace complex from the p7 detail plan: monumental south street archway, Men's Court with audience verandah and reception hall, Women's Court with domestic suite and drop-toilet chamber, stepped Sunken Court, and two stone-lined wells.",
  },
  {
    id: "gedi-east-gate",
    letter: "G",
    name: "East Gate (25)",
    position: [140, 254],
    classification: "Documented gate — inner circuit",
    description:
      "East Gate in the inner wall, opening to the between-walls band where the Mosque between Walls and the deepened well stand. The formal inner-city gate of the eastern approach.",
  },
  {
    id: "gedi-first-great-mosque",
    letter: "I",
    name: "First Great Mosque (22)",
    position: [118, 71],
    classification: "Documented mosque — extramural NE salient",
    description:
      "The earlier extramural First Great Mosque (sheet p2 #22), outside the outer wall's north-eastern pocket: 17 x 18 m prayer hall with 6 coral-rag piers (2 x 3 bays), projecting north Mihrab without porcelain insets, eastern walled courtyard, west ablution cistern, and east stone-lined well.",
  },
  {
    id: "gedi-mlc-well-cover",
    letter: "J",
    name: "Slide stone well cover",
    position: [LONG_CONDUIT_WELL.x, LONG_CONDUIT_WELL.z],
    classification: "Mosque of the Long Conduit — well mechanism",
    description:
      "A heavy coral-rag stone cover resting over the stone-lined well beside the Mosque of the Long Conduit.",
  },
  {
    id: "gedi-sub-plinth",
    letter: "K",
    name: "Examine cut-coral slab",
    position: [7.8, LONG_CONDUIT_WELL.z],
    classification: "Subterranean chamber — physical observation",
    description:
      "A rectangular cut coral-rag block with worn rectilinear channels along its upper face and pale mineral crust on the flanks. No legible inscription is visible.",
  },
  {
    id: "gedi-return",
    letter: "H",
    name: "Return to the Archive",
    position: [276, 62],
    classification: "Archive field connection",
    description:
      "Close the field connection and return to the Archive. Case progress is retained.",
  },
];

/** Survey provenance notes (single source for tablet/report reuse). */
export const SURVEY_NOTES = {
  originUtm: "E 612932, N 9634249 (UTM 37S, WGS 84 — p2 printed grid)",
  innerWallUtm: INNER_WALL_UTM,
  outerWallUtm: OUTER_WALL_UTM,
  confidence:
    "Walls/gates class B (±10–25 m, Kirkman/GNSS). Central footprints class A-relative (laser scan), registered ±10–15 m. NE junction gate and all heights are flagged interpretations.",
} as const;
