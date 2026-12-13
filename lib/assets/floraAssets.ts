/**
 * Authored flora asset ladders for Borovsko.
 *
 * These paths were previously declared inside `FloraInstancedSystem.tsx`. They
 * live here so asset validation, world definitions and the instancing system
 * read one list. Only the declaration moved; geometry, materials, placement and
 * LOD behaviour are unchanged.
 */

export const FLORA_ASSET_MODELS = {
  spruceNorway: {
    high: "/objects/case03/realistic_hd_norway_spruce_343.glb",
    mid: "/objects/case03/lod/spruce_norway_medium.glb",
    far: "/objects/case03/lod/spruce_norway_far.glb",
  },
  spruceBlack: {
    high: "/objects/case03/realistic_hd_black_spruce_238.glb",
    mid: "/objects/case03/lod/spruce_black_medium.glb",
    far: "/objects/case03/lod/spruce_black_far.glb",
  },
  bush: {
    high: "/objects/case03/bush-01.glb",
    mid: "/objects/case03/lod/bush_medium.glb",
    far: "/objects/case03/lod/bush_far.glb",
  },
  furGrass: {
    high: "/objects/case03/fur_grass.glb",
    mid: "/objects/case03/lod/fur_grass_medium.glb",
    far: "/objects/case03/lod/fur_grass_far.glb",
  },
  elm: {
    high: "/objects/case03/lod/tree_small_02_clean.glb",
    mid: "/objects/case03/lod/tree_small_02_medium.glb",
    far: "/objects/case03/lod/tree_small_02_far.glb",
  },
} as const;

export type FloraModelKey = keyof typeof FLORA_ASSET_MODELS;
export type FloraLodTier = "high" | "mid" | "far";

export function floraAssetId(key: FloraModelKey, tier: FloraLodTier): string {
  return `case-03:flora:${key}:${tier}`;
}

/** Distance bands used by the existing instancing system, documented once. */
export const FLORA_LOD_DISTANCES: readonly [number, number] = [85, 190];
