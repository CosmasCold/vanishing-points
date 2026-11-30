/**
 * Vallencourt — geometry expansion helpers.
 *
 * Turns plan-derived wall runs, slabs, stairs, windows and roofs into batched boxes so the
 * exterior shell and the interiors are built from exactly the same dimensions.
 */

import type { BatchedBoxSpec } from "./VallencourtBatchBuilder";
import type { VallencourtMatKey } from "./vallencourtMaterials";
import type {
  InteriorLevel,
  Rect,
  RoomDefinition,
  StairRamp,
  VoidSpec,
  WallSegmentSpec,
  WindowSpec,
} from "./vallencourtPlan.ts";
import { LEVELS } from "./vallencourtPlan.ts";

export type Box = BatchedBoxSpec;

export function box(
  pos: readonly [number, number, number],
  size: readonly [number, number, number],
  mat: VallencourtMatKey,
  opts: { rotX?: number; rotY?: number; rotZ?: number; uv?: number } = {},
): Box {
  return { pos, size, mat, uvScale: opts.uv ?? 0.3, rotX: opts.rotX, rotY: opts.rotY, rotZ: opts.rotZ };
}

/** Wall run split around its apertures: sill panels, lintels and solid piers. */
export function wallBoxes(w: WallSegmentSpec, mat: VallencourtMatKey, uv = 0.32): Box[] {
  const out: Box[] = [];
  const floorY = w.minY + 0.05;
  const t = w.thickness;

  const push = (a: number, b: number, y0: number, y1: number) => {
    if (b - a < 0.02 || y1 - y0 < 0.02) return;
    out.push(
      w.axis === "x"
        ? { pos: [(a + b) / 2, (y0 + y1) / 2, w.pos], size: [b - a, y1 - y0, t], mat, uvScale: uv }
        : { pos: [w.pos, (y0 + y1) / 2, (a + b) / 2], size: [t, y1 - y0, b - a], mat, uvScale: uv },
    );
  };

  const ops = [...w.openings].sort((a, b) => a.at - b.at);
  let cursor = w.from;
  for (const op of ops) {
    const o0 = Math.max(w.from, op.at - op.width / 2);
    const o1 = Math.min(w.to, op.at + op.width / 2);
    push(cursor, o0, w.minY, w.maxY);
    const sill = floorY + (op.sill ?? 0);
    const head = Math.min(w.maxY - 0.05, sill + (op.height ?? 2.9));
    push(o0, o1, w.minY, sill);
    push(o0, o1, head, w.maxY);
    cursor = Math.max(cursor, o1);
  }
  push(cursor, w.to, w.minY, w.maxY);
  return out;
}

/** Stone surround, sill, lintel and glazing for one window aperture. */
export function windowBoxes(win: WindowSpec, wallT: number): Box[] {
  const out: Box[] = [];
  const t = wallT;
  const h = win.head - win.sill;
  const w = win.width;
  const mid = (win.sill + win.head) / 2;
  const at = (p: number, y: number, size: readonly [number, number, number], mat: VallencourtMatKey) =>
    out.push(
      win.axis === "x"
        ? { pos: [p, y, win.pos], size, mat, uvScale: 0.45 }
        : { pos: [win.pos, y, p], size: [size[2], size[1], size[0]], mat, uvScale: 0.45 },
    );

  // Glazing set slightly back into the reveal
  at(win.at, mid, [w - 0.12, h - 0.12, 0.06], "glassPane");
  // Mullion + transom
  at(win.at, mid, [0.07, h - 0.1, 0.1], "wroughtIron");
  at(win.at, mid, [w - 0.1, 0.07, 0.1], "wroughtIron");
  // Limestone sill and head
  at(win.at, win.sill - 0.09, [w + 0.42, 0.18, t + 0.16], "limestoneExterior");
  at(win.at, win.head + 0.1, [w + 0.34, 0.2, t + 0.1], "limestoneExterior");
  // Jambs
  at(win.at - w / 2 - 0.1, mid, [0.2, h + 0.2, t + 0.06], "limestoneExterior");
  at(win.at + w / 2 + 0.1, mid, [0.2, h + 0.2, t + 0.06], "limestoneExterior");
  return out;
}

export function slabBoxes(rect: Rect, y: number, thickness: number, mat: VallencourtMatKey, holes: readonly Rect[]): Box[] {
  // Rectangular subtraction: split the room into strips around every hole.
  let rects: [number, number, number, number][] = [[rect[0], rect[1], rect[2], rect[3]]];
  for (const h of holes) {
    const next: [number, number, number, number][] = [];
    for (const r of rects) {
      const ix0 = Math.max(r[0], h[0]);
      const iz0 = Math.max(r[1], h[1]);
      const ix1 = Math.min(r[2], h[2]);
      const iz1 = Math.min(r[3], h[3]);
      if (ix0 >= ix1 || iz0 >= iz1) {
        next.push(r);
        continue;
      }
      if (r[0] < ix0) next.push([r[0], r[1], ix0, r[3]]);
      if (ix1 < r[2]) next.push([ix1, r[1], r[2], r[3]]);
      if (r[1] < iz0) next.push([ix0, r[1], ix1, iz0]);
      if (iz1 < r[3]) next.push([ix0, iz1, ix1, r[3]]);
    }
    rects = next;
  }
  const cy = y - thickness / 2;
  return rects.map((r) => ({
    pos: [(r[0] + r[2]) / 2, cy, (r[1] + r[3]) / 2] as const,
    size: [r[2] - r[0], thickness, r[3] - r[1]] as const,
    mat,
    uvScale: 0.34,
  }));
}

export function stairBoxes(st: StairRamp, mat: VallencourtMatKey, stepHeight = 0.19): Box[] {
  const steps = Math.max(4, Math.min(48, Math.ceil(Math.abs(st.yHigh - st.yLow) / stepHeight)));
  const out: Box[] = [];
  const xMid = (st.rect[0] + st.rect[2]) / 2;
  const zMid = (st.rect[1] + st.rect[3]) / 2;
  const spanX = st.rect[2] - st.rect[0];
  const spanZ = st.rect[3] - st.rect[1];
  const tread = 0.3;

  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const tm = (t0 + t1) / 2;
    const y = st.yLow + tm * (st.yHigh - st.yLow);
    if (st.axis === "z") {
      const z0 = st.rect[1] + t0 * spanZ;
      const z1 = st.rect[1] + t1 * spanZ;
      out.push({ pos: [xMid, y - tread / 2, (z0 + z1) / 2], size: [spanX, tread, Math.abs(z1 - z0) + 0.05], mat, uvScale: 0.44 });
    } else {
      const x0 = st.rect[0] + t0 * spanX;
      const x1 = st.rect[0] + t1 * spanX;
      out.push({ pos: [(x0 + x1) / 2, y - tread / 2, zMid], size: [Math.abs(x1 - x0) + 0.05, tread, spanZ], mat, uvScale: 0.44 });
    }
  }
  return out;
}

/** Balustrade around a rectangular well: posts, rail and bottom rail. */
export function balustrade(rect: Rect, y: number, mat: VallencourtMatKey, height = 1.05): Box[] {
  const out: Box[] = [];
  const t = 0.16;
  const w = rect[2] - rect[0];
  const d = rect[3] - rect[1];
  const runs: [number, number, number, number][] = [
    [(rect[0] + rect[2]) / 2, rect[1], w, t],
    [(rect[0] + rect[2]) / 2, rect[3], w, t],
    [rect[0], (rect[1] + rect[3]) / 2, t, d],
    [rect[2], (rect[1] + rect[3]) / 2, t, d],
  ];
  for (const [cx, cz, sx, sz] of runs) {
    out.push({ pos: [cx, y + height, cz], size: [sx, 0.09, sz], mat, uvScale: 0.5 });
    out.push({ pos: [cx, y + 0.28, cz], size: [sx, 0.06, sz], mat, uvScale: 0.5 });
    const count = Math.max(2, Math.round(Math.max(sx, sz) / 0.42));
    for (let i = 0; i < count; i++) {
      const f = (i + 0.5) / count;
      const px = sx > sz ? rect[0] + f * w : cx;
      const pz = sx > sz ? cz : rect[1] + f * d;
      out.push({ pos: [px, y + height / 2, pz], size: [0.09, height, 0.09], mat, uvScale: 0.6 });
    }
  }
  return out;
}

/** Ceiling soffit with a simple coffer grid, hung from the structural slab. */
export function ceilingBoxes(room: RoomDefinition): Box[] {
  const out: Box[] = [];
  const [x0, z0, x1, z1] = room.rect;
  const y = room.ceilingY;
  const mat: VallencourtMatKey =
    room.category === "underground" ? "cellarVaultStone" : room.category === "service" ? "peelingPlaster" : "fadedDamask";
  out.push({ pos: [(x0 + x1) / 2, y + 0.06, (z0 + z1) / 2], size: [x1 - x0, 0.12, z1 - z0], mat, uvScale: 0.26 });

  const clear = y - room.floorY;
  if (clear > 5.5 && room.category !== "underground") {
    // Ribs / beams read the scale of the tall state rooms
    const stepX = 3.0;
    const stepZ = 3.0;
    for (let x = x0 + stepX; x < x1 - 0.4; x += stepX) {
      out.push({ pos: [x, y - 0.18, (z0 + z1) / 2], size: [0.28, 0.34, z1 - z0], mat: "oakPanel", uvScale: 0.4 });
    }
    for (let z = z0 + stepZ; z < z1 - 0.4; z += stepZ) {
      out.push({ pos: [(x0 + x1) / 2, y - 0.18, z], size: [x1 - x0, 0.28, 0.26], mat: "oakPanel", uvScale: 0.4 });
    }
  }
  return out;
}

/** Floor finish layer sitting on top of the structural slab. */
export function floorFinish(room: RoomDefinition, holes: readonly Rect[]): Box[] {
  const mat: VallencourtMatKey =
    room.category === "underground"
      ? "cellarVaultStone"
      : room.category === "service"
        ? "serviceTile"
        : room.id === "entrance_hall" || room.id === "grand_stair_hall" || room.id === "winter_garden"
          ? "marbleChecker"
          : room.level === "f4" || room.level === "attic"
            ? "oakPanel"
            : "parquetOak";
  return slabBoxes(room.rect, room.floorY + 0.012, 0.024, mat, holes);
}

export function voidRailings(voids: readonly VoidSpec[], level: InteriorLevel): Box[] {
  const out: Box[] = [];
  for (const v of voids) {
    if (v.level !== level) continue;
    out.push(...balustrade(v.rect, LEVELS[level].floorY, "oakPanel"));
  }
  return out;
}

/** Volcano-dark slate mansard panel, sloping in one direction. */
export function roofSlope(
  cx: number,
  cy: number,
  cz: number,
  width: number,
  thickness: number,
  length: number,
  rotX: number,
  rotZ: number,
): Box {
  return {
    pos: [cx, cy, cz],
    size: [width, thickness, length],
    mat: "slateRoof",
    uvScale: 0.22,
    rotX,
    rotZ,
  };
}
