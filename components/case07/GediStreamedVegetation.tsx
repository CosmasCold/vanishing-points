"use client";

/**
 * Gedi vegetation, streamed (case-04 pattern): one section per loaded
 * 300 m cell. Geometries come from the critical shared section; each
 * chunk owns only its InstancedMesh matrices, released on unload.
 */

import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import type { WorldManager } from "@/lib/framework/WorldManager";
import { useStreamingContent } from "@/components/shared/StreamingSection";
import { sectionId } from "@/lib/framework/WorldRegistry";
import {
  GEDI_WORLD_ID,
  vegetationSectionId,
  type GediSharedData,
  type GediVegetationSectionData,
} from "./GediStreamingSections";
import { vegetationData } from "./GediVegetationData";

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
      <meshStandardMaterial color={color} roughness={1} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

function VegetationChunk({ world, cellId }: { world: WorldManager; cellId: string }) {
  const content = useStreamingContent<GediVegetationSectionData>(
    world,
    vegetationSectionId(cellId),
  );
  const shared = useStreamingContent<GediSharedData>(
    world,
    sectionId(GEDI_WORLD_ID, "shared"),
  );
  if (!content || !shared) return null;
  return (
    <group>
      <Instances
        geometry={shared.data.grassGeometry}
        matrices={content.data.grassMatrices}
        color="#7d7a52"
      />
      {content.data.shrubMatrices.length > 0 && (
        <Instances
          geometry={shared.data.shrubGeometry}
          matrices={content.data.shrubMatrices}
          color="#4c5a3a"
          shadow
        />
      )}
      {content.data.treeMatrices.length > 0 && (
        <>
          <Instances
            geometry={shared.data.treeTrunkGeometry}
            matrices={content.data.treeMatrices}
            color="#6e5a44"
            shadow
          />
          <Instances
            geometry={shared.data.treeLeavesGeometry}
            matrices={content.data.treeMatrices}
            color="#46543a"
            shadow
          />
        </>
      )}
    </group>
  );
}

export default function GediStreamedVegetation({ world }: { world: WorldManager }) {
  const cellIds = vegetationData().chunks.map(([id]) => id);
  return (
    <group name="Coastal forest margin · streamed spatial instances">
      {cellIds.map((cellId) => (
        <VegetationChunk key={cellId} world={world} cellId={cellId} />
      ))}
    </group>
  );
}
