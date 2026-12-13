"use client";

/**
 * Wittenoom vegetation, streamed.
 *
 * Renders one section per loaded 300 m chunk. Geometries come from the
 * case's critical shared section (built once, disposed once); each chunk
 * owns only its InstancedMesh matrices, released on unload. Placement,
 * colours and shadow flags are the originals.
 */

import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import type { WorldManager } from "@/lib/framework/WorldManager";
import { useStreamingContent } from "@/components/shared/StreamingSection";
import { sectionId } from "@/lib/framework/WorldRegistry";
import {
  WITTENOOM_WORLD_ID,
  vegetationSectionId,
  type WittenoomSharedData,
  type WittenoomVegetationSectionData,
} from "./WittenoomStreamingSections";
import { vegetationData } from "./WittenoomVegetationData";

function Instances({
  geometry,
  matrices,
  color,
  shadow = false,
}: {
  geometry: THREE.BufferGeometry;
  matrices: THREE.Matrix4[];
  color: string;
  shadow?: boolean;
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
      castShadow={shadow}
      receiveShadow
    >
      <meshStandardMaterial
        color={color}
        roughness={1}
        side={THREE.DoubleSide}
      />
    </instancedMesh>
  );
}

function VegetationChunk({
  world,
  cellId,
}: {
  world: WorldManager;
  cellId: string;
}) {
  const content = useStreamingContent<WittenoomVegetationSectionData>(
    world,
    vegetationSectionId(cellId),
  );
  const shared = useStreamingContent<WittenoomSharedData>(
    world,
    sectionId(WITTENOOM_WORLD_ID, "shared"),
  );
  if (!content || !shared) return null;
  return (
    <group>
      <Instances
        geometry={shared.data.grassGeometry}
        matrices={content.data.grassMatrices}
        color="#948559"
      />
      {content.data.treeMatrices.length > 0 && (
        <>
          <Instances
            geometry={shared.data.treeTrunkGeometry}
            matrices={content.data.treeMatrices}
            color="#b4a68e"
            shadow
          />
          <Instances
            geometry={shared.data.treeLeavesGeometry}
            matrices={content.data.treeMatrices}
            color="#71785a"
            shadow
          />
        </>
      )}
    </group>
  );
}

export default function WittenoomStreamedVegetation({
  world,
}: {
  world: WorldManager;
}) {
  const cellIds = vegetationData().chunks.map(([id]) => id);
  return (
    <group name="Spinifex and sparse eucalypts · streamed spatial instances">
      {cellIds.map((cellId) => (
        <VegetationChunk key={cellId} world={world} cellId={cellId} />
      ))}
    </group>
  );
}
