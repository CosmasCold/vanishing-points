"use client";

/**
 * Gedi vegetation, legacy all-at-once path (?noStream fallback): every
 * chunk instanced directly from the shared vegetation data.
 */

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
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

export default function GediVegetation() {
  const data = useMemo(() => vegetationData(), []);
  return (
    <group name="Coastal forest margin · legacy spatial instances">
      {data.chunks.map(([cellId, chunk]) => (
        <group key={cellId}>
          <Instances geometry={data.grass} matrices={chunk.grass} color="#7d7a52" />
          {chunk.shrubs.length > 0 && (
            <Instances geometry={data.shrub} matrices={chunk.shrubs} color="#4c5a3a" shadow />
          )}
          {chunk.trees.length > 0 && (
            <>
              <Instances geometry={data.tree.trunk} matrices={chunk.trees} color="#6e5a44" shadow />
              <Instances geometry={data.tree.leaves} matrices={chunk.trees} color="#46543a" shadow />
            </>
          )}
        </group>
      ))}
    </group>
  );
}
