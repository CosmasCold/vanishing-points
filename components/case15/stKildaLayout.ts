/**
 * St Kilda (case-15) — Hirta spatial foundation (Phase 1).
 *
 * Layout-local frame (metres):
 * - Origin (0, 0): Village Bay street datum point above the landing.
 * - +X along the village street toward its north-east end (real-world NE).
 * - -Z landward (real-world NW, island interior); +Z seaward (real-world SE,
 *   Village Bay). The frame is rotated so the street and houses are
 *   axis-aligned (exact AABB colliders); geography is otherwise real.
 * - Vertical datum: y = 0 at mean sea level. Jetty deck at +1.05 m.
 * - Uniform 0.6x scale for island-scale geography (see
 *   ST_KILDA_SPATIAL_PRODUCTION_PLAN.md): Conachair 430 m real -> 258 m.
 *
 * Elevation provenance: documented anchors only (Conachair 430 m, Village
 * Bay the only landing, ~50 m Caolas an Dùin, Gleann Mor north settlement,
 * Glen Bay difficult west landing). Intermediate relief, house positions
 * (Class B) and path alignments beyond the principal routes are flagged
 * reconstructions in the production plan.
 */

import type { TerrainWalkerConfig } from "../shared/terrainCollision";
import { createTraversalAdapterFromWalker } from "../shared/traversal/createTraversalAdapterFromTerrain";
import { buildStKildaColliders } from "./StKildaArchitecture";

export type Point = readonly [number, number];

export const SEA_LEVEL = 0;
export const JETTY_DECK = 1.05;

/* ------------------------------------------------------------------ */
/* Deterministic noise helpers                                         */
/* ------------------------------------------------------------------ */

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

export function smooth(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function gaussAng(a: number, b: number, w: number): number {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return Math.exp(-(d / w) * (d / w));
}

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/* Island outline (polar radius about the island centre)               */
/* ------------------------------------------------------------------ */

const ISLAND_C = { x: -60, z: -320 } as const;
const ISLAND_RX = 1150;
const ISLAND_RZ = 900;

const DUN_C = { x: 230, z: 340 } as const;
const DUN_RX = 185;
const DUN_RZ = 105;
const DUN_ROT = -0.5;

interface OutlineHit {
  sd: number;
  phi: number;
}

function hirtaOutline(x: number, z: number): OutlineHit {
  const dx = x - ISLAND_C.x;
  const dz = z - ISLAND_C.z;
  const dist = Math.hypot(dx, dz) || 0.0001;
  const phi = Math.atan2(dz, dx);
  const ellipseR =
    1 / Math.sqrt(Math.pow(Math.cos(phi) / ISLAND_RX, 2) + Math.pow(Math.sin(phi) / ISLAND_RZ, 2));
  let r = ellipseR * (1 + 0.055 * Math.sin(3 * phi + 1.7) + 0.038 * Math.sin(5 * phi - 0.6) + 0.022 * Math.sin(11 * phi + 2.9));
  // Village Bay indents the south-east coast (phi ~ 1.35 from centre).
  r *= 1 - 0.38 * Math.exp(-Math.pow((phi - 1.35) / 0.34, 2));
  // Glen Bay slight indentation on the north-west coast.
  r *= 1 - 0.1 * gaussAng(phi, -2.5, 0.3);
  return { sd: r - dist, phi };
}

function dunOutline(x: number, z: number): OutlineHit {
  const dx = x - DUN_C.x;
  const dz = z - DUN_C.z;
  const cos = Math.cos(-DUN_ROT);
  const sin = Math.sin(-DUN_ROT);
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  const dist = Math.hypot(lx, lz) || 0.0001;
  const phi = Math.atan2(lz, lx);
  const ellipseR =
    1 / Math.sqrt(Math.pow(Math.cos(phi) / DUN_RX, 2) + Math.pow(Math.sin(phi) / DUN_RZ, 2));
  const r = ellipseR * (1 + 0.05 * Math.sin(4 * phi + 0.7));
  return { sd: r - dist, phi };
}

/** 0 = gentle shore, 1 = cliff sector (falloff width + rise curve). */
function cliffFactor(phi: number, isDun: boolean): number {
  if (isDun) return 0.35;
  let c = 0.5 + 0.5 * Math.cos(phi + 0.9); // peak toward phi=-0.9 (NE headlands)
  c *= 1 - 0.72 * gaussAng(phi, 1.35, 0.42); // Village Bay sheltered shore
  c *= 1 - 0.8 * gaussAng(phi, -2.5, 0.35); // Glen Bay gentle shore
  return Math.max(0, Math.min(1, c));
}

/* ------------------------------------------------------------------ */
/* Land potential (massifs)                                            */
/* ------------------------------------------------------------------ */

interface Massif {
  x: number;
  z: number;
  h: number;
  sx: number;
  sz: number;
}

const MASSIFS: readonly Massif[] = [
  { x: 620, z: -640, h: 252, sx: 300, sz: 270 }, // Conachair (430 m real)
  { x: 380, z: -460, h: 170, sx: 230, sz: 210 }, // Oiseval (290 m real, east of Gleann Mor)
  { x: -950, z: -180, h: 205, sx: 300, sz: 260 }, // Mullach Bi (357 m real)
  { x: -560, z: -160, h: 140, sx: 260, sz: 220 }, // Mullach Mor (245 m real)
  { x: -180, z: -380, h: 80, sx: 340, sz: 270 }, // central shoulder
];

function gauss(x: number, z: number, m: Massif): number {
  const dx = (x - m.x) / m.sx;
  const dz = (z - m.z) / m.sz;
  return m.h * Math.exp(-(dx * dx + dz * dz));
}

function hirtaPotential(x: number, z: number): number {
  const dx = (x - ISLAND_C.x) / 540;
  const dz = (z - ISLAND_C.z) / 440;
  let h = 34 * Math.exp(-(dx * dx + dz * dz));
  for (const m of MASSIFS) h += gauss(x, z, m);
  // Village Bay hollow: the bay itself is water; carve the shore amphitheatre.
  const bx = (x - 30) / 165;
  const bz = (z - 120) / 165;
  h -= 30 * Math.exp(-(bx * bx + bz * bz));
  return h;
}

function dunPotential(x: number, z: number): number {
  const dx = x - DUN_C.x;
  const dz = z - DUN_C.z;
  const cos = Math.cos(-DUN_ROT);
  const sin = Math.sin(-DUN_ROT);
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  const d1 = Math.pow(lx / 115, 2) + Math.pow(lz / 85, 2);
  const d2 = Math.pow(lx / 190, 2) + Math.pow(lz / 120, 2);
  return 40 * Math.exp(-d1) + 7 * Math.exp(-d2);
}

/** Gleann Mor valley: depress toward a floor profile along its polyline. */
const GLEN_POINTS: ReadonlyArray<{ x: number; z: number; h: number }> = [
  { x: 155, z: -120, h: 24 },
  { x: 185, z: -230, h: 19 },
  { x: 150, z: -330, h: 30 },
  { x: 205, z: -540, h: 13 },
  { x: 188, z: -700, h: 8.5 },
  { x: 185, z: -815, h: 8 },
  { x: 260, z: -860, h: 12 },
];

function valleyFloor(x: number, z: number): { dist: number; h: number } {
  let best = Infinity;
  let bh = 0;
  for (let i = 1; i < GLEN_POINTS.length; i++) {
    const a = GLEN_POINTS[i - 1];
    const b = GLEN_POINTS[i];
    const vx = b.x - a.x;
    const vz = b.z - a.z;
    const len2 = vx * vx + vz * vz;
    const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / len2));
    const px = a.x + vx * t;
    const pz = a.z + vz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < best) {
      best = d;
      bh = a.h + (b.h - a.h) * t;
    }
  }
  return { dist: best, h: bh };
}

/** Coast curve applied to land potential, with honest seabed offshore. */
export function coastHeight(x: number, z: number): number {
  const hirta = hirtaOutline(x, z);
  const dun = dunOutline(x, z);
  const isDun = dun.sd > hirta.sd;
  const { sd, phi } = isDun ? dun : hirta;
  const cliff = cliffFactor(phi, isDun);
  const fallW = 175 + (55 - 175) * cliff;

  let h: number;
  if (sd < 0) {
    h = Math.max(-24, sd * 0.085 - 0.3 + (vnoise(x * 0.03, z * 0.03) - 0.5) * 1.4);
  } else {
    let land = isDun ? dunPotential(x, z) : hirtaPotential(x, z);
    if (!isDun) {
      const vf = valleyFloor(x, z);
      if (vf.dist < 170) {
        land = land + (vf.h - land) * (1 - smooth(25, 170, vf.dist));
      }
    }
    land = Math.max(0.4, land);

    const t = smooth(0, 1, sd / fallW);
    const curve = Math.pow(t, 1.25 + (0.5 - 1.25) * cliff);
    h = land * curve;
    // Caolas an Dùin: the strait between Hirta's Village Bay shore and
    // Dùn's north landing must dip below sea level (swim-only crossing).
    // Applied after the coast curve so neither island's falloff fills it.
    {
      const sx = 262 - 200;
      const sz = 280 - 238;
      const st = Math.max(0, Math.min(1, ((x - 200) * sx + (z - 238) * sz) / (sx * sx + sz * sz)));
      const sdist = Math.hypot(x - (200 + sx * st), z - (238 + sz * st));
      h -= 5.5 * Math.exp(-Math.pow(sdist / 17, 2));
    }
    // Inland micro-relief, suppressed at the shoreline.
    h += ((vnoise(x * 0.02, z * 0.02) - 0.5) * 3.4 + (vnoise(x * 0.09, z * 0.09) - 0.5) * 0.8) * t;
  }

  // Village Bay open coastal amphitheatre: replaces the steep inland massifs
  // near z=0 with a true crescent bay (shoreZ ~54 m at landing, ~40 m at flanks),
  // gentle grassy infield below the street, and a natural ~9-11 deg hillside
  // rising behind the houses past the head-dyke (z=-95) before climbing inland.
  const wx = 1 - smooth(155, 270, Math.abs(x));
  const wzNorth = 1 - smooth(120, 320, -z);
  const shoreZ = 54 - 0.0005 * x * x;
  const wzSouth = 1 - smooth(25, 85, z - shoreZ);
  const wBay = wx * wzNorth * wzSouth;
  if (wBay > 0.001) {
    const streetH = streetElevAtX(x);
    let bayH: number;
    if (z >= shoreZ) {
      bayH = -(z - shoreZ) * 0.075;
    } else if (z >= 0) {
      const u = 1 - z / Math.max(1, shoreZ);
      bayH = streetH * (0.25 * u + 0.75 * u * u * (3 - 2 * u));
    } else {
      bayH = streetH + (-z) * 0.175;
    }
    bayH += (vnoise(x * 0.025, z * 0.025) - 0.5) * 0.7 * (1 - smooth(0, 12, Math.abs(z)));
    h = h + (bayH - h) * wBay;
  }

  return h;
}

/* ------------------------------------------------------------------ */
/* Village street (absolute elevations, the terrace datum)             */
/* ------------------------------------------------------------------ */

export interface StreetPoint {
  x: number;
  z: number;
  h: number;
}

export const STREET: readonly StreetPoint[] = [
  { x: -150, z: 0, h: 8.5 },
  { x: -60, z: 0, h: 11 },
  { x: 40, z: 0, h: 13 },
  { x: 150, z: 0, h: 15.5 },
];

export function streetElevAtX(x: number): number {
  if (x <= STREET[0].x) return STREET[0].h;
  for (let i = 1; i < STREET.length; i++) {
    const a = STREET[i - 1];
    const b = STREET[i];
    if (x <= b.x) {
      const t = (x - a.x) / (b.x - a.x);
      return a.h + (b.h - a.h) * t;
    }
  }
  return STREET[STREET.length - 1].h;
}

/* ------------------------------------------------------------------ */
/* Village pads (houses, church, school, manse, byres, Gleann Mor)     */
/* ------------------------------------------------------------------ */

export interface VillagePad {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  datum: number;
}

function buildVillagePads(): VillagePad[] {
  const pads: VillagePad[] = [];
  const rand = rng(1501);
  // 18 full-scale St Kilda 1862 cottages on the landward (-Z) side of the street.
  // Real cottages measure ~10–11.5 m along the street × ~5.0–5.6 m deep.
  let hx = -144;
  for (let i = 0; i < 18; i++) {
    const len = 9.8 + rand() * 1.8;
    const dep = 5.0 + rand() * 0.65;
    const cx = hx + len / 2;
    pads.push({
      id: `house-${i + 1}`,
      x: cx,
      z: -(2.4 + 1.3 + dep / 2),
      w: len,
      d: dep,
      datum: streetElevAtX(cx),
    });
    hx += len + 4.4 + rand() * 2.2;
  }
  // Church at the street's NE end; school + manse on the seaward side SW.
  pads.push({ id: "church", x: 172, z: -7.5, w: 9.6, d: 15.6, datum: streetElevAtX(150) });
  pads.push({ id: "school", x: -130, z: 8.2, w: 11.5, d: 6.4, datum: streetElevAtX(-130) });
  pads.push({ id: "manse", x: -106, z: 8.2, w: 10.5, d: 6.2, datum: streetElevAtX(-106) });
  // Byres behind alternate houses.
  for (let i = 0; i < 6; i++) {
    const bx = -120 + i * 44;
    pads.push({
      id: `byre-${i + 1}`,
      x: bx,
      z: -14.8,
      w: 11.4,
      d: 3.8,
      datum: streetElevAtX(bx) + 0.4,
    });
  }
  // Gleann Mor ruined settlement (datum sampled from coast relief).
  const gleann: Array<[number, number, number, number]> = [
    [168, -800, 9.2, 4.9],
    [186, -828, 10.0, 5.2],
    [205, -812, 8.8, 4.7],
    [176, -852, 9.6, 5.0],
    [212, -848, 8.4, 4.6],
  ];
  gleann.forEach(([gx, gz, w, d], i) => {
    pads.push({ id: `gleann-house-${i + 1}`, x: gx, z: gz, w, d, datum: coastHeight(gx, gz) });
  });
  return pads;
}

export const VILLAGE_PADS: readonly VillagePad[] = buildVillagePads();

function padOutside(x: number, z: number, p: VillagePad): number {
  return Math.hypot(
    Math.max(p.x - p.w / 2 - x, 0, x - (p.x + p.w / 2)),
    Math.max(p.z - p.d / 2 - z, 0, z - (p.z + p.d / 2)),
  );
}

/* ------------------------------------------------------------------ */
/* Paths (graded into the terrain; street handled as terrace)          */
/* ------------------------------------------------------------------ */

export interface StKildaPath {
  id: string;
  name: string;
  width: number;
  points: readonly Point[];
  maxGrade: number;
  /** Absolute elevation overrides by point index (jetty, street junction). */
  fixedElev?: Readonly<Record<number, number>>;
}

export const PATHS: readonly StKildaPath[] = [
  {
    id: "landing-path",
    name: "Jetty — Village Street",
    width: 2.6,
    points: [[16, 52], [8, 40], [20, 28], [0, 14], [-8, 3]],
    maxGrade: 0.24,
    fixedElev: { 0: JETTY_DECK, 4: 12.2 },
  },
  {
    id: "west-path",
    name: "Village — Mullach Mor Shoulder",
    width: 1.8,
    points: [[-150, 0], [-260, -60], [-360, -120], [-480, -170]],
    maxGrade: 0.45,
  },
  {
    id: "gleann-path",
    name: "Village — Gleann Mor",
    width: 2.0,
    points: [[150, 0], [190, -180], [198, -360], [200, -560], [192, -700], [185, -815]],
    maxGrade: 0.3,
  },
  {
    id: "conachair-path",
    name: "Gleann shoulder — Conachair Summit",
    width: 1.7,
    points: [[192, -700], [330, -730], [460, -720], [560, -680], [620, -640]],
    maxGrade: 0.62,
  },
  {
    id: "gob-path",
    name: "Conachair shoulder — Gob na h-Airde Viewpoint",
    width: 1.6,
    points: [[560, -680], [660, -610], [770, -470]],
    maxGrade: 0.6,
  },
  {
    id: "glenbay-path",
    name: "Gleann Mor — Glen Bay",
    width: 1.8,
    points: [[185, -815], [-60, -880], [-420, -860], [-720, -790], [-880, -710]],
    maxGrade: 0.35,
  },
  {
    id: "dun-path",
    name: "Dùn landing — summit",
    width: 1.6,
    points: [[188, 322], [210, 332], [232, 338]],
    maxGrade: 0.35,
  },
];

interface PathProfile {
  path: StKildaPath;
  elevations: number[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function buildProfiles(): PathProfile[] {
  return PATHS.map((path) => {
    const els = path.points.map(([x, z]) => terrainHeightWithoutPaths(x, z));
    if (path.fixedElev) {
      for (const [k, v] of Object.entries(path.fixedElev)) els[Number(k)] = v;
    }
    // Slope-clamp then smooth, twice.
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < els.length; i++) {
        const [ax, az] = path.points[i - 1];
        const [bx, bz] = path.points[i];
        const len = Math.max(1, Math.hypot(bx - ax, bz - az));
        const maxDelta = path.maxGrade * len;
        els[i] = Math.max(els[i - 1] - maxDelta, Math.min(els[i - 1] + maxDelta, els[i]));
      }
      for (let i = 1; i < els.length - 1; i++) {
        els[i] = els[i] * 0.5 + (els[i - 1] + els[i + 1]) * 0.25;
      }
    }
    if (path.fixedElev) {
      for (const [k, v] of Object.entries(path.fixedElev)) els[Number(k)] = v;
    }
    const xs = path.points.map((p) => p[0]);
    const zs = path.points.map((p) => p[1]);
    const m = 14;
    return {
      path,
      elevations: els,
      minX: Math.min(...xs) - m,
      maxX: Math.max(...xs) + m,
      minZ: Math.min(...zs) - m,
      maxZ: Math.max(...zs) + m,
    };
  });
}

export interface NearestPath {
  dist: number;
  elev: number;
  halfW: number;
}

function nearestPath(x: number, z: number, profiles: readonly PathProfile[]): NearestPath | null {
  let best: NearestPath | null = null;
  for (const pr of profiles) {
    if (x < pr.minX || x > pr.maxX || z < pr.minZ || z > pr.maxZ) continue;
    const pts = pr.path.points;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1];
      const [bx, bz] = pts[i];
      const vx = bx - ax;
      const vz = bz - az;
      const len2 = vx * vx + vz * vz;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / len2));
      const px = ax + vx * t;
      const pz = az + vz * t;
      const d = Math.hypot(x - px, z - pz);
      if (!best || d < best.dist) {
        best = {
          dist: d,
          elev: pr.elevations[i - 1] + (pr.elevations[i] - pr.elevations[i - 1]) * t,
          halfW: pr.path.width / 2,
        };
      }
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Terrain height composition                                          */
/* ------------------------------------------------------------------ */

function rectOutside(x: number, z: number, r: { minX: number; maxX: number; minZ: number; maxZ: number }): number {
  return Math.hypot(
    Math.max(r.minX - x, 0, x - r.maxX),
    Math.max(r.minZ - z, 0, z - r.maxZ),
  );
}

/** Coast relief + landing apron + jetty + village terraces (pre-path). */
export function terrainHeightWithoutPaths(x: number, z: number): number {
  let h = coastHeight(x, z);

  // Landing apron on the shore below the village street.
  const apron = rectOutside(x, z, { minX: 4, maxX: 30, minZ: 36, maxZ: 60 });
  if (apron < 9) {
    h += (0.55 - h) * (1 - smooth(0, 9, apron));
  }
  // Stone jetty deck running into the bay (top at JETTY_DECK).
  const jetty = rectOutside(x, z, { minX: 13, maxX: 19, minZ: 50, maxZ: 82 });
  if (jetty < 5) {
    h += (1.0 - h) * (1 - smooth(0, 5, jetty));
  }

  // Landing slope: graded shore-to-street ramp (no knoll between the
  // jetty apron and the village shelf).
  const landingSlope = rectOutside(x, z, { minX: -10, maxX: 34, minZ: 2, maxZ: 44 });
  if (landingSlope < 6) {
    const t = 1 - smooth(4, 44, z);
    const target = 0.55 + (streetElevAtX(x) - 0.55) * t;
    h += (target - h) * 0.92 * (1 - smooth(0, 6, landingSlope));
  }
  // Village street terrace (gentle contour blend; coastHeight already sits near streetElevAtX).
  if (x > -195 && x < 195 && z > -24 && z < 24) {
    const d = Math.abs(z);
    if (d < 18) {
      h += (streetElevAtX(x) - h) * 0.96 * (1 - smooth(2.0, 14, d));
    }
  }

  // Building pads.
  for (const p of VILLAGE_PADS) {
    const d = padOutside(x, z, p);
    if (d < 5) {
      h += (p.datum - h) * 0.99 * (1 - smooth(0, 5, d));
    }
  }

  return h;
}

let cachedProfiles: PathProfile[] | null = null;
function profiles(): PathProfile[] {
  if (!cachedProfiles) cachedProfiles = buildProfiles();
  return cachedProfiles;
}

/** Authoritative terrain height at (x, z) — mesh, walker and placements. */
export function groundHeight(x: number, z: number): number {
  let h = terrainHeightWithoutPaths(x, z);
  const np = nearestPath(x, z, profiles());
  if (np && np.dist < np.halfW + 4) {
    const w = 1 - smooth(np.halfW * 0.55, np.halfW + 4, np.dist);
    h += (np.elev - h) * 0.92 * w;
  }
  return h;
}

export function pathDistance(x: number, z: number): number {
  if (Math.abs(z) < 4 && x > -155 && x < 175) return Math.abs(z); // street
  const np = nearestPath(x, z, profiles());
  return np ? np.dist : Infinity;
}

/* ------------------------------------------------------------------ */
/* Cleits (deterministic placement; colliders from the same list)      */
/* ------------------------------------------------------------------ */

export interface Cleit {
  id: string;
  cluster: string;
  x: number;
  z: number;
  y: number;
  yaw: number;
  len: number;
  wid: number;
  h: number;
}

export interface CleitCluster {
  id: string;
  x: number;
  z: number;
  radius: number;
  count: number;
}

export const CLEIT_CLUSTERS: readonly CleitCluster[] = [
  { id: "village-upper", x: -140, z: -70, radius: 130, count: 120 },
  { id: "mullach-mor-shoulder", x: -430, z: -120, radius: 160, count: 110 },
  { id: "gleann-mor", x: 195, z: -800, radius: 140, count: 130 },
  { id: "conachair-slopes", x: 430, z: -560, radius: 180, count: 120 },
  { id: "oiseval-slopes", x: 170, z: -500, radius: 140, count: 80 },
  { id: "glenbay-coast", x: -650, z: -680, radius: 170, count: 100 },
  { id: "mullach-bi-slopes", x: -950, z: -150, radius: 180, count: 90 },
  { id: "dun", x: 232, z: 338, radius: 85, count: 35 },
];

function slopeAt(x: number, z: number): number {
  const e = 2.5;
  const dx = (groundHeight(x + e, z) - groundHeight(x - e, z)) / (2 * e);
  const dz = (groundHeight(x, z + e) - groundHeight(x, z - e)) / (2 * e);
  return Math.hypot(dx, dz);
}

function buildCleits(): Cleit[] {
  const rand = rng(15015);
  const out: Cleit[] = [];
  for (const c of CLEIT_CLUSTERS) {
    let placed = 0;
    let tries = 0;
    while (placed < c.count && tries < c.count * 30) {
      tries++;
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * c.radius;
      const x = c.x + Math.cos(a) * r;
      const z = c.z + Math.sin(a) * r;
      const y = groundHeight(x, z);
      if (y < 1.2) continue;
      if (slopeAt(x, z) > 0.55) continue;
      if (pathDistance(x, z) < 3.2) continue;
      let bad = false;
      for (const p of VILLAGE_PADS) {
        if (padOutside(x, z, p) < 2) {
          bad = true;
          break;
        }
      }
      if (bad) continue;
      out.push({
        id: `cleit-${c.id}-${placed}`,
        cluster: c.id,
        x,
        z,
        y,
        yaw: rand() * Math.PI * 2,
        len: 2.2 + rand() * 1.4,
        wid: 1.4 + rand() * 0.6,
        h: 1.1 + rand() * 0.4,
      });
      placed++;
    }
  }
  return out;
}

let cachedCleits: Cleit[] | null = null;
export function stKildaCleits(): Cleit[] {
  if (!cachedCleits) cachedCleits = buildCleits();
  return cachedCleits;
}

export function cleitColliders(): TerrainWalkerConfig["colliders"] {
  return stKildaCleits().map((c) => {
    const cos = Math.abs(Math.cos(c.yaw));
    const sin = Math.abs(Math.sin(c.yaw));
    const hx = (c.len / 2) * cos + (c.wid / 2) * sin;
    const hz = (c.len / 2) * sin + (c.wid / 2) * cos;
    return {
      minX: c.x - hx,
      maxX: c.x + hx,
      minZ: c.z - hz,
      maxZ: c.z + hz,
      minY: c.y - 0.8,
      maxY: c.y + c.h + 0.5,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Colliders, spawn, bounds, landmarks, walker                         */
/* ------------------------------------------------------------------ */

export const SPAWN = { x: 16, z: 60, yaw: 0 } as const;

export const WALK_BOUNDS = {
  minX: -1420,
  maxX: 1020,
  minZ: -1280,
  maxZ: 720,
} as const;

export const COLLIDERS: TerrainWalkerConfig["colliders"] = [
  // Jetty parapets + bollards (deck itself is terrain-raised).
  { minX: 12.7, maxX: 13.5, minZ: 52, maxZ: 80, minY: -1.5, maxY: JETTY_DECK + 0.55 },
  { minX: 18.5, maxX: 19.3, minZ: 52, maxZ: 80, minY: -1.5, maxY: JETTY_DECK + 0.55 },
  // Bollards stand at the deck edges (never mid-deck, and never on spawn).
  ...[56, 66, 76].flatMap((bz) =>
    [13.9, 18.1].map((bx) => ({
      minX: bx - 0.4,
      maxX: bx + 0.4,
      minZ: bz - 0.4,
      maxZ: bz + 0.4,
      minY: -0.5,
      maxY: JETTY_DECK + 0.75,
    })),
  ),
  // Village + Gleann Mor architecture, head-dyke, landing works.
  ...buildStKildaColliders(groundHeight),
  // Cleits.
  ...cleitColliders(),
];

export interface StKildaLandmark {
  id: string;
  letter: string;
  name: string;
  position: readonly [number, number];
  classification: string;
  description: string;
}

export const LANDMARKS: readonly StKildaLandmark[] = [
  {
    id: "stkilda-jetty",
    letter: "A",
    name: "Village Bay Jetty (1901)",
    position: [16, 62],
    classification: "Documented landing — the only real landing place",
    description:
      "Stone jetty in the lee of Dùn, built 1901. Every arrival and departure for generations passed over this deck; in any swell the landing could still be impossible.",
  },
  {
    id: "stkilda-village",
    letter: "B",
    name: "Village Bay Settlement",
    position: [-20, 0],
    classification: "Documented settlement — street of stone houses, c. 1862",
    description:
      "A single street of Highland-type stone houses above the bay — church, school and manse along the same street, byres behind. Mostly roofless since the 1930 evacuation; the eastern houses retain roofs.",
  },
  {
    id: "stkilda-cleits",
    letter: "C",
    name: "Cleit Fields",
    position: [-140, -70],
    classification: "Documented landscape — ~1,260 cleits on Hirta",
    description:
      "Dry-stone storage huts with earth-and-turf roofs, clustered above the village and scattered along the fowling routes. Birds, eggs, feathers, crops and peat were dried and kept in their through-ventilated walls.",
  },
  {
    id: "stkilda-gleann-mor",
    letter: "D",
    name: "Gleann Mor Settlement",
    position: [188, -825],
    classification: "Documented settlement — north coast valley",
    description:
      "The second protected settlement, in the valley below Oiseval and Conachair. Ruined houses within their enclosures, reached over the ridge from the village.",
  },
  {
    id: "stkilda-conachair",
    letter: "E",
    name: "Conachair Summit (430 m)",
    position: [620, -640],
    classification: "Documented high ground — highest sea cliff in Britain",
    description:
      "The island's roof. From the summit the precipice falls to Gob na h-Airde and the natural arch beyond; the fowling stations worked these cliffs by rope.",
  },
  {
    id: "stkilda-dun",
    letter: "F",
    name: "Dùn across the Caolas",
    position: [232, 338],
    classification: "Documented island — strait normally impassable",
    description:
      "Dùn shelters Village Bay across the Caolas an Dùin, a strait only ~50 m wide that is normally impassable. Swim, or watch the gannets.",
  },
  {
    id: "stkilda-return",
    letter: "G",
    name: "Return to the Archive",
    position: [16, 50],
    classification: "Archive field connection",
    description: "Close the field connection at the jetty and return to the Archive.",
  },
];

export const ST_KILDA_WALKER: TerrainWalkerConfig = {
  caseId: "case-15",
  height: groundHeight,
  // North Atlantic volume: the shared controller owns wading, surface
  // swimming and diving; depth derives from groundHeight so physics and
  // the visible seabed agree. ~10 C water — the shared cold response applies.
  water: {
    surfaceY: SEA_LEVEL,
    depthAt: (x, z) => Math.max(0, SEA_LEVEL - groundHeight(x, z)),
    temperatureC: 10,
  },
  colliders: COLLIDERS,
  spawn: SPAWN,
  bounds: WALK_BOUNDS,
};

export const ST_KILDA_TRAVERSAL = createTraversalAdapterFromWalker(ST_KILDA_WALKER, {
  notes:
    "Hirta (0.6x geographic scale): Village Bay landing and village, cleit fields, Gleann Mor valley, Conachair fowling paths and cliffs, Dùn across the Caolas strait",
});
