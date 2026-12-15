/**
 * Goli Otok (case-10) streamed sections (case-07 / case-04 pattern):
 * - Terrain: 512 m dynamic tiles covering [-512, 1024] × [-512, 1024]
 *   plus critical outer ring & road ribbons.
 * - Structures: Tatinja harbour quay & reserved pads/boulders.
 * - Vegetation: 300 m sparse macchia/scrub cells.
 */

import * as THREE from "three";
import type { WorldSectionDef } from "@/lib/framework/WorldStreamingManager";
import { sectionId } from "@/lib/framework/WorldRegistry";
import {
  limestoneTexture,
  roadRibbonGeometry,
  terrainTileGeometry,
} from "./GoliOtokTerrainGeometry";
import { goliVegetationData } from "./GoliOtokVegetationData";
import {
  buildBouldersGeometries,
  buildHarbourGeometries,
  type GoliFinish,
} from "./GoliOtokBlockout";
import { groundHeight } from "./goliOtokLayout";
import {
  P3_SECTIONS,
  buildPhase3SectionGeometries,
} from "./goliOtokPhase3Architecture";

export const GOLI_WORLD_ID = "case-10";

export const TILE_SIZE = 512;
export const TILE_MIN = -512;
export const TILE_MAX = 1024;
export const VEG_CELL = 300;

export const GOLI_STREAMING = {
  loadRadius: 280,
  unloadRadius: 440,
  activationRadius: 280,
  maxConcurrentLoads: 2,
} as const;

export interface GoliTerrainSectionData {
  geometry: THREE.BufferGeometry;
  x0: number;
  z0: number;
}

export interface GoliSharedData {
  limestone: THREE.CanvasTexture;
  scrubGeo: THREE.BufferGeometry;
  tuftGeo: THREE.BufferGeometry;
}

export interface GoliCriticalTerrainData {
  outerGeometry: THREE.BufferGeometry;
  roadGeometry: THREE.BufferGeometry;
}

export interface GoliVegetationSectionData {
  cellId: string;
  scrubMatrices: THREE.Matrix4[];
  tuftMatrices: THREE.Matrix4[];
}

export type GoliStructureSectionData = Partial<
  Record<GoliFinish, THREE.BufferGeometry>
>;

export function terrainSectionId(x0: number, z0: number): string {
  return sectionId(GOLI_WORLD_ID, `terrain:${x0}:${z0}`);
}

export function vegetationSectionId(cellId: string): string {
  return sectionId(GOLI_WORLD_ID, `vegetation:${cellId}`);
}

export function structureSectionId(name: string): string {
  return sectionId(GOLI_WORLD_ID, name);
}

export function goliTerrainSections(): Array<WorldSectionDef<GoliTerrainSectionData>> {
  const sections: Array<WorldSectionDef<GoliTerrainSectionData>> = [];
  for (let z0 = TILE_MIN; z0 < TILE_MAX; z0 += TILE_SIZE) {
    for (let x0 = TILE_MIN; x0 < TILE_MAX; x0 += TILE_SIZE) {
      const tile = { x0, z0 };
      sections.push({
        id: terrainSectionId(x0, z0),
        worldId: GOLI_WORLD_ID,
        bounds: {
          minX: x0,
          maxX: x0 + TILE_SIZE,
          minZ: z0,
          maxZ: z0 + TILE_SIZE,
        },
        loadRadius: GOLI_STREAMING.loadRadius,
        unloadRadius: GOLI_STREAMING.unloadRadius,
        activationRadius: GOLI_STREAMING.activationRadius,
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

export function goliSharedSection(): WorldSectionDef<GoliSharedData> {
  return {
    id: sectionId(GOLI_WORLD_ID, "shared"),
    worldId: GOLI_WORLD_ID,
    bounds: { minX: -1e6, maxX: 1e6, minZ: -1e6, maxZ: 1e6 },
    critical: true,
    priorityBias: 1e9,
    load: async () => {
      const limestone = limestoneTexture() ?? new THREE.CanvasTexture(document.createElement("canvas"));
      const veg = goliVegetationData();
      return {
        data: { limestone, scrubGeo: veg.scrub, tuftGeo: veg.tuft },
        dispose: () => {
          limestone.dispose();
          veg.scrub.dispose();
          veg.tuft.dispose();
        },
      };
    },
  };
}

export function goliCriticalTerrainSection(): WorldSectionDef<GoliCriticalTerrainData> {
  return {
    id: sectionId(GOLI_WORLD_ID, "terrain:critical"),
    worldId: GOLI_WORLD_ID,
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

export function goliVegetationSections(): Array<WorldSectionDef<GoliVegetationSectionData>> {
  const veg = goliVegetationData();
  return veg.chunks.map(([cellId, chunk]) => {
    const [cx, cz] = cellId.split(":").map(Number);
    return {
      id: vegetationSectionId(cellId),
      worldId: GOLI_WORLD_ID,
      bounds: {
        minX: cx * VEG_CELL,
        maxX: (cx + 1) * VEG_CELL,
        minZ: cz * VEG_CELL,
        maxZ: (cz + 1) * VEG_CELL,
      },
      loadRadius: GOLI_STREAMING.loadRadius,
      unloadRadius: GOLI_STREAMING.unloadRadius,
      activationRadius: GOLI_STREAMING.activationRadius,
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

function disposeGeos(data: GoliStructureSectionData) {
  for (const g of Object.values(data)) g?.dispose();
}

export function goliStructureSections(): Array<WorldSectionDef<GoliStructureSectionData>> {
  return [
    {
      id: structureSectionId("harbour"),
      worldId: GOLI_WORLD_ID,
      bounds: { minX: -45, maxX: 30, minZ: -25, maxZ: 30 },
      loadRadius: GOLI_STREAMING.loadRadius,
      unloadRadius: GOLI_STREAMING.unloadRadius,
      activationRadius: GOLI_STREAMING.activationRadius,
      load: async () => {
        const data = buildHarbourGeometries();
        return { data, dispose: () => disposeGeos(data) };
      },
    },
    {
      id: structureSectionId("boulders"),
      worldId: GOLI_WORLD_ID,
      bounds: { minX: 0, maxX: 500, minZ: -120, maxZ: 80 },
      loadRadius: GOLI_STREAMING.loadRadius,
      unloadRadius: GOLI_STREAMING.unloadRadius,
      activationRadius: GOLI_STREAMING.activationRadius,
      load: async () => {
        const data = buildBouldersGeometries();
        return { data, dispose: () => disposeGeos(data) };
      },
    },
    ...P3_SECTIONS.map((sec) => ({
      id: structureSectionId(sec.key),
      worldId: GOLI_WORLD_ID,
      bounds: sec.bounds,
      loadRadius: GOLI_STREAMING.loadRadius,
      unloadRadius: GOLI_STREAMING.unloadRadius,
      activationRadius: GOLI_STREAMING.activationRadius,
      load: async () => {
        const data = buildPhase3SectionGeometries(sec.key, groundHeight);
        return { data, dispose: () => disposeGeos(data) };
      },
    })),
  ];
}

export function allGediLikeSections(): Array<WorldSectionDef<unknown>> {
  return [
    goliSharedSection() as WorldSectionDef<unknown>,
    goliCriticalTerrainSection() as WorldSectionDef<unknown>,
    ...(goliTerrainSections() as Array<WorldSectionDef<unknown>>),
    ...(goliVegetationSections() as Array<WorldSectionDef<unknown>>),
    ...(goliStructureSections() as Array<WorldSectionDef<unknown>>),
  ];
}
