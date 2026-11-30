"use client";

import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";

const IVY_PATH = "/objects/case01/Ivy.glb";
useGLTF.preload(IVY_PATH);

export type IvyPatch = {
  position: [number, number, number];
  rotation?: [number, number, number];
  scale: [number, number, number];
};

/**
 * Keep both meshes in the source asset. The Leaves mesh uses a large
 * geometry-local coordinate range but is scaled by its node transform, so
 * filtering meshes by geometry-local bounds incorrectly removes the foliage.
 * Ivy is visual decoration only and does not participate in gameplay physics.
 */
export default function IvyGrowth({ patches }: { patches: IvyPatch[] }) {
  const { scene } = useGLTF(IVY_PATH);

  const normalized = useMemo(() => {
    // Clone the complete asset. Mesh geometry bounds are in local coordinates;
    // the Leaves mesh is scaled by its node transform and is actual foliage.
    // Do not discard it based on its untransformed geometry dimensions.
    const source = scene.clone(true);
    source.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(source);
    const size = bounds.getSize(new THREE.Vector3());
    const height = Math.max(size.y, 0.001);
    const center = bounds.getCenter(new THREE.Vector3());

    // Use a wrapper transform so both the source's mesh transforms and the
    // centering translation are scaled consistently.
    const root = new THREE.Group();
    root.name = "normalized-ivy-asset";
    root.scale.setScalar(1 / height);
    root.position.set(-center.x / height, -bounds.min.y / height, -center.z / height);
    root.add(source);
    root.updateMatrixWorld(true);

    root.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.castShadow = false;
        node.receiveShadow = true;
        node.userData.stElmoAssetKind = "ivy";
        node.userData.stElmoCollision = false;
        node.userData.stElmoFloor = false;
        node.userData.stElmoColliderFloor = false;
      }
    });

    return root;
  }, [scene]);

  return (
    <group name="st-elmo-ivy-growth" userData={{ stElmoCollision: false }}>
      {patches.map((patch, index) => (
        <primitive
          key={`ivy-${index}`}
          object={normalized.clone(true)}
          position={patch.position}
          rotation={patch.rotation ?? [0, 0, 0]}
          scale={patch.scale}
          dispose={null}
        />
      ))}
    </group>
  );
}
