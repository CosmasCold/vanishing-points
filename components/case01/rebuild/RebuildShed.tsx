"use client";

import { useMemo, useEffect } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { stElmoTerrainHeight } from "../StElmoTerrainMath";

const SHED_PATH = "/objects/case01/worn_shed_pbr_game-ready.glb";
const SHED_COORDINATES = { x: 30, z: -31 };

useGLTF.preload(SHED_PATH);

export default function RebuildShed() {
  const { scene } = useGLTF(SHED_PATH);
  const terrainY = stElmoTerrainHeight(SHED_COORDINATES.x, SHED_COORDINATES.z);

  const preparedScene = useMemo(() => {
    const root = scene.clone(true);
    const ownedMaterials = new Set<THREE.Material>();

    root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(root);
    const center = new THREE.Vector3();
    bounds.getCenter(center);

    const normalizationScale = 0.015;
    root.position.set(
      -center.x * normalizationScale,
      -bounds.min.y * normalizationScale,
      -center.z * normalizationScale,
    );
    root.scale.setScalar(normalizationScale);

    // Remove interior objects
    const interiorShedNodes: THREE.Object3D[] = [];
    root.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        if (materials.some((m) => m && (m.name.includes("Interior") || child.name.includes("Interior")))) {
          interiorShedNodes.push(child);
        }
      }
    });
    interiorShedNodes.forEach((node) => node.parent?.remove(node));

    // Gather normal map if available
    let sharedShedNormal: THREE.Texture | null = null;
    root.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((m) => {
          if (m && !m.name.includes("Glass") && m.normalMap && !sharedShedNormal) {
            sharedShedNormal = m.normalMap;
          }
        });
      }
    });

    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      child.receiveShadow = true;
      child.userData.stElmoAssetKind = "shed";

      const sourceMaterials = Array.isArray(child.material) ? child.material : [child.material];
      const clonedMaterials = sourceMaterials.map((sourceMaterial: THREE.Material) => {
        const material = sourceMaterial.clone();
        ownedMaterials.add(material);
        material.side = THREE.FrontSide;

        if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial) {
          const isGlass = material.name.includes("Glass") || child.name.includes("Glass");
          if (isGlass) {
            material.normalMap = null;
            material.roughness = 0.2;
            material.metalness = 0.1;
          } else {
            if (sharedShedNormal) material.normalMap = sharedShedNormal;
            material.roughness = 0.82;
            material.metalness = 0.10;
          }
        }
        material.needsUpdate = true;
        return material;
      });

      child.material = Array.isArray(child.material) ? clonedMaterials : clonedMaterials[0];
    });

    return { root, ownedMaterials };
  }, [scene]);

  useEffect(() => {
    return () => {
      preparedScene.ownedMaterials.forEach((m) => m.dispose());
      preparedScene.ownedMaterials.clear();
    };
  }, [preparedScene]);

  return (
    <group
      name="st-elmo-rebuild-maintenance-shed"
      position={[
        SHED_COORDINATES.x,
        terrainY - 0.3048,
        SHED_COORDINATES.z,
      ]}
      rotation={[0, 0, 0]}
    >
      <primitive object={preparedScene.root} />
    </group>
  );
}

