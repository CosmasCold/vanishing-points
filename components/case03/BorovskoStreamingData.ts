"use client";

/**
 * Borovsko (case-03) streamed sections — Phase 2 integration.
 *
 * This module is the source-inspection map for Borovsko, encoded as section
 * definitions a `WorldStreamingManager` can drive. The Wittenoom pattern is
 * followed exactly: each section carries its own `load()`/`dispose()`, all
 * builders are original functions with original inputs, and critical/shared
 * sections are loaded first and never unloaded while the world is active.
 *
 * ## What streams
 *
 * - Terrain: 15 tiles slicing the original 360x360-segment valley grid into
 *   3x5 blocks of 120x73 grid cells (240 m x ~166 m). Positions, UVs and
 *   heights come from the original grid expressions and `getValleyElevation`
 *   (`makeValleyTerrainTileGeometry`), so shared tile edges match bit-for-bit,
 *   including the inserted ramp/deck rows at z 44/47.8/50/52. Vertex normals
 *   are accumulated from exactly the triangles the one-piece mesh's
 *   `computeVertexNormals` sees — including quads just outside the tile — so
 *   the terrain shader's slope terms cannot show a tile seam.
 * - Vegetation: the seeded placement (`makeValleyVegetationInstances`) runs
 *   once; the shared flora system already partitions pools into 60 m cells,
 *   and vegetation sections group those cells into ~300 m regions. One
 *   persistent `FloraInstancedMesh` per species pool renders only its active
 *   cells (via the `activeChunkKeys` filter), so placement, density, scale,
 *   species, materials and wind phases are identical to the original, and
 *   returning to a region reproduces the same instances from the same
 *   precomputed attribute arrays — nothing is regenerated differently.
 *
 * ## What deliberately stays persistent (and why)
 *
 * - Bridge: one extruded deck section plus arch ribs and instanced
 *   balusters/columns spanning 213.2 m of the playable corridor. It is a
 *   single structural unit with no safe partial-unload boundary; it is cheap
 *   and always near the player route. It never unloads, so bridge geometry
 *   can never appear broken. The "core" section documents this ownership.
 * - Reservoir water: a single camera-following 1100 m plane with one
 *   module-level ripple ring (MAX_RIPPLES = 16), reflection/refraction
 *   targets and an underwater lens. Reloading or restarting it at a section
 *   boundary would reset wave phase, ripples and reflections and break the
 *   swim route. It is mounted once, independent of every section lifecycle.
 * - Sky, sun/hemisphere/ambient lighting, scene fog and the underwater
 *   atmosphere controller, fish, sediment, birds, leaves, midges, mist,
 *   flotsam, cold breath, the Victorian lamp and the flashlight rig: global
 *   or camera-relative systems. Duplicating them per section would change
 *   the image; they stay mounted exactly as in the original.
 * - Roads/paths: Borovsko has no separate road meshes. The drivable surface
 *   is the terrain itself (the bridge approach ramps are the inserted grid
 *   rows) plus the persistent bridge deck. Nothing road-like is streamed.
 * - Collision: `BorovskoCamera` samples the analytic `getValleyElevation`
 *   floor and persistent tree colliders; it never reads rendered geometry,
 *   so visual streaming cannot create collision gaps. Tree colliders are
 *   registered once from the unsplit pools and stay for the session.
 * - Submerged abutment foundations: two small static meshes at the bridge
 *   ends; rendered once, persistently, as in the original component.
 *
 * ## Radii
 *
 * Borovsko's camera far plane is 500 m, the bridge route is ~213 m, and the
 * reservoir crossing is ~250 m of water. Terrain/vegetation load at 380 m
 * from the section bounds and unload beyond 620 m (hysteresis), with a
 * 260 m activation radius mirroring Wittenoom's lead-time reasoning:
 * the heaviest things to build (tile slice, vegetation cell mounts) are
 * ready long before their edges are reached, and the distant valley is
 * dressed by fog well inside 500 m.
 *
 * ## Critical sections
 *
 * `core` (shared terrain material lease + persistence documentation) and the
 * spawn terrain tile / spawn vegetation section are critical: the spawn
 * area — bridge start, lamp, near shore — never unloads. `?noStream`
 * restores the original one-piece implementation; `?streamAll` forces every
 * section loaded for parity comparison.
 */

import * as THREE from "three";
import type {
  WorldSectionDef,
  StreamingSnapshot,
} from "@/lib/framework/WorldStreamingManager";
import { sectionId } from "@/lib/framework/WorldRegistry";
import {
  makeValleyTerrainTileGeometry,
  valleyGridCoordinates,
  type ValleyTerrainTileRange,
} from "./BorovskoValleyTerrain";

import {
  BOROVSKO_WORLD_ID,
  BOROVSKO_STREAMING,
  BOROVSKO_BOUNDS,
  BOROVSKO_VEGETATION_CELL,
  BOROVSKO_VEGETATION_CELLS_PER_SECTION,
  BOROVSKO_VEGETATION_SECTION_SIZE,
  TERRAIN_TILE_COLS,
  TERRAIN_TILE_ROWS,
  BOROVSKO_SPAWN_TERRAIN_NAME,
  BOROVSKO_SPAWN_VEGETATION_NAME,
} from "./borovskoWorldData";

export {
  BOROVSKO_WORLD_ID,
  BOROVSKO_STREAMING,
  BOROVSKO_BOUNDS,
  BOROVSKO_VEGETATION_CELL,
  BOROVSKO_VEGETATION_CELLS_PER_SECTION,
  BOROVSKO_VEGETATION_SECTION_SIZE,
  TERRAIN_TILE_COLS,
  TERRAIN_TILE_ROWS,
  BOROVSKO_SPAWN_TERRAIN_NAME,
  BOROVSKO_SPAWN_VEGETATION_NAME,
};

export function borovskoTerrainSectionId(name: string): string {
  return sectionId(BOROVSKO_WORLD_ID, name);
}

export function borovskoVegetationSectionName(
  x: number,
  z: number,
): string {
  const col = Math.floor((x - BOROVSKO_BOUNDS.xMin) / BOROVSKO_VEGETATION_SECTION_SIZE);
  const row = Math.floor((z - BOROVSKO_BOUNDS.zMin) / BOROVSKO_VEGETATION_SECTION_SIZE);
  return `veg-sect-c${col}r${row}`;
}

export interface BorovskoTerrainSectionData {
  geometry: THREE.BufferGeometry;
  name: string;
}

export interface BorovskoSharedData {
  /** Placeholder content for the persistent core (see module header). */
  kind: "borovsko-core";
}

export interface BorovskoVegetationSectionData {
  /** Flora 60 m cell keys governed by this section (diagnostics + filtering). */
  cellKeys: string[];
}

/** Original terrain tile ranges: index blocks of the original grid. */
export function borovskoTerrainTileRanges(): Array<{
  name: string;
  range: ValleyTerrainTileRange;
}> {
  const { xs, zs } = valleyGridCoordinates();
  const tiles: Array<{ name: string; range: ValleyTerrainTileRange }> = [];
  for (let row = 0; row < TERRAIN_TILE_ROWS; row++) {
    const iz0 = Math.round((row * (zs.length - 1)) / TERRAIN_TILE_ROWS);
    const iz1 =
      row === TERRAIN_TILE_ROWS - 1
        ? zs.length - 1
        : Math.round(((row + 1) * (zs.length - 1)) / TERRAIN_TILE_ROWS);
    for (let col = 0; col < TERRAIN_TILE_COLS; col++) {
      const ix0 = Math.round((col * (xs.length - 1)) / TERRAIN_TILE_COLS);
      const ix1 =
        col === TERRAIN_TILE_COLS - 1
          ? xs.length - 1
          : Math.round(((col + 1) * (xs.length - 1)) / TERRAIN_TILE_COLS);
      tiles.push({
        name: `terrain-c${col}r${row}`,
        range: { ix0, ix1, iz0, iz1 },
      });
    }
  }
  return tiles;
}

function vegetationSectionGrid(): { cols: number; rows: number } {
  const size = BOROVSKO_VEGETATION_SECTION_SIZE;
  return {
    cols: Math.ceil((BOROVSKO_BOUNDS.xMax - BOROVSKO_BOUNDS.xMin) / size),
    rows: Math.ceil((BOROVSKO_BOUNDS.zMax - BOROVSKO_BOUNDS.zMin) / size),
  };
}

export interface BorovskoVegetationSectionDefExtra {
  name: string;
  cellKeys: string[];
}

export function borovskoVegetationSections(): BorovskoVegetationSectionDefExtra[] {
  const { cols, rows } = vegetationSectionGrid();
  const cell = BOROVSKO_VEGETATION_CELL;
  const per = BOROVSKO_VEGETATION_CELLS_PER_SECTION;
  const size = BOROVSKO_VEGETATION_SECTION_SIZE;
  const sections: BorovskoVegetationSectionDefExtra[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cellKeys: string[] = [];
      const baseCellX = Math.floor((BOROVSKO_BOUNDS.xMin + col * size) / cell);
      const baseCellZ = Math.floor((BOROVSKO_BOUNDS.zMin + row * size) / cell);
      for (let dz = 0; dz < per; dz++) {
        for (let dx = 0; dx < per; dx++) {
          cellKeys.push(`${baseCellX + dx}_${baseCellZ + dz}`);
        }
      }
      sections.push({ name: `veg-sect-c${col}r${row}`, cellKeys });
    }
  }
  return sections;
}

/** Flora cell key -> governing vegetation section name. */
export const borovskoVegetationCellOwners: ReadonlyMap<string, string> = (() => {
  const owners = new Map<string, string>();
  for (const section of borovskoVegetationSections()) {
    for (const key of section.cellKeys) owners.set(key, section.name);
  }
  return owners;
})();

/** Active flora cell keys for a streaming snapshot (loaded vegetation sections). */
export function activeVegetationCellKeys(
  snapshot: StreamingSnapshot | null,
): Set<string> | null {
  if (!snapshot) return new Set<string>();
  const active = new Set<string>();
  for (const section of snapshot.sections) {
    if (section.state !== "loaded") continue;
    const name = section.id.slice(BOROVSKO_WORLD_ID.length + 1);
    if (!name.startsWith("veg-sect-")) continue;
    const extra = borovskoVegetationSections().find((s) => s.name === name);
    if (extra) for (const key of extra.cellKeys) active.add(key);
  }
  return active;
}

export function allBorovskoSections(): Array<WorldSectionDef<unknown>> {
  const { xs, zs } = valleyGridCoordinates();
  const sections: Array<WorldSectionDef<unknown>> = [];

  // Critical core: documents/owns the persistent systems. Its content is
  // deliberately empty — bridge, water, sky, lighting and post-processing
  // are mounted by BorovskoEnvironment outside the streaming manager and
  // never unload (see module header). Loading it first guarantees section
  // renderers can rely on the persistent scene being present.
  sections.push({
    id: sectionId(BOROVSKO_WORLD_ID, "core"),
    worldId: BOROVSKO_WORLD_ID,
    bounds: {
      minX: BOROVSKO_BOUNDS.xMin,
      maxX: BOROVSKO_BOUNDS.xMax,
      minZ: BOROVSKO_BOUNDS.zMin,
      maxZ: BOROVSKO_BOUNDS.zMax,
    },
    critical: true,
    priorityBias: 1e9,
    load: async () => ({ data: { kind: "borovsko-core" } as BorovskoSharedData }),
  } as WorldSectionDef<unknown>);

  for (const { name, range } of borovskoTerrainTileRanges()) {
    const critical = name === BOROVSKO_SPAWN_TERRAIN_NAME;
    sections.push({
      id: borovskoTerrainSectionId(name),
      worldId: BOROVSKO_WORLD_ID,
      bounds: {
        minX: xs[range.ix0],
        maxX: xs[range.ix1],
        minZ: zs[range.iz0],
        maxZ: zs[range.iz1],
      },
      loadRadius: BOROVSKO_STREAMING.loadRadius,
      unloadRadius: BOROVSKO_STREAMING.unloadRadius,
      activationRadius: BOROVSKO_STREAMING.activationRadius,
      critical,
      priorityBias: critical ? 1e8 : 0,
      load: async () => {
        const geometry = makeValleyTerrainTileGeometry(range);
        return {
          data: { geometry, name } as BorovskoTerrainSectionData,
          dispose: () => geometry.dispose(),
        };
      },
    } as WorldSectionDef<unknown>);
  }

  const vegGrid = vegetationSectionGrid();
  for (const { name, cellKeys } of borovskoVegetationSections()) {
    const critical = name === BOROVSKO_SPAWN_VEGETATION_NAME;
    const match = /^veg-sect-c(\d+)r(\d+)$/.exec(name);
    const col = match ? Number(match[1]) : 0;
    const row = match ? Number(match[2]) : 0;
    void vegGrid;
    sections.push({
      id: borovskoTerrainSectionId(name),
      worldId: BOROVSKO_WORLD_ID,
      bounds: {
        minX: BOROVSKO_BOUNDS.xMin + col * BOROVSKO_VEGETATION_SECTION_SIZE,
        maxX: Math.min(
          BOROVSKO_BOUNDS.xMax,
          BOROVSKO_BOUNDS.xMin + (col + 1) * BOROVSKO_VEGETATION_SECTION_SIZE,
        ),
        minZ: BOROVSKO_BOUNDS.zMin + row * BOROVSKO_VEGETATION_SECTION_SIZE,
        maxZ: Math.min(
          BOROVSKO_BOUNDS.zMax,
          BOROVSKO_BOUNDS.zMin + (row + 1) * BOROVSKO_VEGETATION_SECTION_SIZE,
        ),
      },
      loadRadius: BOROVSKO_STREAMING.loadRadius,
      unloadRadius: BOROVSKO_STREAMING.unloadRadius,
      activationRadius: BOROVSKO_STREAMING.activationRadius,
      critical,
      priorityBias: critical ? 1e8 : 0,
      load: async () => ({
        data: { cellKeys } as BorovskoVegetationSectionData,
        // No GPU resources: the persistent flora pools own their meshes;
        // this section only gates which cells render. Unload = hide cells.
      }),
    } as WorldSectionDef<unknown>);
  }

  return sections;
}
