"use client";

import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { batchStaticArchiveMeshes } from "./ArchiveMaterialBatch";
import { getCachedGltfBounds } from "./ArchiveRoomShared";

export interface InstancedGltfPlacement {
  position: readonly [number, number, number];
  height: number;
  rotationY?: number;
}

/** Genuine GPU instancing (`THREE.InstancedMesh`) for repeated static GLTF props. */
export function InstancedGltfBatch({
  path,
  placements,
  castShadow = false,
  name,
}: {
  path: string;
  placements: readonly InstancedGltfPlacement[];
  castShadow?: boolean;
  name?: string;
}) {
  const { scene } = useGLTF(path);
  const group = useMemo(() => {
    const out = new THREE.Group();
    if (name) out.name = name;
    if (placements.length === 0) return out;
    scene.updateMatrixWorld(true);
    const { sizeY, centerX, minY, centerZ } = getCachedGltfBounds(scene);
    const meshes: THREE.Mesh[] = [];
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry) meshes.push(obj);
    });
    const pos = new THREE.Vector3();
    const rot = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const euler = new THREE.Euler();
    const norm = new THREE.Matrix4();
    const mat = new THREE.Matrix4();
    for (const source of meshes) {
      const inst = new THREE.InstancedMesh(source.geometry, source.material, placements.length);
      inst.name = `${name ?? "instanced"}:${source.name || "part"}`;
      inst.castShadow = castShadow;
      inst.receiveShadow = true;
      inst.frustumCulled = true;
      for (let i = 0; i < placements.length; i++) {
        const p = placements[i];
        const s = p.height / Math.max(sizeY, 0.001);
        pos.set(p.position[0], p.position[1], p.position[2]);
        rot.setFromEuler(euler.set(0, p.rotationY ?? 0, 0));
        scl.setScalar(s);
        norm.makeTranslation(-centerX, -minY, -centerZ);
        mat.compose(pos, rot, scl).multiply(norm).multiply(source.matrixWorld);
        inst.setMatrixAt(i, mat);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingBox();
      inst.computeBoundingSphere();
      inst.updateMatrix();
      inst.matrixAutoUpdate = false;
      out.add(inst);
    }
    out.updateMatrix();
    out.matrixAutoUpdate = false;
    return out;
  }, [castShadow, name, placements, scene]);

  return <primitive object={group} />;
}

/** Runs `batchStaticArchiveMeshes` inside a `<Suspense>` boundary after all GLTF children resolve. */
export function ArchiveDeferredBatch({
  targetRef,
  name,
}: {
  targetRef: React.RefObject<THREE.Group | null>;
  name: string;
}) {
  useLayoutEffect(() => {
    if (targetRef.current) {
      batchStaticArchiveMeshes(targetRef.current, name);
    }
  }, [name, targetRef]);
  return null;
}
