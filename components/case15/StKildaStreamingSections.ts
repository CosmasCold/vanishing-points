/**
 * St Kilda (case-15) streamed sections (case-07 / case-10 pattern):
 * - Terrain: 256 m tiles over the Hirta/Dùn extent plus a critical outer
 *   ring and path ribbons so coast and seabed never pop.
 * - Structures: landing works, village, head-dyke, Gleann Mor.
 * - Cleits: one instanced section per documented cluster.
 * - Vegetation: 300 m grassland cells.
 */

import * as THREE from "three";
import type { WorldSectionDef } from "@/lib/framework/WorldStreamingManager";
import { sectionId } from "@/lib/framework/WorldRegistry";
import {
  atlanticGroundTexture,
  roadRibbonGeometry,
  terrainTileGeometry,
} from "./StKildaTerrainGeometry";
import { stKildaVegetationData } from "./StKildaVegetationData";
import {
  STKILDA_SECTIONS,
  buildStKildaSectionGeometries,
  type StKildaFinish,
  type StKildaSectionKey,
} from "./StKildaArchitecture";
import {
  cleitBodyGeometry,
  cleitClusterData,
  cleitRoofGeometry,
  cleitSectionIds,
  type CleitSectionData,
} from "./StKildaCleits";
import { CLEIT_CLUSTERS, groundHeight } from "./stKildaLayout";

export const STKILDA_WORLD_ID = "case-15";

export const TILE_SIZE = 256;
export const TILE_MIN_X = -1408;
export const TILE_MAX_X = 1024;
export const TILE_MIN_Z = -1280;
export const TILE_MAX_Z = 768;
export const VEG_CELL = 300;

export const STKILDA_STREAMING = {
  loadRadius: 280,
  unloadRadius: 440,
  activationRadius: 280,
  maxConcurrentLoads: 2,
} as const;

export interface StKildaTerrainSectionData {
  geometry: THREE.BufferGeometry;
  x0: number;
  z0: number;
}

export interface StKildaSharedData {
  ground: THREE.CanvasTexture;
  scrubGeo: THREE.BufferGeometry;
  tuftGeo: THREE.BufferGeometry;
  cleitBodyGeo: THREE.BufferGeometry;
  cleitRoofGeo: THREE.BufferGeometry;
}

export interface StKildaCriticalTerrainData {
  outerGeometry: THREE.BufferGeometry;
  roadGeometry: THREE.BufferGeometry;
}

export interface StKildaVegetationSectionData {
  cellId: string;
  scrubMatrices: THREE.Matrix4[];
  tuftMatrices: THREE.Matrix4[];
}

export type StKildaStructureSectionData = Partial<
  Record<StKildaFinish, THREE.BufferGeometry>
>;

export function terrainSectionId(x0: number, z0: number): string {
  return sectionId(STKILDA_WORLD_ID, `terrain:${x0}:${z0}`);
}

export function vegetationSectionId(cellId: string): string {
  return sectionId(STKILDA_WORLD_ID, `vegetation:${cellId}`);
}

export function structureSectionId(name: string): string {
  return sectionId(STKILDA_WORLD_ID, name);
}

export function cleitSectionId(clusterId: string): string {
  return sectionId(STKILDA_WORLD_ID, `cleits:${clusterId}`);
}

export function stKildaTerrainSections(): Array<WorldSectionDef<StKildaTerrainSectionData>> {
  const sections: Array<WorldSectionDef<StKildaTerrainSectionData>> = [];
  for (let z0 = TILE_MIN_Z; z0 < TILE_MAX_Z; z0 += TILE_SIZE) {
    for (let x0 = TILE_MIN_X; x0 < TILE_MAX_X; x0 += TILE_SIZE) {
      const tile = { x0, z0 };
      sections.push({
        id: terrainSectionId(x0, z0),
        worldId: STKILDA_WORLD_ID,
        bounds: {
          minX: x0,
          maxX: x0 + TILE_SIZE,
          minZ: z0,
          maxZ: z0 + TILE_SIZE,
        },
        loadRadius: STKILDA_STREAMING.loadRadius,
        unloadRadius: STKILDA_STREAMING.unloadRadius,
        activationRadius: STKILDA_STREAMING.activationRadius,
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

export function stKildaSharedSection(): WorldSectionDef<StKildaSharedData> {
  return {
    id: sectionId(STKILDA_WORLD_ID, "shared"),
    worldId: STKILDA_WORLD_ID,
    bounds: { minX: -1e6, maxX: 1e6, minZ: -1e6, maxZ: 1e6 },
    critical: true,
    priorityBias: 1e9,
    load: async () => {
      const ground = atlanticGroundTexture() ?? new THREE.CanvasTexture(document.createElement("canvas"));
      const veg = stKildaVegetationData();
      const cleitBodyGeo = cleitBodyGeometry();
      const cleitRoofGeo = cleitRoofGeometry();
      return {
        data: { ground, scrubGeo: veg.scrub, tuftGeo: veg.tuft, cleitBodyGeo, cleitRoofGeo },
        dispose: () => {
          ground.dispose();
          veg.scrub.dispose();
          veg.tuft.dispose();
          cleitBodyGeo.dispose();
          cleitRoofGeo.dispose();
        },
      };
    },
  };
}

export function stKildaCriticalTerrainSection(): WorldSectionDef<StKildaCriticalTerrainData> {
  return {
    id: sectionId(STKILDA_WORLD_ID, "terrain:critical"),
    worldId: STKILDA_WORLD_ID,
    bounds: { minX: -1e6, maxX: 1e6, minZ: -1e6, maxZ: 1e6 },
    critical: true,
    priorityBias: 1e9,
    load: async () => {
      const outerGeometry = terrainTileGeometry(-4096, -4096, 8192, 128, true);
      const roadGeometry = roadRibbonGeometry();
      return {
        data: { outerGeometry, roadGeometry },
        dispose: () => {
          outerGeometry.dispose();
          roadGeometry.dispose();
        },
      };
    },
  };
}

export function stKildaVegetationSections(): Array<WorldSectionDef<StKildaVegetationSectionData>> {
  const veg = stKildaVegetationData();
  return veg.chunks.map(([cellId, chunk]) => {
    const [cx, cz] = cellId.split(":").map(Number);
    return {
      id: vegetationSectionId(cellId),
      worldId: STKILDA_WORLD_ID,
      bounds: {
        minX: cx * VEG_CELL,
        maxX: (cx + 1) * VEG_CELL,
        minZ: cz * VEG_CELL,
        maxZ: (cz + 1) * VEG_CELL,
      },
      loadRadius: STKILDA_STREAMING.loadRadius,
      unloadRadius: STKILDA_STREAMING.unloadRadius,
      activationRadius: STKILDA_STREAMING.activationRadius,
      load: async () => ({
        data: {
          cellId,
          scrubMatrices: chunk.scrub,
          tuftMatrices: chunk.tufts,
        },
        dispose: () => {},
      }),
    };
  });
}

function disposeGeos(data: StKildaStructureSectionData) {
  for (const g of Object.values(data)) g?.dispose();
}

export function stKildaStructureSections(): Array<WorldSectionDef<StKildaStructureSectionData>> {
  return STKILDA_SECTIONS.map((sec) => ({
    id: structureSectionId(sec.key),
    worldId: STKILDA_WORLD_ID,
    bounds: sec.bounds,
    loadRadius: STKILDA_STREAMING.loadRadius,
    unloadRadius: STKILDA_STREAMING.unloadRadius,
    activationRadius: STKILDA_STREAMING.activationRadius,
    load: async () => {
      const data = buildStKildaSectionGeometries(sec.key as StKildaSectionKey, groundHeight);
      return { data, dispose: () => disposeGeos(data) };
    },
  }));
}

export function stKildaCleitSections(): Array<WorldSectionDef<CleitSectionData>> {
  const byId = new Map(CLEIT_CLUSTERS.map((c) => [c.id, c]));
  return cleitSectionIds().map((clusterId) => {
    const c = byId.get(clusterId)!;
    return {
      id: cleitSectionId(clusterId),
      worldId: STKILDA_WORLD_ID,
      bounds: {
        minX: c.x - c.radius - 10,
        maxX: c.x + c.radius + 10,
        minZ: c.z - c.radius - 10,
        maxZ: c.z + c.radius + 10,
      },
      loadRadius: STKILDA_STREAMING.loadRadius,
      unloadRadius: STKILDA_STREAMING.unloadRadius,
      activationRadius: STKILDA_STREAMING.activationRadius,
      load: async () => ({
        data: cleitClusterData(clusterId),
        dispose: () => {},
      }),
    };
  });
}

export function allStKildaSections(): Array<WorldSectionDef<unknown>> {
  return [
    stKildaSharedSection() as WorldSectionDef<unknown>,
    stKildaCriticalTerrainSection() as WorldSectionDef<unknown>,
    ...(stKildaTerrainSections() as Array<WorldSectionDef<unknown>>),
    ...(stKildaVegetationSections() as Array<WorldSectionDef<unknown>>),
    ...(stKildaStructureSections() as Array<WorldSectionDef<unknown>>),
    ...(stKildaCleitSections() as Array<WorldSectionDef<unknown>>),
  ];
}
