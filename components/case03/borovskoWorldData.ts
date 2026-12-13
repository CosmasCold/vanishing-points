/**
 * Pure Borovsko world constants.
 *
 * These values used to live in `BorovskoStreamingData.ts`, which imports the
 * terrain component. Splitting them out lets world definitions and validation
 * read the same numbers without pulling React or geometry code into Node.
 * `BorovskoStreamingData` re-exports them, so existing imports do not change.
 */

export const BOROVSKO_WORLD_ID = "case-03";

export const BOROVSKO_STREAMING = {
  loadRadius: 380,
  unloadRadius: 620,
  activationRadius: 260,
  maxConcurrentLoads: 2,
} as const;

/** Original terrain bounds (mirror the grid in BorovskoValleyTerrain). */
export const BOROVSKO_BOUNDS = {
  xMin: -380,
  xMax: 340,
  zMin: -520,
  zMax: 300,
} as const;

/** Flora render-cell size used by the shared flora system. */
export const BOROVSKO_VEGETATION_CELL = 60;
/** Vegetation sections group the flora cells into ~300 m regions. */
export const BOROVSKO_VEGETATION_CELLS_PER_SECTION = 5;
export const BOROVSKO_VEGETATION_SECTION_SIZE =
  BOROVSKO_VEGETATION_CELL * BOROVSKO_VEGETATION_CELLS_PER_SECTION;

export const TERRAIN_TILE_COLS = 3;
export const TERRAIN_TILE_ROWS = 5;

/** Spawn area — bridge approach on the near shore. */
export const BOROVSKO_SPAWN_TERRAIN_NAME = "terrain-c1r3";
export const BOROVSKO_SPAWN_VEGETATION_NAME = "veg-sect-c1r3";

/** Derived vegetation section grid, computed exactly as the runtime does. */
export function borovskoVegetationGrid(): { cols: number; rows: number } {
  const size = BOROVSKO_VEGETATION_SECTION_SIZE;
  return {
    cols: Math.ceil((BOROVSKO_BOUNDS.xMax - BOROVSKO_BOUNDS.xMin) / size),
    rows: Math.ceil((BOROVSKO_BOUNDS.zMax - BOROVSKO_BOUNDS.zMin) / size),
  };
}
