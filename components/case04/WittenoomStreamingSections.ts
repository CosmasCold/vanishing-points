/**
 * Wittenoom (case-04) streamed sections — Phase 1 integration target.
 *
 * The town is ~1.3 km of walkable grid on analytic terrain, so it slices
 * cleanly:
 *
 * - Terrain: 16 dynamic tiles (512 m each) of the inner 2 km field. Each tile
 *   is one section; the coarse outer ring and the road mesh are critical and
 *   always present, so the horizon never disappears (no visible popping).
 * - Vegetation: the existing 300 m spatial chunks become sections. Grass and
 *   tree geometry are shared across every chunk (built once, retained by the
 *   case's critical section), so repeated loads never duplicate them.
 *
 * Buildings, signs, sky, lighting and post-processing are NOT streamed in this
 * phase: the town grid is small (player stays within ~700 m of spawn) and the
 * merged building batches have no clean per-section split. They remain the
 * critical core exactly as before.
 *
 * Nothing here changes geometry, materials, colours or placement: every
 * builder below is the original function with the same inputs and outputs.
 */

import * as THREE from "three";
import type { WorldSectionDef } from "@/lib/framework/WorldStreamingManager";
import { sectionId } from "@/lib/framework/WorldRegistry";
import { groundHeight } from "./wittenoomTerrainMath";
import { terrainTileGeometry, roadGeometry, gravelTexture } from "./WittenoomTerrainGeometry";
import { vegetationData } from "./WittenoomVegetationData";

export const WITTENOOM_WORLD_ID = "case-04";

/** Terrain tile grid (metres). Mirrors WittenoomTerrain's 512 m tiling. */
export const TILE_SIZE = 512;
export const TILE_MIN = -1024;
export const TILE_MAX = 1024;
/** Vegetation chunk size (metres). Mirrors WittenoomVegetation's 300 m cells. */
export const VEG_CELL = 300;
/** The player walks within these bounds (see wittenoomLayout WALK_BOUNDS). */
export const WALK = { minX: -650, maxX: 650, minZ: -600, maxZ: 475 } as const;

/**
 * Streaming distances for Wittenoom. The town is open desert: a 512 m tile
 * must finish generating before its edge is reached, and tiles must stay
 * loaded well past the horizon dressing. Walk speed tops out near 7 m/s, so
 * 260 m of lead time is ~35 s of warning — generous by design. Unload uses
 * 1.6× hysteresis to prevent boundary thrash.
 */
export const WITTENOOM_STREAMING = {
  loadRadius: 260,
  unloadRadius: 420,
  activationRadius: 260,
  maxConcurrentLoads: 2,
} as const;

export interface WittenoomTerrainSectionData {
  geometry: THREE.BufferGeometry;
  x0: number;
  z0: number;
}

export interface WittenoomVegetationSectionData {
  cellId: string;
  grassMatrices: THREE.Matrix4[];
  treeMatrices: THREE.Matrix4[];
}

export function terrainSectionId(x0: number, z0: number): string {
  return sectionId(WITTENOOM_WORLD_ID, `terrain:${x0}:${z0}`);
}

export function vegetationSectionId(cellId: string): string {
  return sectionId(WITTENOOM_WORLD_ID, `vegetation:${cellId}`);
}

/** All 16 inner terrain tile sections. Coordinates match the original tiling. */
export function wittenoomTerrainSections(): Array<WorldSectionDef<WittenoomTerrainSectionData>> {
  const sections: Array<WorldSectionDef<WittenoomTerrainSectionData>> = [];
  for (let z0 = TILE_MIN; z0 < TILE_MAX; z0 += TILE_SIZE) {
    for (let x0 = TILE_MIN; x0 < TILE_MAX; x0 += TILE_SIZE) {
      const tile = { x0, z0 };
      sections.push({
        id: terrainSectionId(x0, z0),
        worldId: WITTENOOM_WORLD_ID,
        bounds: { minX: x0, maxX: x0 + TILE_SIZE, minZ: z0, maxZ: z0 + TILE_SIZE },
        loadRadius: WITTENOOM_STREAMING.loadRadius,
        unloadRadius: WITTENOOM_STREAMING.unloadRadius,
        activationRadius: WITTENOOM_STREAMING.activationRadius,
        load: async () => {
          // Same generator, same parameters as the original tile build.
          const geometry = terrainTileGeometry(tile.x0, tile.z0, TILE_SIZE, 64);
          return {
            data: { geometry, x0: tile.x0, z0: tile.z0 },
            dispose: () => geometry.dispose(),
          };
        },
      });
    }
  }
  return sections;
}

/** Vegetation chunk sections. Matrix data is precomputed once (shared). */
export function wittenoomVegetationSections(): Array<
  WorldSectionDef<WittenoomVegetationSectionData>
> {
  return vegetationData().chunks.map(([cellId, chunk]) => {
    const [cx, cz] = cellId.split(":").map(Number);
    return {
      id: vegetationSectionId(cellId),
      worldId: WITTENOOM_WORLD_ID,
      bounds: {
        minX: cx * VEG_CELL,
        maxX: (cx + 1) * VEG_CELL,
        minZ: cz * VEG_CELL,
        maxZ: (cz + 1) * VEG_CELL,
      },
      loadRadius: WITTENOOM_STREAMING.loadRadius,
      unloadRadius: WITTENOOM_STREAMING.unloadRadius,
      activationRadius: WITTENOOM_STREAMING.activationRadius,
      load: async () => ({
        data: { cellId, grassMatrices: chunk.grass, treeMatrices: chunk.trees },
        // Matrix arrays are shared precomputed data; nothing GPU-owned here.
        // InstancedMesh resources are owned by the mounted section renderer.
      }),
    };
  });
}

/**
 * Shared case resources that must outlive every section: the gravel texture
 * and the vegetation geometries. Registered as critical sections by the shell
 * so they load first and never unload while Wittenoom is active.
 */
export interface WittenoomSharedData {
  gravel: THREE.Texture;
  grassGeometry: THREE.BufferGeometry;
  treeTrunkGeometry: THREE.BufferGeometry;
  treeLeavesGeometry: THREE.BufferGeometry;
}

export function wittenoomSharedSection(): WorldSectionDef<WittenoomSharedData> {
  return {
    id: sectionId(WITTENOOM_WORLD_ID, "shared"),
    worldId: WITTENOOM_WORLD_ID,
    bounds: { minX: WALK.minX, maxX: WALK.maxX, minZ: WALK.minZ, maxZ: WALK.maxZ },
    critical: true,
    priorityBias: 1e9,
    load: async () => {
      const veg = vegetationData();
      const data: WittenoomSharedData = {
        gravel: gravelTexture(),
        grassGeometry: veg.grass,
        treeTrunkGeometry: veg.tree.trunk,
        treeLeavesGeometry: veg.tree.leaves,
      };
      return {
        data,
        dispose: () => {
          data.gravel.dispose();
          data.grassGeometry.dispose();
          data.treeTrunkGeometry.dispose();
          data.treeLeavesGeometry.dispose();
        },
      };
    },
  };
}

/** Critical terrain core: coarse outer ring + roads. Always present. */
export interface WittenoomCriticalTerrainData {
  outerGeometry: THREE.BufferGeometry;
  roadGeometry: THREE.BufferGeometry;
}

export function wittenoomCriticalTerrainSection(): WorldSectionDef<WittenoomCriticalTerrainData> {
  return {
    id: sectionId(WITTENOOM_WORLD_ID, "terrain-core"),
    worldId: WITTENOOM_WORLD_ID,
    bounds: { minX: -8192, maxX: 8192, minZ: -8192, maxZ: 8192 },
    critical: true,
    priorityBias: 1e9,
    load: async () => {
      const outerGeometry = terrainTileGeometry(-8192, -8192, 16384, 256, true);
      const road = roadGeometry();
      return {
        data: { outerGeometry, roadGeometry: road },
        dispose: () => {
          outerGeometry.dispose();
          road.dispose();
        },
      };
    },
  };
}

export function allWittenoomSections(): Array<WorldSectionDef<unknown>> {
  return [
    wittenoomSharedSection() as WorldSectionDef<unknown>,
    wittenoomCriticalTerrainSection() as WorldSectionDef<unknown>,
    ...(wittenoomTerrainSections() as Array<WorldSectionDef<unknown>>),
    ...(wittenoomVegetationSections() as Array<WorldSectionDef<unknown>>),
  ];
}

/** Convenience for tests and diagnostics. */
export function groundHeightAt(x: number, z: number): number {
  return groundHeight(x, z);
}
