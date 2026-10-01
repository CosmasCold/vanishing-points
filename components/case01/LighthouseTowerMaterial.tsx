"use client";

import { useMemo } from "react";
import { useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";

const MATERIAL_SCALE = 2.7;

export default function LighthouseTowerMaterial() {
  const { scene } = useGLTF("/models/st-elmo-lighthouse.glb");

  const textures = useTexture({
    map: "/textures/lighthouse/plaster_brick_01/plaster_brick_01_diff_1k.jpg",
    normalMap:
      "/textures/lighthouse/plaster_brick_01/plaster_brick_01_nor_gl_1k.jpg",
    roughnessMap:
      "/textures/lighthouse/plaster_brick_01/plaster_brick_01_rough_1k.jpg",
  });

  const material = useMemo(() => {
    const map = textures.map.clone();
    const normalMap = textures.normalMap.clone();
    const roughnessMap = textures.roughnessMap.clone();

    map.colorSpace = THREE.SRGBColorSpace;
    normalMap.colorSpace = THREE.NoColorSpace;
    roughnessMap.colorSpace = THREE.NoColorSpace;

    for (const texture of [map, normalMap, roughnessMap]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(1 / MATERIAL_SCALE, 1 / MATERIAL_SCALE);
      texture.needsUpdate = true;
    }

    return new THREE.MeshStandardMaterial({
      map,
      normalMap,
      roughnessMap,
      metalness: 0,
      roughness: 0.82,
    });
  }, [textures]);

  const prepared = useMemo(() => {
    const clone = scene.clone(true);

    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;

      node.castShadow = true;
      node.receiveShadow = true;

      const materials = Array.isArray(node.material)
        ? node.material
        : [node.material];

      node.material = materials.map((currentMaterial) =>
        currentMaterial?.name?.toLowerCase().includes("else")
          ? material
          : currentMaterial,
      );
    });

    return clone;
  }, [scene, material]);

  return (
    <primitive
      name="st-elmo-lighthouse-tower"
      object={prepared}
      position={[13.1564, 0.19, 16.0906]}
      scale={[2, 2, 2]}
      rotation={[0, 0, 0]}
    />
  );
}

useGLTF.preload("/models/st-elmo-lighthouse.glb");