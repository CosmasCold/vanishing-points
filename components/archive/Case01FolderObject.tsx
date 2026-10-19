"use client";

import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { applyArchivalPaperShader } from "./shaders/archiveMaterialEnhancer";

type Case01FolderObjectProps = {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  interactable?: boolean;
};

export default function Case01FolderObject({
  position = [-0.37, 1.045, -0.08],
  rotation = [0, 0.02, -0.015],
  scale = 0.5,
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
          const isPaper = child.name.includes("Page") || child.name.includes("Paper");
          if (isPaper) {
            child.material.roughness = 0.95;
            child.material.metalness = 0.0;
            child.material.emissive.set(0x000000);
            child.material.emissiveIntensity = 0;
            applyArchivalPaperShader(child.material);
          } else {
            // Aged manila / pressed cardstock cover
            child.material.roughness = 0.82;
            child.material.metalness = 0.0;
            child.material.emissive.set(0x000000);
            child.material.emissiveIntensity = 0;
            applyArchivalPaperShader(child.material);
          }
        }
      }
    });
    return clone;
  }, [scene]);

  useEffect(() => {
    return () => {
      const ownedMaterials = new Set<THREE.Material>();
      object.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const materials = Array.isArray(child.material)
          ? child.material
          : [child.material];
        materials.forEach((material) => {
          if (material instanceof THREE.MeshStandardMaterial) {
            ownedMaterials.add(material);
          }
        });
      });
      ownedMaterials.forEach((material) => material.dispose());
    };
  }, [object]);

  return (
    <group
      position={position}
      rotation={rotation}
      scale={scale}
      userData={interactable ? { interactable: "case-01-folder" } : undefined}
      name="case-01-field-folder"
    >
      <primitive object={object} dispose={null} />
      {/* Tactile contact occlusion shadow beneath dossier spine & table contact */}
      <mesh position={[-0.24, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.07, 0.40]} />
        <meshBasicMaterial
          transparent
          opacity={0.42}
          depthWrite={false}
          color="#050403"
        />
      </mesh>
      <mesh position={[0.02, 0.0006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.52, 0.38]} />
        <meshBasicMaterial
          transparent
          opacity={0.18}
          depthWrite={false}
          color="#080705"
        />
      </mesh>
      <mesh position={[0, 0.055, 0]}>
        <boxGeometry args={[0.58, 0.11, 0.42]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  );
}

useGLTF.preload("/assets/archive/case-01-field-folder.glb");

