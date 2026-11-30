/**
 * Case 08 — Vallencourt Estate: navigation, collision and estate envelope.
 *
 * All architectural truth lives in vallencourtPlan.ts and vallencourtDerive.ts. This module
 * turns that plan into the runtime queries used by the camera: floor height, wall collision,
 * room identification and the estate's outdoor envelope.
 */

import {
  ELEV,
  LEVELS,
  VALLENCOURT_LAMP_POSITION,
  VALLENCOURT_LOCOMOTION,
  VALLENCOURT_SPAWN,
  VALLENCOURT_STAIRS,
  WALL_T,
  rectContains,
  vallencourtTerrainHeight,
  type BoxCollider,
  type FloorLevelId,
  type Rect,
  type RoomDefinition,
  type VallencourtSecretId,
  type WallSegmentSpec,
} from "./vallencourtPlan.ts";
import {
  ROOMS_BY_LEVEL,
  VALLENCOURT_DOORS,
  VALLENCOURT_FABRIC,
  VALLENCOURT_SLABS,
  VALLENCOURT_WALL_SPECS,
  VALLENCOURT_WINDOWS,
  doorsOnLevel,
  levelAtFeetY,
  roomAt,
} from "./vallencourtDerive.ts";

export * from "./vallencourtPlan.ts";
export {
  ROOMS_BY_LEVEL,
  VALLENCOURT_DOORS,
  VALLENCOURT_FABRIC,
  VALLENCOURT_SLABS,
  VALLENCOURT_WALL_SPECS,
  VALLENCOURT_WINDOWS,
  doorsOnLevel,
  levelAtFeetY,
};

/* ------------------------------------------------------------------ */
/* Estate envelope (gates, walls, outbuildings)                        */
/* ------------------------------------------------------------------ */

export interface EstateWallSpec {
  id: string;
  axis: "x" | "z";
  pos: number;
  from: number;
  to: number;
  minY: number;
  maxY: number;
  thickness: number;
  openings?: readonly { at: number; width: number }[];
}

export const ESTATE_WALL_SPECS: readonly EstateWallSpec[] = [
  // Perimeter wall with the gate aperture on the approach axis
  { id: "ext_wall_s_w", axis: "x", pos: 62.5, from: -104, to: -0.5, minY: 0, maxY: 2.8, thickness: 0.6 },
  { id: "ext_wall_s_e", axis: "x", pos: 62.5, from: 8.5, to: 104, minY: 0, maxY: 2.8, thickness: 0.6 },
  { id: "ext_wall_w", axis: "z", pos: -104, from: -100, to: 62.5, minY: 0, maxY: 2.8, thickness: 0.6 },
  { id: "ext_wall_e", axis: "z", pos: 104, from: -100, to: 62.5, minY: 0, maxY: 2.8, thickness: 0.6 },
  { id: "ext_wall_n", axis: "x", pos: -100, from: -104, to: 104, minY: 0, maxY: 2.8, thickness: 0.6 },

  // Gatehouse lodge
  { id: "gate_n", axis: "x", pos: 58, from: -15, to: -5.5, minY: 0.2, maxY: 4.5, thickness: 0.6, openings: [{ at: -10.2, width: 1.8 }] },
  { id: "gate_s", axis: "x", pos: 67.5, from: -15, to: -5.5, minY: 0.2, maxY: 4.5, thickness: 0.6 },
  { id: "gate_w", axis: "z", pos: -15, from: 58, to: 67.5, minY: 0.2, maxY: 4.5, thickness: 0.6 },
  { id: "gate_e", axis: "z", pos: -5.5, from: 58, to: 67.5, minY: 0.2, maxY: 4.5, thickness: 0.6, openings: [{ at: 63, width: 1.8 }] },

  // West stables & carriage house
  { id: "stab_w", axis: "z", pos: -92, from: -30, to: 12, minY: 0.2, maxY: 5.5, thickness: 0.7 },
  { id: "stab_n", axis: "x", pos: -30, from: -92, to: -70, minY: 0.2, maxY: 5.5, thickness: 0.7 },
  { id: "stab_s", axis: "x", pos: 12, from: -92, to: -70, minY: 0.2, maxY: 5.5, thickness: 0.7 },
  { id: "stab_e", axis: "z", pos: -70, from: -30, to: 12, minY: 0.2, maxY: 5.5, thickness: 0.7, openings: [{ at: -20, width: 3.4 }, { at: -7, width: 3.4 }, { at: 5, width: 3.4 }] },

  // East orangery & glasshouse
  { id: "or_n", axis: "x", pos: -11, from: 70, to: 92, minY: 0.2, maxY: 5.8, thickness: 0.5, openings: [{ at: 80, width: 2.6 }] },
  { id: "or_s", axis: "x", pos: 11, from: 70, to: 92, minY: 0.2, maxY: 5.8, thickness: 0.5 },
  { id: "or_w", axis: "z", pos: 70, from: -11, to: 11, minY: 0.2, maxY: 5.8, thickness: 0.5, openings: [{ at: 4.5, width: 2.8 }] },
  { id: "or_e", axis: "z", pos: 92, from: -11, to: 11, minY: 0.2, maxY: 5.8, thickness: 0.5 },

  // Family mausoleum
  { id: "maus_w", axis: "z", pos: 72, from: -54, to: -36, minY: 0.2, maxY: 5.2, thickness: 0.8 },
  { id: "maus_e", axis: "z", pos: 86, from: -54, to: -36, minY: 0.2, maxY: 5.2, thickness: 0.8 },
  { id: "maus_n", axis: "x", pos: -54, from: 72, to: 86, minY: 0.2, maxY: 5.2, thickness: 0.8 },
  { id: "maus_s", axis: "x", pos: -36, from: 72, to: 86, minY: 0.2, maxY: 5.2, thickness: 0.8, openings: [{ at: 77, width: 2.8 }] },
];

function estateWallColliders(): BoxCollider[] {
  const out: BoxCollider[] = [];
  for (const w of ESTATE_WALL_SPECS) {
    const half = w.thickness * 0.5;
    const ops = [...(w.openings ?? [])].sort((a, b) => a.at - b.at);
    let cursor = w.from;
    const push = (a: number, b: number) => {
      if (b - a < 0.02) return;
      out.push(
        w.axis === "x"
          ? { id: `${w.id}_${a.toFixed(1)}`, minX: a, maxX: b, minZ: w.pos - half, maxZ: w.pos + half, minY: w.minY, maxY: w.maxY }
          : { id: `${w.id}_${a.toFixed(1)}`, minX: w.pos - half, maxX: w.pos + half, minZ: a, maxZ: b, minY: w.minY, maxY: w.maxY },
      );
    };
    for (const op of ops) {
      const o0 = Math.max(w.from, op.at - op.width / 2);
      const o1 = Math.min(w.to, op.at + op.width / 2);
      push(cursor, o0);
      cursor = Math.max(cursor, o1);
    }
    push(cursor, w.to);
  }
  return out;
}

/**
 * Wall colliders: every wall run minus its doorways. Windows deliberately remain solid —
 * you cannot walk through a window — and gated openings are omitted only once unlocked.
 */
function wallColliders(specs: readonly WallSegmentSpec[]): BoxCollider[] {
  const out: BoxCollider[] = [];
  for (const w of specs) {
    const half = w.thickness * 0.5;
    const doors = w.openings.filter((o) => (o.sill ?? 0) <= 0.05);
    const sorted = [...doors].sort((a, b) => a.at - b.at);
    let cursor = w.from;
    const push = (a: number, b: number, gatedBy?: WallSegmentSpec["openings"][number]["gatedBy"]) => {
      if (b - a < 0.02) return;
      const box: BoxCollider =
        w.axis === "x"
          ? { id: `${w.id}_${a.toFixed(2)}`, minX: a, maxX: b, minZ: w.pos - half, maxZ: w.pos + half, minY: w.minY, maxY: w.maxY }
          : { id: `${w.id}_${a.toFixed(2)}`, minX: w.pos - half, maxX: w.pos + half, minZ: a, maxZ: b, minY: w.minY, maxY: w.maxY };
      if (gatedBy) box.gatedBy = gatedBy;
      out.push(box);
    };
    for (const op of sorted) {
      const o0 = Math.max(w.from, op.at - op.width / 2);
      const o1 = Math.min(w.to, op.at + op.width / 2);
      push(cursor, o0);
      if (op.gatedBy) push(o0, o1, op.gatedBy);
      cursor = Math.max(cursor, o1);
    }
    push(cursor, w.to);
  }
  return out;
}

export const VALLENCOURT_COLLIDERS: readonly BoxCollider[] = [
  ...wallColliders(VALLENCOURT_WALL_SPECS),
  ...estateWallColliders(),
  // Mausoleum cenotaph closing the tunnel mouth until pushed aside
  { id: "mausoleum_slab_stopper", minX: 75.5, maxX: 79, minZ: -40.2, maxZ: -36.4, minY: -1.4, maxY: 1.8, gatedBy: "secret_mausoleum_slab" },
  // Attic hatch guard rail around the sealed hatch
  { id: "attic_hatch_stopper", minX: 29.6, maxX: 33.4, minZ: 15.6, maxZ: 21.4, minY: 19.6, maxY: 20.8, gatedBy: "secret_attic_hatch" },
  // Forecourt fountain basin, on the entrance axis
  { id: "courtyard_fountain_basin", minX: 0.8, maxX: 7.2, minZ: 36.8, maxZ: 43.2, minY: -0.2, maxY: 1.5 },
];

/* ------------------------------------------------------------------ */
/* Floor & collision solvers                                           */
/* ------------------------------------------------------------------ */

export function vallencourtFloorHeight(
  x: number,
  z: number,
  currentFeetY = 0.0,
  openSecrets?: ReadonlySet<VallencourtSecretId>,
): number {
  let bestRamp: { y: number; dist: number } | null = null;
  for (const s of VALLENCOURT_STAIRS) {
    if (s.gatedBy && (!openSecrets || !openSecrets.has(s.gatedBy))) continue;
    if (!rectContains(s.rect, x, z, 0.02)) continue;
    const t =
      s.axis === "z"
        ? Math.max(0, Math.min(1, (z - s.rect[1]) / (s.rect[3] - s.rect[1])))
        : Math.max(0, Math.min(1, (x - s.rect[0]) / (s.rect[2] - s.rect[0])));
    const y = s.yLow + t * (s.yHigh - s.yLow);
    const diff = Math.abs(y - currentFeetY);
    if (diff <= 1.1 && (!bestRamp || diff < bestRamp.dist)) bestRamp = { y, dist: diff };
  }

  let bestSlab: { y: number; dist: number } | null = null;
  for (const slab of VALLENCOURT_SLABS) {
    if (!rectContains(slab.rect, x, z)) continue;
    if (slab.holes && slab.holes.some((h) => rectContains(h, x, z))) continue;
    const diff = Math.abs(slab.y - currentFeetY);
    if (diff <= 1.4 && (!bestSlab || diff < bestSlab.dist)) bestSlab = { y: slab.y, dist: diff };
  }

  if (bestRamp && (!bestSlab || bestRamp.dist <= 0.8 || bestRamp.dist < bestSlab.dist)) return bestRamp.y;
  if (bestSlab) return bestSlab.y;
  if (currentFeetY < -1.8) return currentFeetY;

  return vallencourtTerrainHeight(x, z);
}

export function resolveVallencourtCollision(
  nextX: number,
  nextZ: number,
  radius: number,
  feetY: number,
  openSecrets?: ReadonlySet<VallencourtSecretId>,
): [number, number] {
  let x = Math.max(-125, Math.min(125, nextX));
  let z = Math.max(-110, Math.min(135, nextZ));

  const bodyMinY = feetY + 0.36;
  const bodyMaxY = feetY + VALLENCOURT_LOCOMOTION.bodyHeight;

  for (let pass = 0; pass < 2; pass++) {
    for (const c of VALLENCOURT_COLLIDERS) {
      if (c.gatedBy && openSecrets && openSecrets.has(c.gatedBy)) continue;
      if (bodyMaxY <= c.minY || bodyMinY >= c.maxY) continue;

      const minX = c.minX - radius;
      const maxX = c.maxX + radius;
      const minZ = c.minZ - radius;
      const maxZ = c.maxZ + radius;

      if (x > minX && x < maxX && z > minZ && z < maxZ) {
        const pushLeft = x - minX;
        const pushRight = maxX - x;
        const pushBack = z - minZ;
        const pushFront = maxZ - z;
        const m = Math.min(pushLeft, pushRight, pushBack, pushFront);
        if (m === pushLeft) x = minX;
        else if (m === pushRight) x = maxX;
        else if (m === pushBack) z = minZ;
        else z = maxZ;
      }
    }
  }

  return [x, z];
}

export function vallencourtLevelForY(feetY: number): FloorLevelId {
  return levelAtFeetY(feetY, 0, 0);
}

export function vallencourtRoomAt(x: number, feetY: number, z: number): RoomDefinition | null {
  return roomAt(x, feetY, z);
}

export function vallencourtIsExterior(x: number, feetY: number, z: number): boolean {
  if (feetY < LEVELS.b1.floorY + 1.2) return true; // cellars and tunnels are icy damp
  if (feetY >= LEVELS.attic.floorY - 0.3) return true; // open, unheated attic
  // Winter garden: cracked glasshouse ribs let November mist inside
  if (rectContains([9, 9, 21, 22], x, z) && feetY < LEVELS.f3.floorY) return true;
  const insideHouse = VALLENCOURT_FABRIC.some(
    (r) => rectContains(r.rect, x, z) && Math.abs(r.floorY - feetY) < 4.5,
  );
  return !insideHouse;
}

export { ELEV, LEVELS, VALLENCOURT_LAMP_POSITION, VALLENCOURT_LOCOMOTION, VALLENCOURT_SPAWN, WALL_T };
