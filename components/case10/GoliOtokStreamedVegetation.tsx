"use client";

import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import type { WorldManager } from "@/lib/framework/WorldManager";
import { useStreamingContent } from "@/components/shared/StreamingSection";
import { sectionId } from "@/lib/framework/WorldRegistry";
import {
  GOLI_WORLD_ID,
  vegetationSectionId,
  type GoliSharedData,
  type GoliVegetationSectionData,
} from "./GoliOtokStreamingSections";
import { goliVegetationData } from "./GoliOtokVegetationData";

function Instances({
  geometry,
  matrices,
  color,
}: {
  geometry: THREE.BufferGeometry;
  matrices: THREE.Matrix4[];
  color: string;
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
      receiveShadow
    >
      <meshStandardMaterial color={color} roughness={0.95} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

function VegetationChunk({ world, cellId }: { world: WorldManager; cellId: string }) {
  const content = useStreamingContent<GoliVegetationSectionData>(
    world,
    vegetationSectionId(cellId),
  );
  const shared = useStreamingContent<GoliSharedData>(
    world,
    sectionId(GOLI_WORLD_ID, "shared"),
  );
  if (!content || !shared) return null;
  return (
    <>
      <Instances
        geometry={shared.data.scrubGeo}
        matrices={content.data.scrubMatrices}
        color="#5c624d"
      />
      <Instances
        geometry={shared.data.tuftGeo}
        matrices={content.data.tuftMatrices}
        color="#737159"
      />
    </>
  );
}

const CELL_IDS = goliVegetationData().chunks.map(([id]) => id);

export default function GoliOtokStreamedVegetation({
  world,
}: {
  world: WorldManager;
}) {
  return (
    <group name="goli-streamed-vegetation">
      {CELL_IDS.map((id) => (
        <VegetationChunk key={id} world={world} cellId={id} />
      ))}
    </group>
  );
}
