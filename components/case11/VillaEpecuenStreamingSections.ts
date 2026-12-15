/**
 * Villa Epecuén (case-11) streamed sections (case-10 pattern):
 * - Terrain: 512 m tiles over [-1024, 1024] plus a critical outer ring and
 *   the street ribbons.
 * - Structures: one section per building group, plus arrival and the dyke.
 *   Each structure section carries its own masonry batches, roofs and the
 *   interior lights of any building it contains, so unloading a section
 *   removes all of it and nothing visible is left behind.
 * - Vegetation: 300 m cells of dead eucalyptus, dry tufts and salt scrub.
 */

import * as THREE from "three";
import type { WorldSectionDef } from "@/lib/framework/WorldStreamingManager";
import { sectionId } from "@/lib/framework/WorldRegistry";
import {
  streetRibbonGeometry,
  villaGroundTexture,
  villaTerrainTileGeometry,
} from "./VillaEpecuenTerrainGeometry";
import { villaVegetationData } from "./VillaEpecuenVegetationData";
import {
  buildVillaSectionGeometries,
  disposeVillaSection,
  type VillaSectionGeometry,
} from "./VillaEpecuenBuildings";

export const VILLA_WORLD_ID = "case-11";

export const TILE_SIZE = 512;
export const TILE_MIN = -1024;
export const TILE_MAX = 1024;
export const VEG_CELL = 300;

export const VILLA_STREAMING = {
  loadRadius: 300,
  unloadRadius: 460,
  activationRadius: 300,
  maxConcurrentLoads: 2,
} as const;

export interface VillaTerrainSectionData {
  geometry: THREE.BufferGeometry;
  x0: number;
  z0: number;
}

export interface VillaSharedData {
  ground: THREE.CanvasTexture;
  trunkGeo: THREE.BufferGeometry;
  tuftGeo: THREE.BufferGeometry;
  scrubGeo: THREE.BufferGeometry;
}

export interface VillaCriticalTerrainData {
  outerGeometry: THREE.BufferGeometry;
  streetGeometry: THREE.BufferGeometry;
}

export interface VillaVegetationSectionData {
  cellId: string;
  trunkMatrices: THREE.Matrix4[];
  tuftMatrices: THREE.Matrix4[];
  scrubMatrices: THREE.Matrix4[];
}

export type VillaStructureSectionData = VillaSectionGeometry;

export function terrainSectionId(x0: number, z0: number): string {
  return sectionId(VILLA_WORLD_ID, `terrain:${x0}:${z0}`);
}

export function vegetationSectionId(cellId: string): string {
  return sectionId(VILLA_WORLD_ID, `vegetation:${cellId}`);
}

export function structureSectionId(name: string): string {
  return sectionId(VILLA_WORLD_ID, name);
}

export function villaTerrainSections(): Array<WorldSectionDef<VillaTerrainSectionData>> {
  const sections: Array<WorldSectionDef<VillaTerrainSectionData>> = [];
  for (let z0 = TILE_MIN; z0 < TILE_MAX; z0 += TILE_SIZE) {
    for (let x0 = TILE_MIN; x0 < TILE_MAX; x0 += TILE_SIZE) {
      const tile = { x0, z0 };
      sections.push({
        id: terrainSectionId(x0, z0),
        worldId: VILLA_WORLD_ID,
        bounds: {
          minX: x0,
          maxX: x0 + TILE_SIZE,
          minZ: z0,
          maxZ: z0 + TILE_SIZE,
        },
        loadRadius: VILLA_STREAMING.loadRadius,
        unloadRadius: VILLA_STREAMING.unloadRadius,
        activationRadius: VILLA_STREAMING.activationRadius,
        load: async () => {
          const geometry = villaTerrainTileGeometry(tile.x0, tile.z0, TILE_SIZE, 48);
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

export function villaSharedSection(): WorldSectionDef<VillaSharedData> {
  return {
    id: sectionId(VILLA_WORLD_ID, "shared"),
    worldId: VILLA_WORLD_ID,
    bounds: { minX: -1e6, maxX: 1e6, minZ: -1e6, maxZ: 1e6 },
    critical: true,
    priorityBias: 1e9,
    load: async () => {
      const ground = villaGroundTexture();
      const veg = villaVegetationData();
      return {
        data: {
          ground,
          trunkGeo: veg.trunk,
          tuftGeo: veg.tuft,
          scrubGeo: veg.scrub,
        },
        dispose: () => {
          ground.dispose();
          veg.trunk.dispose();
          veg.tuft.dispose();
          veg.scrub.dispose();
        },
      };
    },
  };
}

export function villaCriticalTerrainSection(): WorldSectionDef<VillaCriticalTerrainData> {
  return {
    id: sectionId(VILLA_WORLD_ID, "terrain:critical"),
    worldId: VILLA_WORLD_ID,
    bounds: { minX: -1e6, maxX: 1e6, minZ: -1e6, maxZ: 1e6 },
    critical: true,
    priorityBias: 1e9,
    load: async () => {
      const outerGeometry = villaTerrainTileGeometry(-4096, -4096, 8192, 128, true);
      const streetGeometry = streetRibbonGeometry();
      return {
        data: { outerGeometry, streetGeometry },
        dispose: () => {
          outerGeometry.dispose();
          streetGeometry.dispose();
        },
      };
    },
  };
}

export function villaVegetationSections(): Array<WorldSectionDef<VillaVegetationSectionData>> {
  const veg = villaVegetationData();
  return veg.chunks.map((chunk) => {
    const [cx, cz] = chunk.id.split(":").map(Number);
    return {
      id: vegetationSectionId(chunk.id),
      worldId: VILLA_WORLD_ID,
      bounds: {
        minX: cx * VEG_CELL,
        maxX: (cx + 1) * VEG_CELL,
        minZ: cz * VEG_CELL,
        maxZ: (cz + 1) * VEG_CELL,
      },
      loadRadius: VILLA_STREAMING.loadRadius,
      unloadRadius: VILLA_STREAMING.unloadRadius,
      activationRadius: VILLA_STREAMING.activationRadius,
      load: async () => ({
        data: {
          cellId: chunk.id,
          trunkMatrices: chunk.trunks,
          tuftMatrices: chunk.tufts,
          scrubMatrices: chunk.scrub,
        },
        dispose: () => {},
      }),
    };
  });
}

export const VILLA_STRUCTURE_SECTIONS: ReadonlyArray<{
  key: "hotels" | "civic" | "residential" | "station" | "salt" | "arrival" | "dyke";
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}> = [
  { key: "hotels", bounds: { minX: -175, maxX: -40, minZ: -200, maxZ: 200 } },
  { key: "civic", bounds: { minX: -10, maxX: 240, minZ: -260, maxZ: 210 } },
  { key: "residential", bounds: { minX: -110, maxX: 310, minZ: -350, maxZ: 350 } },
  { key: "station", bounds: { minX: 280, maxX: 380, minZ: -360, maxZ: 360 } },
  { key: "salt", bounds: { minX: -300, maxX: -160, minZ: -180, maxZ: 290 } },
  { key: "arrival", bounds: { minX: 270, maxX: 300, minZ: -10, maxZ: 10 } },
  { key: "dyke", bounds: { minX: -175, maxX: -125, minZ: 20, maxZ: 100 } },
];

export function villaStructureSections(): Array<WorldSectionDef<VillaStructureSectionData>> {
  return VILLA_STRUCTURE_SECTIONS.map((sec) => ({
    id: structureSectionId(sec.key),
    worldId: VILLA_WORLD_ID,
    bounds: sec.bounds,
    loadRadius: VILLA_STREAMING.loadRadius,
    unloadRadius: VILLA_STREAMING.unloadRadius,
    activationRadius: VILLA_STREAMING.activationRadius,
    load: async () => {
      const data = buildVillaSectionGeometries(sec.key);
      return { data, dispose: () => disposeVillaSection(data) };
    },
  }));
}

export function allVillaSections(): Array<WorldSectionDef<unknown>> {
  return [
    villaSharedSection() as WorldSectionDef<unknown>,
    villaCriticalTerrainSection() as WorldSectionDef<unknown>,
    ...(villaTerrainSections() as Array<WorldSectionDef<unknown>>),
    ...(villaVegetationSections() as Array<WorldSectionDef<unknown>>),
    ...(villaStructureSections() as Array<WorldSectionDef<unknown>>),
  ];
}
