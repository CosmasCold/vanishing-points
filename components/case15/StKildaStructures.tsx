"use client";

import * as THREE from "three";
import type { WorldManager } from "@/lib/framework/WorldManager";
import { useStreamingContent } from "@/components/shared/StreamingSection";
import {
  structureSectionId,
  type StKildaStructureSectionData,
} from "./StKildaStreamingSections";
import type { StKildaFinish } from "./StKildaArchitecture";
import { goliFinishTexture, type GoliFinishTextureKind } from "./StKildaTerrainGeometry";

const FINISH_TEXTURE: Record<StKildaFinish, GoliFinishTextureKind | null> = {
  croftStone: "masonry",
  rubbleStone: "stone",
  turf: "turf",
  slate: null,
  timberDark: "timber",
  jettyStone: "cut",
  headDykeStone: "stone",
};

const FINISH_COLOR: Record<StKildaFinish, string> = {
  croftStone: "#8f8a7d",
  rubbleStone: "#7e7869",
  turf: "#6a6a44",
  slate: "#3f454a",
  timberDark: "#5d4a36",
  jettyStone: "#9a958a",
  headDykeStone: "#847e6d",
};

function StructureMeshes({ geometries }: { geometries: StKildaStructureSectionData }) {
  return (
    <>
      {(Object.entries(geometries) as [StKildaFinish, THREE.BufferGeometry][]).map(
        ([finish, geo]) => {
          const texKind = FINISH_TEXTURE[finish];
          return (
            <mesh key={finish} geometry={geo} castShadow receiveShadow>
              <meshStandardMaterial
                color={FINISH_COLOR[finish]}
                roughness={finish === "turf" ? 0.94 : 0.78}
                envMapIntensity={0.22}
                map={texKind ? goliFinishTexture(texKind) ?? undefined : undefined}
                side={finish === "slate" ? THREE.DoubleSide : THREE.FrontSide}
              />
            </mesh>
          );
        },
      )}
    </>
  );
}

function StructureSection({ world, name }: { world: WorldManager; name: string }) {
  const content = useStreamingContent<StKildaStructureSectionData>(
    world,
    structureSectionId(name),
  );
  if (!content) return null;
  return <StructureMeshes geometries={content.data} />;
}

export default function StKildaStreamedStructures({ world }: { world: WorldManager }) {
  return (
    <group name="stkilda-static-structures">
      <StructureSection world={world} name="landing" />
      <StructureSection world={world} name="village" />
      <StructureSection world={world} name="head-dyke" />
      <StructureSection world={world} name="gleann-mor" />
    </group>
  );
}
