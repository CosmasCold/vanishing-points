"use client";

import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

/**
 * KeeperHouse: Authoritative Victorian Keeper's Quarters
 *
 * Source: /models/st-elmo-keeper-house-victorian-textured.glb
 * Measured Geometry:
 * - Width  (X): 10,363.2 mm -> 10.363 m (at scale 0.001)
 * - Height (Y):  9,525.0 mm ->  9.525 m (at scale 0.001)
 * - Depth  (Z): 17,653.0 mm -> 17.653 m (at scale 0.001)
 * - Foundation lowest physical point: Y = 0.0000 m
 * - Model origin offset: X = -6.8684 m, Z = +10.2096 m from center
 *
 * Placement:
 * - Scaled by 0.001 to convert millimeters to meters
 * - Positioned at [-6.8684, 0.0, 9.2096]
 * - Resulting world bounds:
 *     X in [-5.18, +5.18] (centered on X = 0)
 *     Y in [0.00, +9.53]  (foundation sits flush on Y = 0 terrain)
 *     Z in [-9.83, +7.83] (front porch at Z = -9.83 facing arrival; back at Z = +7.83)
 *
 * All meshes are tagged with `stElmoAssetKind="house"`, `stElmoCollision=true`,
 * and `stElmoFloor=true` so StElmoCamera resolves wall collisions, stair ascent,
 * and multi-floor elevation tracking.
 */
export default function KeeperHouse() {
  const { scene } = useGLTF("/models/st-elmo-keeper-house-victorian-textured.glb");

  const preparedScene = useMemo(() => {
    const clone = scene.clone(true);

    clone.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.castShadow = true;
        node.receiveShadow = true;

        // Tag meshes for StElmoCamera raycast collision & floor detection
        node.userData.stElmoAssetKind = "house";
        node.userData.stElmoCollision = true;
        node.userData.stElmoFloor = true;

        // Ensure materials are rendered double-sided so interior partition walls
        // and reverse-face ceilings remain solid and visible
        if (Array.isArray(node.material)) {
          node.material.forEach((mat) => {
            mat.side = THREE.DoubleSide;
          });
        } else if (node.material) {
          node.material.side = THREE.DoubleSide;
        }
      }
    });

    return clone;
  }, [scene]);

  return (
    <primitive
      name="st-elmo-keeper-house"
      object={preparedScene}
      position={[-6.8684, 0.0, 9.2096]}
      scale={[0.001, 0.001, 0.001]}
      rotation={[0, 0, 0]}
    />
  );
}

useGLTF.preload("/models/st-elmo-keeper-house-victorian-textured.glb");

