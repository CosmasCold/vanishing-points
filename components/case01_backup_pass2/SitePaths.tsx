"use client";

import { useMemo } from "react";
import * as THREE from "three";

/**
 * SitePaths: Compacted Gravel Approach & Lighthouse Connector Routes
 *
 * Sits at Y = 0.005 - 0.01 immediately on the headland ground surface.
 * Connects:
 * - Trailhead (Z = -21)
 * - Arrival area (Z = -18)
 * - Keeper's House front porch steps (Z = -9.8)
 * - West connector walkway around house to lighthouse apron (Z = 10.5)
 */
export default function SitePaths() {
  const materials = useMemo(() => {
    return {
      gravelPath: new THREE.MeshStandardMaterial({
        color: "#585043", // Crushed weathered coastal stone & packed earth
        roughness: 0.95,
        metalness: 0.04,
      }),
      timberBorder: new THREE.MeshStandardMaterial({
        color: "#282016", // Creosoted / salt-weathered timber sleeper
        roughness: 0.90,
        metalness: 0.08,
      }),
      stoneThreshold: new THREE.MeshStandardMaterial({
        color: "#46423d", // Cut basalt flagstone threshold
        roughness: 0.88,
        metalness: 0.15,
      }),
    };
  }, []);

  return (
    <group name="st-elmo-site-paths">
      {/* ---------------- 1. MAIN APPROACH PATH (SOUTH TO HOUSE) ---------------- */}
      {/* Central gravel path from trailhead (Z = -21) to house apron (Z = -10) */}
      <mesh
        position={[0, 0.008, -15.5]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[2.8, 11.5]} />
        <primitive object={materials.gravelPath} attach="material" />
      </mesh>

      {/* Front Porch Apron & Landing (Z = -10.2 to -9.4) */}
      <mesh
        position={[0, 0.01, -9.8]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[5.8, 2.2]} />
        <primitive object={materials.stoneThreshold} attach="material" />
      </mesh>

      {/* Weathered timber edging along the main approach path */}
      {/* Left (West) timber borders */}
      {[-20.0, -16.5, -13.0].map((pz) => (
        <mesh
          key={`timber-left-${pz}`}
          position={[-1.48, 0.04, pz]}
          receiveShadow
          castShadow
        >
          <boxGeometry args={[0.12, 0.08, 3.2]} />
          <primitive object={materials.timberBorder} attach="material" />
        </mesh>
      ))}
      {/* Right (East) timber borders */}
      {[-20.0, -16.5, -13.0].map((pz) => (
        <mesh
          key={`timber-right-${pz}`}
          position={[1.48, 0.04, pz]}
          receiveShadow
          castShadow
        >
          <boxGeometry args={[0.12, 0.08, 3.2]} />
          <primitive object={materials.timberBorder} attach="material" />
        </mesh>
      ))}

      {/* ---------------- 2. WEST CONNECTOR WALKWAY TO LIGHTHOUSE ---------------- */}
      {/* Branch path leading west around the house */}
      <mesh
        position={[-3.6, 0.007, -9.8]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[2.8, 2.0]} />
        <primitive object={materials.gravelPath} attach="material" />
      </mesh>

      {/* Longitudinal west walkway flanking the keeper's house (X = -4.8, Z = -9 to +8.5) */}
      <mesh
        position={[-4.8, 0.008, -0.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[2.2, 17.5]} />
        <primitive object={materials.gravelPath} attach="material" />
      </mesh>

      {/* Curve inward toward the lighthouse entry area (Z = 8.0 to 10.5) */}
      <mesh
        position={[-2.4, 0.007, 8.8]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[3.8, 2.2]} />
        <primitive object={materials.gravelPath} attach="material" />
      </mesh>

      {/* Lighthouse Apron Ring & Base Pathway around tower (Z = 10.5) */}
      <mesh
        position={[0, 0.01, 10.5]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <ringGeometry args={[2.5, 4.2, 32]} />
        <primitive object={materials.stoneThreshold} attach="material" />
      </mesh>

      {/* Northern Lookout Trail extending past lighthouse to cliff edge */}
      <mesh
        position={[0, 0.008, 14.8]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[2.0, 5.0]} />
        <primitive object={materials.gravelPath} attach="material" />
      </mesh>
    </group>
  );
}

