/**
 * Gedi (case-07) — Special Phase P5A: The Long Conduit Well & Subterranean Discovery.
 *
 * Replaces the sealed `mlc-well` at (-10.8, 81.0) beside the Mosque of the Long
 * Conduit with a hollow coral-rag rim, an operable heavy stone cover, an 8.4 m
 * traversable vertical shaft with recessed footholds, a stepped stone passage,
 * and an atmospheric subterranean pillared chamber with a shallow water basin.
 *
 * Narrative restraint: physical details and damp/mineral weathering only — no
 * explanatory lore, origin claims, or civilization attributions.
 */

import * as THREE from "three";
import {
  type ArchBoxSpec,
  type ArchCylinderSpec,
  type ArchDiscSpec,
  type ArchFinish,
  type CentralCollider,
  addWallWithOpenings,
  buildCollidersFromSpecs,
  buildGeometriesFromSpecs,
} from "./gediCentralCore";
import type { TerrainClimbConfig } from "../shared/terrainCollision";

export const LONG_CONDUIT_WELL = {
  x: -10.8,
  z: 81.0,
  rInner: 0.92,
  rOuter: 1.32,
  rimHeight: 0.85,
  shaftDepth: 8.4,
} as const;

export const P5A_SECTIONS = [
  {
    key: "structures-p5a-subterranean",
    bounds: { minX: -20, maxX: 20, minZ: 68, maxZ: 94 },
  },
] as const;

export type P5ASectionKey = (typeof P5A_SECTIONS)[number]["key"];

/** True when (x, z) lies inside the subterranean shaft, passage, or chamber. */
export function isInsideSubterraneanFootprint(x: number, z: number): boolean {
  // Shaft + landing alcove + passage: x in [-12.0, -1.5], z in [79.4, 82.6]
  if (x >= -12.0 && x <= -1.5 && z >= 79.4 && z <= 82.6) return true;
  // Main subterranean chamber: x in [-1.5, 10.2], z in [74.8, 87.2]
  if (x >= -1.5 && x <= 10.2 && z >= 74.8 && z <= 87.2) return true;
  return false;
}

/** Subterranean floor elevation given the surface groundHeight at (-10.8, 81.0). */
export function subterraneanFloorY(
  x: number,
  z: number,
  surfaceWellY: number,
): number {
  const base = surfaceWellY - LONG_CONDUIT_WELL.shaftDepth;
  // Shallow central water basin depression inside the main chamber
  if (x >= 2.2 && x <= 5.8 && z >= 79.2 && z <= 82.8) {
    return base - 0.24;
  }
  return base;
}

/** Shared ladder/foothold climb descriptor for the Long Conduit well shaft. */
export function buildLongConduitClimb(
  surfaceWellY: number,
): TerrainClimbConfig {
  return {
    x: LONG_CONDUIT_WELL.x,
    z: LONG_CONDUIT_WELL.z,
    baseY: surfaceWellY - LONG_CONDUIT_WELL.shaftDepth,
    topY: surfaceWellY + 0.35,
    exit: {
      x: LONG_CONDUIT_WELL.x + 1.75,
      z: LONG_CONDUIT_WELL.z,
      y: surfaceWellY,
    },
    faceYaw: Math.PI / 2,
    attachRadius: 1.9,
    speed: 1.45,
    surface: "stone",
  };
}

/** Dynamic collider for the operable stone well cover (closed vs. slid aside). */
export function buildP5ACoverCollider(
  surfaceWellY: number,
  open: boolean,
): CentralCollider {
  if (!open) {
    return {
      minX: LONG_CONDUIT_WELL.x - 1.25,
      maxX: LONG_CONDUIT_WELL.x + 1.25,
      minZ: LONG_CONDUIT_WELL.z - 1.25,
      maxZ: LONG_CONDUIT_WELL.z + 1.25,
      minY: surfaceWellY - 0.2,
      maxY: surfaceWellY + LONG_CONDUIT_WELL.rimHeight + 0.28,
    };
  }
  // Slid south-east onto stone skids beside the rim
  return {
    minX: LONG_CONDUIT_WELL.x - 0.9,
    maxX: LONG_CONDUIT_WELL.x + 1.4,
    minZ: LONG_CONDUIT_WELL.z + 1.35,
    maxZ: LONG_CONDUIT_WELL.z + 3.55,
    minY: surfaceWellY - 0.2,
    maxY: surfaceWellY + LONG_CONDUIT_WELL.rimHeight + 0.28,
  };
}

function buildWellAndSubterraneanSpecs(surfaceWellY: number): {
  boxes: ArchBoxSpec[];
  cylinders: ArchCylinderSpec[];
  discs: ArchDiscSpec[];
} {
  const boxes: ArchBoxSpec[] = [];
  const cylinders: ArchCylinderSpec[] = [];
  const discs: ArchDiscSpec[] = [];
  const complex = "p5a-subterranean";
  const subY = surfaceWellY - LONG_CONDUIT_WELL.shaftDepth;
  const wx = LONG_CONDUIT_WELL.x;
  const wz = LONG_CONDUIT_WELL.z;

  // 1. Hollow stone rim around (-10.8, 81.0) — 4 cardinal + 4 corner blocks
  //    leaving the interior 1.84 x 1.84 m shaft visibly open.
  const rimThick = 0.38;
  const rimSpan = 2.6;
  const rimBot = surfaceWellY - 0.25;
  const rimTop = surfaceWellY + LONG_CONDUIT_WELL.rimHeight;
  const rimSpecs: readonly [string, number, number, number, number][] = [
    ["rim-n", wx, wz - 1.11, rimSpan, rimThick],
    ["rim-s", wx, wz + 1.11, rimSpan, rimThick],
    ["rim-w", wx - 1.11, wz, rimThick, rimSpan - rimThick * 2],
    ["rim-e", wx + 1.11, wz, rimThick, rimSpan - rimThick * 2],
  ];
  for (const [id, x, z, w, d] of rimSpecs) {
    boxes.push({
      id: `p5a-${id}`,
      complex,
      finish: "coralInner",
      x,
      z,
      w,
      d,
      botOffset: rimBot,
      topOffset: rimTop,
      absY: true,
      collide: true,
    });
  }
  // Coral-rag stone apron sealing the 8x8 m terrain cutout (-16..-8, 80..88)
  // while leaving the 1.84x1.84 m shaft (-11.72..-9.88, 80.08..81.92) open.
  const apronSpecs: readonly [string, number, number, number, number][] = [
    ["apron-n", -12.0, 79.9, 8.6, 0.4],
    ["apron-s", -12.0, 85.15, 8.6, 6.5],
    ["apron-w", -14.0, 81.0, 4.6, 1.86],
    ["apron-e", -8.8, 81.0, 2.2, 1.86],
  ];
  for (const [id, x, z, w, d] of apronSpecs) {
    boxes.push({
      id: `p5a-${id}`,
      complex,
      finish: "padStone",
      x,
      z,
      w,
      d,
      botOffset: surfaceWellY - 0.35,
      topOffset: surfaceWellY + 0.03,
      absY: true,
      collide: false,
    });
  }

  // 2. Vertical coral-rag shaft (from subY up to surfaceWellY - 0.05)
  const shaftWallTop = surfaceWellY - 0.05;
  const shaftWalls: readonly [string, number, number, number, number, number][] = [
    ["shaft-n", wx, wz - 1.12, 2.65, 0.42, subY],
    ["shaft-s", wx, wz + 1.12, 2.65, 0.42, subY],
    ["shaft-w", wx - 1.12, wz, 0.42, 2.24, subY],
    // East shaft wall stops 2.85 m above subY to open into the passage
    ["shaft-e-upper", wx + 1.12, wz, 0.42, 2.24, subY + 2.85],
  ];
  for (const [id, x, z, w, d, bot] of shaftWalls) {
    boxes.push({
      id: `p5a-${id}`,
      complex,
      finish: "coralDark",
      x,
      z,
      w,
      d,
      botOffset: bot,
      topOffset: shaftWallTop,
      absY: true,
      collide: true,
    });
  }

  // Recessed footholds / timber-and-stone rungs down the west shaft wall
  const rungCount = 19;
  for (let i = 0; i < rungCount; i++) {
    const ry = subY + 0.4 + i * 0.43;
    boxes.push({
      id: `p5a-rung-${i}`,
      complex,
      finish: i % 3 === 0 ? "trim" : "timber",
      x: wx - 0.84,
      z: wz,
      w: 0.16,
      d: 0.62,
      botOffset: ry - 0.04,
      topOffset: ry + 0.04,
      absY: true,
      collide: false,
    });
  }

  // 3. Shaft landing alcove & connecting passage (x: -12.0..-1.5, z: 79.4..82.6)
  boxes.push({
    id: "p5a-passage-floor",
    complex,
    finish: "padStone",
    x: -6.75,
    z: wz,
    w: 10.6,
    d: 3.4,
    botOffset: subY - 0.45,
    topOffset: subY,
    absY: true,
    collide: false,
  });
  boxes.push({
    id: "p5a-passage-ceiling",
    complex,
    finish: "coralDark",
    x: -5.4,
    z: wz,
    w: 7.8,
    d: 3.6,
    botOffset: subY + 3.05,
    topOffset: subY + 3.55,
    absY: true,
    collide: false,
  });
  // Passage walls
  boxes.push({
    id: "p5a-passage-w-back",
    complex,
    finish: "coralDark",
    x: -12.05,
    z: wz,
    w: 0.45,
    d: 3.4,
    botOffset: subY,
    topOffset: subY + 3.2,
    absY: true,
    collide: true,
  });
  boxes.push({
    id: "p5a-passage-n",
    complex,
    finish: "coralInner",
    x: -6.75,
    z: 79.2,
    w: 10.6,
    d: 0.45,
    botOffset: subY,
    topOffset: subY + 3.2,
    absY: true,
    collide: true,
  });
  boxes.push({
    id: "p5a-passage-s",
    complex,
    finish: "coralInner",
    x: -6.75,
    z: 82.8,
    w: 10.6,
    d: 0.45,
    botOffset: subY,
    topOffset: subY + 3.2,
    absY: true,
    collide: true,
  });
  // Transverse stone lintel arches framing the passage
  for (const ax of [-7.5, -4.2]) {
    boxes.push({
      id: `p5a-arch-lintel-${ax}`,
      complex,
      finish: "trim",
      x: ax,
      z: wz,
      w: 0.55,
      d: 3.2,
      botOffset: subY + 2.55,
      topOffset: subY + 3.15,
      absY: true,
      collide: false,
    });
  }

  // 4. Main Subterranean Chamber (x: -1.5..10.2, z: 74.8..87.2)
  // Floor around central basin
  boxes.push({
    id: "p5a-chamber-floor-w",
    complex,
    finish: "padStone",
    x: 0.35,
    z: wz,
    w: 3.7,
    d: 12.6,
    botOffset: subY - 0.45,
    topOffset: subY,
    absY: true,
    collide: false,
  });
  boxes.push({
    id: "p5a-chamber-floor-e",
    complex,
    finish: "padStone",
    x: 8.0,
    z: wz,
    w: 4.4,
    d: 12.6,
    botOffset: subY - 0.45,
    topOffset: subY,
    absY: true,
    collide: false,
  });
  boxes.push({
    id: "p5a-chamber-floor-n",
    complex,
    finish: "padStone",
    x: 4.0,
    z: 77.0,
    w: 3.6,
    d: 4.4,
    botOffset: subY - 0.45,
    topOffset: subY,
    absY: true,
    collide: false,
  });
  boxes.push({
    id: "p5a-chamber-floor-s",
    complex,
    finish: "padStone",
    x: 4.0,
    z: 85.0,
    w: 3.6,
    d: 4.4,
    botOffset: subY - 0.45,
    topOffset: subY,
    absY: true,
    collide: false,
  });
  // Sunken central basin floor
  boxes.push({
    id: "p5a-basin-floor",
    complex,
    finish: "coralDark",
    x: 4.0,
    z: wz,
    w: 3.6,
    d: 3.6,
    botOffset: subY - 0.65,
    topOffset: subY - 0.24,
    absY: true,
    collide: false,
  });

  // Chamber ceiling
  boxes.push({
    id: "p5a-chamber-ceiling",
    complex,
    finish: "coralDark",
    x: 4.35,
    z: wz,
    w: 12.2,
    d: 13.0,
    botOffset: subY + 4.05,
    topOffset: subY + 4.55,
    absY: true,
    collide: false,
  });

  // Chamber perimeter walls
  boxes.push({
    id: "p5a-chamber-n",
    complex,
    finish: "coralInner",
    x: 4.35,
    z: 74.6,
    w: 12.2,
    d: 0.52,
    botOffset: subY,
    topOffset: subY + 4.15,
    absY: true,
    collide: true,
  });
  boxes.push({
    id: "p5a-chamber-s",
    complex,
    finish: "coralInner",
    x: 4.35,
    z: 87.4,
    w: 12.2,
    d: 0.52,
    botOffset: subY,
    topOffset: subY + 4.15,
    absY: true,
    collide: true,
  });
  boxes.push({
    id: "p5a-chamber-e",
    complex,
    finish: "coralInner",
    x: 10.35,
    z: wz,
    w: 0.52,
    d: 12.8,
    botOffset: subY,
    topOffset: subY + 4.15,
    absY: true,
    collide: true,
  });
  // West chamber wall split around passage (z: 79.4..82.6)
  boxes.push({
    id: "p5a-chamber-w-n",
    complex,
    finish: "coralInner",
    x: -1.6,
    z: 77.0,
    w: 0.48,
    d: 4.8,
    botOffset: subY,
    topOffset: subY + 4.15,
    absY: true,
    collide: true,
  });
  boxes.push({
    id: "p5a-chamber-w-s",
    complex,
    finish: "coralInner",
    x: -1.6,
    z: 85.0,
    w: 0.48,
    d: 4.8,
    botOffset: subY,
    topOffset: subY + 4.15,
    absY: true,
    collide: true,
  });

  // 4 massive cut-coral piers + ceiling crossbeams
  for (const px of [1.8, 6.2]) {
    for (const pz of [77.6, 84.4]) {
      boxes.push({
        id: `p5a-pier-${px}-${pz}`,
        complex,
        finish: "trim",
        x: px,
        z: pz,
        w: 0.92,
        d: 0.92,
        botOffset: subY,
        topOffset: subY + 4.1,
        absY: true,
        collide: true,
      });
    }
    boxes.push({
      id: `p5a-beam-${px}`,
      complex,
      finish: "coralDark",
      x: px,
      z: wz,
      w: 0.62,
      d: 12.4,
      botOffset: subY + 3.55,
      topOffset: subY + 4.1,
      absY: true,
      collide: false,
    });
  }

  // Unexplained physical details: cut-coral plinth with rectilinear channels + mineral streaks
  boxes.push({
    id: "p5a-plinth-base",
    complex,
    finish: "trim",
    x: 7.8,
    z: wz,
    w: 1.15,
    d: 1.45,
    botOffset: subY,
    topOffset: subY + 0.92,
    absY: true,
    collide: true,
  });
  boxes.push({
    id: "p5a-plinth-cap",
    complex,
    finish: "padStone",
    x: 7.8,
    z: wz,
    w: 1.25,
    d: 1.55,
    botOffset: subY + 0.92,
    topOffset: subY + 1.04,
    absY: true,
    collide: false,
  });
  // Mineral lime-crust streaks on damp north/south walls
  for (const mx of [1.2, 4.0, 7.2]) {
    boxes.push({
      id: `p5a-mineral-n-${mx}`,
      complex,
      finish: "limePlaster",
      x: mx,
      z: 74.9,
      w: 0.36,
      d: 0.08,
      botOffset: subY + 0.3,
      topOffset: subY + 3.2,
      absY: true,
      collide: false,
    });
  }

  return { boxes, cylinders, discs };
}

export function buildP5AColliders(
  groundHeightFn: (x: number, z: number) => number,
): CentralCollider[] {
  const surfaceWellY = groundHeightFn(LONG_CONDUIT_WELL.x, LONG_CONDUIT_WELL.z);
  const { boxes, cylinders } = buildWellAndSubterraneanSpecs(surfaceWellY);
  return buildCollidersFromSpecs(boxes, cylinders, groundHeightFn);
}

export function buildP5ASectionGeometries(
  sectionKey: P5ASectionKey,
  groundHeightFn: (x: number, z: number) => number,
): Partial<Record<ArchFinish, THREE.BufferGeometry>> {
  if (sectionKey !== "structures-p5a-subterranean") return {};
  const surfaceWellY = groundHeightFn(LONG_CONDUIT_WELL.x, LONG_CONDUIT_WELL.z);
  const { boxes, cylinders, discs } = buildWellAndSubterraneanSpecs(surfaceWellY);
  return buildGeometriesFromSpecs(boxes, cylinders, discs, groundHeightFn);
}
