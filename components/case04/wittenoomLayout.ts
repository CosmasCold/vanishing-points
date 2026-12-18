/**
 * Ani macro-geography blockout (Phase 10.2) — layout-local coordinate frame:
 * origin at the Lion Gate threshold, +X east along the northern wall
 * frontage, +Z south into the plateau interior. Metres.
 *
 * This module remains the single spatial authority for case-04 (the file
 * name is retained from the previous Wittenoom implementation; internal
 * identifiers are not renamed for cosmetics). `groundHeight` is THE floor
 * function sampled by both the walker and the terrain geometry.
 *
 * Geography per docs/environments/case04/ANI_RESEARCH.md + ANI_SPATIAL_PRODUCTION_PLAN.md.
 * Blockout approximations (documented uncertainties, to be fixed against the
 * UNESCO nomination mapping before architectural detail):
 * - Plateau triangle: northern frontage X −420…420 at Z=0, converging to the
 *   southern rim Z=540 (west edge to (−250,540), east edge to (300,540)).
 * - Citadel rise +20 m at (30,465) is a planning estimate (sources agree the
 *   inner fortress/citadel is the highest ground; exact datum unsurveyed).
 * - Gorge floors −68 m (west, Tsaghkotsadzor) / −80 m (east, Akhuryan) are
 *   planning depths; rim-to-floor transitions span ~85 m.
 * - Wall line follows the documented northern Smbat II frontage; gate X
 *   positions and tower stations are blockout placements within the six-gate
 *   circuit (Mığmığ Creek, Acemağılı, Lion, Satrançlı, Kars, Uğurun).
 * - Phase 10.3: towers are semicircular drums (VirtualANI: numerous,
 *   closely set, often well above the curtain; Lion Gate flanked by twin
 *   lower towers); outer openings staggered vs inner except the Lion
 *   causeway axis. Exact stations/offsets remain estimates.
 * - The early (Ashot III) circuit is represented by three fragmentary stubs;
 *   its exact arc is not established by excavation.
 * No street grid is asserted: lanes are topographic desire lines only.
 * Phase 10.9.2 (ANI_CITADEL_SPATIAL_PLAN §4/§6/§9): citadel main entrance
 * moves from the centre-north gap (x 27..33) to the documented NW-corner
 * gateway (gap x -30.5..-23.2, slab-ramp paving deferred to construction).
 * The palace central-corridor axis is recorded in PALACE_CORRIDOR (no
 * interior geometry yet). Selected wall segments carry walkTop=true: their
 * colliders use the exact structure height as maxY so a future stair can
 * deliver the player onto the sanctioned wall-walk surface; every other
 * structure keeps the +3 m padding.
 */
export type Point = readonly [number, number];
export interface Road {
  name: string;
  points: readonly Point[];
  width: number;
}
export const ROADS: readonly Road[] = [
  {
    name: "Northern approach",
    points: [
      [-180, -420],
      [-180, -70],
      [-180, 0],
    ],
    width: 7,
  },
  {
    name: "Gate to citadel lane",
    points: [
      [-180, 0],
      [-150, 80],
      [-60, 180],
      [2, 266],
      [16, 300],
      [36, 318],
      [14, 330],
      [10, 346],
      [-16, 374],
      [-25, 394],
      [-27, 408],
      [-23, 426],
      [-24, 438],
      [-21, 446],
      [-17, 446],
    ],
    width: 5,
  },
  {
    name: "East frontage lane",
    points: [
      [-180, 8],
      [0, 10],
      [260, 8],
      [380, 6],
    ],
    width: 4,
  },
  {
    name: "West rim trail",
    points: [
      [-300, 40],
      [-330, 180],
      [-300, 320],
      [-275, 470],
    ],
    width: 3,
  },
  {
    name: "East rim trail to bridge spur",
    points: [
      [380, 30],
      [360, 160],
      [330, 300],
      [315, 430],
    ],
    width: 3,
  },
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
function segmentNearest(
  x: number,
  z: number,
  a: Point,
  b: Point,
): readonly [number, number, number] {
  const dx = b[0] - a[0],
    dz = b[1] - a[1];
  const t = Math.max(
    0,
    Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)),
  );
  const px = a[0] + t * dx,
    pz = a[1] + t * dz;
  return [Math.hypot(x - px, z - pz), px, pz] as const;
}
export function roadDistance(x: number, z: number) {
  let d = Infinity;
  for (const r of ROADS)
    for (let i = 1; i < r.points.length; i++)
      d = Math.min(
        d,
        segmentDistance(x, z, r.points[i - 1], r.points[i]) - r.width / 2,
      );
  return d;
}
export interface Structure {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  kind:
    | "house"
    | "postal"
    | "civic"
    | "shed"
    | "pad"
    | "wall"
    | "cathedral"
    | "church"
    | "palace"
    | "urban"
    | "citadelwall"
    | "bridge"
    | "colonnade"
    | "rockcut"
    | "lioncore"
    | "citcore"
    | "cavewall"
    | "stair"
    | "slab"
    | "parapet";
  /** Sanctioned wall-walk surface (Phase 10.9.2): collider maxY is the exact
   * structure height instead of the padded height+3. Opt-in per structure;
   * unset structures keep the padded convention. */
  walkTop?: boolean;
  /** Visual-shell driver only (Phase 10.9.4): the structure is drawn by the
   * blockout but contributes no collider — collision comes from decomposition
   * pieces (e.g. the hollowed west Lion tower's lioncore ring). */
  noCollider?: boolean;
}
/**
 * Phase 10.2 wall masses, Phase 10.3 frontage spans/towers, Phase 10.4
 * cathedral/citadel/urban clusters. Gates are 8 m gaps in the segments.
 * Urban placements are lane-offset clusters (no street grid asserted);
 * foundation plots use kind "pad" (visual only, no collider).
 */
function wallSegments(
  prefix: string,
  z: number,
  depth: number,
  height: number,
  spans: readonly (readonly [number, number])[],
  walkTopIndex?: number,
): Structure[] {
  return spans.map(([a, b], i) => ({
    id: `${prefix}-${i}`,
    x: (a + b) / 2,
    z,
    width: b - a,
    depth,
    height,
    kind: "wall" as const,
    ...(i === walkTopIndex ? { walkTop: true as const } : null),
  }));
}
/** Inner line: 8 m gate gaps at Mığmığ −395, Acemağılı −300, Lion −180, Satrançlı −40, Kars 260, Uğurun 380. */
const INNER_SPANS: readonly (readonly [number, number])[] = [
  [-420, -399],
  [-391, -304],
  [-296, -210], // west reach; the sanctioned run, tower and stub to the Lion jamb are explicit structures below (Phase 10.9.4)
  [-176, -44],
  [-36, 256],
  [264, 376],
  [384, 420],
];
/**
 * Outer line: openings staggered 13 m east of the inner line (documented
 * military arrangement at Ani) — except the Lion Gate, which stays on the
 * causeway axis. Stagger magnitude is a planning estimate.
 */
const OUTER_SPANS: readonly (readonly [number, number])[] = [
  [-420, -386],
  [-378, -291],
  [-283, -184],
  [-176, -31],
  [-23, 269],
  [277, 389],
  [397, 420],
];
// Switchback descent pads: rim (A) -> mid-slope bench (B) -> Secret Gate
// ledge. Graded by groundHeight like other pads; spacing ~6 m keeps the
// blended ramp continuous for the shared walker.
function descentPads(): Structure[] {
  // Switchback chosen by sampling the analytic face: south along a
  // constant-distance contour below the rim, then contour traverses down
  // to the mouth (a direct leg down the face crosses a noise chute;
  // contour legs keep the walked gradient in the shared slip zone).
  // Pads are small (5x4 m) and spaced 3 m so their grading blends overlap
  // into a continuous ramp on the steep face (larger pads left
  // flat-interior handover steps). A steep secret descent, honestly
  // signed by the shared footing model.
  const legs: [Point, Point][] = [
    [[-348, 268], [-339, 304]],
    [[-339, 304], [-326, 344]],
    [[-326, 344], [-362, 318]],
    [[-362, 318], [-374, 302]],
    [[-374, 302], [-396, 288]],
    [[-396, 288], [-408, 272]],
    [[-408, 272], [-440, 257]],
  ];
  const pts: Point[] = [];
  for (const [p, q] of legs) {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n = Math.floor(len / 3);
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1);
      pts.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return pts.map((p, i) => ({
    id: `ani-descent-${String(i).padStart(2, "0")}`,
    x: p[0], z: p[1], width: 5, depth: 4, height: 1, kind: "pad" as const,
  }));
}

// Rim rocks just outside the plateau lips (west/east edges), deterministic
// by index. Skipped near the descent-path start and cave mouths so the
// authored features stay clear. Sizes stay low (1.4-2.4 m) so colliders
// read as boulders at the rim, not walls.
function rimRocks(): Structure[] {
  const out: Structure[] = [];
  const skipW = (z: number) => (z > 246 && z < 290) || (z > 142 && z < 172) || (z > 322 && z < 352) || (z > 432 && z < 462);
  let wi = 0;
  for (let z = 34; z < 514; z += 17 + ((wi * 37) % 9)) {
    if (!skipW(z)) {
      const ex = -420 + 170 * (z / 540);
      out.push({
        id: `ani-rimrock-w${String(wi).padStart(2, "0")}`,
        x: ex - 0.9557 * 1.8, z: z + 0.3008 * 1.8,
        width: 1.6 + ((wi * 53) % 10) / 10 * 1.5, depth: 1.5 + ((wi * 71) % 10) / 10 * 1.4,
        height: 1.3 + ((wi * 29) % 10) / 10 * 1.1, kind: "rockcut",
      });
    }
    wi++;
  }
  let ei = 0;
  for (let z = 40; z < 514; z += 18 + ((ei * 41) % 9)) {
    const ex = 420 - 120 * (z / 540);
    out.push({
      id: `ani-rimrock-e${String(ei).padStart(2, "0")}`,
      x: ex + 0.9762 * 1.8, z: z + 0.2169 * 1.8,
      width: 1.6 + ((ei * 61) % 10) / 10 * 1.5, depth: 1.5 + ((ei * 43) % 10) / 10 * 1.4,
      height: 1.3 + ((ei * 31) % 10) / 10 * 1.1, kind: "rockcut",
    });
    ei++;
  }
  return out;
}

/**
 * Phase 10.8: the cathedral shell as real wall masses, so the interior is
 * walkable with the shared solver. Exterior extents are unchanged from
 * Phase 10.4 (west face x 22.85, east body face x 50.95, outer faces
 * z 268.05 / 291.95, eaves 17 m at the plateau datum).
 *
 * Plan, per Karapetian/VirtualANI (34.3 x 21.9 m, three-aisled basilica with
 * a projecting polygonal apse):
 * - West wall split by the main portal (3.4 m clear, z 278.3..281.7).
 * - North wall split by the north portal (2.6 m clear, x 45.7..48.3) and
 *   stepped down to 9.2 m over the 1988 NW breach (x 24.25..32.0).
 * - South wall split by the south portal (same clear width and x band).
 * - East wall in two strips flanking a five-chord polygonal apse of 6.2 m
 *   outer radius about (50.95, 280); apse colliders are AABB approximations
 *   of each chord (they overhang the curve by < 0.6 m at the corners).
 * - Two arcade rows (z 274.4 / 285.8, piers 1.2 m square at x 31 / 36.5 / 42)
 *   leaving an 11.4 m nave between 4.2 m side aisles; the bays stay open.
 * Wall thickness 1.4 m throughout; the floor is `groundHeight` (no separate
 * floor plate and no interior collider).
 */
function cathedralPieces(): Structure[] {
  const X0 = 22.85, XW = 24.25, XE = 50.95;
  const ZN = 268.05, ZS = 291.95, ZIN_N = 269.45, ZIN_S = 290.55;
  const PZ = 280, PW = 3.4, PXN = 45.7, PXE = 48.3;
  const out: Structure[] = [];
  const push = (
    id: string,
    x1: number,
    x2: number,
    z1: number,
    z2: number,
    height: number,
  ) =>
    out.push({
      id,
      x: (x1 + x2) / 2,
      z: (z1 + z2) / 2,
      width: x2 - x1,
      depth: z2 - z1,
      height,
      kind: "cathedral" as const,
    });
  push("ani-cathedral-w-n", X0, XW, ZN, PZ - PW / 2, 17);
  push("ani-cathedral-w-s", X0, XW, PZ + PW / 2, ZS, 17);
  push("ani-cathedral-n-breach", XW, 32, ZN, ZIN_N, 9.2);
  push("ani-cathedral-n-w", 32, PXN, ZN, ZIN_N, 17);
  push("ani-cathedral-n-e", PXE, XE, ZN, ZIN_N, 17);
  push("ani-cathedral-s-w", XW, PXN, ZIN_S, ZS, 17);
  push("ani-cathedral-s-e", PXE, XE, ZIN_S, ZS, 17);
  push("ani-cathedral-e-n", XE - 1.4, XE, ZIN_N, 273.8, 17);
  push("ani-cathedral-e-s", XE - 1.4, XE, 286.2, ZIN_S, 17);
  for (let zi = 0; zi < 2; zi++)
    for (let xi = 0; xi < 3; xi++)
      push(
        `ani-cathedral-pier-${zi}-${xi}`,
        [31, 36.5, 42][xi] - 0.6,
        [31, 36.5, 42][xi] + 0.6,
        [274.4, 285.8][zi] - 0.6,
        [274.4, 285.8][zi] + 0.6,
        7,
      );
  const n = 5, rOut = 6.2, thick = 1.4;
  for (let i = 0; i < n; i++) {
    const am = -Math.PI / 2 + ((i + 0.5) * Math.PI) / n;
    const chord = 2 * rOut * Math.sin(Math.PI / (2 * n));
    const rMid = rOut * Math.cos(Math.PI / (2 * n)) - thick / 2;
    out.push({
      id: `ani-cathedral-apse-${i}`,
      x: XE + Math.cos(am) * rMid,
      z: PZ + Math.sin(am) * rMid,
      // AABB of the rotated chord: the blockout rotates each chord box by
      // -(am + PI/2), so the x extent follows sin(am) and the z extent
      // cos(am). Phase 10.8 had these swapped, which turned the apse colliders
      // 90° and walled off the sanctuary centre.
      width: Math.abs(chord * Math.sin(am)) + Math.abs(thick * Math.cos(am)),
      depth: Math.abs(chord * Math.cos(am)) + Math.abs(thick * Math.sin(am)),
      height: 17,
      kind: "cathedral" as const,
    });
  }
  return out;
}

// Phase 10.9.3: palace decomposition around the walkable central corridor.
// Exterior walls (1.4 m, h 8.5) enclose suites 10.4 m deep N/S of the
// corridor band (partitions z 444.0..444.9 / 447.1..448.0, clear width
// 2.2 m, h 5.2 ruined). Suite masses are back bands (6 m deep, h 8.5)
// plus front blocks (h 6.5) leaving three shallow vestibule pockets
// (2.6 m deep) behind partition openings: two north (x -1..3.2 and
// 27..31.2 — the documented openings into the northern half, the eastern
// one at the corridor's east end) and one south (x 8..11.2 — the narrower
// southward passage). Suites beyond the pockets stay solid masses this
// phase (deferred). West wall carries the 2.2 m entrance gap aligned with
// the corridor clear width; its header is visual dressing only.
function palacePieces(): Structure[] {
  const p = (id: string, x: number, z: number, width: number, depth: number, height: number): Structure => ({
    id, x, z, width, depth, height, kind: "palace",
  });
  return [
    // Exterior walls.
    p("ani-palace-wall-n", 12.5, 434.7, 59, 1.4, 8.5),
    p("ani-palace-wall-s", 12.5, 457.3, 59, 1.4, 8.5),
    p("ani-palace-wall-w-n", -16.3, 439.45, 1.4, 10.9, 8.5),
    p("ani-palace-wall-w-s", -16.3, 452.55, 1.4, 10.9, 8.5),
    p("ani-palace-wall-e", 41.3, 446, 1.4, 24, 8.5),
    // North suite mass: back band + front blocks with two vestibule slots.
    p("ani-palace-north-back", 12.5, 438.4, 59, 6, 8.5),
    p("ani-palace-north-front-w", -9, 442.7, 16, 2.6, 6.5),
    p("ani-palace-north-front-mid", 15.1, 442.7, 23.8, 2.6, 6.5),
    p("ani-palace-north-front-e", 36.6, 442.7, 10.8, 2.6, 6.5),
    // South suite mass: back band + front blocks with one vestibule slot.
    p("ani-palace-south-back", 12.5, 453.6, 59, 6, 8.5),
    p("ani-palace-south-front-w", -4.5, 449.3, 25, 2.6, 6.5),
    p("ani-palace-south-front-e", 26.6, 449.3, 30.8, 2.6, 6.5),
    // Corridor partitions (openings aligned with the vestibule slots).
    p("ani-palace-part-n-w", -8.3, 444.45, 14.6, 0.9, 5.2),
    p("ani-palace-part-n-mid", 15.1, 444.45, 23.8, 0.9, 5.2),
    p("ani-palace-part-n-e", 35.9, 444.45, 9.4, 0.9, 5.2),
    p("ani-palace-part-s-w", -3.8, 447.55, 23.6, 0.9, 5.2),
    p("ani-palace-part-s-e", 25.9, 447.55, 29.4, 0.9, 5.2),
  ];
}

// Phase 10.9.4: hollow west Lion tower with an L-flight stair to the
// sanctioned wall-walk reach. The ani-lion-tower-w structure record stays as
// the visual shell driver (drum + back mass in the blockout, twin to
// ani-lion-tower-e) but carries no collider; collision and walking surfaces
// come from these pieces:
// - kind "lioncore": wall-ring masses (real colliders, padded convention);
// - kind "stair": tread/top-landing masses — walking surfaces only, no
//   collider (the shared solver reads tread tops through the adapter height
//   function over LION_SURFACES; a tread collider would block descent);
// - kind "slab": landing/roof plates — surfaces only, no collider;
// - kind "parapet": stair guards + wall-walk parapet, exact-top (walkTop)
//   colliders so they block at their visible height.
// Datums are sampled literals (mirrors PALACE_FLOOR): the analytic terrain
// field is fixed, so groundHeight at the tower/run centres is constant.
// Rise chamber->walk datum 7.1975 m over 32 risers of 0.2249 m (shared limit
// step.maxRise 0.281); goings 0.34/0.30 m (limit minTread 0.231); flight
// slopes 33.5/36.8 deg (limit stairRad 44 deg).
const LION_TOWER_BASE_Y = -0.466;
const LION_RUN_BASE_Y = -0.4529; // groundHeight(-201.125,0) sampled with pieces in place
export const LION_FLOOR_Y = -0.4704;
/** Walk-surface datum: sanctioned-run slab top (bay top pinned at +7, slab +0.18). */
const LION_DATUM_Y = LION_RUN_BASE_Y + 7.18;
/** Pinned bay top for the sanctioned run's visual wall mass (slab sits above). */
export const LION_RUN_TOP_Y = LION_RUN_BASE_Y + 7;
const LION_TOP_Y = LION_TOWER_BASE_Y + 8.5;
export interface LionSurface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
}
function buildLionTower(): { pieces: Structure[]; surfaces: LionSurface[] } {
  const pieces: Structure[] = [];
  const surfaces: LionSurface[] = [];
  const TOP = LION_TOP_Y,
    DATUM = LION_DATUM_Y,
    FLOOR = LION_FLOOR_Y;
  const RISER = (DATUM - FLOOR) / 32;
  const L1 = FLOOR + 16 * RISER;
  const piece = (
    id: string,
    x1: number,
    x2: number,
    z1: number,
    z2: number,
    topY: number,
    kind: Structure["kind"],
    baseY: number = LION_TOWER_BASE_Y,
    walkTop = false,
  ) =>
    pieces.push({
      id,
      x: (x1 + x2) / 2,
      z: (z1 + z2) / 2,
      width: x2 - x1,
      depth: z2 - z1,
      height: topY - baseY,
      kind,
      ...(walkTop ? { walkTop: true as const } : null),
    });
  const surf = (x1: number, x2: number, z1: number, z2: number, topY: number) =>
    surfaces.push({ minX: x1, maxX: x2, minZ: z1, maxZ: z2, topY });
  // Wall ring (footprint x -192.25..-185.75, z -5.25..3.25; chamberside faces
  // at x -191.35/-186.65, z -4.35/2.35). The north pieces step back to stay
  // inside the drum shell (centre (-189,-1.75), radius 3.25..3.43); the
  // shoulder masses at x beyond +-2.2 from centre form the D-plan tower
  // sides where the shell's back mass meets the drum. South door slot
  // x -188.1..-186.9 (1.2 m) between the flanks; west parapet notch
  // z 0.9..1.75 at walk datum onto the sanctioned run (ani-inner-wall-2w).
  piece("ani-lionw-n-ctr", -190.1, -187.9, -4.75, -4.35, TOP, "lioncore");
  piece("ani-lionw-n-side-e", -187.9, -186.8, -4.08, -3.9, TOP, "lioncore");
  piece("ani-lionw-n-side-w", -191.2, -190.1, -4.08, -3.9, TOP, "lioncore");
  piece("ani-lionw-sh-e", -186.8, -185.75, -3.18, -1.75, TOP, "lioncore");
  piece("ani-lionw-sh-w", -192.25, -191.2, -3.18, -1.75, TOP, "lioncore");
  // Corner fillers between the stepped north side pieces and the shoulders:
  // without them the ring has see-through notches at the NE/NW corners.
  piece("ani-lionw-ne", -186.8, -185.75, -3.9, -3.18, TOP, "lioncore");
  piece("ani-lionw-nw", -192.25, -191.2, -3.9, -3.18, TOP, "lioncore");
  piece("ani-lionw-e", -186.65, -185.75, -1.75, 2.35, TOP, "lioncore");
  piece("ani-lionw-w-n", -192.25, -191.35, -1.75, 0.9, TOP, "lioncore");
  // Threshold mass sits 0.08 below the walk datum (worn stone): its exact-top
  // collider must stay below datum feet or the flush crossing blocks.
  piece("ani-lionw-w-door", -192.25, -191.35, 0.9, 1.75, DATUM - 0.08, "lioncore", LION_TOWER_BASE_Y, true);
  piece("ani-lionw-w-s", -192.25, -191.35, 1.75, 2.35, TOP, "lioncore");
  piece("ani-lionw-s-w", -192.25, -188.1, 2.35, 3.25, TOP, "lioncore");
  piece("ani-lionw-s-e", -186.9, -185.75, 2.35, 3.25, TOP, "lioncore");
  // Threshold surface extends 0.32 east of the mass face (see top-tread note).
  surf(-192.25, -191.03, 0.9, 1.75, DATUM); // threshold under the west notch
  surf(-210, -192.25, -1.75, 1.75, DATUM); // sanctioned wall-walk run top
  // Flight 1: east strip rising northward from the chamber door corner.
  const F1X1 = -187.95,
    F1X2 = -186.65,
    G1 = 0.34;
  for (let i = 0; i < 16; i++) {
    const z2 = 2.35 - i * G1,
      z1 = z2 - G1,
      top = FLOOR + (i + 1) * RISER;
    piece(`ani-lionw-st1-${i}`, F1X1, F1X2, z1, z2, top, "stair");
    surf(F1X1, F1X2, z1, z2, top);
  }
  // Half landing (slab) at the north end; side rects step to the north wall.
  piece("ani-lionw-land1-ctr", -190.1, -187.95, -4.35, -2.69, L1, "slab");
  piece("ani-lionw-land1-e", -187.9, -186.8, -3.9, -3.09, L1, "slab");
  piece("ani-lionw-land1-w", -191.2, -190.1, -3.9, -3.09, L1, "slab");
  surf(-190.1, -187.9, -4.35, -2.69, L1);
  surf(-187.9, -186.8, -3.9, -3.09, L1);
  surf(-191.2, -190.1, -3.9, -3.09, L1);
  // Flight 2: west strip rising back southward; 15 treads + top landing.
  const F2X1 = -191.35,
    F2X2 = -190.05,
    G2 = 0.3;
  for (let j = 0; j < 15; j++) {
    const z1 = -3.09 + j * G2,
      z2 = z1 + G2,
      top = L1 + (j + 1) * RISER;
    piece(`ani-lionw-st2-${j}`, F2X1, F2X2, z1, z2, top, "stair");
    // Top tread's surface stops 0.32 short of the threshold mass face and the
    // threshold surface reaches east to meet it, so the final step up to the
    // datum happens before the body disk overlaps the threshold mass.
    surf(j === 14 ? -191.03 : F2X1, F2X2, z1, z2, top);
  }
  piece("ani-lionw-land2", F2X1, F2X2, 1.41, 2.35, DATUM, "stair");
  surf(F2X1, F2X2, 1.41, 2.35, DATUM);
  // Roof slab over the well between the flights, flush with the walk datum.
  piece("ani-lionw-roof", -190.05, -187.75, -4.35, 2.35, DATUM, "slab");
  surf(-190.05, -187.75, -4.35, 2.35, DATUM);
  // Stair guards (well edges), stepped segments with exact-top colliders.
  for (let k = 0; k < 4; k++) {
    const z2 = 2.35 - k * 4 * G1,
      // Top segment stops short of the top tread: the flight opens west onto
      // the half landing there (turn lane along z ~-3.2, radius-clear of the
      // north side pieces' faces and of this guard alike).
      z1 = k === 3 ? -2.75 : z2 - 4 * G1,
      top = FLOOR + (k === 3 ? 15 : 4 * k + 4) * RISER + 0.9;
    piece(`ani-lionw-gd1-${k}`, -188.18, -187.92, z1, z2, top, "parapet", LION_TOWER_BASE_Y, true);
  }
  for (let k = 0; k < 4; k++) {
    const j0 = 4 * k,
      j1 = Math.min(4 * k + 3, 14),
      // First segment starts at tread 1: the flight arrives from the half
      // landing at tread 0, and the guard's radius expansion must not intrude
      // into the landing turn lane (z ~-3.2).
      z1 = k === 0 ? -2.79 : -3.09 + j0 * G2,
      z2 = -3.09 + (j1 + 1) * G2,
      top = L1 + (j1 + 1) * RISER + 0.9;
    piece(`ani-lionw-gd2-${k}`, -190.08, -189.82, z1, z2, top, "parapet", LION_TOWER_BASE_Y, true);
  }
  // No guard on the half landing's south edge: the turn lane between the
  // flight mouths is narrower than walker + guard; an unwary step south
  // falls to the chamber floor under the shared fall model.
  piece("ani-lionw-gdr-w", -190.05, -189.7, -4.35, 1.41, DATUM + 0.9, "parapet", LION_TOWER_BASE_Y, true);
  piece("ani-lionw-gdr-e", -188.1, -187.75, -4.35, 2.35, DATUM + 0.9, "parapet", LION_TOWER_BASE_Y, true);
  // Wall-walk parapet on the outer (north) edge of the sanctioned run only.
  for (let k = 0; k < 3; k++) {
    const x1 = -210 + (k * 17.75) / 3,
      x2 = -210 + ((k + 1) * 17.75) / 3;
    piece(`ani-lion-runpar-${k}`, x1, x2, -1.75, -1.2, DATUM + 0.95, "parapet", LION_RUN_BASE_Y, true);
  }
  return { pieces, surfaces };
}
const lionTowerBuild = buildLionTower();
/** Elevated walking surfaces inside the west Lion tower + sanctioned run
 * (Phase 10.9.4): tread/landing/roof/walk tops read by the walker adapter. */
export const LION_SURFACES: readonly LionSurface[] = lionTowerBuild.surfaces;

// Phase 10.9.5: northern citadel defensive circuit. The sanctioned walk is
// the `ani-citwall-n` slab (x -16.8..90.5) at CIT_DATUM_Y, reached from the
// citadel court by an L-flight stair inside the hollowed NE corner tower
// (9x9 m footprint — the only north-line tower whose interior fits a
// standard-limit stair: rise 8.13 m over 30 risers of 0.271 m, limits
// step.maxRise 0.281 / minTread 0.231 / stairRad 44 deg). The mid-run gate
// towers gw/ge (6.4x6.4 m) cannot fit that stair (flights + landings need
// ~7.2 m of run in a 4.2 m interior), so they stay solid and the walk
// bypasses them on stone galleries wrapping their south faces (the
// landing-bypass arrangement recorded in plan §11.4). The NW gate tower
// (also 6.4 m) forms the west terminus. Parapets carry colliders only on
// the authorized slab segments and gallery outer edges.
const CIT_BASE_Y = 16.93497888206362; // groundHeight(36.85, 408)
/** Walk-slab datum: pinned bay top (CIT_RUN_TOP_Y) + 0.18 slab; 0.02 above
 * the segment's exact-top collider (CIT_BASE_Y + 5.5) so feet never block. */
export const CIT_DATUM_Y = CIT_BASE_Y + 5.52;
/** Pinned bay top for the sanctioned citwall-n visual mass (slab above). */
export const CIT_RUN_TOP_Y = CIT_DATUM_Y - 0.18;
const CIT_NE_BASE_Y = 14.326456778749206; // groundHeight(95, 408), flat pad
function buildCitadelNorth(): { pieces: Structure[]; surfaces: LionSurface[] } {
  const pieces: Structure[] = [];
  const surfaces: LionSurface[] = [];
  const TOP = CIT_NE_BASE_Y + 9.5,
    DATUM = CIT_DATUM_Y,
    FLOOR = CIT_NE_BASE_Y;
  const RISER = (DATUM - FLOOR) / 30;
  const L1 = FLOOR + 20 * RISER;
  const piece = (
    id: string,
    x1: number,
    x2: number,
    z1: number,
    z2: number,
    topY: number,
    kind: Structure["kind"],
    baseY: number = CIT_NE_BASE_Y,
    walkTop = false,
  ) =>
    pieces.push({
      id,
      x: (x1 + x2) / 2,
      z: (z1 + z2) / 2,
      width: x2 - x1,
      depth: z2 - z1,
      height: topY - baseY,
      kind,
      ...(walkTop ? { walkTop: true as const } : null),
    });
  const surf = (x1: number, x2: number, z1: number, z2: number, topY: number) =>
    surfaces.push({ minX: x1, maxX: x2, minZ: z1, maxZ: z2, topY });
  // Ring (footprint x 90.5..99.5, z 403.5..412.5; chamber faces at
  // x 91.5/98.5, z 404.5/411.5). Ground door in the WEST ring south
  // portion (slot z 410.3..411.5) opening on the court — a south door
  // would discharge into the east-wall mass (x 93.5..96.5) directly
  // south of the tower (found in 10.9.5 captures); the west threshold
  // notch z 408.4..409.5 at walk datum meets the citwall-n slab (its
  // top is 0.08 below datum, worn stone).
  piece("ani-ctne-n", 90.5, 99.5, 403.5, 404.5, TOP, "citcore");
  piece("ani-ctne-e", 98.5, 99.5, 404.5, 411.5, TOP, "citcore");
  piece("ani-ctne-s", 90.5, 99.5, 411.5, 412.5, TOP, "citcore");
  piece("ani-ctne-w-n", 90.5, 91.5, 404.5, 408.4, TOP, "citcore");
  piece("ani-ctne-w-threshold", 90.5, 91.5, 408.4, 409.5, DATUM - 0.08, "citcore", CIT_NE_BASE_Y, true);
  piece("ani-ctne-w-mid", 90.5, 91.5, 409.5, 410.3, TOP, "citcore");
  // (south jamb of the door slot is the south ring piece itself; the
  // slot is z 410.3..411.5, clear of the south piece expansion band
  // z >= 411.18 that would otherwise poison Flight 1 tread 0.)
  surf(90.5, 91.82, 408.4, 409.5, DATUM); // threshold under the west notch
  // Flight 1: west strip rising northward from the west door (20
  // treads). The walker enters heading east and mounts tread 0
  // straight ahead, then turns north up the strip (Lion precedent).
  const F1X1 = 91.5,
    F1X2 = 92.8,
    G1 = 0.3;
  for (let i = 0; i < 20; i++) {
    const z2 = 411.18 - i * G1,
      z1 = z2 - G1,
      top = FLOOR + (i + 1) * RISER;
    piece(`ani-ctne-st1-${i}`, F1X1, F1X2, z1, z2, top, "stair");
    surf(F1X1, F1X2, z1, z2, top);
  }
  // Half landing at the north end.
  piece("ani-ctne-land1", 91.5, 98.5, 404.5, 405.5, L1, "slab");
  surf(91.5, 98.5, 404.5, 405.5, L1);
  // Flight 2: east strip rising back southward (10 treads) + top
  // landing at the south-east; the walker crosses the roof slab
  // westward and the datum bridge over Flight 1 to the west notch.
  const F2X1 = 97.2,
    F2X2 = 98.5,
    G2 = 0.29;
  for (let j = 0; j < 10; j++) {
    const z1 = 405.5 + j * G2,
      z2 = z1 + G2,
      top = L1 + (j + 1) * RISER;
    piece(`ani-ctne-st2-${j}`, F2X1, F2X2, z1, z2, top, "stair");
    surf(F2X1, F2X2, z1, z2, top);
  }
  piece("ani-ctne-land2", F2X1, F2X2, 408.4, 409.5, DATUM, "stair");
  surf(F2X1, F2X2, 408.4, 409.5, DATUM);
  // Roof slab over the well between the flights, flush with the walk
  // datum, plus the datum bridge over Flight 1 to the west notch.
  piece("ani-ctne-roof", 92.8, 97.2, 404.5, 411.5, DATUM, "slab");
  surf(92.8, 97.2, 404.5, 411.5, DATUM);
  piece("ani-ctne-bridge", 91.5, 92.8, 408.4, 409.5, DATUM, "slab");
  surf(91.5, 92.8, 408.4, 409.5, DATUM);
  // Stair guards (well edges), stepped segments with exact-top colliders.
  for (let k = 0; k < 4; k++) {
    const z2 = 411.18 - k * 5 * G1,
      z1 = k === 3 ? 405.48 : z2 - 5 * G1,
      top = FLOOR + (k === 3 ? 20 : 5 * k + 5) * RISER + 0.9;
    piece(`ani-ctne-gd1-${k}`, 92.8, 93.06, z1, z2, top, "parapet", CIT_NE_BASE_Y, true);
  }
  const gd2Groups: [number, number][] = [
    [0, 2],
    [3, 5],
    [6, 7],
    [8, 9],
  ];
  gd2Groups.forEach(([j0, j1], k) => {
    const z1 = k === 0 ? 405.5 + G2 : 405.5 + j0 * G2,
      z2 = 405.5 + (j1 + 1) * G2,
      top = L1 + (j1 + 1) * RISER + 0.9;
    piece(`ani-ctne-gd2-${k}`, 96.94, 97.2, z1, z2, top, "parapet", CIT_NE_BASE_Y, true);
  });
  // Roof-edge guards; the west guard breaks at the datum bridge and
  // the east guard breaks at the top landing (entry gaps). Bridge
  // guards fence the crossing over Flight 1.
  piece("ani-ctne-gdr-w-n", 92.8, 93.15, 404.5, 408.35, DATUM + 0.9, "parapet", CIT_NE_BASE_Y, true);
  piece("ani-ctne-gdr-w-s", 92.8, 93.15, 409.5, 411.5, DATUM + 0.9, "parapet", CIT_NE_BASE_Y, true);
  piece("ani-ctne-gdr-e", 96.85, 97.2, 409.5, 411.5, DATUM + 0.9, "parapet", CIT_NE_BASE_Y, true);
  piece("ani-ctne-gbr-n", 91.5, 92.8, 408.05, 408.4, DATUM + 0.9, "parapet", CIT_NE_BASE_Y, true);
  piece("ani-ctne-gbr-s", 91.5, 92.8, 409.5, 409.85, DATUM + 0.9, "parapet", CIT_NE_BASE_Y, true);
  return { pieces, surfaces };
}
const citNorthBuild = buildCitadelNorth();
/** Walking surfaces of the northern circuit (Phase 10.9.5): the citwall-n
 * slab, the two tower-bypass galleries, and the NE tower stair system. */
export const CIT_SURFACES: readonly LionSurface[] = [
  { minX: -16.8, maxX: 90.5, minZ: 406.5, maxZ: 409.5, topY: CIT_DATUM_Y },
  { minX: 18.8, maxX: 29.2, minZ: 411.2, maxZ: 413.0, topY: CIT_DATUM_Y },
  { minX: 18.8, maxX: 20.8, minZ: 409.5, maxZ: 411.2, topY: CIT_DATUM_Y },
  { minX: 27.2, maxX: 29.2, minZ: 409.5, maxZ: 411.2, topY: CIT_DATUM_Y },
  { minX: 30.8, maxX: 41.2, minZ: 411.2, maxZ: 413.0, topY: CIT_DATUM_Y },
  { minX: 30.8, maxX: 32.8, minZ: 409.5, maxZ: 411.2, topY: CIT_DATUM_Y },
  { minX: 39.2, maxX: 41.2, minZ: 409.5, maxZ: 411.2, topY: CIT_DATUM_Y },
  ...citNorthBuild.surfaces,
];

// Phase 10.9.5: Cave W2 rock-cut interior (plan §7). One short passage,
// a bend, and one small irregular chamber carved into the soft grey ash
// below the tuff cap, collapse-terminated at its far end — no network, no
// connection to the Secret Gate (documented separate feature). The
// exterior mouth mass (ani-cave-w2 record) becomes a shell driver; the
// interior is built from rockcut wall masses, parapet-kind ceiling plates
// (their collider minY = top-1.05 keeps the slope above blocked while the
// walker passes underneath) and slab floor plates read through
// CAVE_SURFACES. Ceiling lit heights solve minY = FLOOR + 2.10 at each
// plate centre's terrain height (sampled literals).
export const CAVE_FLOOR_Y = -48.86953840450398; // groundHeight(-376, 337) with pieces in place
export const CAVE_BASE_Y = CAVE_FLOOR_Y - 3;
function buildCaveW2(): { pieces: Structure[]; surfaces: LionSurface[] } {
  const pieces: Structure[] = [];
  const surfaces: LionSurface[] = [];
  const FLOOR = CAVE_FLOOR_Y;
  const piece = (
    id: string,
    x1: number,
    x2: number,
    z1: number,
    z2: number,
    topY: number,
    kind: Structure["kind"],
  ) =>
    pieces.push({
      id,
      x: (x1 + x2) / 2,
      z: (z1 + z2) / 2,
      width: x2 - x1,
      depth: z2 - z1,
      height: topY - CAVE_BASE_Y,
      kind,
    });
  const ceil = (id: string, x1: number, x2: number, z1: number, z2: number, gy: number) =>
    pieces.push({
      id,
      x: (x1 + x2) / 2,
      z: (z1 + z2) / 2,
      width: x2 - x1,
      depth: z2 - z1,
      // minY = (FLOOR + gy)/2 + 1.95: midway between the chamber walker's
      // head span and the slope walker's, so both tests pass at any gy.
      height: 3.0 + (FLOOR - gy) / 2,
      kind: "parapet",
    });
  const surf = (x1: number, x2: number, z1: number, z2: number, topY: number) =>
    surfaces.push({ minX: x1, maxX: x2, minZ: z1, maxZ: z2, topY });
  const WALL_TOP = FLOOR + 2.9;
  // Wall masses around passage + bend + chamber (interior faces stepped
  // for an irregular, hand-cut plan).
  piece("ani-cavew2-wall-n", -376.8, -364.4, 335.1, 336.3, WALL_TOP, "cavewall");
  piece("ani-cavew2-wall-s-pass", -375.4, -370.2, 337.7, 338.9, WALL_TOP, "cavewall");
  piece("ani-cavew2-wall-bend-s", -370.2, -368.2, 338.9, 340.1, WALL_TOP, "cavewall");
  piece("ani-cavew2-wall-ch-west", -369.4, -368.2, 338.9, 342.3, WALL_TOP, "cavewall");
  piece("ani-cavew2-wall-ch-east1", -365.6, -364.4, 335.1, 339.0, WALL_TOP, "cavewall");
  piece("ani-cavew2-wall-ch-east2", -365.9, -364.4, 339.0, 343.1, WALL_TOP, "cavewall");
  piece("ani-cavew2-wall-back", -369.4, -364.4, 341.9, 343.1, WALL_TOP, "cavewall");
  // Collapse rubble sealing the chamber's far (south) end.
  piece("ani-cavew2-rubble", -368.2, -365.6, 341.1, 341.9, FLOOR + 1.5, "cavewall");
  // Facade jambs flanking the mouth opening (passage width z 336.3..337.7).
  piece("ani-cavew2-jamb-n", -376.8, -375.4, 335.1, 336.3, FLOOR + 4.6, "cavewall");
  piece("ani-cavew2-jamb-s", -376.8, -375.4, 337.7, 338.9, FLOOR + 4.6, "cavewall");
  // Lintel plate over the opening (parapet-kind: collider sits above the
  // walker's head span, visual band drawn by the cave branch).
  pieces.push({
    id: "ani-cavew2-lintel",
    x: -376.1,
    z: 337.0,
    width: 1.4,
    depth: 1.4,
    height: 3.15,
    kind: "parapet",
  });
  // Ceiling plates (gy = sampled terrain at each plate centre).
  ceil("ani-cavew2-ceil-p", -375.4, -370.2, 336.3, 337.7, -48.85867650247293);
  ceil("ani-cavew2-ceil-b", -370.2, -368.2, 336.3, 338.9, -45.012594314336624);
  ceil("ani-cavew2-ceil-c1", -368.2, -365.6, 336.3, 339.0, -43.81118693899913);
  ceil("ani-cavew2-ceil-c2", -368.2, -365.6, 339.0, 341.9, -43.81118693899913);
  // Floor plates (walking surfaces only, drawn by the cave branch).
  piece("ani-cavew2-floor-p", -377.5, -370.2, 336.1, 337.9, FLOOR + 0.02, "slab");
  piece("ani-cavew2-floor-b", -370.2, -368.0, 336.1, 339.1, FLOOR + 0.02, "slab");
  piece("ani-cavew2-floor-c", -368.2, -365.4, 336.1, 342.1, FLOOR + 0.02, "slab");
  surf(-377.5, -370.2, 336.3, 337.7, FLOOR);
  surf(-370.2, -368.2, 336.3, 338.9, FLOOR);
  surf(-368.2, -365.6, 336.3, 341.1, FLOOR);
  return { pieces, surfaces };
}
const caveW2Build = buildCaveW2();
/** Cave W2 floor surfaces (Phase 10.9.5), read by the walker adapter. */
export const CAVE_SURFACES: readonly LionSurface[] = caveW2Build.surfaces;

// Ledge link pads: descent bench (ani-descent-44/45 area) south along the
// ledge band to the Cave W2 mouth (plan §7). Same grade-partial pad
// pattern as the descent switchback.
function caveLinkPads(): Structure[] {
  const legs: [Point, Point][] = [
    [[-370.6, 306.6], [-373.7, 314.1]],
    [[-373.7, 314.1], [-375.1, 323.9]],
    [[-375.1, 323.9], [-376.1, 330.5]],
    [[-376.1, 330.5], [-377, 337]],
  ];
  const pts: Point[] = [];
  for (const [p, q] of legs) {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n = Math.floor(len / 3);
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1);
      pts.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return pts.map((p, i) => ({
    id: `ani-cave-ledge-${String(i + 4).padStart(2, "0")}`,
    x: p[0],
    z: p[1],
    width: 5,
    depth: 4,
    height: 1,
    kind: "pad" as const,
  }));
}

export const STRUCTURES: readonly Structure[] = [
  // Inner-wall west reach x -296..-210 (padded collider; no walk access).
  // Phase 10.9.4: the sanctioned wall-walk is the short reach x -210..-192.25
  // (ani-inner-wall-2w, walkTop exact top at the LION_DATUM slab) served by
  // the west Lion tower stair, plus the jamb stub ani-inner-wall-2b between
  // the tower face and the Lion gate gap. The rest of the reach keeps the
  // padded collider so no other wall top becomes standable.
  ...wallSegments("ani-inner-wall", 0, 3.5, 7, INNER_SPANS),
  { id: "ani-inner-wall-2w", x: -201.125, z: 0, width: 17.75, depth: 3.5, height: 7, kind: "wall", walkTop: true },
  { id: "ani-inner-wall-2b", x: -184.875, z: 0, width: 1.75, depth: 3.5, height: 7, kind: "wall" },
  ...wallSegments("ani-outer-wall", -10, 2.5, 4.5, OUTER_SPANS),
  // Semicircular tower line on the inner wall (VirtualANI: numerous,
  // closely set, often well above the curtain). Footprints (7 x 8.7 m,
  // centred just north of the curtain) cover the projecting drums;
  // exact stations are blockout placements clear of the gate gaps.
  ...[-415, -355, -245, -115, -60, 15, 75, 135, 195, 320, 405].map((x, i) => ({
    id: `ani-tower-${i}`,
    x,
    z: -0.85,
    width: 7,
    depth: 8.7,
    height: 10,
    kind: "wall" as const,
  })),
  // Lion Gate twin towers: equal size, relatively low (nomination file;
  // VirtualANI/Courtauld). Flank the portal just outside the 8 m gap.
  // West twin hollowed Phase 10.9.4: record kept for the blockout shell
  // (drum + back mass); lioncore/stair/slab/parapet pieces carry collision
  // and walking surfaces (see buildLionTower). East twin untouched.
  { id: "ani-lion-tower-w", x: -189, z: -1, width: 6.5, depth: 8.5, height: 8.5, kind: "wall", noCollider: true },
  { id: "ani-lion-tower-e", x: -171, z: -1, width: 6.5, depth: 8.5, height: 8.5, kind: "wall" },
  ...lionTowerBuild.pieces,
  // ---- Phase 10.4: cathedral ---------------------------------------------
  // Cathedral of Ani (989–1001, architect Trdat): exterior 34.3 x 21.9 m
  // (Karapetian/VirtualANI); conical dome collapsed 1319, drum lost in the
  // 19th c. — roofless shell at eaves height, NW corner breached (1988
  // earthquake damage). Phase 10.8 splits the single footprint into real wall
  // masses, arcade piers and a polygonal apse; see `cathedralPieces`.
  ...cathedralPieces(),
  { id: "ani-tigran-honents", x: 88, z: 252, width: 16, depth: 10, height: 9, kind: "church" },
  { id: "ani-cathedral-court-w", x: -2, z: 284, width: 10, depth: 22, height: 1, kind: "pad" },
  { id: "ani-cathedral-court-s", x: 40, z: 306, width: 30, depth: 10, height: 1, kind: "pad" },
  // ---- Phase 10.4: citadel (summit +20 m datum retained from 10.2) -------
  // Phase 10.9.2: documented NW-corner gateway (VirtualANI: entrance gateway
  // at the citadel rampart's NW corner, slab-paved ramp approach) is now the
  // main citadel entrance: clear gap x -30.5..-23.2 between the NW corner
  // tower and the NW gate tower (ani-ctower-nwg below). The former
  // centre-north gap is closed; the north wall is one sanctioned wall-walk
  // segment (walkTop) from the gateway tower to the NE corner tower.
  // Phase 10.9.3: the walkTop run is trimmed to x -16.8..90.5 so its exact-top
  // collider no longer runs underneath the NW gate tower or the NE corner
  // tower (both keep their padded colliders; the towers themselves form the
  // wall line at the run ends, ready for future landing/stair work). The
  // mid-run gate towers (gw/ge) still interrupt the run — bypass deferred.
  { id: "ani-citwall-n", x: 36.85, z: 408, width: 107.3, depth: 3, height: 5.5, kind: "citadelwall", walkTop: true },
  { id: "ani-citwall-s", x: 30, z: 512, width: 130, depth: 3, height: 5.5, kind: "citadelwall" },
  { id: "ani-citwall-w", x: -35, z: 460, width: 3, depth: 107, height: 5.5, kind: "citadelwall" },
  { id: "ani-citwall-e", x: 95, z: 463, width: 3, depth: 101, height: 5.5, kind: "citadelwall" },
  { id: "ani-ctower-nw", x: -35, z: 408, width: 9, depth: 9, height: 9.5, kind: "citadelwall" },
  // Phase 10.9.5: NE corner tower hollowed (record kept as the blockout
  // shell driver: drum + proud plate shell); citcore ring / stair / slab /
  // parapet pieces below carry collision and walking surfaces. The 6.4 m
  // gate towers gw/ge/nwg stay solid (too small for a standard stair).
  { id: "ani-ctower-ne", x: 95, z: 408, width: 9, depth: 9, height: 9.5, kind: "citadelwall", noCollider: true },
  { id: "ani-ctower-sw", x: -35, z: 512, width: 9, depth: 9, height: 9.5, kind: "citadelwall" },
  { id: "ani-ctower-se", x: 95, z: 512, width: 9, depth: 9, height: 9.5, kind: "citadelwall" },
  { id: "ani-ctower-gw", x: 24, z: 408, width: 6.4, depth: 6.4, height: 7.5, kind: "citadelwall" },
  { id: "ani-ctower-ge", x: 36, z: 408, width: 6.4, depth: 6.4, height: 7.5, kind: "citadelwall" },
  { id: "ani-ctower-nwg", x: -20, z: 408, width: 6.4, depth: 6.4, height: 7.5, kind: "citadelwall" },
  ...citNorthBuild.pieces,
  // Phase 10.9.5: south-face bypass galleries around the solid gw/ge gate
  // towers (slab plates at CIT_DATUM_Y; lit heights meet each plate
  // centre's terrain) with parapet colliders on the outer edges.
  { id: "ani-citgal-gw-s", x: 24, z: 412.1, width: 10.4, depth: 1.8, height: 5.687518456791326, kind: "slab" },
  { id: "ani-citgal-gw-w", x: 19.8, z: 410.35, width: 2.0, depth: 1.7, height: 6.187265177852608, kind: "slab" },
  { id: "ani-citgal-gw-e", x: 28.2, z: 410.35, width: 2.0, depth: 1.7, height: 5.6834551376051, kind: "slab" },
  { id: "ani-citgal-ge-s", x: 36, z: 412.1, width: 10.4, depth: 1.8, height: 5.425193948197182, kind: "slab" },
  { id: "ani-citgal-ge-w", x: 31.8, z: 410.35, width: 2.0, depth: 1.7, height: 5.689525142990568, kind: "slab" },
  { id: "ani-citgal-ge-e", x: 40.2, z: 410.35, width: 2.0, depth: 1.7, height: 5.57961211365767, kind: "slab" },
  { id: "ani-citgalpar-gw-s", x: 24, z: 412.725, width: 10.4, depth: 0.55, height: 6.47, kind: "parapet", walkTop: true },
  { id: "ani-citgalpar-gw-w", x: 19.075, z: 411.25, width: 0.55, depth: 3.5, height: 6.47, kind: "parapet", walkTop: true },
  { id: "ani-citgalpar-gw-e", x: 28.925, z: 411.25, width: 0.55, depth: 3.5, height: 6.47, kind: "parapet", walkTop: true },
  { id: "ani-citgalpar-ge-s", x: 36, z: 412.725, width: 10.4, depth: 0.55, height: 6.47, kind: "parapet", walkTop: true },
  { id: "ani-citgalpar-ge-w", x: 31.075, z: 411.25, width: 0.55, depth: 3.5, height: 6.47, kind: "parapet", walkTop: true },
  { id: "ani-citgalpar-ge-e", x: 40.925, z: 411.25, width: 0.55, depth: 3.5, height: 6.47, kind: "parapet", walkTop: true },
  // Wall-walk parapet on the field (north) edge of the authorized slab
  // segments only; tower spans gw/ge carry no parapet (gallery route).
  // Heights are lit so every parapet top sits 0.95 m above the walk datum:
  // the terrain north of the wall line (z 406.925) falls well below the
  // wall-line datum toward the east, so a uniform 6.47 m height buries the
  // eastern parapets below the slab.
  { id: "ani-citpar-w0", x: -10.465, z: 406.925, width: 12.667, depth: 0.55, height: 8.421498139565408, kind: "parapet", walkTop: true },
  { id: "ani-citpar-w1", x: 2.27, z: 406.925, width: 12.8, depth: 0.55, height: 7.79489046057231, kind: "parapet", walkTop: true },
  { id: "ani-citpar-w2", x: 14.735, z: 406.925, width: 12.13, depth: 0.55, height: 7.238285751764508, kind: "parapet", walkTop: true },
  { id: "ani-citpar-mid", x: 30, z: 406.925, width: 5.6, depth: 0.55, height: 6.719146491634866, kind: "parapet", walkTop: true },
  { id: "ani-citpar-e0", x: 45.625, z: 406.925, width: 12.85, depth: 0.55, height: 6.608057242472295, kind: "parapet", walkTop: true },
  { id: "ani-citpar-e1", x: 58.45, z: 406.925, width: 12.8, depth: 0.55, height: 6.9523788088142275, kind: "parapet", walkTop: true },
  { id: "ani-citpar-e2", x: 71.275, z: 406.925, width: 12.85, depth: 0.55, height: 7.573614881040644, kind: "parapet", walkTop: true },
  { id: "ani-citpar-e3", x: 81.85, z: 406.925, width: 8.3, depth: 0.55, height: 8.396806283231935, kind: "parapet", walkTop: true },
  { id: "ani-citpar-e4", x: 88.25, z: 406.925, width: 4.5, depth: 0.55, height: 8.850762445596311, kind: "parapet", walkTop: true },
  // Phase 10.9.3: palace decomposed into wall/mass/partition pieces around
  // the walkable central corridor (see palacePieces + PALACE_CORRIDOR).
  ...palacePieces(),
  // Documented entrance columns flanking the corridor's west entrance
  // (VirtualANI palace: entrance at the west end "flanked by columns").
  { id: "ani-palace-col-1", x: -19, z: 443.9, width: 0.9, depth: 0.9, height: 5.2, kind: "colonnade" },
  { id: "ani-palace-col-2", x: -19, z: 448.1, width: 0.9, depth: 0.9, height: 5.2, kind: "colonnade" },
  { id: "ani-palace-court", x: 2, z: 466, width: 30, depth: 12, height: 1, kind: "pad" },
  { id: "ani-palace-church", x: 64, z: 434, width: 15, depth: 9.5, height: 8, kind: "church" },
  { id: "ani-six-apses", x: 70, z: 482, width: 14, depth: 10, height: 7.5, kind: "church" },
  { id: "ani-citadel-church-c", x: 58, z: 458, width: 11, depth: 8, height: 6.5, kind: "church" },
  { id: "ani-citadel-house-1", x: 18, z: 492, width: 9, depth: 7, height: 4.8, kind: "urban" },
  { id: "ani-citadel-house-2", x: -16, z: 488, width: 8, depth: 7, height: 3.4, kind: "urban" },
  { id: "ani-citadel-court", x: 30, z: 452, width: 16, depth: 12, height: 1, kind: "pad" },
  { id: "ani-citadel-rubble-e", x: 84, z: 460, width: 12, depth: 10, height: 1, kind: "pad" },
  // Phase 10.9.3: NW gateway approach grading pads along the steep southern
  // leg of the citadel lane (existing pad-grading mechanism; slab paving is
  // visual dressing in the blockout). Verified against the shared step
  // limit (0.281 m) in the phase probe.
  { id: "ani-citadel-approach-1", x: -20, z: 384, width: 10, depth: 8, height: 1, kind: "pad" },
  { id: "ani-citadel-approach-2", x: -23, z: 390, width: 10, depth: 8, height: 1, kind: "pad" },
  { id: "ani-citadel-approach-3", x: -25.4, z: 397.5, width: 10, depth: 8, height: 1, kind: "pad" },
  { id: "ani-citadel-approach-4", x: -26.2, z: 401.5, width: 10, depth: 8, height: 1, kind: "pad" },
  { id: "ani-citadel-approach-5", x: -26.7, z: 405.5, width: 10, depth: 8, height: 1, kind: "pad" },
  // Phase 10.8: four free-standing pier bases on the palace-court pad mark
  // the Kamsaragan palace's south threshold (interpretation of the court
  // approach; no roof, colonnade or gallery is asserted beyond the piers).
  { id: "ani-palace-porch-0", x: -11, z: 459.5, width: 0.9, depth: 0.9, height: 5.2, kind: "colonnade" },
  { id: "ani-palace-porch-1", x: -6.5, z: 459.5, width: 0.9, depth: 0.9, height: 5.2, kind: "colonnade" },
  { id: "ani-palace-porch-2", x: 3, z: 459.5, width: 0.9, depth: 0.9, height: 5.2, kind: "colonnade" },
  { id: "ani-palace-porch-3", x: 7.5, z: 459.5, width: 0.9, depth: 0.9, height: 5.2, kind: "colonnade" },
  // ---- Phase 10.4: urban clusters (market, Minuchihr, fields) ------------
  { id: "ani-market-e1", x: -157, z: 23, width: 13, depth: 6.5, height: 3.6, kind: "urban" },
  { id: "ani-market-w1", x: -182, z: 33, width: 10, depth: 8, height: 5.2, kind: "urban" },
  { id: "ani-market-e2", x: -148, z: 47, width: 11, depth: 6, height: 3.4, kind: "urban" },
  { id: "ani-market-w2", x: -172, z: 57, width: 9, depth: 7.5, height: 4.6, kind: "urban" },
  { id: "ani-market-e3", x: -139, z: 71, width: 10, depth: 8, height: 5.6, kind: "urban" },
  { id: "ani-market-w3", x: -162, z: 81, width: 8, depth: 7, height: 2.8, kind: "urban" },
  { id: "ani-market-e4", x: -119, z: 95, width: 9, depth: 7, height: 4.8, kind: "urban" },
  { id: "ani-market-w4", x: -138, z: 113, width: 10, depth: 8, height: 5.4, kind: "urban" },
  { id: "ani-market-e5", x: -97, z: 119, width: 8.5, depth: 7, height: 3.1, kind: "urban" },
  { id: "ani-market-w5", x: -117, z: 137, width: 11, depth: 6.5, height: 3.8, kind: "urban" },
  { id: "ani-market-e6", x: -76, z: 143, width: 9, depth: 8, height: 5.0, kind: "urban" },
  { id: "ani-market-pad-1", x: -170, z: 95, width: 12, depth: 9, height: 1, kind: "pad" },
  { id: "ani-market-pad-2", x: -132, z: 60, width: 10, depth: 8, height: 1, kind: "pad" },
  { id: "ani-minuchihr-hall", x: -52, z: 122, width: 18, depth: 12, height: 7, kind: "urban" },
  { id: "ani-minuchihr-minaret", x: -38, z: 116, width: 3.4, depth: 3.4, height: 16, kind: "urban" },
  { id: "ani-minuchihr-court", x: -40, z: 134, width: 26, depth: 14, height: 1, kind: "pad" },
  { id: "ani-minuchihr-annex", x: -58, z: 138, width: 10, depth: 8, height: 3.2, kind: "urban" },
  { id: "ani-minuchihr-house-1", x: -24, z: 142, width: 9, depth: 7.5, height: 5, kind: "urban" },
  { id: "ani-minuchihr-house-2", x: -66, z: 112, width: 8, depth: 7, height: 4.4, kind: "urban" },
  { id: "ani-westfield-1", x: -53, z: 215, width: 10, depth: 8, height: 5.4, kind: "urban" },
  { id: "ani-westfield-2", x: -32, z: 242, width: 9, depth: 7, height: 4.7, kind: "urban" },
  { id: "ani-westfield-3", x: -11, z: 268, width: 8.5, depth: 7.5, height: 3.2, kind: "urban" },
  { id: "ani-westfield-4", x: -24, z: 210, width: 9, depth: 8, height: 5.0, kind: "urban" },
  { id: "ani-westfield-5", x: -7, z: 222, width: 10, depth: 7, height: 5.8, kind: "urban" },
  { id: "ani-westfield-6", x: 14, z: 248, width: 8, depth: 7, height: 2.6, kind: "urban" },
  { id: "ani-westfield-pad-1", x: -70, z: 240, width: 14, depth: 10, height: 1, kind: "pad" },
  { id: "ani-westfield-pad-2", x: -45, z: 275, width: 12, depth: 9, height: 1, kind: "pad" },
  { id: "ani-westfield-pad-3", x: 25, z: 225, width: 11, depth: 9, height: 1, kind: "pad" },
  { id: "ani-court-house-1", x: 70, z: 318, width: 9, depth: 7, height: 5.2, kind: "urban" },
  { id: "ani-court-house-2", x: 95, z: 296, width: 8, depth: 7, height: 3.0, kind: "urban" },
  { id: "ani-court-pad-1", x: 62, z: 262, width: 12, depth: 9, height: 1, kind: "pad" },
  { id: "ani-eastfield-1", x: 120, z: 55, width: 10, depth: 8, height: 5.3, kind: "urban" },
  { id: "ani-eastfield-2", x: 150, z: 38, width: 9, depth: 7, height: 4.5, kind: "urban" },
  { id: "ani-eastfield-3", x: 185, z: 72, width: 11, depth: 8, height: 5.7, kind: "urban" },
  { id: "ani-eastfield-4", x: 220, z: 45, width: 9, depth: 7.5, height: 3.4, kind: "urban" },
  { id: "ani-eastfield-5", x: 255, z: 80, width: 10, depth: 8, height: 5.1, kind: "urban" },
  { id: "ani-eastfield-6", x: 300, z: 55, width: 9, depth: 7, height: 4.9, kind: "urban" },
  { id: "ani-eastfield-pad-1", x: 135, z: 85, width: 13, depth: 10, height: 1, kind: "pad" },
  { id: "ani-eastfield-pad-2", x: 205, z: 100, width: 12, depth: 9, height: 1, kind: "pad" },
  { id: "ani-eastfield-pad-3", x: 275, z: 110, width: 14, depth: 10, height: 1, kind: "pad" },
  { id: "ani-southfield-1", x: 52, z: 342, width: 9, depth: 7.5, height: 5.2, kind: "urban" },
  { id: "ani-southfield-2", x: 48, z: 367, width: 8.5, depth: 7, height: 3.8, kind: "urban" },
  { id: "ani-southfield-3", x: 20, z: 338, width: 9, depth: 7, height: 4.6, kind: "urban" },
  { id: "ani-southfield-4", x: 19, z: 363, width: 8, depth: 7, height: 2.9, kind: "urban" },
  { id: "ani-southfield-pad-1", x: 0, z: 330, width: 12, depth: 9, height: 1, kind: "pad" },
  { id: "ani-southfield-pad-2", x: -20, z: 355, width: 13, depth: 10, height: 1, kind: "pad" },
  { id: "ani-frontage-house-1", x: -120, z: 22, width: 9, depth: 7, height: 4.8, kind: "urban" },
  { id: "ani-frontage-house-2", x: 60, z: 25, width: 10, depth: 8, height: 5.4, kind: "urban" },
  { id: "ani-frontage-house-3", x: 320, z: 28, width: 9, depth: 7, height: 4.6, kind: "urban" },
  // ---- Phase 10.5: Silk Road Bridge ruin (east gorge floor) --------------
  { id: "ani-silk-road-bridge", x: 451, z: 322, width: 38, depth: 14, height: 12, kind: "bridge" },
  // ---- Phase 10.5: Secret Gate gallery (west gorge) -----------------------
  // Conservative covered-gallery segment at the documented tunnel mouth
  // (Tsaghkotsadzor base): facade wings, side walls and a collapse seal;
  // the tunnel beyond the seal is not asserted. Descent path pads grade
  // the switchback from the rim (A) via B to the mouth ledge.
  { id: "ani-secretgate-ledge", x: -440, z: 257, width: 12, depth: 10, height: 1, kind: "pad" },
  { id: "ani-secretgate-gallery-0", x: -432, z: 257, width: 7, depth: 5, height: 1, kind: "pad" },
  { id: "ani-secretgate-gallery-1", x: -427, z: 257, width: 7, depth: 5, height: 1, kind: "pad" },
  { id: "ani-secretgate-gallery-2", x: -422, z: 257, width: 7, depth: 5, height: 1, kind: "pad" },
  { id: "ani-secretgate-gallery-3", x: -417, z: 257, width: 7, depth: 5, height: 1, kind: "pad" },
  { id: "ani-secretgate-wing-n", x: -436, z: 253.7, width: 4, depth: 4.4, height: 6.5, kind: "rockcut" },
  { id: "ani-secretgate-wing-s", x: -436, z: 260.3, width: 4, depth: 4.4, height: 6.5, kind: "rockcut" },
  { id: "ani-secretgate-side-n1", x: -429, z: 255.4, width: 10, depth: 0.8, height: 5, kind: "rockcut" },
  { id: "ani-secretgate-side-n2", x: -419, z: 255.4, width: 10, depth: 0.8, height: 5, kind: "rockcut" },
  { id: "ani-secretgate-side-s1", x: -429, z: 258.6, width: 10, depth: 0.8, height: 5, kind: "rockcut" },
  { id: "ani-secretgate-side-s2", x: -419, z: 258.6, width: 10, depth: 0.8, height: 5, kind: "rockcut" },
  { id: "ani-secretgate-seal", x: -414.6, z: 257, width: 1.4, depth: 2.4, height: 2.4, kind: "rockcut" },
  ...descentPads(),
  // Sealed documented cave mouths on the west gorge slope (interiors
  // unsurveyed: facade + dark mouth only, no entry asserted).
  { id: "ani-cave-w1", x: -428, z: 157, width: 8, depth: 3, height: 6, kind: "rockcut" },
  { id: "ani-cave-ledge-1", x: -433, z: 157, width: 7, depth: 5, height: 1, kind: "pad" },
  // Phase 10.9.5: Cave W2 opened — record kept as facade driver (proud
  // rock mass + roof rocks in the blockout); ani-cavew2-* pieces carry the
  // interior collision and floor surfaces. W1/W3 stay sealed.
  { id: "ani-cave-w2", x: -372, z: 337, width: 8, depth: 3, height: 6, kind: "rockcut", noCollider: true },
  { id: "ani-cave-ledge-2", x: -377, z: 337, width: 7, depth: 5, height: 1, kind: "pad" },
  ...caveW2Build.pieces,
  ...caveLinkPads(),
  { id: "ani-cave-w3", x: -337, z: 447, width: 8, depth: 3, height: 6, kind: "rockcut" },
  { id: "ani-cave-ledge-3", x: -342, z: 447, width: 7, depth: 5, height: 1, kind: "pad" },
  // Talus blocks at the slope bases (west d~82, east d~80; clear of paths/bridge).
  { id: "ani-talus-w1", x: -432, z: 80, width: 4.5, depth: 4, height: 1.8, kind: "rockcut" },
  { id: "ani-talus-w2", x: -415, z: 120, width: 3.6, depth: 3.4, height: 1.4, kind: "rockcut" },
  { id: "ani-talus-w3", x: -398, z: 300, width: 5, depth: 4.4, height: 2.0, kind: "rockcut" },
  { id: "ani-talus-w4", x: -362, z: 395, width: 4.2, depth: 3.8, height: 1.6, kind: "rockcut" },
  { id: "ani-talus-w5", x: -340, z: 485, width: 4.8, depth: 4.2, height: 1.9, kind: "rockcut" },
  { id: "ani-talus-e1", x: 468, z: 95, width: 4.4, depth: 4, height: 1.7, kind: "rockcut" },
  { id: "ani-talus-e2", x: 452, z: 185, width: 3.8, depth: 3.6, height: 1.5, kind: "rockcut" },
  { id: "ani-talus-e3", x: 415, z: 255, width: 5, depth: 4.4, height: 2.0, kind: "rockcut" },
  { id: "ani-talus-e4", x: 382, z: 405, width: 4.4, depth: 3.8, height: 1.6, kind: "rockcut" },
  { id: "ani-talus-e5", x: 352, z: 480, width: 4.6, depth: 4, height: 1.8, kind: "rockcut" },
  ...rimRocks(),
  // Ashot III court house ruin near the cathedral lane (early-circuit stub c nearby).
  // Ashot III early-circuit fragment stubs (arc not established — indicative).
  { id: "ani-early-circuit-a", x: -140, z: 168, width: 80, depth: 3, height: 3.2, kind: "wall" },
  { id: "ani-early-circuit-b", x: -35, z: 192, width: 66, depth: 3, height: 2.4, kind: "wall" },
  { id: "ani-early-circuit-c", x: 62, z: 222, width: 54, depth: 3, height: 3.8, kind: "wall" },
];
/** Phase 10.9.2: documented palace central-corridor axis (VirtualANI/Marr
 * 1908-09: a 59 m corridor dividing the palace into northern and southern
 * halves, main entrance at its western end flanked by columns, rock-cut
 * passage beneath the corridor floor). The live palace footprint is
 * 38 x 24 m at (2,446), so the axis is recorded at footprint scale;
 * `documentedLength` keeps the excavated 59 m for the interior phase to
 * reconcile. No interior geometry exists yet: the palace footprint remains
 * one solid collider, and the south porch piers (ani-palace-porch-*) stay as
 * court markers. Surveyed axis floor range 20.27..21.82 m (the citadel rise
 * climbs eastward); floorDatumY is the proposed level for the future
 * corridor terrace. Suites flank the axis clear of the porch piers (z 459.5)
 * and the palace-court pad. */
// Phase 10.9.3: the palace footprint is extended eastward (x -17..42) so
// the central corridor is exactly the documented 59 m (VirtualANI palace,
// after Marr: "a central corridor, 59 metres long" running east–west with
// the entrance at its west end flanked by columns). The citadel enclosure
// is compressed overall; the documented linear dimension is preserved
// exactly instead, and the hall-mass depths (10.4 m suites) leave room for
// the documented 20x10 m NW hall within the west north-suite segment
// without asserting its internal plan yet. Corridor clear width 2.2 m
// between partitions (band incl. partitions z 444.0..448.0).
export const PALACE_CORRIDOR = {
  axisZ: 446,
  xWest: -17,
  xEast: 42,
  width: 2.2,
  documentedLength: 59,
  entrance: { x: -17, z: 446 },
  floorDatumY: 20.27,
  floorRangeY: [19.64, 21.82] as readonly [number, number],
  band: { minZ: 444.0, maxZ: 448.0 },
  northSuite: { minX: -17, maxX: 42, minZ: 435.4, maxZ: 444.0 },
  southSuite: { minX: -17, maxX: 42, minZ: 448.0, maxZ: 456.6 },
} as const;

// Level corridor terrace (Phase 10.9.3), mirroring the cathedral terrace:
// the corridor + entrance forecourt strip is held at the datum across the
// raw 19.64..21.82 axis range; corridor paving in the blockout sits 2 cm
// above it. Applied in groundHeight after the cathedral terrace.
export const PALACE_FLOOR = {
  y: 20.27,
  footprint: { minX: -25, maxX: 42, minZ: 443.5, maxZ: 448.5 },
  blend: 20,
} as const;

// Level NE citadel tower pad (Phase 10.9.5): applied last like the other
// terraces so the hollowed tower's piece centres share one exact datum
// for collider/visual derivation (per-piece grading alone wanders ~0.7 m
// on the underlying field). Disjoint from the palace/cathedral terraces.
export const CIT_TOWER_FLOOR = {
  y: 14.326456778749206,
  footprint: { minX: 89.8, maxX: 100.2, minZ: 402.8, maxZ: 413.2 },
  blend: 4,
} as const;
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
    id: "ani-arrival",
    letter: "A",
    name: "Arrival forecourt",
    position: [-180, -70],
    classification: "Geographic survey point",
    description:
      "Northern approach plain outside the walls. The dry moat crosses ahead; the causeway at the Lion Gate is the only level crossing. Interior survey content is reserved for a later phase.",
  },
  {
    id: "ani-lion-gate",
    letter: "B",
    name: "Lion Gate",
    position: [-180, 0],
    classification: "Documented gate — six-gate circuit",
    description:
      "Western gate of the Smbat II frontage and the modern visitor entrance; the triple-arched portal takes its name from the lion relief on its inner face. The portal is flanked by twin round towers, equal in size and lower than the wall towers, reached by a stone causeway across the moat. The lion relief itself awaits an authored relief phase.",
  },
  {
    id: "ani-wall-frontage",
    letter: "C",
    name: "Northern wall frontage",
    position: [120, -6],
    classification: "Documented defensive line",
    description:
      "Double walls of Smbat II (977–989), strengthened under Gagik I and later emirs, closing the level northern edge between the two gorges; the outer line is preceded by a dry moat. Closely-set semicircular towers rise between the gates; outer openings are staggered against the inner line, the Lion Gate causeway axis excepted.",
  },
  {
    id: "ani-cathedral-site",
    letter: "D",
    name: "Cathedral site",
    position: [40, 300],
    classification: "Geographic survey point",
    description:
      "The Cathedral of Ani (989–1001, architect Trdat), once the tallest structure in the city at ~38 m: a domed basilica whose conical dome collapsed in the 1319 earthquake and whose drum was lost in the 19th century. The roofless shell keeps its blind arcade, tall fretwork-framed windows and three portals; the north-west corner was breached in the 1988 earthquake. The roofless interior is open at floor datum 2.40 through all three portals (Phase 10.8); the dome and drum are not reconstructed.",
  },
  {
    id: "ani-citadel",
    letter: "E",
    name: "Citadel hill",
    position: [30, 465],
    classification: "Documented citadel zone",
    description:
      "The inner fortress hill — the highest ground of the city and its earliest settlement core. A walled summit court carries the Kamsaragan palace remains and the palace/church cluster (Palace Church, Midjnaberd, Sushan Pahlavuni and related shells in the documented record; individual identifications within the cluster remain approximate at blockout scale). The ascent lane enters through the NW-corner gateway (10.9.2) to the palace west entrance and corridor (10.9.3).",
  },
  {
    id: "ani-west-rim",
    letter: "F",
    name: "West gorge rim",
    position: [-300, 320],
    classification: "Geographic viewpoint",
    description:
      "Rim above the Tsaghkotsadzor (Bostanlar) gorge. Rock-cut complexes occupy the gorge slopes below; their interiors are not yet surveyed for this build and remain out of the walk bounds.",
  },
  {
    id: "ani-secret-gate", letter: "H", name: "Secret Gate", position: [-440, 257],
    classification: "Documented tunnel mouth in the Tsaghkotsadzor gorge (conservative gallery segment; beyond the collapse seal unsurveyed)",
    description: "A rock-cut mouth at the gorge base below the west rim. The excavated gallery is followed a short, roofed length upslope and ends resealed by collapse; no underground extent is asserted beyond it.",
  },
  {
    id: "ani-silk-road-bridge", letter: "I", name: "Silk Road Bridge", position: [451, 322],
    classification: "Documented ruined bridge over the Akhuryan (deck lost; piers and broken span remain)",
    description: "The ruined crossing of the Akhuryan on the eastern gorge floor: two standing piers and a fractured arch span, the old road east out of Ani.",
  },
  {
    id: "ani-return",
    letter: "G",
    name: "Return to the Archive",
    position: [-172, -64],
    classification: "Archive field connection",
    description:
      "Close the field connection and return to the Archive. Case progress is retained.",
  },
];
const smooth = (a: number, b: number, t: number) => {
  const q = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return q * q * (3 - 2 * q);
};
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** Deterministic value noise (pure function — terrain tiles must agree). */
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
// Plateau triangle (x,z): NW wall-west end, NE wall-east end, SE, SW.
const PLATEAU_WEST: Point = [-420, 0];
const PLATEAU_EAST: Point = [420, 0];
const PLATEAU_SE: Point = [300, 540];
const PLATEAU_SW: Point = [-250, 540];
function plateauField(x: number, z: number) {
  const undulation =
    1.05 * Math.sin(x * 0.004 + 1.7) * Math.sin(z * 0.0035) +
    0.45 * Math.sin(x * 0.013) * Math.sin(z * 0.017 + 0.6) +
    vnoise(x * 0.02, z * 0.02) * 0.55;
  const citadel =
    20 *
    Math.exp(
      -Math.pow((x - 30) / 150, 2) - Math.pow((z - 465) / 115, 2),
    );
  const southShoulder = 6 * smooth(420, 540, z);
  return undulation + citadel + southShoulder;
}
function plainField(x: number, z: number) {
  return (
    1.3 * Math.sin(x * 0.003 + 0.4) * Math.sin(z * 0.0028) +
    vnoise(x * 0.012, z * 0.012) * 0.8 +
    8 * smooth(-300, -950, z)
  );
}
function gorgeFloor(side: "west" | "east" | "south", d: number, px: number, pz: number) {
  const n = vnoise(px * 0.015 + d * 0.01, pz * 0.015) * 2.2;
  if (side === "west") {
    return -68 + n + 58 * smooth(230, 430, d) + vnoise(px * 0.004, pz * 0.004) * 3;
  }
  if (side === "east") {
    const channel = -3 * Math.exp(-Math.pow((d - 100) / 16, 2));
    return -80 + channel + n + 92 * smooth(260, 470, d) + vnoise(px * 0.004, pz * 0.004) * 3;
  }
  return -32 + n + 52 * smooth(320, 560, d) + vnoise(px * 0.004, pz * 0.004) * 3;
}
export function baseHeight(x: number, z: number) {
  // Northern approach plain (walls frontage at Z=0, moat just north of it).
  if (z < 0) {
    let h = plainField(x, z);
    // Dry moat band before the outer wall; level causeway at the Lion Gate.
    const inMoatX = x > -430 && x < 430;
    const causeway = Math.abs(x + 180) < 7;
    if (inMoatX && !causeway) {
      const band =
        smooth(-26, -19, z) * (1 - smooth(-15, -9, z));
      h -= 4.5 * band;
    }
    return h;
  }
  const westX = -420 + (170 * z) / 540;
  const eastX = 420 - (120 * z) / 540;
  const inside = x >= westX && x <= eastX && z <= 540;
  if (inside) return plateauField(x, z);
  // Outside the triangle: fall to the gorge floor of the nearest edge.
  const candidates = [
    { side: "west" as const, ...segTuple(x, z, PLATEAU_WEST, PLATEAU_SW) },
    { side: "east" as const, ...segTuple(x, z, PLATEAU_EAST, PLATEAU_SE) },
    { side: "south" as const, ...segTuple(x, z, PLATEAU_SW, PLATEAU_SE) },
  ].sort((a, b) => a.d - b.d);
  const { side, d, px, pz } = candidates[0];
  const t = clamp01(d / 85);
  const edge = plateauField(px, pz);
  const floor = gorgeFloor(side, d, px, pz);
  const fall = smooth(0, 1, Math.pow(t, 1.12));
  const terrace =
    2.4 * Math.sin(d * 0.32 + px * 0.01 + pz * 0.013) * Math.sin(Math.PI * t);
  const slopeNoise = vnoise(x * 0.03, z * 0.03) * 2.4 * 4 * t * (1 - t);
  return edge + (floor - edge) * fall + terrace + slopeNoise;
}
function segTuple(x: number, z: number, a: Point, b: Point) {
  const [d, px, pz] = segmentNearest(x, z, a, b);
  return { d, px, pz };
}
// ---- Phase 10.8.1: cathedral floor terrace --------------------------------
/**
 * The cathedral floor was the raw plateau surface. That surface falls ~1.3 m
 * across the 34 x 22 m footprint (the citadel rise is centred 185 m to the
 * south of the building) and the per-structure site grading pulled it toward
 * each wall and pier datum, so the Phase 10.8 interior read 1.77-3.11 m with
 * local jumps up to 0.33 m/m. A medieval cathedral floor is level, so the
 * building now stands on a graded terrace: one level floor datum, a 6 m level
 * apron around the walls (no portal gets a step, and the 8 m terrain grid
 * keeps the flattened interior exact instead of interpolating a slope), then
 * a blend back to the plateau over the next 8 m. This stays inside the single
 * floor authority: `groundHeight` still answers every walker, terrain and
 * collider query, and the blockout paves the same datum.
 */
export const CATHEDRAL_FLOOR = {
  /** Level floor datum sampled by the walker and paved by the blockout. */
  y: 2.4,
  /** Outer extents: west face to apse tip, north to south wall faces. */
  footprint: { minX: 22.85, maxX: 57.15, minZ: 268.05, maxZ: 291.95 },
  apron: 6,
  blend: 8,
} as const;
/** Distance from a point to a footprint rectangle (0 inside). */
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
export function groundHeight(x: number, z: number) {
  let h = baseHeight(x, z);
  // Smoothly grade each site into its surroundings; walls meet the terrain.
  for (const s of STRUCTURES) {
    const d = Math.max(
      Math.abs(x - s.x) - s.width / 2 - 1,
      Math.abs(z - s.z) - s.depth / 2 - 2,
    );
    if (d < 5) h += (baseHeight(s.x, s.z) - h) * (1 - smooth(0, 5, d));
  }
  const road = roadDistance(x, z);
  if (road < 2)
    h +=
      (Math.round(baseHeight(x, z) * 4) / 4 - h) *
      0.5 *
      (1 - smooth(0, 2, road));
  // Level cathedral terrace (Phase 10.8.1). Applied last so it wins over the
  // per-structure grading of the twenty cathedral masses.
  const dCat = rectOutside(x, z, CATHEDRAL_FLOOR.footprint);
  const { apron, blend } = CATHEDRAL_FLOOR;
  if (dCat < apron + blend)
    h += (CATHEDRAL_FLOOR.y - h) * (1 - smooth(apron, apron + blend, dCat));
  // Level palace-corridor terrace (Phase 10.9.3). Disjoint from the
  // cathedral terrace; applied after it.
  const dPal = rectOutside(x, z, PALACE_FLOOR.footprint);
  if (dPal < PALACE_FLOOR.blend)
    h += (PALACE_FLOOR.y - h) * (1 - smooth(0, PALACE_FLOOR.blend, dPal));
  // Level NE citadel tower pad (Phase 10.9.5), after the palace terrace.
  const dCit = rectOutside(x, z, CIT_TOWER_FLOOR.footprint);
  if (dCit < CIT_TOWER_FLOOR.blend)
    h += (CIT_TOWER_FLOOR.y - h) * (1 - smooth(0, CIT_TOWER_FLOOR.blend, dCit));
  return h;
}
// ---- Akhuryan River (east gorge) -----------------------------------------
// The Akhuryan flows south along the base of Ani's eastern escarpment. In
// the analytic field the east floor sits ~83 m below datum; the river
// centerline runs parallel to the east rim at 100 m out, matching the
// documented "river at the gorge base" relationship. The channel itself
// is the gorge-floor noise (bed level varies a few metres along its
// length, giving natural bars and pools); the water surface is a single
// plane at RIVER_SURFACE_Y lying in the bed lows. Centerline endpoints
// are extended past the plateau tips for the visual strip; distance uses
// the in-world segment.
export const RIVER_SURFACE_Y = -82.0;
export const RIVER_A: Point = [529.2, -30.3];
export const RIVER_B: Point = [384.3, 621.7];
export function riverDistance(x: number, z: number): number {
  return segmentDistance(x, z, RIVER_A, RIVER_B);
}
// Depth of the shared water volume at a point (0 outside the channel or
// on dry bars). Uses groundHeight so wading physics and the visible bed
// agree exactly.
export function riverDepth(x: number, z: number): number {
  if (riverDistance(x, z) > 11) return 0;
  const d = RIVER_SURFACE_Y - groundHeight(x, z);
  return d > 0 ? d : 0;
}

export interface GroundCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** World-Y span of the mass; the shared solver ignores colliders above the feet. */
  minY?: number;
  maxY?: number;
}
export const COLLIDERS: GroundCollider[] = STRUCTURES.filter(
  (s) => s.kind !== "pad" && s.kind !== "stair" && s.kind !== "slab" && !s.noCollider,
).flatMap((s) => {
  const base = groundHeight(s.x, s.z);
  return [
    {
      minX: s.x - s.width / 2,
      maxX: s.x + s.width / 2,
      minZ: s.z - s.depth / 2,
      maxZ: s.z + s.depth / 2,
      // Parapet colliders span only the guard box itself, so elevated guards
      // (roof/wall-walk) do not block the space below them. Cave wall masses
      // anchor to the cave floor datum: on the steep slope the terrain at
      // their centres sits metres above the chamber floor, so the padded
      // base-3 span would float above the walker's head span (Phase 10.9.5).
      minY:
        s.kind === "parapet"
          ? base + s.height - 1.05
          : s.kind === "cavewall"
            ? CAVE_FLOOR_Y - 3
            : base - 3,
      maxY: base + s.height + (s.walkTop ? 0 : 3),
    },
  ];
});
export const SPAWN = { x: -180, z: -70, yaw: Math.PI, pitch: 0 };
export const WALK_BOUNDS = { minX: -480, maxX: 480, minZ: -260, maxZ: 600 };
