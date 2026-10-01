"use client";

import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

/**
 * Lighthouse: Authoritative St. Elmo Lighthouse Tower
 *
 * Source: /models/st-elmo-lighthouse.glb
 * Measured Geometry:
 * - Height: 19.7927 m (Y from -0.0945 to 19.6981 in local mesh)
 * - Shaft radius: ~2.30 m at base, ~1.93 m along shaft
 * - GLB Node translation: [-0.8282, -9.6274, -4.7953]
 * - Lowest physical point in raw GLB: Y = -9.7219 m
 * - Highest physical point in raw GLB: Y = +10.0707 m
 *
 * Placement:
 * - Positioned at [0.8282, 9.7219, 15.2953]
 * - Resulting world bounds:
 *     Lowest physical point: Y = 0.0000 m (meets headland terrain flush)
 *     Highest point (lantern roof): Y = 19.7926 m (true vertical authority)
 *     Shaft center: X = 0.0000 m, Z = 10.5000 m
 *     Matches TOWER.centerX = 0 and TOWER.centerZ = 10.5 in StElmoCamera
 */
export default function Lighthouse() {
  const { scene } = useGLTF("/models/st-elmo-lighthouse.glb");

  const preparedScene = useMemo(() => {
    const clone = scene.clone(true);

    clone.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.castShadow = true;
        node.receiveShadow = true;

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
    <group name="st-elmo-lighthouse-assembly">
      {/* Authoritative 3D Lighthouse Tower Model */}
      <primitive
        name="st-elmo-lighthouse-tower"
        object={preparedScene}
        position={[0.8282, 9.7219, 15.2953]}
        scale={[1, 1, 1]}
        rotation={[0, 0, 0]}
      />

      {/* ---------------- LANTERN ROOM BEACON LIGHTING ---------------- */}
      {/* Located in the upper lantern room at Y = 18.8, Z = 10.5 */}
      <pointLight
        position={[0, 18.8, 10.5]}
        intensity={4.5}
        color="#fff1cc"
        distance={75}
        decay={2}
      />
      {/* Subtle secondary omni-fill for the lantern glazing */}
      <pointLight
        position={[0, 18.2, 10.5]}
        intensity={1.8}
        color="#ffd899"
        distance={12}
        decay={2}
      />
    </group>
  );
}

useGLTF.preload("/models/st-elmo-lighthouse.glb");

