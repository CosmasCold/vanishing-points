"use client";

import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import type { WorldManager } from "@/lib/framework/WorldManager";
import { useStreamingContent } from "@/components/shared/StreamingSection";
import { sectionId } from "@/lib/framework/WorldRegistry";
import {
  STKILDA_WORLD_ID,
  vegetationSectionId,
  type StKildaSharedData,
  type StKildaVegetationSectionData,
} from "./StKildaStreamingSections";
import { stKildaVegetationData } from "./StKildaVegetationData";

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
    <instancedMesh ref={ref} args={[geometry, undefined, matrices.length]} receiveShadow>
      <meshStandardMaterial color={color} roughness={0.95} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

function VegetationChunk({ world, cellId }: { world: WorldManager; cellId: string }) {
  const content = useStreamingContent<StKildaVegetationSectionData>(
    world,
    vegetationSectionId(cellId),
  );
  const shared = useStreamingContent<StKildaSharedData>(
    world,
    sectionId(STKILDA_WORLD_ID, "shared"),
  );
  if (!content || !shared) return null;
  return (
    <>
      <Instances geometry={shared.data.scrubGeo} matrices={content.data.scrubMatrices} color="#4f5741" />
      <Instances geometry={shared.data.tuftGeo} matrices={content.data.tuftMatrices} color="#676b47" />
    </>
  );
}

const CELL_IDS = stKildaVegetationData().chunks.map(([id]) => id);

export default function StKildaStreamedVegetation({ world }: { world: WorldManager }) {
  return (
    <group name="stkilda-streamed-vegetation">
      {CELL_IDS.map((id) => (
        <VegetationChunk key={id} world={world} cellId={id} />
      ))}
    </group>
  );
}
