/**
 * hashimaReservoirPlan.ts — Summit water reservoir (貯水槽) plan data.
 *
 * Historically the summit installation is a long reinforced-concrete tank on
 * the rock crest beside the 1975 lighthouse: a Taishō-era main body, later
 * divided between seawater storage and a smaller fresh-water (header) cell,
 * with a post-war receiving annex added at the south end when the 6.5 km
 * submarine main was completed in 1957.
 *
 * Geometry lives in a local frame (u across, v along the ridge) so the whole
 * complex can be rotated onto the surveyed OSM footprint without any point
 * leaving it. These numbers are shared by the renderer and by collision so
 * the visible walls and the invisible colliders can never disagree.
 */

export const RESERVOIR_FRAME = {
  /** World origin of the local frame (centre of the surveyed footprint). */
  ox: 10.3,
  oz: 73.3,
  /** Local +u axis in world XZ. */
  aux: 0.9748,
  auz: 0.223,
  /** Local +v axis (north, toward the beacon terrace) in world XZ. */
  avx: -0.223,
  avz: 0.9748,
  /** Group yaw used by the renderer (matches the axes above). */
  yaw: -0.2249,
} as const;

export const RESERVOIR_PAD_Y = 35.8;
/** Top of the finished tank floor (just above the graded rock pad). */
export const RESERVOIR_FLOOR_Y = 35.86;
export const RESERVOIR_MAIN_TOP_Y = 38.5;
export const RESERVOIR_ANNEX_TOP_Y = 38.32;
export const RESERVOIR_COPING_H = 0.14;
export const RESERVOIR_MAIN_WALL_T = 0.45;
export const RESERVOIR_ANNEX_WALL_T = 0.4;

/** Outer plan of the Taishō-era main body (local metres). */
export const RESERVOIR_MAIN = { u0: -1.83, u1: 3.33, v0: -6.3, v1: 13.5 } as const;
/** Outer plan of the post-war receiving annex. */
export const RESERVOIR_ANNEX = { u0: -1.83, u1: 0.75, v0: -12.6, v1: -6.3 } as const;

export type ReservoirCell = {
  id: "seawater" | "freshwater" | "annex";
  label: string;
  role: string;
  /** Clear internal plan (local metres). */
  u0: number;
  u1: number;
  v0: number;
  v1: number;
  floorY: number;
  topY: number;
  /** Interpreted operating water depth, metres. */
  depth: number;
  /** Documented character of the stored water. */
  water: "seawater" | "freshwater";
};

export const RESERVOIR_CELLS: readonly ReservoirCell[] = [
  {
    id: "seawater",
    label: "海水槽 · main Taishō cell",
    role: "Seawater pumped from the harbour for flushing and washing; the island's 1940s maps label the summit tank 海水タンク.",
    u0: -1.38,
    u1: 2.88,
    v0: -5.85,
    v1: 6.5,
    floorY: RESERVOIR_FLOOR_Y,
    topY: RESERVOIR_MAIN_TOP_Y,
    depth: 2.35,
    water: "seawater",
  },
  {
    id: "freshwater",
    label: "清水槽 · north Taishō cell",
    role: "Smaller fresh-water cell at the high end; the former islanders' account puts fresh storage at roughly one third of the summit tank.",
    u0: -1.38,
    u1: 2.88,
    v0: 6.9,
    v1: 13.05,
    floorY: RESERVOIR_FLOOR_Y,
    topY: RESERVOIR_MAIN_TOP_Y,
    depth: 2.35,
    water: "freshwater",
  },
  {
    id: "annex",
    label: "1957 receiving chamber · post-war annex",
    role: "Narrow post-war addition at the seaward end, receiving the siphoned submarine main and feeding the downhill distribution mains.",
    u0: -1.38,
    u1: 0.35,
    v0: -12.3,
    v1: -6.75,
    floorY: RESERVOIR_FLOOR_Y + 0.05,
    topY: RESERVOIR_ANNEX_TOP_Y,
    depth: 2.1,
    water: "freshwater",
  },
];

/**
 * Wall rectangles in local plan coordinates: [u0, u1, v0, v1, topY].
 * Used for the invisible collider ring and for geometry validation.
 */
export const RESERVOIR_WALL_RECTS: readonly (readonly [number, number, number, number, number])[] = [
  // Taishō main body
  [-1.83, -1.38, -6.3, 13.5, RESERVOIR_MAIN_TOP_Y],
  [2.88, 3.33, -6.3, 13.5, RESERVOIR_MAIN_TOP_Y],
  [-1.83, 3.33, 13.05, 13.5, RESERVOIR_MAIN_TOP_Y],
  [-1.83, 2.88, -6.3, -5.85, RESERVOIR_MAIN_TOP_Y],
  // Division between the seawater and fresh-water cells
  [-1.38, 2.88, 6.5, 6.9, RESERVOIR_MAIN_TOP_Y],
  // Post-war annex
  [-1.83, -1.38, -12.6, -6.3, RESERVOIR_ANNEX_TOP_Y],
  [0.35, 0.75, -12.6, -6.3, RESERVOIR_ANNEX_TOP_Y],
  [-1.83, 0.75, -12.6, -12.2, RESERVOIR_ANNEX_TOP_Y],
  // Annex / main junction wall
  [-1.83, 0.75, -6.75, -6.3, RESERVOIR_ANNEX_TOP_Y],
];

export function reservoirLocalToWorld(u: number, v: number): [number, number] {
  return [
    RESERVOIR_FRAME.ox + u * RESERVOIR_FRAME.aux + v * RESERVOIR_FRAME.avx,
    RESERVOIR_FRAME.oz + u * RESERVOIR_FRAME.auz + v * RESERVOIR_FRAME.avz,
  ];
}

export function reservoirWorldToLocal(x: number, z: number): [number, number] {
  const dx = x - RESERVOIR_FRAME.ox;
  const dz = z - RESERVOIR_FRAME.oz;
  return [
    dx * RESERVOIR_FRAME.aux + dz * RESERVOIR_FRAME.auz,
    dx * RESERVOIR_FRAME.avx + dz * RESERVOIR_FRAME.avz,
  ];
}

/**
 * World AABBs approximating the wall ring for the walker. Long walls are split
 * into short steps so a 12.9° rotation never leaves a gap the player can slip
 * through or a phantom block across the 1.2 m maintenance walkway.
 */
export function reservoirWallColliders(step = 1.2) {
  const out: { minX: number; maxX: number; minZ: number; maxZ: number; minY: number; maxY: number }[] = [];
  for (const [u0, u1, v0, v1, topY] of RESERVOIR_WALL_RECTS) {
    const longAxis = v1 - v0 >= u1 - u0 ? "v" : "u";
    const a0 = longAxis === "v" ? v0 : u0;
    const a1 = longAxis === "v" ? v1 : u1;
    const n = Math.max(1, Math.ceil((a1 - a0) / step));
    for (let i = 0; i < n; i++) {
      const s0 = a0 + ((a1 - a0) * i) / n;
      const s1 = a0 + ((a1 - a0) * (i + 1)) / n;
      const ru0 = longAxis === "v" ? u0 : s0;
      const ru1 = longAxis === "v" ? u1 : s1;
      const rv0 = longAxis === "v" ? s0 : v0;
      const rv1 = longAxis === "v" ? s1 : v1;
      const corners = [
        reservoirLocalToWorld(ru0, rv0),
        reservoirLocalToWorld(ru1, rv0),
        reservoirLocalToWorld(ru1, rv1),
        reservoirLocalToWorld(ru0, rv1),
      ];
      out.push({
        minX: Math.min(...corners.map((c) => c[0])),
        maxX: Math.max(...corners.map((c) => c[0])),
        minZ: Math.min(...corners.map((c) => c[1])),
        maxZ: Math.max(...corners.map((c) => c[1])),
        minY: RESERVOIR_FLOOR_Y - 0.4,
        maxY: topY + RESERVOIR_COPING_H,
      });
    }
  }
  return out;
}

/** Rock-cut service steps from the lighthouse terrace up to the tank pad. */
export const RESERVOIR_STEPS = [
  { x0: 3.8, x1: 3.95, z0: 76.2, z1: 78.0, y: 34.53 },
  { x0: 3.95, x1: 4.15, z0: 76.2, z1: 78.0, y: 34.79 },
  { x0: 4.15, x1: 4.35, z0: 76.2, z1: 78.0, y: 35.03 },
  { x0: 4.35, x1: 4.6, z0: 76.2, z1: 78.0, y: 35.3 },
  { x0: 4.6, x1: 4.85, z0: 76.2, z1: 78.0, y: 35.56 },
  { x0: 4.85, x1: 5.15, z0: 76.2, z1: 78.0, y: 35.77 },
  { x0: 5.15, x1: 5.45, z0: 76.2, z1: 78.0, y: 35.91 },
  { x0: 5.45, x1: 5.75, z0: 76.2, z1: 78.0, y: 36.0 },
  { x0: 5.75, x1: 6.05, z0: 76.2, z1: 78.0, y: 36.06 },
  { x0: 6.05, x1: 6.35, z0: 76.2, z1: 78.0, y: 36.06 },
] as const;
