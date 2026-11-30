/**
 * Case 08 — Vallencourt: the Biltmore-derived exterior.
 *
 * This module is the façade. It is pure data (no React) so that the runtime shell and the
 * elevation drawings both read the same boxes. Proportions follow the reference elevations:
 *
 *   east front 114.3 m (375 ft), four storeys with the fourth in the roof
 *   central four-stage entrance tower, projecting 4.5 m, balustraded cornice, gargoyles,
 *     steep tower roof with its ornate dormer
 *   stair tower immediately south of it, three storeys of tall glazing on the front
 *   two-storey lateral ranges carrying paired third-storey wall dormers
 *   banquet pavilion at the north end, rising above the ranges
 *   library pavilion at the south end with its polygonal corner turret and terrace
 *   rear elevation: two matched polygonal towers flanking a three-bay wall, open loggia
 *   16 chimneys, slate mansards, dormers, finials, attic observatory
 *   attached stable range closing the north court
 */

import type { BatchedBoxSpec } from "./VallencourtBatchBuilder";
import type { VallencourtMatKey } from "./vallencourtMaterials";
import { BILTMORE_REFERENCE, ELEV, LEVELS, WING_MAIN, ENTRANCE_PORTICO } from "./vallencourtReference.ts";
import { VALLENCOURT_COLUMNS, VALLENCOURT_VOIDS } from "./vallencourtCirculation.ts";
import { VALLENCOURT_WALL_SPECS, VALLENCOURT_WINDOWS } from "./vallencourtDerive.ts";
import { box, wallBoxes, windowBoxes, type Box } from "./vallencourtGeometry.ts";

const FRONT = WING_MAIN[3]; // 22 — the east front plane
const REAR = WING_MAIN[1]; // −18
const SOUTH = WING_MAIN[0]; // −57.15
const NORTH = WING_MAIN[2]; // 57.15

const WING_TOP = BILTMORE_REFERENCE.wings.stoneTop; // 16.3
const MANSARD_TOP = BILTMORE_REFERENCE.wings.mansardTop; // 19.2
const RIDGE = BILTMORE_REFERENCE.wings.ridgeTop; // 25.5
const RANGE_CORNICE = BILTMORE_REFERENCE.lateralRange.stoneTop; // 12.9
const TOWER_TOP = BILTMORE_REFERENCE.entranceTower.stoneTop; // 21.4
const TOWER_ROOF = BILTMORE_REFERENCE.entranceTower.roofTop; // 31
const STAIR_TOP = BILTMORE_REFERENCE.stairTower.stoneTop; // 24.6
const STAIR_ROOF = BILTMORE_REFERENCE.stairTower.roofTop; // 33

// Front-elevation bays, measured off the reference photograph and the plan
const TOWER_X0 = -2;
const TOWER_X1 = 10;
const STAIR_X0 = -13.6;
const STAIR_X1 = -2;
const LIB_X0 = SOUTH;
const LIB_X1 = -41;
const RANGE_S_X0 = -41;
const RANGE_S_X1 = -13.6;
const WG_X0 = 10;
const WG_X1 = 24;
const BANQUET_X0 = 24;
const BANQUET_X1 = 36.8;
const WING_N_X0 = 36.8;

export interface FacadeBoxes {
  stone: Box[];
  roof: Box[];
  detail: Box[];
  glass: Box[];
}

interface Builder {
  stone: Box[];
  roof: Box[];
  detail: Box[];
  glass: Box[];
}

function add(b: Builder, list: keyof Builder, pos: readonly [number, number, number], size: readonly [number, number, number], mat: VallencourtMatKey, opts: { rotX?: number; rotY?: number; rotZ?: number; uv?: number } = {}) {
  b[list].push(box(pos, size, mat, opts));
}

/**
 * One sloping rectangle. `axis` is the direction the slope falls along; `rise` is signed so
 * that a positive rise lifts the +axis end.
 */
function slope(
  b: Builder,
  list: keyof Builder,
  axis: "x" | "z",
  from: number,
  to: number,
  across: readonly [number, number],
  yFrom: number,
  yTo: number,
  mat: VallencourtMatKey,
  thickness = 0.36,
) {
  const run = to - from;
  const rise = yTo - yFrom;
  const angle = Math.atan2(rise, run);
  const len = Math.hypot(run, rise);
  const mid = (from + to) / 2;
  const yMid = (yFrom + yTo) / 2;
  const cAcross = (across[0] + across[1]) / 2;
  const width = across[1] - across[0];
  if (axis === "z") {
    // Box rotated about X: +z end rises for negative rotX.
    add(b, list, [cAcross, yMid, mid], [width, thickness, len], mat, { rotX: -angle, uv: 0.18 });
  } else {
    // Box rotated about Z: +x end rises for positive rotZ.
    add(b, list, [mid, yMid, cAcross], [len, thickness, width], mat, { rotZ: angle, uv: 0.18 });
  }
}

/** Mansard over a rectangle: near-vertical lower slope, shallower upper slope, hip at both ends. */
function mansard(
  b: Builder,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  yBase: number,
  yBreak: number,
  yRidge: number,
  hip = true,
) {
  const inset1 = 1.1;
  const inset2 = 3.6;
  // Long slopes (front and rear)
  slope(b, "roof", "z", z1 - inset1, z1 + 0.2, [x0 - 0.2, x1 + 0.2], yBreak, yBase, "slateRoof");
  slope(b, "roof", "z", z0 - 0.2, z0 + inset1, [x0 - 0.2, x1 + 0.2], yBase, yBreak, "slateRoof");
  slope(b, "roof", "z", z1 - inset2, z1 - inset1, [x0 + 1.2, x1 - 1.2], yRidge, yBreak, "slateRoof");
  slope(b, "roof", "z", z0 + inset1, z0 + inset2, [x0 + 1.2, x1 - 1.2], yBreak, yRidge, "slateRoof");
  // Ridge deck
  add(b, "roof", [(x0 + x1) / 2, yRidge + 0.02, (z0 + z1) / 2], [x1 - x0 - inset2 * 2, 0.3, z1 - z0 - inset2 * 2], "slateRoof", { uv: 0.2 });
  if (hip) {
    const zc0 = z0 + inset1;
    const zc1 = z1 - inset1;
    slope(b, "roof", "x", x1 - 0.2, x1 + 1.1, [zc0, zc1], yBase, yBreak, "slateRoof");
    slope(b, "roof", "x", x0 - 1.1, x0 + 0.2, [zc0, zc1], yBreak, yBase, "slateRoof");
    slope(b, "roof", "x", x1 - 2.4, x1 - 1.1, [zc0 + 1.0, zc1 - 1.0], yRidge, yBreak, "slateRoof");
    slope(b, "roof", "x", x0 + 1.1, x0 + 2.4, [zc0 + 1.0, zc1 - 1.0], yBreak, yRidge, "slateRoof");
  }
}

/** Hipped roof with a ridge along X. */
function hipRoof(b: Builder, x0: number, x1: number, z0: number, z1: number, yEave: number, yRidge: number, overhang = 0.5) {
  const zc = (z0 + z1) / 2;
  slope(b, "roof", "z", z1, zc, [x0 - overhang, x1 + overhang], yEave, yRidge, "slateRoof");
  slope(b, "roof", "z", zc, z0, [x0 - overhang, x1 + overhang], yRidge, yEave, "slateRoof");
  slope(b, "roof", "x", x1, x1 - (z1 - z0) / 2, [z0, z1], yEave, yEave, "slateRoof");
  slope(b, "roof", "x", x1 - (z1 - z0) / 2, x1, [z0, z1], yEave, yEave, "slateRoof");
}

/** Steep pyramidal roof (towers, turrets) built from four planes. */
function pyramid(b: Builder, cx: number, cz: number, half: number, yBase: number, yApex: number, mat: VallencourtMatKey = "slateRoof") {
  const rise = yApex - yBase;
  const angle = Math.atan2(rise, half);
  const len = Math.hypot(half, rise);
  const mid = (yBase + yApex) / 2;
  const w = half * 2;
  b.roof.push(box([cx, mid, cz + half / 2], [w, 0.32, len], mat, { rotX: -angle, uv: 0.18 }));
  b.roof.push(box([cx, mid, cz - half / 2], [w, 0.32, len], mat, { rotX: angle, uv: 0.18 }));
  b.roof.push(box([cx + half / 2, mid, cz], [len, 0.32, w], mat, { rotZ: -angle, uv: 0.18 }));
  b.roof.push(box([cx - half / 2, mid, cz], [len, 0.32, w], mat, { rotZ: angle, uv: 0.18 }));
  // Ridge ornament
  add(b, "detail", [cx, yApex + 0.5, cz], [0.22, 1.0, 0.22], "wroughtIron", { uv: 0.6 });
  add(b, "detail", [cx, yApex + 1.25, cz], [0.9, 0.18, 0.12], "wroughtIron", { uv: 0.6 });
}

/** Steep spire over a rectangular shaft: four planes rising to a point (tower roofs, turrets). */
function spire(
  b: Builder,
  cx: number,
  cz: number,
  halfX: number,
  halfZ: number,
  yBase: number,
  yApex: number,
  mat: VallencourtMatKey = "slateRoof",
) {
  const rise = yApex - yBase;
  const mid = (yBase + yApex) / 2;
  const angleZ = Math.atan2(rise, halfZ);
  const lenZ = Math.hypot(halfZ, rise);
  b.roof.push(box([cx, mid, cz + halfZ / 2], [halfX * 2, 0.32, lenZ], mat, { rotX: -angleZ, uv: 0.18 }));
  b.roof.push(box([cx, mid, cz - halfZ / 2], [halfX * 2, 0.32, lenZ], mat, { rotX: angleZ, uv: 0.18 }));
  const angleX = Math.atan2(rise, halfX);
  const lenX = Math.hypot(halfX, rise);
  b.roof.push(box([cx + halfX / 2, mid, cz], [lenX, 0.32, halfZ * 2], mat, { rotZ: -angleX, uv: 0.18 }));
  b.roof.push(box([cx - halfX / 2, mid, cz], [lenX, 0.32, halfZ * 2], mat, { rotZ: angleX, uv: 0.18 }));
}

/** Stone dormer: cheeks, gabled front, mullioned glazing and a slate cap. */
function dormer(
  b: Builder,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  facing: 1 | -1,
  ornate = false,
) {
  const depth = 1.9;
  const zc = z + facing * depth * 0.45;
  add(b, "detail", [x, y + height / 2, zc], [width, height, depth], "limestoneExterior", { uv: 0.4 });
  add(b, "detail", [x, y + height * 0.52, z + facing * (depth * 0.92)], [width * 0.52, height * 0.56, 0.16], "glassPane");
  add(b, "detail", [x, y + height * 0.52, z + facing * (depth * 0.92)], [0.09, height * 0.56, 0.2], "wroughtIron");
  add(b, "detail", [x, y + height * 0.52, z + facing * (depth * 0.92)], [width * 0.52, 0.09, 0.2], "wroughtIron");
  // Stone sill, pediment and finial
  add(b, "detail", [x, y - 0.12, z + facing * (depth * 0.92)], [width + 0.5, 0.24, 0.5], "limestoneExterior", { uv: 0.45 });
  add(b, "detail", [x, y + height + 0.3, zc], [width + 0.34, 0.5, depth + 0.3], "limestoneExterior", { uv: 0.4 });
  if (ornate) {
    add(b, "detail", [x, y + height + 0.14, z + facing * (depth * 0.62)], [width * 0.42, 0.34, 0.2], "limestoneExterior", { uv: 0.6 });
    add(b, "detail", [x, y + height + 0.86, zc], [0.16, 0.8, 0.16], "limestoneExterior", { uv: 0.6 });
  }
  slope(b, "roof", "z", z + facing * 0.1, z + facing * (depth * 1.5), [x - width / 2 - 0.2, x + width / 2 + 0.2], y + height + 0.55, y + height - 0.1, "slateRoof");
}

/**
 * Paired third-storey wall dormer: an open stone gable framing two sash windows in the wall plane,
 * the way the reference's lateral ranges carry their third storey.
 */
function wallDormerPair(b: Builder, x: number, y: number, z: number, width: number, height: number) {
  const depth = 0.9;
  const zc = z + depth / 2;
  for (const s of [-1, 1]) {
    add(b, "detail", [x + s * (width / 2 - 0.28), y + height / 2, zc], [0.56, height, depth], "limestoneExterior", { uv: 0.42 });
    add(b, "detail", [x + s * (width / 2 - 0.28), y + height * 0.55, zc + depth * 0.1], [0.7, 0.28, depth * 0.8], "limestoneExterior", { uv: 0.5 });
  }
  add(b, "detail", [x, y - 0.15, zc], [width + 0.5, 0.3, depth + 0.3], "limestoneExterior", { uv: 0.45 });
  add(b, "detail", [x, y + height - 0.2, zc], [width + 0.3, 0.32, depth + 0.2], "limestoneExterior", { uv: 0.45 });
  const steps = 6;
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const w = (width + 0.6) * (1 - (t0 + t1) / 2);
    add(b, "detail", [x, y + height + ((t0 + t1) / 2) * 1.6, zc], [Math.max(0.3, w), 1.6 / steps + 0.03, depth + 0.1], "limestoneExterior", { uv: 0.42 });
  }
  add(b, "detail", [x, y + height + 1.75, zc], [0.22, 0.9, 0.22], "limestoneExterior", { uv: 0.6 });
}

interface BayOpening {
  at: number;
  width: number;
  sill: number;
  head: number;
}

/**
 * A pavilion standing proud of the front plane.
 *
 * The plan keeps its exterior wall where the rooms put it; this adds the pavilion's own ashlar
 * face in front of it, pierced by the same openings, so the openings become deep reveals and the
 * wings read as a recessed range between projecting ends — the hierarchy of Biltmore's east front.
 */
function pavilionFace(
  b: Builder,
  x0: number,
  x1: number,
  frontPlane: number,
  depth: number,
  baseY: number,
  topY: number,
  openings: readonly BayOpening[],
) {
  const zf = frontPlane + depth;
  const t = 0.44;
  const wins = openings
    .filter((o) => o.at - o.width / 2 > x0 + 0.2 && o.at + o.width / 2 < x1 - 0.2)
    .sort((a, c) => a.at - c.at);

  // Full-height piers: the complement of every opening span in the bay.
  const piers: [number, number][] = [];
  let cursor = x0;
  for (const o of wins) {
    const a = o.at - o.width / 2;
    const c = o.at + o.width / 2;
    if (a - cursor > 0.15) piers.push([cursor, a]);
    cursor = Math.max(cursor, c);
  }
  if (x1 - cursor > 0.15) piers.push([cursor, x1]);
  for (const [a, c] of piers) {
    add(b, "stone", [(a + c) / 2, (baseY + topY) / 2, zf - t / 2], [c - a, topY - baseY, t], "limestoneExterior", { uv: 0.26 });
  }

  for (const o of wins) {
    if (o.sill - baseY > 0.1) {
      add(b, "stone", [o.at, (baseY + o.sill) / 2, zf - t / 2], [o.width, o.sill - baseY, t], "limestoneExterior", { uv: 0.26 });
    }
    if (topY - o.head > 0.1) {
      add(b, "stone", [o.at, (o.head + topY) / 2, zf - t / 2], [o.width, topY - o.head, t], "limestoneExterior", { uv: 0.26 });
    }
    // Jamb returns across the depth of the projection, with a moulded sill and head at the face.
    for (const s of [-1, 1]) {
      add(b, "detail", [o.at + s * (o.width / 2 + 0.13), (o.sill + o.head) / 2, frontPlane + depth / 2], [0.26, o.head - o.sill + 0.4, depth], "limestoneExterior", { uv: 0.4 });
    }
    add(b, "detail", [o.at, o.sill - 0.11, zf + 0.05], [o.width + 0.68, 0.22, 0.46], "limestoneExterior", { uv: 0.45 });
    add(b, "detail", [o.at, o.head + 0.16, zf + 0.02], [o.width + 0.54, 0.28, 0.34], "limestoneExterior", { uv: 0.45 });
    add(b, "glass", [o.at, (o.sill + o.head) / 2, zf - 0.18], [o.width - 0.1, o.head - o.sill - 0.06, 0.06], "glassPane");
  }

  // Return walls, quoins and the pavilion's own cornice, plinth and balustrade.
  for (const sx of [x0, x1]) {
    add(b, "stone", [sx, (baseY + topY) / 2, frontPlane + depth / 2], [0.54, topY - baseY, depth], "limestoneExterior", { uv: 0.3 });
    for (let y = baseY + 0.5; y < topY - 0.6; y += 0.62) {
      add(b, "detail", [sx + (sx === x0 ? -0.24 : 0.24), y, zf - 0.36], [0.66, 0.34, 0.9], "limestoneExterior", { uv: 0.5 });
    }
  }
  add(b, "detail", [(x0 + x1) / 2, topY - 0.34, zf + 0.18], [x1 - x0 + 0.9, 0.5, 0.8], "limestoneExterior", { uv: 0.4 });
  add(b, "detail", [(x0 + x1) / 2, topY + 0.06, zf + 0.38], [x1 - x0 + 1.1, 0.16, 0.5], "limestoneExterior", { uv: 0.4 });
  add(b, "detail", [(x0 + x1) / 2, baseY + 0.14, zf + 0.12], [x1 - x0 + 0.5, 0.36, 0.44], "limestoneExterior", { uv: 0.4 });
  for (let x = x0 + 0.6; x < x1 - 0.3; x += 0.64) {
    add(b, "detail", [x, topY + 0.62, zf + 0.1], [0.19, 0.9, 0.22], "limestoneExterior", { uv: 0.5 });
  }
  add(b, "detail", [(x0 + x1) / 2, topY + 1.08, zf + 0.1], [x1 - x0 + 0.4, 0.18, 0.32], "limestoneExterior", { uv: 0.4 });
}

/**
 * Semicircular spandrel over an opening: the wall between the arch and the storey above, built as
 * narrow voussoir-width slices so the porch is genuinely open rather than blind arcading.
 */
function archSpandrel(
  b: Builder,
  plane: number,
  center: number,
  width: number,
  springY: number,
  topY: number,
  depth: number,
) {
  const r = width / 2;
  const steps = 9;
  for (let i = 0; i < steps; i++) {
    const d0 = -r + (width * i) / steps;
    const d1 = -r + (width * (i + 1)) / steps;
    const dm = (d0 + d1) / 2;
    const yArch = springY + Math.sqrt(Math.max(0, r * r - dm * dm));
    if (topY - yArch < 0.05) continue;
    add(b, "stone", [center + dm, (yArch + topY) / 2, plane], [Math.abs(d1 - d0) + 0.02, topY - yArch, depth], "limestoneExterior", { uv: 0.26 });
  }
}

/** Round-arched head over a window aperture (the state-floor language). */
function archHead(b: Builder, axis: "x" | "z", pos: number, at: number, width: number, y: number, t: number) {
  const steps = 5;
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const w0 = width * Math.cos((t0 * Math.PI) / 2);
    const w1 = width * Math.cos((t1 * Math.PI) / 2);
    const w = Math.max(0.1, Math.min(w0, w1));
    const yy = y + 0.2 + ((t0 + t1) / 2) * width * 0.5;
    add(b, "detail", axis === "x" ? [at, yy, pos] : [pos, yy, at], axis === "x" ? [w, width * 0.5 / steps + 0.02, t + 0.2] : [t + 0.2, width * 0.5 / steps + 0.02, w], "limestoneExterior", { uv: 0.45 });
  }
}

export function buildFacade(): FacadeBoxes {
  const b: Builder = { stone: [], roof: [], detail: [], glass: [] };

  /* ---------------------------------------------------------------- */
  /* 1. The plan's own exterior walls and glazing                      */
  /* ---------------------------------------------------------------- */
  for (const w of VALLENCOURT_WALL_SPECS) {
    if (!w.exterior) continue;
    b.stone.push(...wallBoxes(w, "limestoneExterior", 0.24));
  }
  const wallT = new Map(VALLENCOURT_WALL_SPECS.map((w) => [`${w.level}:${w.axis}:${w.pos.toFixed(2)}`, w.thickness]));
  for (const win of VALLENCOURT_WINDOWS) {
    const t = wallT.get(`${win.level}:${win.axis}:${win.pos.toFixed(2)}`) ?? 0.9;
    b.stone.push(...windowBoxes(win, t));
    // Round-arched heads on the state floor and the first floor of the pavilions
    if (win.level === "ground" || win.level === "f2") archHead(b, win.axis, win.pos, win.at, win.width, win.head, t);
    // Hood mould drip and keystone
    add(b, "detail", win.axis === "x" ? [win.at, win.head + 0.34, win.pos] : [win.pos, win.head + 0.34, win.at], win.axis === "x" ? [win.width + 0.9, 0.16, t + 0.34] : [t + 0.34, 0.16, win.width + 0.9], "limestoneExterior", { uv: 0.5 });
  }

  /* ---------------------------------------------------------------- */
  /* 2. Battered rusticated terrace wall, plinth and string courses    */
  /* ---------------------------------------------------------------- */
  // The terrace wall sheathes the basement on three sides, as the South Terrace wall does
  const baseTop = LEVELS.ground.floorY;
  const baseBot = LEVELS.b1.floorY - 0.4;
  const wallRuns: [number, number, number, number][] = [
    [SOUTH - 1.1, REAR - 1.1, NORTH + 1.1, REAR], // west face
    [SOUTH - 1.1, REAR - 1.1, SOUTH, FRONT + 1.4], // south face
    [NORTH, REAR - 1.1, NORTH + 1.1, FRONT + 1.4], // north face
  ];
  for (const [x0, z0, x1, z1] of wallRuns) {
    const w = Math.max(0.4, x1 - x0);
    const d = Math.max(0.4, z1 - z0);
    add(b, "stone", [(x0 + x1) / 2, (baseBot + baseTop) / 2, (z0 + z1) / 2], [w, baseTop - baseBot, d], "limestoneExterior", { uv: 0.3 });
    // Rustication courses
    for (let y = baseBot + 0.5; y < baseTop - 0.3; y += 0.62) {
      add(b, "detail", [(x0 + x1) / 2, y, (z0 + z1) / 2], [w + 0.16, 0.12, d + 0.16], "limestoneExterior", { uv: 0.5 });
    }
  }
  // Basement windows: small, deep-set, in the terrace wall
  for (let x = SOUTH + 3; x < NORTH - 3; x += 6.4) {
    add(b, "detail", [x, LEVELS.b1.floorY + 2.9, REAR - 1.14], [1.1, 0.9, 0.12], "glassPane");
  }
  // Plinth ledge and the main cornice of the wings
  for (const [axis, pos, from, to] of [
    ["x", FRONT, SOUTH, NORTH],
    ["x", REAR, SOUTH, NORTH],
    ["z", SOUTH, REAR, FRONT],
    ["z", NORTH, REAR, FRONT],
  ] as const) {
    const along = axis === "x";
    const len = to - from;
    const mid = (from + to) / 2;
    const put = (y: number, h: number, out: number, mat: VallencourtMatKey = "limestoneExterior") =>
      add(
        b,
        "detail",
        along ? [mid, y, pos + out] : [pos + out, y, mid],
        along ? [len + 1.2, h, 0.9] : [0.9, h, len + 1.2],
        mat,
        { uv: 0.4 },
      );
    put(baseTop - 0.12, 0.42, 0.1); // plinth
    put(LEVELS.f2.floorY - 0.42, 0.3, 0.06); // second-floor band
    put(WING_TOP - 0.36, 0.5, 0.14); // wing cornice
    put(WING_TOP + 0.02, 0.16, 0.42); // cornice ledge
    put(RANGE_CORNICE - 0.3, 0.44, 0.14); // range cornice, interrupted by the towers
  }
  // Quoins at the pavilion corners
  for (const x of [SOUTH, LIB_X1, RANGE_S_X1, WG_X0, BANQUET_X1, NORTH]) {
    for (let y = baseTop + 0.4; y < WING_TOP - 0.6; y += 1.12) {
      add(b, "detail", [x, y, FRONT + 0.42], [1.15, 0.6, 0.42], "limestoneExterior", { uv: 0.45 });
      add(b, "detail", [x, y, REAR - 0.42], [1.15, 0.6, 0.42], "limestoneExterior", { uv: 0.45 });
    }
  }

  /* ---------------------------------------------------------------- */
  /* 3. Roofs of the four pavilions and the two lateral ranges          */
  /* ---------------------------------------------------------------- */
  // Library pavilion (south end) and north wing: full-height mansards, their eaves carried out
  // over the projecting pavilion faces.
  mansard(b, LIB_X0, LIB_X1, REAR, FRONT + 2.6, WING_TOP, MANSARD_TOP, RIDGE);
  mansard(b, WING_N_X0, NORTH, REAR, FRONT, WING_TOP, MANSARD_TOP, RIDGE);
  // Lateral ranges: two storeys of stone under a strong cornice, then a steep slate carrying the
  // third storey in paired wall dormers. Their eaves sit at the wall head, not on a blank parapet.
  mansard(b, RANGE_S_X0, RANGE_S_X1, REAR, FRONT, WING_TOP, WING_TOP + 2.3, 21.0);
  mansard(b, WG_X0, 16, REAR, FRONT, WING_TOP, WING_TOP + 2.1, 20.3);

  const frontWindows = (x0: number, x1: number): BayOpening[] =>
    VALLENCOURT_WINDOWS.filter(
      (w) =>
        w.level !== "attic" &&
        w.axis === "x" &&
        Math.abs(w.pos - FRONT) < 0.05 &&
        w.at > x0 + 0.1 &&
        w.at < x1 - 0.1,
    )
      .map((w) => ({ at: w.at, width: w.width, sill: w.sill, head: w.head }))
      .sort((a, c) => a.at - c.at);

  // Wall-depth variation: the two end pavilions stand 1.3–1.6 m proud of the ranges, so the east
  // front is a sequence of planes rather than one continuous sheet of stone.
  pavilionFace(b, LIB_X0, LIB_X1, FRONT, 1.6, baseTop, WING_TOP, frontWindows(LIB_X0, LIB_X1));
  pavilionFace(b, BANQUET_X0, BANQUET_X1, FRONT, 1.35, baseTop, WING_TOP, frontWindows(BANQUET_X0, BANQUET_X1));

  // Paired third-storey wall dormers above the two-storey ranges: each gable frames the pair of
  // third-floor windows the plan derives on the front, so the storey reads as dormers, not a band.
  {
    const frontF3 = VALLENCOURT_WINDOWS.filter(
      (w) =>
        w.level === "f3" &&
        w.axis === "x" &&
        Math.abs(w.pos - FRONT) < 0.05 &&
        w.at > RANGE_S_X0 - 0.1 &&
        w.at < WG_X1 + 0.1 &&
        !(w.at > RANGE_S_X1 - 0.1 && w.at < WG_X0 + 0.1),
    ).sort((a, c) => a.at - c.at);
    const used = new Set<string>();
    for (const w of frontF3) {
      if (used.has(w.id)) continue;
      const mate = frontF3.find((m) => !used.has(m.id) && Math.abs(m.at - w.at) > 0.2 && Math.abs(m.at - w.at) < 3.0);
      used.add(w.id);
      if (mate) used.add(mate.id);
      const mid = mate ? (w.at + mate.at) / 2 : w.at;
      const width = mate ? Math.abs(mate.at - w.at) + 2.6 : 3.2;
      wallDormerPair(b, mid, RANGE_CORNICE + 0.1, FRONT + 0.2, Math.max(4.8, width), 3.3);
    }
  }

  // Bay articulation on the ranges: a channelled pier between each pair of window bays, a
  // projecting string course at the two-storey cornice and an attic band above it. This is what
  // gives the long wings shadow and rhythm instead of a flat sheet of ashlar.
  {
    for (const [x0, x1] of [[RANGE_S_X0, RANGE_S_X1], [WING_N_X0, NORTH]] as const) {
      const bays = [...new Set(frontWindows(x0, x1).filter((o) => o.sill > baseTop + 2).map((o) => o.at))].sort((a, c) => a - c);
      for (let i = 0; i < bays.length - 1; i++) {
        const mid = (bays[i] + bays[i + 1]) / 2;
        add(b, "detail", [mid, (baseTop + WING_TOP) / 2, FRONT + 0.24], [0.62, WING_TOP - baseTop, 0.55], "limestoneExterior", { uv: 0.34 });
        add(b, "detail", [mid, WING_TOP - 0.5, FRONT + 0.3], [0.86, 0.34, 0.72], "limestoneExterior", { uv: 0.5 });
      }
      add(b, "detail", [(x0 + x1) / 2, RANGE_CORNICE - 0.16, FRONT + 0.36], [x1 - x0, 0.46, 0.78], "limestoneExterior", { uv: 0.4 });
      add(b, "detail", [(x0 + x1) / 2, RANGE_CORNICE + 0.12, FRONT + 0.5], [x1 - x0, 0.14, 0.5], "limestoneExterior", { uv: 0.4 });
    }
  }

  // The winter-garden pavilion: a glazed bay of five lights projecting from the range, under its
  // own glass pyramid — the second pyramid of the east front, north of the tower.
  {
    const px0 = 16;
    const px1 = 24;
    const pz = FRONT + 1.8;
    const cxw = (px0 + px1) / 2;
    const top = RANGE_CORNICE + 4.3;
    add(b, "stone", [cxw, (baseTop + top) / 2, (FRONT + pz) / 2], [px1 - px0, top - baseTop, pz - FRONT], "limestoneExterior", { uv: 0.26 });
    for (const dx of [-3.1, -1.55, 0, 1.55, 3.1]) {
      add(b, "glass", [cxw + dx, 5.2, pz + 0.04], [1.34, 6.4, 0.12], "glassPane");
      add(b, "detail", [cxw + dx, 5.2, pz + 0.1], [0.1, 6.4, 0.16], "wroughtIron");
      add(b, "detail", [cxw + dx, 7.5, pz + 0.1], [1.34, 0.1, 0.16], "wroughtIron");
      archHead(b, "x", pz + 0.02, cxw + dx, 1.34, 8.4, 0.55);
      add(b, "detail", [cxw + dx, 2.02, pz + 0.14], [1.75, 0.34, 0.4], "limestoneExterior", { uv: 0.5 });
    }
    add(b, "detail", [cxw, top - 0.16, pz + 0.15], [(px1 - px0) + 0.9, 0.56, 0.95], "limestoneExterior", { uv: 0.36 });
    pyramid(b, cxw, FRONT - 1.6, 4.6, top, top + 2.6, "glassPane");
    for (let x = px0 + 0.4; x < px1 - 0.2; x += 0.62) {
      add(b, "detail", [x, top + 0.45, pz + 0.1], [0.16, 0.8, 0.2], "wroughtIron", { uv: 0.55 });
    }
  }

  // The raised front terrace: an open balustrade of posts and a moulded handrail, so the ground
  // storey stays visible from the drive instead of sitting behind a parapet.
  for (const [tx0, tx1] of [[-41, -4.6], [13.6, 36.8]] as const) {
    add(b, "stone", [(tx0 + tx1) / 2, baseTop - 0.3, FRONT + 2.6], [tx1 - tx0, 0.6, 4.4], "limestoneExterior", { uv: 0.34 });
    for (let x = tx0 + 0.6; x < tx1 - 0.2; x += 0.68) {
      add(b, "detail", [x, baseTop + 0.42, FRONT + 4.5], [0.14, 0.78, 0.18], "limestoneExterior", { uv: 0.55 });
    }
    add(b, "detail", [(tx0 + tx1) / 2, baseTop + 0.94, FRONT + 4.5], [tx1 - tx0, 0.16, 0.34], "limestoneExterior", { uv: 0.4 });
    add(b, "detail", [(tx0 + tx1) / 2, baseTop + 0.06, FRONT + 4.5], [tx1 - tx0, 0.16, 0.38], "limestoneExterior", { uv: 0.4 });
    for (let x = tx0 + 2.4; x < tx1 - 0.4; x += 4.8) {
      add(b, "detail", [x, baseTop + 0.55, FRONT + 4.55], [0.52, 1.1, 0.52], "limestoneExterior", { uv: 0.5 });
      add(b, "detail", [x, baseTop + 1.16, FRONT + 4.55], [0.64, 0.18, 0.64], "limestoneExterior", { uv: 0.5 });
    }
  }
  // Grand flight: double steps fanning down from the tower porch
  for (let i = 0; i < 4; i++) {
    add(b, "stone", [4, baseTop - 0.15 - i * 0.3, 27.0 + i * 1.1], [17.0 + i * 1.2, 0.3, 1.1], "limestoneExterior", { uv: 0.4 });
  }

  // Banquet pavilion: stone rises above the ranges to the barrel vault's crown, then a hip
  const banquetTop = ELEV.GROUND + BILTMORE_REFERENCE.banquetHall.height;
  add(b, "stone", [(BANQUET_X0 + BANQUET_X1) / 2, (WING_TOP + banquetTop) / 2, (FRONT + FRONT - 4) / 2 + 1], [BANQUET_X1 - BANQUET_X0, banquetTop - WING_TOP, 4], "limestoneExterior", { uv: 0.26 });
  hipRoof(b, BANQUET_X0 - 0.4, BANQUET_X1 + 0.4, REAR + 4, FRONT + 0.4, banquetTop, banquetTop + 4.6);
  add(b, "detail", [(BANQUET_X0 + BANQUET_X1) / 2, banquetTop + 0.3, FRONT + 0.3], [BANQUET_X1 - BANQUET_X0 + 1.2, 0.6, 0.8], "limestoneExterior", { uv: 0.4 });

  // Winter garden glass roof over the two-storey void
  const wg = VALLENCOURT_VOIDS.find((v) => v.id === "void_winter_garden");
  if (wg) {
    const cx = (wg.rect[0] + wg.rect[2]) / 2;
    const cz = (wg.rect[1] + wg.rect[3]) / 2;
    pyramid(b, cx, cz, 7.0, wg.top - 0.4, wg.top + 2.2, "glassPane");
    add(b, "detail", [cx, wg.top + 0.2, cz], [14.4, 0.3, 16.4], "wroughtIron", { uv: 0.5 });
  }

  /* ---------------------------------------------------------------- */
  /* 4. Entrance tower: four stages, arch, balustrade, gargoyles, roof  */
  /* ---------------------------------------------------------------- */
  const tcx = (TOWER_X0 + TOWER_X1) / 2;
  const tFront = FRONT + 4.5; // 26.5 — the tower's own front face
  const faceT = 1.2;
  const porchTop = baseTop + 7.4; // 8.6 — the balcony carried over the porch

  // Corner pylons: solid stone either side of the porch, rising the full height of the tower.
  for (const [x0, x1] of [[TOWER_X0, TOWER_X0 + 1.1], [TOWER_X1 - 1.3, TOWER_X1]] as const) {
    add(b, "stone", [(x0 + x1) / 2, (baseTop + TOWER_TOP) / 2, (FRONT + tFront) / 2], [x1 - x0, TOWER_TOP - baseTop, tFront - FRONT], "limestoneExterior", { uv: 0.24 });
    add(b, "detail", [(x0 + x1) / 2, baseTop + 0.2, tFront + 0.1], [x1 - x0 + 0.4, 0.4, 0.5], "limestoneExterior", { uv: 0.4 });
  }

  // The porch: three open arches on the drive, so the entrance reads as a loggia rather than a
  // blind panel. The centre arch springs high over the doorway; the flanking arches sit lower.
  {
    const bays = [
      { at: -0.15, width: 1.5, spring: baseTop + 3.0 },
      { at: tcx, width: 4.6, spring: baseTop + 3.7 },
      { at: 7.95, width: 1.5, spring: baseTop + 3.0 },
    ];
    for (const [x0, x1] of [[0.6, 1.6], [6.2, 7.2]] as const) {
      add(b, "stone", [(x0 + x1) / 2, (baseTop + porchTop) / 2, tFront - 0.7], [x1 - x0, porchTop - baseTop, 1.4], "limestoneExterior", { uv: 0.26 });
      add(b, "detail", [(x0 + x1) / 2, (baseTop + porchTop) / 2, tFront + 0.04], [0.34, porchTop - baseTop - 0.7, 0.26], "limestoneExterior", { uv: 0.4 });
    }
    for (const bay of bays) {
      archSpandrel(b, tFront - 0.65, bay.at, bay.width, bay.spring, porchTop, 1.3);
      archHead(b, "x", tFront + 0.06, bay.at, bay.width, bay.spring, 0.6);
      for (const s of [-1, 1]) {
        add(b, "detail", [bay.at + s * (bay.width / 2 + 0.16), bay.spring, tFront + 0.04], [0.44, 0.28, 0.4], "limestoneExterior", { uv: 0.5 });
      }
    }
    // Porch ceiling, and the balcony floor it carries.
    const porchDepth = tFront + 1.5 - FRONT;
    add(b, "stone", [tcx, porchTop + 0.24, FRONT + porchDepth / 2], [TOWER_X1 - TOWER_X0 + 0.7, 0.46, porchDepth], "limestoneExterior", { uv: 0.34 });
    const balY = porchTop + 0.47;
    for (let x = TOWER_X0 + 0.5; x < TOWER_X1 - 0.2; x += 0.64) {
      add(b, "detail", [x, balY + 0.45, tFront + 1.25], [0.18, 0.9, 0.22], "limestoneExterior", { uv: 0.5 });
    }
    add(b, "detail", [tcx, balY + 0.94, tFront + 1.25], [TOWER_X1 - TOWER_X0 + 0.5, 0.16, 0.32], "limestoneExterior", { uv: 0.4 });
    for (const sx of [TOWER_X0 - 0.03, TOWER_X1 + 0.03]) {
      for (let z = FRONT + 0.5; z < tFront + 1.2; z += 0.64) {
        add(b, "detail", [sx, balY + 0.45, z], [0.18, 0.9, 0.22], "limestoneExterior", { uv: 0.5 });
      }
      add(b, "detail", [sx, balY + 0.94, FRONT + porchDepth / 2], [0.32, 0.16, porchDepth], "limestoneExterior", { uv: 0.4 });
    }
    // The porch's back wall: the entrance doors and their fanlight, so the arches open onto the
    // vestibule instead of onto a dark slab.
    add(b, "detail", [tcx, 3.35, FRONT + 0.14], [3.3, 3.4, 0.32], "oakPanel", { uv: 0.36 });
    add(b, "detail", [tcx, 5.3, FRONT + 0.16], [3.9, 0.42, 0.36], "limestoneExterior", { uv: 0.45 });
    add(b, "glass", [tcx, 5.75, FRONT + 0.2], [2.5, 0.55, 0.12], "glassPane");
    for (const s of [-1, 1]) {
      add(b, "glass", [tcx + s * 1.4, 3.3, FRONT + 0.22], [0.5, 2.5, 0.1], "glassPane");
      add(b, "detail", [tcx + s * 0.55, 2.15, FRONT + 0.3], [0.13, 2.5, 0.12], "tarnishedBrass");
    }
  }

  // The tower shaft above the balcony: the great traceried window between the pylons.
  {
    const gw0 = TOWER_X0 + 3.6; // 1.6
    const gw1 = TOWER_X1 - 3.8; // 6.2
    const gwSill = 10.4;
    const gwSpring = 17.5;
    add(b, "stone", [tcx, (porchTop + gwSill) / 2, tFront - faceT / 2], [gw1 - gw0, gwSill - porchTop, faceT], "limestoneExterior", { uv: 0.24 });
    archSpandrel(b, tFront - faceT / 2, tcx, gw1 - gw0, gwSpring, TOWER_TOP, faceT);
    // Glazing, tracery and the arch ring.
    add(b, "glass", [tcx, (gwSill + gwSpring) / 2 + 0.4, tFront - 0.06], [gw1 - gw0 - 0.3, gwSpring - gwSill + 1.6, 0.1], "glassPane");
    for (const dx of [-1.24, 0.06, 1.36]) {
      add(b, "detail", [tcx + dx, (gwSill + gwSpring) / 2 + 0.3, tFront + 0.02], [0.16, gwSpring - gwSill + 1.2, 0.2], "limestoneExterior", { uv: 0.5 });
    }
    for (const y of [12.6, 15.0]) {
      add(b, "detail", [tcx, y, tFront + 0.03], [gw1 - gw0 - 0.2, 0.14, 0.18], "limestoneExterior", { uv: 0.5 });
    }
    archHead(b, "x", tFront + 0.05, tcx, gw1 - gw0, gwSpring, 0.5);
    for (const s of [-1, 1]) {
      add(b, "detail", [tcx + (s * (gw1 - gw0)) / 2 + s * 0.3, (gwSill + gwSpring) / 2 + 0.4, tFront + 0.06], [0.6, gwSpring - gwSill + 2.2, 0.4], "limestoneExterior", { uv: 0.4 });
    }
    add(b, "detail", [tcx, gwSill - 0.2, tFront + 0.12], [gw1 - gw0 + 1.4, 0.32, 0.5], "limestoneExterior", { uv: 0.45 });
    // A solid gable closes the arch against the tower head, with a finial on its apex.
    for (let i = 0; i < 7; i++) {
      const w = 5.6 - i * 0.66;
      add(b, "detail", [tcx, 20.0 + i * 0.36, tFront + 0.12], [Math.max(0.55, w), 0.37, 0.4], "limestoneExterior", { uv: 0.45 });
    }
    add(b, "detail", [tcx, 22.9, tFront + 0.16], [0.22, 1.1, 0.22], "limestoneExterior", { uv: 0.55 });
    // Shaft panelling and string courses either side of the great window.
    for (const y of [porchTop + 0.95, TOWER_TOP - 0.75]) {
      add(b, "detail", [tcx, y, tFront + 0.08], [TOWER_X1 - TOWER_X0 - 0.9, 0.3, 0.4], "limestoneExterior", { uv: 0.4 });
    }
    for (const gx of [TOWER_X0 + 1.05, TOWER_X1 - 1.25]) {
      add(b, "detail", [gx, (porchTop + TOWER_TOP) / 2, tFront + 0.06], [1.0, TOWER_TOP - porchTop - 2.2, 0.3], "limestoneExterior", { uv: 0.36 });
    }
  }

  // Corner buttresses with set-offs
  for (const sx of [TOWER_X0 - 0.35, TOWER_X1 + 0.35]) {
    add(b, "detail", [sx, (baseTop + TOWER_TOP) / 2, tFront - 0.3], [1.1, TOWER_TOP - baseTop, 1.3], "limestoneExterior", { uv: 0.34 });
    for (const y of [8.2, 14.6, TOWER_TOP - 0.3]) add(b, "detail", [sx, y, tFront - 0.3], [1.4, 0.34, 1.6], "limestoneExterior", { uv: 0.5 });
    // Pinnacles crowning the buttresses, so the tower has a silhouette of its own.
    add(b, "detail", [sx, TOWER_TOP + 1.5, tFront - 0.3], [0.9, 2.4, 0.9], "limestoneExterior", { uv: 0.4 });
    pyramid(b, sx, tFront - 0.3, 0.62, TOWER_TOP + 2.7, TOWER_TOP + 4.9);
  }
  // A stage cornice at the balcony line ties the porch to the shaft.
  add(b, "detail", [tcx, porchTop + 0.5, tFront - 0.1], [TOWER_X1 - TOWER_X0 + 1.6, 0.4, 0.7], "limestoneExterior", { uv: 0.4 });
  // Balustraded cornice with gargoyles
  add(b, "detail", [tcx, TOWER_TOP + 0.18, tFront - 0.2], [TOWER_X1 - TOWER_X0 + 2.0, 0.5, 1.5], "limestoneExterior", { uv: 0.36 });
  for (let x = TOWER_X0; x <= TOWER_X1 + 0.01; x += 1.2) {
    add(b, "detail", [x, TOWER_TOP + 0.95, tFront - 0.6], [0.3, 1.0, 0.3], "limestoneExterior", { uv: 0.55 });
  }
  add(b, "detail", [tcx, TOWER_TOP + 1.5, tFront - 0.6], [TOWER_X1 - TOWER_X0 + 0.9, 0.2, 0.4], "limestoneExterior", { uv: 0.4 });
  for (const gx of [TOWER_X0 - 0.5, TOWER_X1 + 0.5]) {
    add(b, "detail", [gx, TOWER_TOP + 0.9, tFront - 0.2], [0.9, 1.3, 0.9], "limestoneExterior", { uv: 0.5 });
    add(b, "detail", [gx, TOWER_TOP + 1.5, tFront + 0.4], [0.5, 0.4, 0.7], "limestoneExterior", { uv: 0.6 });
  }
  // The tower roof: a bell-cast spire. A squat lower plane flares over the cornice, then breaks
  // into the tall pyramid that dominates the whole east front, with its wrought dormer and
  // cresting. It is the single strongest mass in the silhouette, as at Biltmore.
  {
    const cz = (FRONT + tFront) / 2 + 0.1;
    const lowerBase = TOWER_TOP + 1.4; // 24.0
    const breakY = TOWER_TOP + 6.6; // 29.2
    const apexY = TOWER_ROOF + 2.4; // 35.4
    spire(b, tcx, cz, 7.0, 4.7, lowerBase, breakY);
    spire(b, tcx, cz, 4.9, 3.3, breakY - 0.5, apexY);
    // Break cornice and cresting
    add(b, "detail", [tcx, breakY - 0.2, cz + 4.5], [13.4, 0.24, 0.4], "wroughtIron", { uv: 0.6 });
    add(b, "detail", [tcx, breakY - 0.2, cz - 4.5], [13.4, 0.24, 0.4], "wroughtIron", { uv: 0.6 });
    dormer(b, tcx, lowerBase + 1.3, cz + 4.55, 3.4, 3.6, 1, true);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      add(b, "detail", [tcx + Math.cos(a) * 5.2, breakY + 0.35, cz + Math.sin(a) * 3.5], [0.1, 0.75, 0.1], "wroughtIron", { uv: 0.6 });
    }
    add(b, "detail", [tcx, apexY + 0.7, cz], [0.24, 1.6, 0.24], "wroughtIron", { uv: 0.6 });
    add(b, "detail", [tcx, apexY + 1.5, cz], [0.95, 0.18, 0.14], "wroughtIron", { uv: 0.6 });
  }

  /* ---------------------------------------------------------------- */
  /* 5. Stair tower, its companion elevator turret, and their roofs     */
  /* ---------------------------------------------------------------- */
  const sFront = FRONT + 2.2;
  add(b, "stone", [(STAIR_X0 + STAIR_X1) / 2, (baseTop + STAIR_TOP) / 2, (FRONT + sFront) / 2], [STAIR_X1 - STAIR_X0, STAIR_TOP - baseTop, sFront - FRONT], "limestoneExterior", { uv: 0.24 });
  // The stair tower's three great lights: the winding stone balustrade climbs across them, so the
  // tower reads as a giant glazed bay (Biltmore's staircase front) rather than a punched wall.
  for (const gx of [-11.5, -7.4, -3.3]) {
    const w = 3.2;
    // Three tall lights, one per storey, divided by stone spandrels where the landings pass.
    for (const [y0, y1] of [[3.0, 7.5], [8.2, 12.4], [13.1, 16.4]] as const) {
      add(b, "glass", [gx, (y0 + y1) / 2, sFront + 0.04], [w, y1 - y0, 0.12], "glassPane");
      for (const dx of [-w / 3, w / 3]) {
        add(b, "detail", [gx + dx, (y0 + y1) / 2, sFront + 0.1], [0.13, y1 - y0, 0.16], "wroughtIron");
      }
      add(b, "detail", [gx, y0 - 0.16, sFront + 0.12], [w + 0.5, 0.3, 0.44], "limestoneExterior", { uv: 0.5 });
    }
    archHead(b, "x", sFront + 0.05, gx, w, 16.4, 0.6);
    add(b, "detail", [gx, 16.55, sFront + 0.1], [w + 0.5, 0.3, 0.4], "limestoneExterior", { uv: 0.45 });
  }
  // Buttressed piers between the lights, and the corner buttresses of the bay.
  for (const sx of [-9.45, -5.35, STAIR_X0 + 0.4, STAIR_X1 - 0.4]) {
    add(b, "detail", [sx, (baseTop + STAIR_TOP) / 2, sFront - 0.15], [0.9, STAIR_TOP - baseTop, 1.0], "limestoneExterior", { uv: 0.34 });
    for (const y of [8.4, 14.4, STAIR_TOP - 0.4]) {
      add(b, "detail", [sx, y, sFront - 0.15], [1.12, 0.3, 1.24], "limestoneExterior", { uv: 0.5 });
    }
  }
  add(b, "detail", [(STAIR_X0 + STAIR_X1) / 2, WING_TOP - 0.3, sFront + 0.1], [STAIR_X1 - STAIR_X0 + 0.8, 0.44, 0.7], "limestoneExterior", { uv: 0.4 });
  add(b, "detail", [(STAIR_X0 + STAIR_X1) / 2, RANGE_CORNICE - 0.1, sFront + 0.12], [STAIR_X1 - STAIR_X0 + 0.6, 0.4, 0.7], "limestoneExterior", { uv: 0.4 });
  add(b, "detail", [(STAIR_X0 + STAIR_X1) / 2, STAIR_TOP - 0.2, sFront + 0.1], [STAIR_X1 - STAIR_X0 + 1.0, 0.6, 1.0], "limestoneExterior", { uv: 0.36 });
  for (let x = STAIR_X0 + 0.6; x <= STAIR_X1 - 0.4; x += 1.3) add(b, "detail", [x, STAIR_TOP + 0.55, sFront + 0.1], [0.3, 1.0, 0.3], "limestoneExterior", { uv: 0.55 });
  add(b, "detail", [(STAIR_X0 + STAIR_X1) / 2, STAIR_TOP + 1.05, sFront + 0.1], [STAIR_X1 - STAIR_X0 + 0.6, 0.2, 0.4], "limestoneExterior", { uv: 0.4 });
  // Its steep roof
  {
    const y0 = STAIR_TOP + 0.2;
    const cx = (STAIR_X0 + STAIR_X1) / 2;
    const az = (FRONT + sFront) / 2 + 0.4;
    slope(b, "roof", "z", sFront + 0.8, az, [STAIR_X0 - 0.8, STAIR_X1 + 0.8], y0, STAIR_ROOF, "slateRoof");
    slope(b, "roof", "z", az, FRONT - 1.6, [STAIR_X0 - 0.8, STAIR_X1 + 0.8], STAIR_ROOF, y0, "slateRoof");
    slope(b, "roof", "x", STAIR_X1 + 0.8, cx, [FRONT - 1.6, sFront + 0.8], y0, STAIR_ROOF, "slateRoof");
    slope(b, "roof", "x", cx, STAIR_X0 - 0.8, [FRONT - 1.6, sFront + 0.8], STAIR_ROOF, y0, "slateRoof");
    dormer(b, cx - 1.6, y0 + 1.4, sFront - 0.6, 1.8, 2.0, 1);
    dormer(b, cx + 1.6, y0 + 1.4, sFront - 0.6, 1.8, 2.0, 1);
    add(b, "detail", [cx, STAIR_ROOF + 0.5, az], [0.24, 1.6, 0.24], "wroughtIron", { uv: 0.6 });
    add(b, "detail", [cx, STAIR_ROOF + 1.3, az], [0.9, 0.16, 0.12], "wroughtIron", { uv: 0.6 });
  }
  // Companion elevator turret on the south of the stair tower
  {
    const ex = (STAIR_X0 - 3.4 + STAIR_X0) / 2;
    add(b, "stone", [ex, (baseTop + 26.0) / 2, FRONT + 0.6], [3.4, 26.0 - baseTop, 3.4], "limestoneExterior", { uv: 0.3 });
    for (const y of [8.2, WING_TOP, 21.0]) add(b, "detail", [ex, y, FRONT + 0.7], [3.8, 0.3, 3.8], "limestoneExterior", { uv: 0.45 });
    pyramid(b, ex, FRONT + 0.6, 2.5, 26.0, 30.6);
  }

  /* ---------------------------------------------------------------- */
  /* 6. Rear (west) elevation: paired polygonal towers and open loggia  */
  /* ---------------------------------------------------------------- */
  for (const [x0, x1] of [[-8, 4], [10, 22]] as const) {
    const cx = (x0 + x1) / 2;
    const zRear = REAR - 7.5;
    add(b, "stone", [cx, (baseTop + 24.0) / 2, (REAR + zRear) / 2], [x1 - x0, 24.0 - baseTop, -zRear + REAR], "limestoneExterior", { uv: 0.26 });
    // Polygonal corners
    for (const sx of [-1, 1]) {
      add(b, "stone", [cx + sx * ((x1 - x0) / 2 - 0.5), (baseTop + 24.0) / 2, zRear + 0.8], [3.4, 24.0 - baseTop, 3.4], "limestoneExterior", { uv: 0.26, rotY: Math.PI / 4 });
    }
    // Tall arched windows on the rear face of each tower
    for (const dx of [-2.4, 0, 2.4]) {
      add(b, "glass", [cx + dx, 6.6, zRear - 0.05], [1.9, 6.4, 0.12], "glassPane");
      archHead(b, "x", zRear - 0.1, cx + dx, 1.9, 9.6, 0.7);
      add(b, "glass", [cx + dx, 10.9, zRear - 0.05], [1.7, 3.0, 0.12], "glassPane");
      add(b, "glass", [cx + dx, 15.3, zRear - 0.05], [1.5, 2.6, 0.12], "glassPane");
    }
    for (const y of [12.6, WING_TOP, 24.0]) add(b, "detail", [cx, y, zRear - 0.4], [x1 - x0 + 1.4, 0.4, 0.9], "limestoneExterior", { uv: 0.4 });
    pyramid(b, cx, zRear + 1.2, 6.6, 24.0, 32.0);
    add(b, "detail", [cx, 32.9, zRear + 1.2], [0.24, 1.8, 0.24], "wroughtIron", { uv: 0.6 });
  }
  // The open loggia: arcade below, terrace above, opening the state rooms to the park
  for (const c of VALLENCOURT_COLUMNS.filter((c) => c.z < 0)) {
    add(b, "detail", [c.x, c.baseY + c.height / 2, c.z], [c.radius * 2.2, c.height, c.radius * 2.2], "limestoneExterior", { uv: 0.5 });
    add(b, "detail", [c.x, c.baseY + 0.14, c.z], [c.radius * 3.0, 0.28, c.radius * 3.0], "limestoneExterior", { uv: 0.5 });
    add(b, "detail", [c.x, c.baseY + c.height - 0.14, c.z], [c.radius * 3.2, 0.28, c.radius * 3.2], "limestoneExterior", { uv: 0.5 });
  }
  add(b, "detail", [-24.5, LEVELS.ground.floorY + 5.42, -16], [33.0, 0.7, 1.6], "limestoneExterior", { uv: 0.4 });
  add(b, "detail", [-24.5, LEVELS.f2.floorY - 0.25, -16], [33.4, 0.5, 4.4], "limestoneExterior", { uv: 0.34 });
  for (let x = -40.5; x < -8; x += 1.1) add(b, "detail", [x, LEVELS.f2.floorY + 0.45, -16.6], [0.26, 0.9, 0.26], "limestoneExterior", { uv: 0.55 });
  add(b, "detail", [-24.5, LEVELS.f2.floorY + 0.92, -16.6], [33.0, 0.18, 0.34], "limestoneExterior", { uv: 0.4 });
  // Three-bay wall plane between the towers, with wall dormers above
  add(b, "detail", [7, (WING_TOP + 2.2) / 2 + 0.4, REAR - 0.2], [6.6, 2.4, 0.5], "limestoneExterior", { uv: 0.4 });
  dormer(b, 5.2, WING_TOP + 0.1, REAR - 0.1, 1.9, 2.2, -1);
  dormer(b, 8.8, WING_TOP + 0.1, REAR - 0.1, 1.9, 2.2, -1);

  /* ---------------------------------------------------------------- */
  /* 7. South elevation: library, polygonal corner turret, terrace      */
  /* ---------------------------------------------------------------- */
  {
    const tx = SOUTH + 0.2;
    const tz = REAR + 0.2;
    add(b, "stone", [tx - 0.4, (baseTop + 22.0) / 2, tz + 0.4], [5.2, 22.0 - baseTop, 5.2], "limestoneExterior", { uv: 0.3 });
    for (const [dx, dz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]] as const) {
      add(b, "detail", [tx - 2.2, 15.5, tz + 0.4], [1.2, 2.2, 1.2], "limestoneExterior", { uv: 0.45 });
      void dx;
      void dz;
    }
    pyramid(b, tx - 0.4, tz + 0.4, 3.1, 22.0, 29.4);
    // Two storey wall east of the turret: the library's two arch-headed windows
    for (const z of [4.6, 10.2]) {
      add(b, "glass", [SOUTH - 0.05, 5.8, z], [0.12, 5.6, 3.4], "glassPane");
      archHead(b, "z", SOUTH - 0.1, z, 3.4, 8.6, 0.7);
    }
    // Trio of second-floor windows engaged with the wall dormers
    for (const z of [4.6, 7.4, 10.2]) add(b, "glass", [SOUTH - 0.05, 10.6, z], [0.12, 2.8, 1.3], "glassPane");
    // Blind arcade at the terrace level, echoing the winter garden windows
    for (let z = 13.0; z < 21.0; z += 2.2) {
      add(b, "detail", [SOUTH - 0.4, 4.4, z], [0.9, 4.8, 0.7], "limestoneExterior", { uv: 0.45 });
      archHead(b, "z", SOUTH - 0.45, z + 1.1, 1.5, 6.9, 0.5);
    }
    // Library terrace and its arbour
    add(b, "stone", [(SOUTH - 5.5 + SOUTH) / 2, 1.15, (2 + 22) / 2], [11.0, 0.5, 20.0], "limestoneExterior", { uv: 0.34 });
    for (const z of [3.0, 7.5, 12.0, 16.5, 21.0]) {
      add(b, "detail", [SOUTH - 9.6, 2.9, z], [0.42, 3.6, 0.42], "limestoneExterior", { uv: 0.5 });
    }
    add(b, "detail", [SOUTH - 9.6, 4.85, 12.0], [0.6, 0.4, 19.4], "limestoneExterior", { uv: 0.4 });
    for (let z = 3.4; z < 21; z += 1.2) add(b, "detail", [SOUTH - 8.6, 4.95, z], [2.4, 0.16, 0.16], "oakPanel", { uv: 0.5 });
  }

  /* ---------------------------------------------------------------- */
  /* 8. Attached stable and carriage range at the north end             */
  /* ---------------------------------------------------------------- */
  {
    const sx0 = 57.15;
    const sx1 = 70;
    const sz0 = -6;
    const sz1 = 10;
    add(b, "stone", [(sx0 + sx1) / 2, (0.25 + 9.2) / 2, (sz0 + sz1) / 2], [sx1 - sx0, 9.2 - 0.25, sz1 - sz0], "limestoneExterior", { uv: 0.3 });
    for (let y = 0.9; y < 8.6; y += 0.9) add(b, "detail", [(sx0 + sx1) / 2, y, (sz0 + sz1) / 2], [sx1 - sx0 + 0.14, 0.1, sz1 - sz0 + 0.14], "limestoneExterior", { uv: 0.5 });
    // Arched carriage openings and the windows over them
    for (const z of [-2.5, 3.0]) {
      add(b, "detail", [sx1 + 0.02, 2.6, z], [0.2, 4.4, 4.0], "oakPanel", { uv: 0.4 });
      archHead(b, "z", sx1 + 0.05, z, 4.0, 4.8, 0.5);
    }
    for (const z of [-2.5, 0.25, 3.0]) add(b, "glass", [sx1 + 0.05, 6.9, z], [0.14, 1.9, 1.7], "glassPane");
    add(b, "detail", [(sx0 + sx1) / 2, 9.4, (sz0 + sz1) / 2], [sx1 - sx0 + 1.0, 0.5, sz1 - sz0 + 1.0], "limestoneExterior", { uv: 0.34 });
    hipRoof(b, sx0 - 0.5, sx1 + 0.5, sz0 - 0.5, sz1 + 0.5, 9.7, 14.6);
    // Clock cupola and weathervane over the carriage court
    add(b, "detail", [(sx0 + sx1) / 2, 15.6, (sz0 + sz1) / 2], [3.0, 3.0, 3.0], "limestoneExterior", { uv: 0.4 });
    add(b, "detail", [(sx0 + sx1) / 2, 16.2, (sz0 + sz1) / 2 + 1.55], [1.5, 1.5, 0.1], "tarnishedBrass", { uv: 0.5 });
    pyramid(b, (sx0 + sx1) / 2, (sz0 + sz1) / 2, 2.2, 17.1, 20.2);
    // Court wall and gate piers between house and stables
    add(b, "detail", [(sx0 + sx1) / 2, 1.6, sz0 - 0.6], [sx1 - sx0, 2.6, 0.6], "limestoneExterior", { uv: 0.4 });
  }

  /* ---------------------------------------------------------------- */
  /* 9. Chimneys, roof dormers, attic observatory, ridge cresting       */
  /* ---------------------------------------------------------------- */
  const chimneys: [number, number, number][] = [
    [-53.5, 6.5, 27.4], [-53.5, -12.5, 27.4], [-46, 10, 26.6], [-46, -14, 26.6],
    [-34, 9, 26.6], [-28, -13.5, 26.6], [-20.5, 10.5, 27.0], [-16.5, -14, 27.0],
    [-6, 9.5, 27.2], [3, -14, 27.2], [12, 9.5, 26.8], [19, -14, 26.8],
    [27, 9.5, 28.2], [33, -14, 28.2], [42, 10, 27.4], [50, -13.5, 27.4],
  ];
  for (const [x, z, top] of chimneys) {
    add(b, "detail", [x, (WING_TOP + top) / 2, z], [1.5, top - WING_TOP, 1.5], "brickChimney", { uv: 0.4 });
    add(b, "detail", [x, top + 0.2, z], [1.95, 0.4, 1.95], "limestoneExterior", { uv: 0.45 });
    for (const dz of [-0.4, 0.4]) add(b, "detail", [x, top + 0.75, z + dz], [0.3, 0.75, 0.3], "brickChimney", { uv: 0.5 });
  }
  // Roof dormers on the wing mansards
  for (const x of [-52, -44, -36, -22, -14, 6, 14, 22, 30, 40, 48]) {
    dormer(b, x, MANSARD_TOP - 1.4, FRONT - 2.2, 2.2, 2.4, 1, true);
    dormer(b, x, MANSARD_TOP - 1.4, REAR + 2.2, 2.2, 2.4, -1);
  }
  // Attic observatory: circular stair to the iron balcony on the ridge
  {
    const cx = 0;
    const cz = 2;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      add(b, "detail", [cx + Math.cos(a) * 1.7, 25.3, cz + Math.sin(a) * 1.7], [0.42, 2.0, 0.42], "limestoneExterior", { uv: 0.5 });
    }
    add(b, "detail", [cx, 26.4, cz], [3.2, 0.5, 3.2], "limestoneExterior", { uv: 0.4 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      add(b, "detail", [cx + Math.cos(a) * 2.3, 27.1, cz + Math.sin(a) * 2.3], [0.1, 1.0, 0.1], "wroughtIron", { uv: 0.6 });
    }
    pyramid(b, cx, cz, 1.9, 26.9, 29.4);
  }
  // Ridge cresting, embossed with the family crest
  for (let x = -55; x < 56; x += 2.4) {
    add(b, "detail", [x, RIDGE + 0.35, 2], [0.3, 0.7, 0.14], "wroughtIron", { uv: 0.6 });
  }

  /* ---------------------------------------------------------------- */
  /* 10. Esplanade: the three ashlar steps and their cheek walls        */
  /* ---------------------------------------------------------------- */
  for (let i = 0; i < 3; i++) {
    add(b, "stone", [4, baseTop - 0.2 - i * 0.4, 27.2 + i * 1.4], [14.4, 0.4, 1.4], "limestoneExterior", { uv: 0.4 });
  }
  for (const sx of [-2.6, 10.6]) {
    add(b, "detail", [sx, baseTop - 0.2, 28.4], [1.2, 1.6, 3.2], "limestoneExterior", { uv: 0.45 });
    add(b, "detail", [sx, baseTop + 0.9, 28.4], [1.4, 0.4, 3.6], "limestoneExterior", { uv: 0.45 });
  }
  void ENTRANCE_PORTICO;

  return b;
}
