"use client";

import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import type { WorldManager } from "@/lib/framework/WorldManager";
import { useStreamingContent } from "@/components/shared/StreamingSection";
import { sectionId } from "@/lib/framework/WorldRegistry";
import {
  VILLA_WORLD_ID,
  vegetationSectionId,
  type VillaSharedData,
  type VillaVegetationSectionData,
} from "./VillaEpecuenStreamingSections";
import { villaVegetationData } from "./VillaEpecuenVegetationData";

function Instances({
  geometry,
  matrices,
  color,
  castShadow = false,
}: {
  geometry: THREE.BufferGeometry;
  matrices: THREE.Matrix4[];
  color: string;
  castShadow?: boolean;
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
    <instancedMesh
      ref={ref}
      args={[geometry, undefined, matrices.length]}
      castShadow={castShadow}
      receiveShadow
    >
      <meshStandardMaterial color={color} roughness={0.96} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

function VegetationChunk({ world, cellId }: { world: WorldManager; cellId: string }) {
  const content = useStreamingContent<VillaVegetationSectionData>(
    world,
    vegetationSectionId(cellId),
  );
  const shared = useStreamingContent<VillaSharedData>(
    world,
    sectionId(VILLA_WORLD_ID, "shared"),
  );
  if (!content || !shared) return null;
  return (
    <>
      <Instances
        geometry={shared.data.trunkGeo}
        matrices={content.data.trunkMatrices}
        color="#a99e8a"
        castShadow
      />
      <Instances
        geometry={shared.data.tuftGeo}
        matrices={content.data.tuftMatrices}
        color="#77714f"
      />
      <Instances
        geometry={shared.data.scrubGeo}
        matrices={content.data.scrubMatrices}
        color="#5f5c45"
      />
    </>
  );
}

const CELL_IDS = villaVegetationData().chunks.map((chunk) => chunk.id);

export default function VillaEpecuenStreamedVegetation({
  world,
}: {
  world: WorldManager;
}) {
  return (
    <group name="villa-streamed-vegetation">
      {CELL_IDS.map((id) => (
        <VegetationChunk key={id} world={world} cellId={id} />
      ))}
    </group>
  );
}
