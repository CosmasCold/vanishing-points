import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  RESERVOIR_ANNEX,
  RESERVOIR_ANNEX_TOP_Y,
  RESERVOIR_ANNEX_WALL_T,
  RESERVOIR_CELLS,
  RESERVOIR_COPING_H,
  RESERVOIR_FLOOR_Y,
  RESERVOIR_MAIN,
  RESERVOIR_MAIN_TOP_Y,
  RESERVOIR_MAIN_WALL_T,
  RESERVOIR_PAD_Y,
  RESERVOIR_STEPS,
} from "./hashimaReservoirPlan";

/**
 * hashimaReservoirGeometry.ts — Summit reinforced-concrete water reservoir.
 *
 * Reconstructed from the OSM footprint (507180756, 貯水槽) and the dated
 * photographic record (2010 / 2013) held by the Hashima historical collection:
 * a long open-top RC tank on the crest, Taishō-era main body divided into a
 * large seawater cell and a smaller fresh-water cell, plus a narrow post-war
 * annex added for the 1957 submarine main. Walls are 0.40–0.45 m water-
 * retaining concrete with a projecting coping; the top is open, as the 1948
 * aerial photograph shows.
 *
 * Local frame: +u across the ridge, +v north along it. The component mounts the
 * result with RESERVOIR_FRAME's yaw so all world placement comes from the
 * surveyed polygon.
 */

type Bucket =
  | "concrete"
  | "whiteConcrete"
  | "edgeConcrete"
  | "rust"
  | "pipeIron"
  | "darkIron"
  | "rubble"
  | "interior"
  | "water";

type Parts = Record<Bucket, THREE.BufferGeometry[]>;

const emptyParts = (): Parts => ({
  concrete: [],
  whiteConcrete: [],
  edgeConcrete: [],
  rust: [],
  pipeIron: [],
  darkIron: [],
  rubble: [],
  interior: [],
  water: [],
});

function box(
  parts: Parts,
  bucket: Bucket,
  u: number,
  y: number,
  v: number,
  du: number,
  dy: number,
  dv: number,
) {
  const g = new THREE.BoxGeometry(du, dy, dv);
  g.translate(u, y, v);
  parts[bucket].push(g);
}

function cylinder(
  parts: Parts,
  bucket: Bucket,
  u: number,
  y: number,
  v: number,
  radius: number,
  height: number,
  axis: "y" | "u" | "v" = "y",
) {
  const g = new THREE.CylinderGeometry(radius, radius, height, 10, 1);
  if (axis === "u") g.rotateZ(Math.PI / 2);
  if (axis === "v") g.rotateX(Math.PI / 2);
  g.translate(u, y, v);
  parts[bucket].push(g);
}

/** A wall pour with a slightly different thickness at formwork joints. */
function wall(
  parts: Parts,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  bottom: number,
  top: number,
  bucket: Bucket = "concrete",
) {
  box(parts, bucket, (u0 + u1) / 2, (bottom + top) / 2, (v0 + v1) / 2, u1 - u0, top - bottom, v1 - v0);
}

const COPE = 0.12; // coping overhang each side
const MAIN_TOP = RESERVOIR_MAIN_TOP_Y;
const ANNEX_TOP = RESERVOIR_ANNEX_TOP_Y;
const PAD = RESERVOIR_PAD_Y;

// ---------------------------------------------------------------------------
// 1. Tank shell, foundation and coping
// ---------------------------------------------------------------------------
function shell(parts: Parts) {
  const t = RESERVOIR_MAIN_WALL_T;
  const at = RESERVOIR_ANNEX_WALL_T;
  const m = RESERVOIR_MAIN;
  const a = RESERVOIR_ANNEX;
  const base = PAD - 1.45;

  // Buried foundation raft: wider than the walls so the structure reads as
  // founded on the rock wherever the pad falls away on the seaward side.
  box(parts, "concrete", (m.u0 + m.u1) / 2, base + 0.55, (m.v0 + m.v1) / 2, m.u1 - m.u0 + 0.3, 1.1, m.v1 - m.v0 + 0.3);
  box(parts, "concrete", (a.u0 + a.u1) / 2, base + 0.55, (a.v0 + a.v1) / 2, a.u1 - a.u0 + 0.3, 1.1, a.v1 - a.v0 + 0.3);

  // Battered plinth course visible at the foot of the east face.
  box(parts, "edgeConcrete", 3.33 - t / 2 + 0.03, PAD - 0.32, (m.v0 + m.v1) / 2, t + 0.16, 0.5, m.v1 - m.v0 + 0.06);

  // --- Taishō main body: four pours per face, expressed by 15 mm steps.
  const vBreaks = [-6.3, -1.9, 2.5, 7.0, 9.6, 13.5];
  for (let i = 0; i < vBreaks.length - 1; i++) {
    const v0 = vBreaks[i];
    const v1 = vBreaks[i + 1];
    const extra = i % 2 === 0 ? 0 : 0.015;
    wall(parts, m.u0 - extra, m.u0 + t, v0, v1, RESERVOIR_FLOOR_Y - 0.5, MAIN_TOP);
    wall(parts, m.u1 - t, m.u1 + extra, v0, v1, RESERVOIR_FLOOR_Y - 0.5, MAIN_TOP);
  }
  wall(parts, m.u0, m.u1, m.v0, m.v0 + t, RESERVOIR_FLOOR_Y - 0.5, MAIN_TOP);
  wall(parts, m.u0, m.u1, m.v1 - t, m.v1, RESERVOIR_FLOOR_Y - 0.5, MAIN_TOP);

  // --- Post-war annex: slightly thinner walls, lower top, own pour rhythm.
  const avBreaks = [-12.6, -10.5, -8.5, -6.3];
  for (let i = 0; i < avBreaks.length - 1; i++) {
    const v0 = avBreaks[i];
    const v1 = avBreaks[i + 1];
    const extra = i % 2 === 0 ? 0.04 : 0;
    wall(parts, a.u0 - extra, a.u0 + at, v0, v1, RESERVOIR_FLOOR_Y - 0.5, ANNEX_TOP, "whiteConcrete");
    wall(parts, a.u1 - at, a.u1 + extra, v0, v1, RESERVOIR_FLOOR_Y - 0.5, ANNEX_TOP, "whiteConcrete");
  }
  wall(parts, a.u0, a.u1, a.v0, a.v0 + at, RESERVOIR_FLOOR_Y - 0.5, ANNEX_TOP, "whiteConcrete");
  // Junction wall between annex and main body, cast against the older work.
  wall(parts, a.u0, a.u1, a.v1 - 0.45, a.v1, RESERVOIR_FLOOR_Y - 0.5, ANNEX_TOP, "whiteConcrete");

  // --- Division between seawater and fresh-water cells.
  wall(parts, -1.38, 2.88, 6.5, 6.9, RESERVOIR_FLOOR_Y - 0.3, MAIN_TOP);

  // --- Projecting coping, with a chamfered outer drip.
  const cope = (
    u0: number,
    u1: number,
    v0: number,
    v1: number,
    top: number,
    bucket: Bucket,
  ) => {
    box(parts, bucket, (u0 + u1) / 2, top + COPE_H / 2, (v0 + v1) / 2, u1 - u0 + COPE * 2, COPE_H, v1 - v0 + COPE * 2);
    // Drip chamfer: a thin inset course under the cap.
    box(parts, "edgeConcrete", (u0 + u1) / 2, top - 0.03, (v0 + v1) / 2, u1 - u0 + COPE, 0.06, v1 - v0 + COPE);
  };
  const COPE_H = RESERVOIR_COPING_H;
  cope(m.u0 + t / 2, m.u0 + t / 2, m.v0, m.v1, MAIN_TOP, "concrete"); // west
  cope(m.u1 - t / 2, m.u1 - t / 2, m.v0, m.v1, MAIN_TOP, "concrete"); // east
  cope(m.u0, m.u1, m.v1 - t / 2, m.v1 - t / 2, MAIN_TOP, "concrete"); // north
  cope(m.u0, m.u1, m.v0 + t / 2, m.v0 + t / 2, MAIN_TOP, "concrete"); // south
  cope(a.u0 + at / 2, a.u0 + at / 2, a.v0, a.v1 - 0.4, ANNEX_TOP, "whiteConcrete");
  cope(a.u1 - at / 2, a.u1 - at / 2, a.v0, a.v1 - 0.4, ANNEX_TOP, "whiteConcrete");
  cope(a.u0, a.u1, a.v0 + at / 2, a.v0 + at / 2, ANNEX_TOP, "whiteConcrete");

  // Broken-down north-east coping corner: two missing cap lengths.
  // (Built first, then the gap is carved by not covering it.)
  // The carve is represented by omitting a 1.1 m length visually via a dark
  // recess and exposed reinforcement in `weathering()`.

  // Pours already alternate thickness by 15 mm at each joint, which casts a
  // real shadow line at grazing angles — no painted dark stripe needed.
}

// ---------------------------------------------------------------------------
// 2. Internal chambers: floors, sediment, water lines, fittings
// ---------------------------------------------------------------------------
function chambers(parts: Parts) {
  for (const c of RESERVOIR_CELLS) {
    const cy = c.floorY;
    box(parts, "concrete", (c.u0 + c.u1) / 2, cy - 0.13, (c.v0 + c.v1) / 2, c.u1 - c.u0, 0.26, c.v1 - c.v0);
    // Sumps at the low end of each cell.
    box(parts, "interior", (c.u0 + c.u1) / 2, cy - 0.05, c.v0 + 0.55, 0.9, 0.18, 0.9);
    // Silt bed of dried sediment, deepest toward the low (south) end. Mid-grey
    // aggregate rather than a black void, so the open top reads as a real floor.
    box(parts, "rubble", (c.u0 + c.u1) / 2, cy + 0.065, (c.v0 + c.v1) / 2, c.u1 - c.u0 - 0.08, 0.13, c.v1 - c.v0 - 0.16);
    box(parts, "rubble", (c.u0 + c.u1) / 2, cy + 0.15, c.v0 + (c.v1 - c.v0) * 0.28, c.u1 - c.u0 - 0.5, 0.05, (c.v1 - c.v0) * 0.45);
    // Damp band and mineral tide mark climbing the inner faces.
    for (const u of [c.u0 + 0.004, c.u1 - 0.004]) {
      box(parts, "interior", u, cy + 0.16, (c.v0 + c.v1) / 2, 0.008, 0.26, c.v1 - c.v0 - 0.12);
    }
    for (const v of [c.v0 + 0.004, c.v1 - 0.004]) {
      box(parts, "interior", (c.u0 + c.u1) / 2, cy + 0.14, v, c.u1 - c.u0 - 0.12, 0.22, 0.008);
    }
    if (c.id === "seawater") {
      box(parts, "interior", (c.u0 + c.u1) / 2, cy + 0.03, c.v0 + 1.5, c.u1 - c.u0 - 0.2, 0.05, 3.4);
    }
  }

  // Residual rainwater in the seawater cell's low end (2013 condition: empty).
  const sea = RESERVOIR_CELLS[0];
  box(parts, "water", (sea.u0 + sea.u1) / 2, sea.floorY + 0.14, sea.v0 + 1.7, sea.u1 - sea.u0 - 0.16, 0.03, 2.8);

  // Waterline and salt bands on the inner faces of the fresh-water cell.
  const fresh = RESERVOIR_CELLS[1];
  for (const [y, h] of [
    [fresh.floorY + 0.55, 0.1],
    [fresh.floorY + 1.45, 0.06],
    [fresh.floorY + 2.2, 0.12],
  ] as const) {
    box(parts, "interior", fresh.u0 + 0.002, y, (fresh.v0 + fresh.v1) / 2, 0.008, h, fresh.v1 - fresh.v0 - 0.1);
    box(parts, "interior", fresh.u1 - 0.002, y, (fresh.v0 + fresh.v1) / 2, 0.008, h, fresh.v1 - fresh.v0 - 0.1);
  }

  // Seawater cell: dark tidal staining down the inner faces and salt bloom.
  for (const [y, h, v] of [
    [sea.floorY + 0.5, 0.55, -4.5],
    [sea.floorY + 0.35, 0.4, -2.4],
    [sea.floorY + 0.65, 0.35, 0.6],
    [sea.floorY + 0.45, 0.5, 3.4],
  ] as const) {
    box(parts, "interior", sea.u0 + 0.003, y, v, 0.01, h, 1.5);
    box(parts, "interior", sea.u1 - 0.003, y, v + 0.6, 0.01, h * 0.8, 1.2);
  }
  box(parts, "whiteConcrete", sea.u0 + 0.006, sea.floorY + 1.15, 4.9, 0.012, 0.45, 1.9);
  box(parts, "whiteConcrete", sea.u1 - 0.006, sea.floorY + 1.05, -3.6, 0.012, 0.35, 1.5);
}

// ---------------------------------------------------------------------------
// 3. Water-supply pipework and valves
// ---------------------------------------------------------------------------
function pipework(parts: Parts) {
  const east = RESERVOIR_MAIN.u1; // 3.33

  // --- 1957 submarine-main inlet riser on the east face (in the fresh cell).
  const riserV = 10.4;
  cylinder(parts, "pipeIron", east + 0.11, 36.95, riserV, 0.075, 2.1);
  cylinder(parts, "rust", east + 0.16, 38.02, riserV, 0.13, 0.05, "u");
  // Wall penetration collar and flanged spool entering the cell.
  cylinder(parts, "rust", east - 0.02, 38.0, riserV, 0.15, 0.12, "u");
  cylinder(parts, "pipeIron", east + 0.02, 37.98, riserV, 0.09, 0.34, "u");
  // Internal downturned stub.
  cylinder(parts, "pipeIron", east - 0.24, 37.65, riserV, 0.075, 0.7);
  cylinder(parts, "rust", east - 0.24, 37.3, riserV, 0.1, 0.06);
  // Gate valve with handwheel on the riser.
  box(parts, "rust", east + 0.11, 37.2, riserV, 0.26, 0.34, 0.2);
  cylinder(parts, "darkIron", east + 0.25, 37.2, riserV, 0.13, 0.035, "u");
  // Wall brackets.
  for (const y of [36.35, 37.05]) {
    box(parts, "darkIron", east + 0.055, y, riserV, 0.13, 0.07, 0.18);
    box(parts, "rust", east + 0.13, y, riserV, 0.03, 0.02, 0.1);
  }
  // Concrete pipe pedestal at the foot of the riser.
  box(parts, "concrete", east + 0.13, PAD + 0.16, riserV, 0.5, 0.32, 0.55);

  // --- Overflow from the seawater cell, discharging down the east face.
  const ovV = -1.6;
  cylinder(parts, "pipeIron", east + 0.1, MAIN_TOP - 0.5, ovV, 0.06, 1.1);
  cylinder(parts, "pipeIron", east + 0.1, MAIN_TOP + 0.04, ovV, 0.06, 0.5, "u");
  box(parts, "rust", east + 0.1, MAIN_TOP - 1.05, ovV, 0.16, 0.1, 0.16);
  box(parts, "concrete", east + 0.22, PAD + 0.06, ovV, 0.7, 0.12, 0.8);

  // --- Washout / drain at the low corner of the seawater cell.
  const woV = 1.6;
  cylinder(parts, "pipeIron", east + 0.08, PAD + 0.32, woV, 0.065, 0.7, "u");
  cylinder(parts, "rust", east + 0.3, PAD + 0.32, woV, 0.11, 0.24, "u");
  cylinder(parts, "darkIron", east + 0.3, PAD + 0.5, woV, 0.1, 0.03);
  box(parts, "concrete", east + 0.16, PAD + 0.1, woV, 0.55, 0.2, 0.5);

  // --- Distribution outlet from the annex, heading west downhill into the
  // buried main. Kept short: the summit network beyond this point is out of scope.
  const outV = -10.1;
  const west = RESERVOIR_ANNEX.u0;
  cylinder(parts, "pipeIron", west - 0.55, PAD + 0.55, outV, 0.1, 1.1, "u");
  cylinder(parts, "rust", west - 0.06, PAD + 0.55, outV, 0.19, 0.08, "u");
  cylinder(parts, "pipeIron", west - 1.15, PAD + 0.05, outV, 0.1, 1.0);
  cylinder(parts, "rust", west - 1.15, PAD + 0.42, outV, 0.15, 0.28);
  box(parts, "concrete", west - 0.75, PAD + 0.16, outV, 0.55, 0.32, 0.6);
  box(parts, "concrete", west - 1.18, PAD - 0.25, outV, 0.5, 0.5, 0.55);

  // --- Annex inlet from the main body: short through-wall spool at high level.
  cylinder(parts, "pipeIron", 0.1, ANNEX_TOP - 0.45, -6.62, 0.07, 0.7, "v");
  cylinder(parts, "rust", 0.1, ANNEX_TOP - 0.45, -6.95, 0.1, 0.06, "v");
}

// ---------------------------------------------------------------------------
// 4. Coastal weathering, spalling, exposed reinforcement, debris
// ---------------------------------------------------------------------------
function weathering(parts: Parts) {
  const m = RESERVOIR_MAIN;

  // Spalling: shallow, irregular losses of the outer skin. Each patch is a
  // dark recess broken up by small chips around its edge — never a flat plate.
  const spalls: [number, number, number, number][] = [
    [9.9, 37.0, 0.55, 0.35],
    [6.4, 36.65, 0.4, 0.55],
    [3.1, 37.5, 0.7, 0.3],
    [-3.9, 36.9, 0.45, 0.4],
    [-5.4, 37.45, 0.3, 0.25],
    [1.2, 36.35, 0.5, 0.28],
  ];
  for (const [v, y, h, d] of spalls) {
    // Loss of the outer skin: same concrete, broken into three shallow lumps so
    // it reads by shadow only; a little exposed aggregate in the deepest part.
    box(parts, "concrete", m.u1 + 0.012, y, v, 0.02, d * 0.62, h * 0.62);
    box(parts, "concrete", m.u1 + 0.014, y + d * 0.2, v - h * 0.24, 0.02, d * 0.34, h * 0.34);
    box(parts, "concrete", m.u1 + 0.014, y - d * 0.18, v + h * 0.26, 0.02, d * 0.3, h * 0.28);
    box(parts, "rubble", m.u1 + 0.018, y - d * 0.05, v, 0.012, d * 0.26, h * 0.22);
    // Shadowed lip above the loss and a short rust weep below it.
    box(parts, "interior", m.u1 + 0.006, y + d * 0.35, v, 0.008, 0.02, h * 0.7);
    box(parts, "rust", m.u1 + 0.006, y - d * 0.5, v + h * 0.08, 0.008, 0.3, 0.025);
  }
  // North face losses beside the broken coping corner, broken into chips.
  for (const [u, y, h, d] of [
    [2.35, 37.85, 0.4, 0.3],
    [2.75, 37.6, 0.3, 0.5],
    [0.45, 36.6, 0.35, 0.45],
  ] as const) {
    box(parts, "concrete", u, y, m.v1 + 0.012, h * 0.6, d * 0.6, 0.02);
    box(parts, "concrete", u + h * 0.24, y - d * 0.18, m.v1 + 0.014, h * 0.3, d * 0.3, 0.02);
    box(parts, "rubble", u, y - d * 0.04, m.v1 + 0.018, h * 0.24, d * 0.2, 0.012);
    box(parts, "interior", u, y + d * 0.34, m.v1 + 0.006, h * 0.65, 0.02, 0.008);
  }

  // Exposed reinforcement at the broken north-east coping.
  for (let i = 0; i < 3; i++) {
    cylinder(parts, "rust", 2.5 + i * 0.18, MAIN_TOP + 0.16 + i * 0.03, m.v1 - 0.22, 0.014, 0.5, "v");
  }
  box(parts, "interior", 2.85, MAIN_TOP + COPE_TOP_OFF, m.v1 - 0.12, 0.9, 0.05, 0.2);

  // Rust runoff beneath the inlet brackets and valve.
  for (const v of [10.28, 10.5]) {
    box(parts, "rust", m.u1 + 0.004, 36.75, v, 0.006, 1.4, 0.06);
  }
  box(parts, "rust", m.u1 + 0.004, 36.6, -1.62, 0.006, 1.2, 0.055);

  // Damp rising at the foot of the long east wall, kept low and wide.
  for (const [v, w] of [
    [-4.6, 0.5],
    [0.4, 0.35],
    [4.7, 0.6],
    [8.2, 0.4],
    [11.6, 0.65],
  ] as const) {
    box(parts, "rubble", m.u1 + 0.008, PAD + 0.22, v, 0.016, 0.42, w);
    box(parts, "interior", m.u1 + 0.012, PAD + 0.05, v + 0.06, 0.02, 0.12, w * 1.15);
  }

  // Efflorescence / salt bloom along the post-war joint: narrow vertical runs.
  for (const [u, y, v, h, w] of [
    [RESERVOIR_ANNEX.u1 + 0.004, 36.9, -8.4, 0.85, 0.07],
    [RESERVOIR_ANNEX.u1 + 0.004, 36.6, -7.6, 0.55, 0.05],
    [m.u1 + 0.004, 36.3, -6.1, 0.6, 0.06],
  ] as const) {
    box(parts, "whiteConcrete", u, y, v, 0.008, h, w);
  }

  // Fallen coping fragment and concrete rubble on the pad.
  box(parts, "rubble", 3.0, PAD + 0.09, 14.15, 0.55, 0.18, 0.35);
  box(parts, "rubble", -0.9, PAD + 0.12, 14.4, 0.7, 0.24, 0.5);
  box(parts, "rubble", m.u1 + 0.45, PAD + 0.08, 1.9, 0.35, 0.16, 0.28);
  // Weathered pipe offcut leaning against the east face.
  cylinder(parts, "rust", m.u1 + 0.3, PAD + 0.5, 4.6, 0.05, 1.0);
}

const COPE_TOP_OFF = 0.02;

// ---------------------------------------------------------------------------
// 5. Rock-cut service steps (world-aligned, separate group)
// ---------------------------------------------------------------------------
function steps(parts: Parts) {
  for (const s of RESERVOIR_STEPS) {
    const w = s.x1 - s.x0;
    const d = s.z1 - s.z0;
    // Each tread is a solid block sunk into the crag, not a thin plate: the
    // rock buries the lower mass and only the riser face and tread show.
    box(parts, "concrete", (s.x0 + s.x1) / 2, s.y - 0.38, (s.z0 + s.z1) / 2, w + 0.01, 0.76, d);
    // Worn nosing highlight along the front edge.
    box(parts, "edgeConcrete", (s.x0 + s.x1) / 2, s.y + 0.006, s.z0 + 0.05, w, 0.012, 0.1);
  }
  // Low kerb defining the downhill edge of the cut, following the treads.
  for (const s of RESERVOIR_STEPS) {
    box(parts, "edgeConcrete", (s.x0 + s.x1) / 2, s.y + 0.02, s.z0 + 0.04, s.x1 - s.x0, 0.14, 0.08);
  }
}

// ---------------------------------------------------------------------------
export type ReservoirGeometry = Record<Bucket, THREE.BufferGeometry>;

function merge(parts: Parts): Record<Bucket, THREE.BufferGeometry> {
  const out = {} as Record<Bucket, THREE.BufferGeometry>;
  for (const key of Object.keys(parts) as Bucket[]) {
    out[key] = mergeGeometries(parts[key], false) ?? new THREE.BufferGeometry();
    parts[key].forEach((g) => g.dispose());
  }
  return out;
}

/** Tank shell + interior + pipework + weathering, in the local frame. */
export function createReservoirGeometry(): ReservoirGeometry {
  const parts = emptyParts();
  shell(parts);
  chambers(parts);
  pipework(parts);
  weathering(parts);
  return merge(parts);
}

/** Rock-cut access steps and their kerbs, already in world coordinates. */
export function createReservoirAccessGeometry(): ReservoirGeometry {
  const parts = emptyParts();
  steps(parts);
  return merge(parts);
}
