"use client";

import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";

const KEEPER_HOUSE_PATH = "/objects/case01/OldHouse.glb";
const KEEPER_HOUSE_POSITION: [number, number, number] = [0, 0, -1];
const TARGET_WIDTH = 13.2;
const FOUNDATION_LIFT = 0.03;

// 36 ft previous position minus 3.5 ft = 32.5 ft total (9.906 m).
const HOUSE_Y_OFFSET = FOUNDATION_LIFT + 9.906;

useGLTF.preload(KEEPER_HOUSE_PATH);

export default function KeeperHouse() {
  const { scene } = useGLTF(KEEPER_HOUSE_PATH);

  const preparedScene = useMemo(() => {
    const clone = scene.clone(true);
    const unwanted: THREE.Object3D[] = [];
    clone.traverse((node) => {
      if (node instanceof THREE.Light || node instanceof THREE.Camera) unwanted.push(node);
    });
    unwanted.forEach((node) => node.parent?.remove(node));

    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    clone.scale.setScalar(1);
    clone.updateWorldMatrix(true, true);

    const sourceBounds = new THREE.Box3().setFromObject(clone, true);
    const sourceSize = sourceBounds.getSize(new THREE.Vector3());
    const sourceCenter = sourceBounds.getCenter(new THREE.Vector3());

    if (sourceSize.x <= 0 || sourceSize.y <= 0 || sourceSize.z <= 0) {
      throw new Error("St. Elmo Keeper's House GLB has invalid geometry bounds.");
    }

    const scale = TARGET_WIDTH / sourceSize.x;
    clone.position.set(-sourceCenter.x, -sourceBounds.min.y, -sourceCenter.z);
    clone.scale.setScalar(scale);
    clone.updateWorldMatrix(true, true);

    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = true;
      node.receiveShadow = true;
      node.userData.stElmoAssetKind = "house";
      node.userData.stElmoCollision = true;

      // Only ground-floor and porch surfaces should act as walkable floors.
      // Meshes that extend into the second story, attic, or roof must NEVER
      // be tagged as floors, preventing the floor solver from snapping the player upward.
      const meshBounds = new THREE.Box3().setFromObject(node);
      const isGroundLevel = meshBounds.min.y <= 2.2 && meshBounds.max.y <= 3.2;
      if (isGroundLevel) {
        node.userData.stElmoFloor = true;
        node.userData.stElmoColliderFloor = true;
      }

      const materials = Array.isArray(node.material) ? node.material : [node.material];
      materials.forEach((material) => {
        if (!material) return;
        material.side = THREE.DoubleSide;
        material.needsUpdate = true;
      });
    });

    return clone;
  }, [scene]);

  return (
    <primitive
      name="st-elmo-keeper-house"
      object={preparedScene}
      position={[KEEPER_HOUSE_POSITION[0], HOUSE_Y_OFFSET, KEEPER_HOUSE_POSITION[2]]}
      rotation={[0, 0, 0]}
    />
  );
}
