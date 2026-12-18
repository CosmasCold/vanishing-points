"use client";

import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import type { WorldManager } from "@/lib/framework/WorldManager";
import { useStreamingContent } from "@/components/shared/StreamingSection";
import { sectionId } from "@/lib/framework/WorldRegistry";
import {
  STKILDA_WORLD_ID,
  cleitSectionId,
  type StKildaSharedData,
} from "./StKildaStreamingSections";
import { cleitSectionIds, type CleitSectionData } from "./StKildaCleits";
import { goliFinishTexture } from "./StKildaTerrainGeometry";

function Instances({
  geometry,
  matrices,
  color,
  texture,
}: {
  geometry: THREE.BufferGeometry;
  matrices: THREE.Matrix4[];
  color: string;
  texture: "stone" | "turf";
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    matrices.forEach((v, i) => m.setMatrixAt(i, v));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [matrices]);
  if (matrices.length === 0) return null;
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, matrices.length]} castShadow receiveShadow>
      <meshStandardMaterial
        color={color}
        roughness={0.97}
        envMapIntensity={0.30}
        map={goliFinishTexture(texture) ?? undefined}
      />
    </instancedMesh>
  );
}

function CleitCluster({ world, clusterId }: { world: WorldManager; clusterId: string }) {
  const content = useStreamingContent<CleitSectionData>(world, cleitSectionId(clusterId));
  const shared = useStreamingContent<StKildaSharedData>(
    world,
    sectionId(STKILDA_WORLD_ID, "shared"),
  );
  if (!content || !shared) return null;
  return (
    <>
      <Instances
        geometry={shared.data.cleitBodyGeo}
        matrices={content.data.bodyMatrices}
        color="#8a8474"
        texture="stone"
      />
      <Instances
        geometry={shared.data.cleitRoofGeo}
        matrices={content.data.roofMatrices}
        color="#5f6138"
        texture="turf"
      />
    </>
  );
}

const CLUSTER_IDS = cleitSectionIds();

export default function StKildaStreamedCleits({ world }: { world: WorldManager }) {
  return (
    <group name="stkilda-cleits">
      {CLUSTER_IDS.map((id) => (
        <CleitCluster key={id} world={world} clusterId={id} />
      ))}
    </group>
  );
}
