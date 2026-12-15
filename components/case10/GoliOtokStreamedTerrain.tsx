"use client";

import type { WorldManager } from "@/lib/framework/WorldManager";
import { useStreamingContent } from "@/components/shared/StreamingSection";
import { sectionId } from "@/lib/framework/WorldRegistry";
import {
  GOLI_WORLD_ID,
  goliTerrainSections,
  terrainSectionId,
  type GoliCriticalTerrainData,
  type GoliSharedData,
  type GoliTerrainSectionData,
} from "./GoliOtokStreamingSections";

function TerrainTile({ world, x0, z0 }: { world: WorldManager; x0: number; z0: number }) {
  const content = useStreamingContent<GoliTerrainSectionData>(
    world,
    terrainSectionId(x0, z0),
  );
  const shared = useStreamingContent<GoliSharedData>(
    world,
    sectionId(GOLI_WORLD_ID, "shared"),
  );
  if (!content || !shared) return null;
  return (
    <mesh geometry={content.data.geometry} receiveShadow>
      <meshStandardMaterial
        vertexColors
        map={shared.data.limestone}
        roughness={0.95}
        customProgramCacheKey={() => "goli-karst-v1"}
      />
    </mesh>
  );
}

const TILE_COORDS = goliTerrainSections().map((s) => {
  const [, , x, z] = s.id.split(":");
  return { x0: Number(x), z0: Number(z) };
});

export default function GoliOtokStreamedTerrain({ world }: { world: WorldManager }) {
  const critical = useStreamingContent<GoliCriticalTerrainData>(
    world,
    sectionId(GOLI_WORLD_ID, "terrain:critical"),
  );
  const shared = useStreamingContent<GoliSharedData>(
    world,
    sectionId(GOLI_WORLD_ID, "shared"),
  );

  return (
    <group name="goli-streamed-terrain">
      {critical && shared && (
        <>
          <mesh geometry={critical.data.outerGeometry} receiveShadow>
            <meshStandardMaterial
              vertexColors
              map={shared.data.limestone}
              roughness={0.96}
              customProgramCacheKey={() => "goli-karst-outer-v1"}
            />
          </mesh>
          <mesh geometry={critical.data.roadGeometry} receiveShadow>
            <meshStandardMaterial color="#a9a18e" roughness={0.96} />
          </mesh>
        </>
      )}
      {TILE_COORDS.map((t) => (
        <TerrainTile key={`${t.x0}:${t.z0}`} world={world} x0={t.x0} z0={t.z0} />
      ))}
    </group>
  );
}
