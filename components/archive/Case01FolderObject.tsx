"use client";

import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";

type Case01FolderObjectProps = {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  interactable?: boolean;
};

export default function Case01FolderObject({
  position = [-0.37, 1.045, -0.08],
  rotation = [0, 0.02, -0.015],
  scale = 1,
  interactable = true,
}: Case01FolderObjectProps) {
  const { scene } = useGLTF("/assets/archive/case-01-field-folder.glb");
  const object = useMemo(() => {
    const clone = scene.clone(true);
    clone.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(clone, true);
    const size = bounds.getSize(new THREE.Vector3());
    const targetWidth = 0.58;
    const s = size.x > 0.0001 ? targetWidth / size.x : 1;
    clone.scale.setScalar(s);
    clone.updateMatrixWorld(true);
    const fitted = new THREE.Box3().setFromObject(clone, true);
    const center = fitted.getCenter(new THREE.Vector3());
    clone.position.set(-center.x, -fitted.min.y, -center.z);
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.raycast = () => {};
        if (child.material instanceof THREE.MeshStandardMaterial) {
          child.material = child.material.clone();
          child.material.roughness = Math.max(child.material.roughness, 0.58);
          child.material.metalness = Math.min(child.material.metalness, 0.06);
        }
      }
    });
    return clone;
  }, [scene]);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      userData={interactable ? { interactable: "case-01-folder" } : undefined}
      name="case-01-field-folder"
    >
      <primitive object={object} />
      <mesh position={[0, 0.055, 0]}>
        <boxGeometry args={[0.58, 0.11, 0.42]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  );
}

useGLTF.preload("/assets/archive/case-01-field-folder.glb");
