"use client";

/**
 * Gedi terrain, streamed (case-04 pattern): one mesh per loaded 512 m tile
 * plus the always-present critical core (outer ring + street ribbons).
 */

import * as THREE from "three";
import type { ReactNode } from "react";
import type { WorldManager } from "@/lib/framework/WorldManager";
import { useStreamingContent } from "@/components/shared/StreamingSection";
import {
  GEDI_WORLD_ID,
  gediTerrainSections,
  terrainSectionId,
  type GediCriticalTerrainData,
  type GediSharedData,
  type GediTerrainSectionData,
} from "./GediStreamingSections";
import { sectionId } from "@/lib/framework/WorldRegistry";

function EarthMaterial({ texture }: { texture: THREE.Texture }) {
  return (
    <meshStandardMaterial
      vertexColors
      map={texture}
      roughness={1}
      customProgramCacheKey={() => "gedi-earth-v1"}
    />
  );
}

function TerrainTile({ world, x0, z0 }: { world: WorldManager; x0: number; z0: number }) {
  const content = useStreamingContent<GediTerrainSectionData>(
    world,
    terrainSectionId(x0, z0),
  );
  const shared = useStreamingContent<GediSharedData>(
    world,
    sectionId(GEDI_WORLD_ID, "shared"),
  );
  if (!content || !shared) return null;
  return (
    <mesh geometry={content.data.geometry} receiveShadow>
      <EarthMaterial texture={shared.data.coral} />
    </mesh>
  );
}

function CriticalCore({ world }: { world: WorldManager }): ReactNode {
  const core = useStreamingContent<GediCriticalTerrainData>(
    world,
    sectionId(GEDI_WORLD_ID, "terrain-core"),
  );
  const shared = useStreamingContent<GediSharedData>(
    world,
    sectionId(GEDI_WORLD_ID, "shared"),
  );
  if (!core || !shared) return null;
  return (
    <group name="Gedi terrain core · always present">
      <mesh geometry={core.data.outerGeometry} receiveShadow>
        <EarthMaterial texture={shared.data.coral} />
      </mesh>
      <mesh geometry={core.data.streetGeometry} receiveShadow>
        <meshStandardMaterial
          color="#bfae8f"
          map={shared.data.coral}
          roughness={1}
          side={THREE.DoubleSide}
          polygonOffset
          polygonOffsetFactor={-2}
        />
      </mesh>
    </group>
  );
}

export default function GediStreamedTerrain({ world }: { world: WorldManager }) {
  return (
    <group name="Gedi terrain · streamed">
      <CriticalCore world={world} />
      {TILE_ORIGINS.map(([x0, z0]) => (
        <TerrainTile key={`${x0}:${z0}`} world={world} x0={x0} z0={z0} />
      ))}
    </group>
  );
}

const TILE_ORIGINS: Array<[number, number]> = (() => {
  const origins: Array<[number, number]> = [];
  for (const section of gediTerrainSections()) {
    const parts = section.id.split(":");
    origins.push([Number(parts.at(-2)), Number(parts.at(-1))]);
  }
  return origins;
})();
