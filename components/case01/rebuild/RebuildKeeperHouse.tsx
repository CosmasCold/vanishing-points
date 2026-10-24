"use client";

import { useMemo, useEffect } from "react";
import * as THREE from "three";
import { useGLTF, useTexture } from "@react-three/drei";

const KEEPER_HOUSE_PATH = "/objects/case01/OldHouse.glb";
const KEEPER_HOUSE_POSITION: [number, number, number] = [0, 9.0216, -1];
const TARGET_WIDTH = 13.2;

useGLTF.preload(KEEPER_HOUSE_PATH);

export default function RebuildKeeperHouse() {
  const { scene } = useGLTF(KEEPER_HOUSE_PATH);
  const windowGrimeTexture = useTexture("/objects/case01/keeper-window-grime.png");

  const preparedScene = useMemo(() => {
    const clone = scene.clone(true);

    const unwanted: THREE.Object3D[] = [];
    clone.traverse((node) => {
      if (node instanceof THREE.Light || node instanceof THREE.Camera) {
        unwanted.push(node);
      }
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
      console.warn("[RebuildKeeperHouse] Invalid geometry bounds.");
    }

    const scale = sourceSize.x > 0 ? TARGET_WIDTH / sourceSize.x : 1;
    clone.position.set(-sourceCenter.x, -sourceBounds.min.y, -sourceCenter.z);
    clone.scale.setScalar(scale);
    clone.updateWorldMatrix(true, true);

    windowGrimeTexture.colorSpace = THREE.SRGBColorSpace;
    windowGrimeTexture.wrapS = THREE.RepeatWrapping;
    windowGrimeTexture.wrapT = THREE.RepeatWrapping;

    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = true;
      node.receiveShadow = true;
      node.userData.stElmoAssetKind = "house";
      node.userData.stElmoCollision = true;

      const materials = Array.isArray(node.material) ? node.material : [node.material];
      const clonedMaterials = materials.map((material) => {
        if (!material) return material;
        const mat = material.clone();
        mat.side = THREE.DoubleSide;
        const materialName = (mat.name || "").toLowerCase();
        const isGlassPane = /glass|glazing|windowpane|window_pane|pane/.test(materialName);
        const isTrim = /trim|frame|window|fascia|gutter|column|support|railing|baluster|white|porch/.test(materialName);

        if (isGlassPane) {
          mat.map = windowGrimeTexture;
          mat.color.set("#222426");
          mat.transparent = false;
          mat.opacity = 1.0;
          mat.roughness = 0.85;
          mat.metalness = 0.05;
        } else {
          const fadeTint = isTrim ? new THREE.Color("#55564f") : new THREE.Color("#757a6e");
          mat.color.lerp(fadeTint, isTrim ? 0.65 : 0.35);
          mat.roughness = Math.min(0.85, Math.max(mat.roughness, 0.65));
          mat.metalness = Math.min(mat.metalness, 0.08);
        }
        mat.needsUpdate = true;
        return mat;
      });

      node.material = Array.isArray(node.material) ? clonedMaterials : clonedMaterials[0];
    });

    return clone;
  }, [scene, windowGrimeTexture]);

  useEffect(() => {
    return () => {
      preparedScene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else if (obj.material) {
            obj.material.dispose();
          }
        }
      });
    };
  }, [preparedScene]);

  return (
    <group
      name="st-elmo-rebuild-keeper-house"
      position={KEEPER_HOUSE_POSITION}
      rotation={[0, 0, 0]}
    >
      <primitive object={preparedScene} />
    </group>
  );
}

