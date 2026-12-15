"use client";

import type { WorldManager } from "@/lib/framework/WorldManager";
import { useStreamingContent } from "@/components/shared/StreamingSection";
import { sectionId } from "@/lib/framework/WorldRegistry";
import {
  VILLA_WORLD_ID,
  terrainSectionId,
  villaTerrainSections,
  type VillaCriticalTerrainData,
  type VillaSharedData,
  type VillaTerrainSectionData,
} from "./VillaEpecuenStreamingSections";

function TerrainTile({ world, x0, z0 }: { world: WorldManager; x0: number; z0: number }) {
  const content = useStreamingContent<VillaTerrainSectionData>(
    world,
    terrainSectionId(x0, z0),
  );
  const shared = useStreamingContent<VillaSharedData>(
    world,
    sectionId(VILLA_WORLD_ID, "shared"),
  );
  if (!content || !shared) return null;
  return (
    <mesh geometry={content.data.geometry} receiveShadow>
      <meshStandardMaterial
        vertexColors
        map={shared.data.ground}
        roughness={0.96}
        customProgramCacheKey={() => "villa-salt-v1"}
      />
    </mesh>
  );
}

const TILE_COORDS = villaTerrainSections().map((s) => {
  const [, , x, z] = s.id.split(":");
  return { x0: Number(x), z0: Number(z) };
});

export default function VillaEpecuenStreamedTerrain({ world }: { world: WorldManager }) {
  const critical = useStreamingContent<VillaCriticalTerrainData>(
    world,
    sectionId(VILLA_WORLD_ID, "terrain:critical"),
  );
  const shared = useStreamingContent<VillaSharedData>(
    world,
    sectionId(VILLA_WORLD_ID, "shared"),
  );

  return (
    <group name="villa-streamed-terrain">
      {critical && shared && (
        <>
          <mesh geometry={critical.data.outerGeometry} receiveShadow>
            <meshStandardMaterial
              vertexColors
              map={shared.data.ground}
              roughness={0.97}
              customProgramCacheKey={() => "villa-salt-outer-v1"}
            />
          </mesh>
          <mesh geometry={critical.data.streetGeometry} receiveShadow>
            <meshStandardMaterial color="#8b8170" roughness={0.97} />
          </mesh>
        </>
      )}
      {TILE_COORDS.map((t) => (
        <TerrainTile key={`${t.x0}:${t.z0}`} world={world} x0={t.x0} z0={t.z0} />
      ))}
    </group>
  );
}
