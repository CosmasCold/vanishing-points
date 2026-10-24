"use client";

import { useMemo, useEffect } from "react";
import * as THREE from "three";
import { useFBX, useTexture } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const LIGHTHOUSE_PATH = "/objects/case01/lighthouse_FBX.fbx";
const BASE_TARGET_HEIGHT = 20.0;
const SCALE_MULTIPLIER = 1.5;
const TARGET_HEIGHT = BASE_TARGET_HEIGHT * SCALE_MULTIPLIER; // 30.0m

const LIGHTHOUSE_POSITION: [number, number, number] = [13.1564, 0, 9.9946];
const LIGHTHOUSE_ROTATION_Y = Math.PI;

export default function RebuildLighthouse() {
  const fbx = useFBX(LIGHTHOUSE_PATH);

  const textures = useTexture({
    baseColor: "/objects/case01/lighthouse_textures/base_basecolor.png",
    baseNormal: "/objects/case01/lighthouse_textures/base_normal.png",
    baseRoughness: "/objects/case01/lighthouse_textures/base_roughness.png",
    topColor: "/objects/case01/lighthouse_textures/top_basecolor.png",
    topNormal: "/objects/case01/lighthouse_textures/top_normal.png",
    topRoughness: "/objects/case01/lighthouse_textures/top_roughness.png",
  });

  const preparedScene = useMemo(() => {
    const clone = fbx.clone(true);

    // Remove stray FBX lights or cameras
    const unwanted: THREE.Object3D[] = [];
    clone.traverse((node) => {
      if (node instanceof THREE.Light || node instanceof THREE.Camera) {
        unwanted.push(node);
      }
    });
    unwanted.forEach((n) => n.parent?.remove(n));

    // Prepare PBR materials
    textures.baseColor.colorSpace = THREE.SRGBColorSpace;
    textures.topColor.colorSpace = THREE.SRGBColorSpace;

    const baseMaterial = new THREE.MeshStandardMaterial({
      name: "lighthouse_base_rebuild",
      map: textures.baseColor,
      normalMap: textures.baseNormal,
      roughnessMap: textures.baseRoughness,
      roughness: 0.72,
      metalness: 0.04,
      side: THREE.FrontSide,
    });

    const topMaterial = new THREE.MeshStandardMaterial({
      name: "lighthouse_top_rebuild",
      map: textures.topColor,
      normalMap: textures.topNormal,
      roughnessMap: textures.topRoughness,
      roughness: 0.55,
      metalness: 0.22,
      side: THREE.FrontSide,
    });

    // Tag and replace materials across nodes
    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const sourceMaterials = Array.isArray(node.material) ? node.material : [node.material];
      const replacementMaterials = sourceMaterials.map((mat, index) => {
        const name = (mat?.name || "").toLowerCase();
        if (name.includes("top")) return topMaterial;
        if (name.includes("base")) return baseMaterial;
        return index === 1 ? topMaterial : baseMaterial;
      });
      node.material = replacementMaterials.length === 1 ? replacementMaterials[0] : replacementMaterials;
    });

    // Normalize height to 30.0 meters
    clone.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    bounds.getSize(size);
    const sourceHeight = size.y > 0 ? size.y : 1;
    const normalizedScale = TARGET_HEIGHT / sourceHeight;
    clone.scale.setScalar(normalizedScale);
    clone.updateMatrixWorld(true);

    const scaledBounds = new THREE.Box3().setFromObject(clone);
    const scaledCenter = new THREE.Vector3();
    scaledBounds.getCenter(scaledCenter);
    clone.position.x = -scaledCenter.x;
    clone.position.y = -scaledBounds.min.y;
    clone.position.z = -scaledCenter.z;
    clone.updateMatrixWorld(true);

    // Consolidate hundreds of sub-meshes into 2 single meshes for base & top
    const baseGeos: THREE.BufferGeometry[] = [];
    const topGeos: THREE.BufferGeometry[] = [];

    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || !node.geometry) return;
      const geom = node.geometry.clone();
      geom.applyMatrix4(node.matrixWorld);

      const mat = Array.isArray(node.material) ? node.material[0] : node.material;
      if (mat === topMaterial) {
        topGeos.push(geom);
      } else {
        baseGeos.push(geom);
      }
    });

    const consolidatedGroup = new THREE.Group();
    consolidatedGroup.name = "st-elmo-lighthouse-consolidated-rebuild";

    if (baseGeos.length > 0) {
      const mergedBase = mergeGeometries(baseGeos, false);
      baseGeos.forEach((g) => g.dispose());
      if (mergedBase) {
        const baseMesh = new THREE.Mesh(mergedBase, baseMaterial);
        baseMesh.name = "lighthouse-base-merged";
        baseMesh.castShadow = true;
        baseMesh.receiveShadow = true;
        baseMesh.userData.stElmoAssetKind = "lighthouse";
        consolidatedGroup.add(baseMesh);
      }
    }

    if (topGeos.length > 0) {
      const mergedTop = mergeGeometries(topGeos, false);
      topGeos.forEach((g) => g.dispose());
      if (mergedTop) {
        const topMesh = new THREE.Mesh(mergedTop, topMaterial);
        topMesh.name = "lighthouse-top-merged";
        topMesh.castShadow = true;
        topMesh.receiveShadow = true;
        topMesh.userData.stElmoAssetKind = "lighthouse";
        consolidatedGroup.add(topMesh);
      }
    }

    return consolidatedGroup;
  }, [fbx, textures]);

  useEffect(() => {
    return () => {
      preparedScene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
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
      name="st-elmo-rebuild-lighthouse"
      position={LIGHTHOUSE_POSITION}
      rotation={[0, LIGHTHOUSE_ROTATION_Y, 0]}
    >
      <primitive object={preparedScene} />
    </group>
  );
}

