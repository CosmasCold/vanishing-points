/**
 * Gedi (case-07) streamed sections — Phase 1 integration target, mirroring
 * the proven case-04 architecture (no new streaming system):
 *
 * - Terrain: 16 dynamic 512 m tiles of the inner 2 km field; each tile is
 *   one section. The coarse outer ring + street ribbons are a critical
 *   section, always present, so the horizon never disappears.
 * - Walls: both circuits are sliced into contiguous arc quarters (8 wall
 *   sections) plus a pads section and the modern-entrance section. Each
 *   section carries merged finish geometries for its chunks/gates.
 * - Vegetation: 300 m spatial cells (shared geometries owned by the
 *   critical shared section).
 *
 * Nothing here changes geometry, materials or placement: every builder is
 * the original function with the same inputs and outputs as the legacy
 * all-at-once components.
 */

import * as THREE from "three";
import type { WorldSectionDef } from "@/lib/framework/WorldStreamingManager";
import { sectionId } from "@/lib/framework/WorldRegistry";
import {
  GATES,
  INNER_CHUNKS,
  OUTER_CHUNKS,
  PADS,
  WALK_BOUNDS,
  groundHeight,
  type WallChunk,
} from "./gediLayout";
import {
  coralTexture,
  streetGeometry,
  terrainTileGeometry,
} from "./GediTerrainGeometry";
import { vegetationData } from "./GediVegetationData";
import {
  buildEntranceGeometries,
  buildPadGeometries,
  buildWallGeometries,
  type Finish,
} from "./GediBlockout";
import { buildComplexGeometries } from "./gediCentralCore";
import { P4_SECTIONS, buildP4SectionGeometries } from "./gediP4Fabric";
import { P5_SECTIONS, buildP5SectionGeometries } from "./gediP5FirstGreatMosque";
import { P5A_SECTIONS, buildP5ASectionGeometries } from "./gediP5AWellDiscovery";

export const GEDI_WORLD_ID = "case-07";

/** Terrain tile grid (metres). Mirrors the 512 m tiling of case-04. */
export const TILE_SIZE = 512;
export const TILE_MIN = -1024;
export const TILE_MAX = 1024;
/** Vegetation chunk size (metres). */
export const VEG_CELL = 300;

export const GEDI_STREAMING = {
  loadRadius: 260,
  unloadRadius: 420,
  activationRadius: 260,
  maxConcurrentLoads: 2,
} as const;

export interface GediTerrainSectionData {
  geometry: THREE.BufferGeometry;
  x0: number;
  z0: number;
}

export interface GediVegetationSectionData {
  cellId: string;
  grassMatrices: THREE.Matrix4[];
  shrubMatrices: THREE.Matrix4[];
  treeMatrices: THREE.Matrix4[];
}

export type GediStructureSectionData = Partial<
  Record<Finish, THREE.BufferGeometry>
>;

export function terrainSectionId(x0: number, z0: number): string {
  return sectionId(GEDI_WORLD_ID, `terrain:${x0}:${z0}`);
}

export function vegetationSectionId(cellId: string): string {
  return sectionId(GEDI_WORLD_ID, `vegetation:${cellId}`);
}

export function wallSectionId(name: string): string {
  return sectionId(GEDI_WORLD_ID, name);
}

/** All 16 inner terrain tile sections. */
export function gediTerrainSections(): Array<WorldSectionDef<GediTerrainSectionData>> {
  const sections: Array<WorldSectionDef<GediTerrainSectionData>> = [];
  for (let z0 = TILE_MIN; z0 < TILE_MAX; z0 += TILE_SIZE) {
    for (let x0 = TILE_MIN; x0 < TILE_MAX; x0 += TILE_SIZE) {
      const tile = { x0, z0 };
      sections.push({
        id: terrainSectionId(x0, z0),
        worldId: GEDI_WORLD_ID,
        bounds: { minX: x0, maxX: x0 + TILE_SIZE, minZ: z0, maxZ: z0 + TILE_SIZE },
        loadRadius: GEDI_STREAMING.loadRadius,
        unloadRadius: GEDI_STREAMING.unloadRadius,
        activationRadius: GEDI_STREAMING.activationRadius,
        load: async () => {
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
export function gediVegetationSections(): Array<
  WorldSectionDef<GediVegetationSectionData>
> {
  return vegetationData().chunks.map(([cellId, chunk]) => {
    const [cx, cz] = cellId.split(":").map(Number);
    return {
      id: vegetationSectionId(cellId),
      worldId: GEDI_WORLD_ID,
      bounds: {
        minX: cx * VEG_CELL,
        maxX: (cx + 1) * VEG_CELL,
        minZ: cz * VEG_CELL,
        maxZ: (cz + 1) * VEG_CELL,
      },
      loadRadius: GEDI_STREAMING.loadRadius,
      unloadRadius: GEDI_STREAMING.unloadRadius,
      activationRadius: GEDI_STREAMING.activationRadius,
      load: async () => ({
        data: {
          cellId,
          grassMatrices: chunk.grass,
          shrubMatrices: chunk.shrubs,
          treeMatrices: chunk.trees,
        },
      }),
    };
  });
}

/**
 * Shared case resources that must outlive every section: the coral texture
 * and the vegetation geometries (critical section; loads first).
 */
export interface GediSharedData {
  coral: THREE.Texture;
  grassGeometry: THREE.BufferGeometry;
  shrubGeometry: THREE.BufferGeometry;
  treeTrunkGeometry: THREE.BufferGeometry;
  treeLeavesGeometry: THREE.BufferGeometry;
}

export function gediSharedSection(): WorldSectionDef<GediSharedData> {
  return {
    id: sectionId(GEDI_WORLD_ID, "shared"),
    worldId: GEDI_WORLD_ID,
    bounds: {
      minX: WALK_BOUNDS.minX,
      maxX: WALK_BOUNDS.maxX,
      minZ: WALK_BOUNDS.minZ,
      maxZ: WALK_BOUNDS.maxZ,
    },
    critical: true,
    priorityBias: 1e9,
    load: async () => {
      const veg = vegetationData();
      const data: GediSharedData = {
        coral: coralTexture(),
        grassGeometry: veg.grass,
        shrubGeometry: veg.shrub,
        treeTrunkGeometry: veg.tree.trunk,
        treeLeavesGeometry: veg.tree.leaves,
      };
      return {
        data,
        dispose: () => {
          data.coral.dispose();
          data.grassGeometry.dispose();
          data.shrubGeometry.dispose();
          data.treeTrunkGeometry.dispose();
          data.treeLeavesGeometry.dispose();
        },
      };
    },
  };
}

/** Critical terrain core: coarse outer ring + street ribbons. */
export interface GediCriticalTerrainData {
  outerGeometry: THREE.BufferGeometry;
  streetGeometry: THREE.BufferGeometry;
}

export function gediCriticalTerrainSection(): WorldSectionDef<GediCriticalTerrainData> {
  return {
    id: sectionId(GEDI_WORLD_ID, "terrain-core"),
    worldId: GEDI_WORLD_ID,
    bounds: { minX: -8192, maxX: 8192, minZ: -8192, maxZ: 8192 },
    critical: true,
    priorityBias: 1e9,
    load: async () => {
      const outerGeometry = terrainTileGeometry(-8192, -8192, 16384, 256, true);
      const streets = streetGeometry();
      return {
        data: { outerGeometry, streetGeometry: streets },
        dispose: () => {
          outerGeometry.dispose();
          streets.dispose();
        },
      };
    },
  };
}

function disposeGeometries(data: GediStructureSectionData) {
  for (const g of Object.values(data)) g?.dispose();
}

function quarterGroups(
  chunks: readonly WallChunk[],
): Array<{ name: string; chunks: WallChunk[] }> {
  const total = chunks.reduce((s, c) => s + c.len, 0);
  const groups: WallChunk[][] = [[], [], [], []];
  let acc = 0;
  for (const c of chunks) {
    const q = Math.min(3, Math.floor((acc / total) * 4));
    groups[q].push(c);
    acc += c.len;
  }
  return groups.map((g, i) => ({ name: `q${i}`, chunks: g }));
}

function boundsOfChunks(chunks: readonly WallChunk[]) {
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (const c of chunks) {
    minX = Math.min(minX, c.x);
    maxX = Math.max(maxX, c.x);
    minZ = Math.min(minZ, c.z);
    maxZ = Math.max(maxZ, c.z);
  }
  const pad = 48;
  return {
    minX: minX - pad,
    maxX: maxX + pad,
    minZ: minZ - pad,
    maxZ: maxZ + pad,
  };
}

/** Wall circuit quarter sections (outer NE/NW/SE/SW by arc, same for inner). */
export function gediWallSections(): Array<WorldSectionDef<GediStructureSectionData>> {
  const defs: Array<WorldSectionDef<GediStructureSectionData>> = [];
  const circuits = [
    { key: "walls-outer", chunks: OUTER_CHUNKS },
    { key: "walls-inner", chunks: INNER_CHUNKS },
  ] as const;
  const groupList: Array<{
    name: string;
    circuit: "outer" | "inner";
    chunks: WallChunk[];
  }> = [];
  for (const { key, chunks } of circuits) {
    for (const g of quarterGroups(chunks)) {
      groupList.push({
        name: `${key}:${g.name}`,
        circuit: key === "walls-outer" ? "outer" : "inner",
        chunks: g.chunks,
      });
    }
  }
  const nearestGroup = (x: number, z: number, circuit: "outer" | "inner") => {
    let best = groupList.find((g) => g.circuit === circuit)!;
    let bestD = Infinity;
    for (const g of groupList.filter((gg) => gg.circuit === circuit)) {
      for (const c of g.chunks) {
        const d = Math.hypot(c.x - x, c.z - z);
        if (d < bestD) {
          bestD = d;
          best = g;
        }
      }
    }
    return best;
  };
  for (const g of groupList) {
    const gates = GATES.filter(
      (gate) => gate.circuit === g.circuit && nearestGroup(gate.x, gate.z, g.circuit) === g,
    );
    defs.push({
      id: wallSectionId(g.name),
      worldId: GEDI_WORLD_ID,
      bounds: boundsOfChunks(g.chunks),
      loadRadius: GEDI_STREAMING.loadRadius,
      unloadRadius: GEDI_STREAMING.unloadRadius,
      activationRadius: GEDI_STREAMING.activationRadius,
      load: async () => {
        const data = buildWallGeometries(g.chunks, gates);
        return { data, dispose: () => disposeGeometries(data) };
      },
    });
  }
  return defs;
}

/** Reserved pads + modern entrance sections. */
export function gediPadAndEntranceSections(): Array<
  WorldSectionDef<GediStructureSectionData>
> {
  const padMinX = Math.min(...PADS.map((p) => p.x - p.width / 2)) - 40;
  const padMaxX = Math.max(...PADS.map((p) => p.x + p.width / 2)) + 40;
  const padMinZ = Math.min(...PADS.map((p) => p.z - p.depth / 2)) - 40;
  const padMaxZ = Math.max(...PADS.map((p) => p.z + p.depth / 2)) + 40;
  return [
    {
      id: wallSectionId("structures-pads"),
      worldId: GEDI_WORLD_ID,
      bounds: { minX: padMinX, maxX: padMaxX, minZ: padMinZ, maxZ: padMaxZ },
      loadRadius: GEDI_STREAMING.loadRadius,
      unloadRadius: GEDI_STREAMING.unloadRadius,
      activationRadius: GEDI_STREAMING.activationRadius,
      load: async () => {
        const data = buildPadGeometries();
        return { data, dispose: () => disposeGeometries(data) };
      },
    },
    {
      id: wallSectionId("structures-entrance"),
      worldId: GEDI_WORLD_ID,
      bounds: { minX: 225, maxX: 345, minZ: 10, maxZ: 130 },
      loadRadius: GEDI_STREAMING.loadRadius,
      unloadRadius: GEDI_STREAMING.unloadRadius,
      activationRadius: GEDI_STREAMING.activationRadius,
      load: async () => {
        const data = buildEntranceGeometries();
        return { data, dispose: () => disposeGeometries(data) };
      },
    },
    {
      id: wallSectionId("structures-palace"),
      worldId: GEDI_WORLD_ID,
      bounds: { minX: -145, maxX: -75, minZ: 95, maxZ: 150 },
      loadRadius: GEDI_STREAMING.loadRadius,
      unloadRadius: GEDI_STREAMING.unloadRadius,
      activationRadius: GEDI_STREAMING.activationRadius,
      load: async () => {
        const data = buildComplexGeometries("palace", groundHeight);
        return { data, dispose: () => disposeGeometries(data) };
      },
    },
    {
      id: wallSectionId("structures-great-mosque"),
      worldId: GEDI_WORLD_ID,
      bounds: { minX: -60, maxX: 0, minZ: 138, maxZ: 190 },
      loadRadius: GEDI_STREAMING.loadRadius,
      unloadRadius: GEDI_STREAMING.unloadRadius,
      activationRadius: GEDI_STREAMING.activationRadius,
      load: async () => {
        const data = buildComplexGeometries("great-mosque", groundHeight);
        return { data, dispose: () => disposeGeometries(data) };
      },
    },
    ...P4_SECTIONS.map((sec) => ({
      id: wallSectionId(sec.key),
      worldId: GEDI_WORLD_ID,
      bounds: sec.bounds,
      loadRadius: GEDI_STREAMING.loadRadius,
      unloadRadius: GEDI_STREAMING.unloadRadius,
      activationRadius: GEDI_STREAMING.activationRadius,
      load: async () => {
        const data = buildP4SectionGeometries(sec.key, groundHeight);
        return { data, dispose: () => disposeGeometries(data) };
      },
    })),
    ...P5_SECTIONS.map((sec) => ({
      id: wallSectionId(sec.key),
      worldId: GEDI_WORLD_ID,
      bounds: sec.bounds,
      loadRadius: GEDI_STREAMING.loadRadius,
      unloadRadius: GEDI_STREAMING.unloadRadius,
      activationRadius: GEDI_STREAMING.activationRadius,
      load: async () => {
        const data = buildP5SectionGeometries(sec.key, groundHeight);
        return { data, dispose: () => disposeGeometries(data) };
      },
    })),
    ...P5A_SECTIONS.map((sec) => ({
      id: wallSectionId(sec.key),
      worldId: GEDI_WORLD_ID,
      bounds: sec.bounds,
      loadRadius: GEDI_STREAMING.loadRadius,
      unloadRadius: GEDI_STREAMING.unloadRadius,
      activationRadius: GEDI_STREAMING.activationRadius,
      load: async () => {
        const data = buildP5ASectionGeometries(sec.key, groundHeight);
        return { data, dispose: () => disposeGeometries(data) };
      },
    })),
  ];
}

export function allGediSections(): Array<WorldSectionDef<unknown>> {
  return [
    gediSharedSection() as WorldSectionDef<unknown>,
    gediCriticalTerrainSection() as WorldSectionDef<unknown>,
    ...(gediTerrainSections() as Array<WorldSectionDef<unknown>>),
    ...(gediVegetationSections() as Array<WorldSectionDef<unknown>>),
    ...(gediWallSections() as Array<WorldSectionDef<unknown>>),
    ...(gediPadAndEntranceSections() as Array<WorldSectionDef<unknown>>),
  ];
}

/** Convenience for tests and diagnostics. */
export function groundHeightAt(x: number, z: number): number {
  return groundHeight(x, z);
}
