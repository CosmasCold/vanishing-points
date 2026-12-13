"use client";

/**
 * Wittenoom terrain, streamed.
 *
 * Renders only the sections the streaming manager has loaded: one mesh per
 * loaded 512 m tile, plus the always-present critical core (outer ring and
 * roads). Materials, the earth shader (`wittenoom-earth-v1`) and the gravel
 * texture are byte-for-byte the originals.
 *
 * `forceAllLoaded` (URL `?streamAll`) loads every section for before/after
 * comparison and as a safe fallback if streaming misbehaves.
 */

import * as THREE from "three";
import type { ReactNode } from "react";
import type { WorldManager } from "@/lib/framework/WorldManager";
import { useStreamingContent } from "@/components/shared/StreamingSection";
import {
  WITTENOOM_WORLD_ID,
  terrainSectionId,
  wittenoomTerrainSections,
  type WittenoomCriticalTerrainData,
  type WittenoomSharedData,
  type WittenoomTerrainSectionData,
} from "./WittenoomStreamingSections";
import { sectionId } from "@/lib/framework/WorldRegistry";

function EarthMaterial({ texture }: { texture: THREE.Texture }) {
  return (
    <meshStandardMaterial
      vertexColors
      map={texture}
      roughness={0.98}
      customProgramCacheKey={() => "wittenoom-earth-v1"}
      onBeforeCompile={(shader) => {
        shader.vertexShader =
          "varying vec3 witPosition;\n" + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nwitPosition=position;",
        );
        shader.fragmentShader =
          "varying vec3 witPosition;\n" + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 float strata=sin(witPosition.y*.64+sin(witPosition.x*.008)*.6);
 float rock=smoothstep(25.,65.,witPosition.y);
 diffuseColor.rgb*=mix(1.,.85+.13*strata+.16*smoothstep(.65,.8,strata),rock);`,
        );
      }}
    />
  );
}

function TerrainTile({ world, x0, z0 }: { world: WorldManager; x0: number; z0: number }) {
  const content = useStreamingContent<WittenoomTerrainSectionData>(
    world,
    terrainSectionId(x0, z0),
  );
  const shared = useStreamingContent<WittenoomSharedData>(
    world,
    sectionId(WITTENOOM_WORLD_ID, "shared"),
  );
  if (!content || !shared) return null;
  return (
    <mesh geometry={content.data.geometry} receiveShadow>
      <EarthMaterial texture={shared.data.gravel} />
    </mesh>
  );
}

function CriticalCore({ world }: { world: WorldManager }): ReactNode {
  const core = useStreamingContent<WittenoomCriticalTerrainData>(
    world,
    sectionId(WITTENOOM_WORLD_ID, "terrain-core"),
  );
  const shared = useStreamingContent<WittenoomSharedData>(
    world,
    sectionId(WITTENOOM_WORLD_ID, "shared"),
  );
  if (!core || !shared) return null;
  return (
    <group name="Wittenoom terrain core · always present">
      <mesh geometry={core.data.outerGeometry} receiveShadow>
        <EarthMaterial texture={shared.data.gravel} />
      </mesh>
      <mesh geometry={core.data.roadGeometry} receiveShadow>
        <meshStandardMaterial
          color="#b39a7b"
          map={shared.data.gravel}
          roughness={1}
          side={THREE.DoubleSide}
          polygonOffset
          polygonOffsetFactor={-2}
        />
      </mesh>
    </group>
  );
}

export default function WittenoomStreamedTerrain({ world }: { world: WorldManager }) {
  return (
    <group name="Wittenoom terrain · streamed">
      <CriticalCore world={world} />
      {TILE_ORIGINS.map(([x0, z0]) => (
        <TerrainTile key={`${x0}:${z0}`} world={world} x0={x0} z0={z0} />
      ))}
    </group>
  );
}

const TILE_ORIGINS: Array<[number, number]> = (() => {
  const origins: Array<[number, number]> = [];
  // Section ids look like `case-04:terrain:-512:0` — split from the right.
  for (const section of wittenoomTerrainSections()) {
    const parts = section.id.split(":");
    origins.push([Number(parts.at(-2)), Number(parts.at(-1))]);
  }
  return origins;
})();
