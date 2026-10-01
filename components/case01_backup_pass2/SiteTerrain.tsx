"use client";

import { useMemo } from "react";
import * as THREE from "three";

/**
 * SiteTerrain: Oregon Coast Headland Topography & Pacific Ocean
 *
 * Represents the coastal bluff at St. Elmo near Yachats, Oregon.
 * Walkable terrain sits at Y = 0 to align with StElmoCamera floor collision.
 * North, West, and East edges drop off into rugged basalt sea-cliffs descending
 * to the Pacific ocean plane at Y = -12.
 */
export default function SiteTerrain() {
  const materials = useMemo(() => {
    return {
      coastalTurf: new THREE.MeshStandardMaterial({
        color: "#3a4434", // Damp Pacific Northwest headland bentgrass
        roughness: 0.94,
        metalness: 0.05,
      }),
      bluffSoil: new THREE.MeshStandardMaterial({
        color: "#322d25", // Peaty coastal topsoil
        roughness: 0.96,
        metalness: 0.02,
      }),
      basaltRock: new THREE.MeshStandardMaterial({
        color: "#232629", // Weathered dark Oregon basalt
        roughness: 0.90,
        metalness: 0.12,
      }),
      oceanWater: new THREE.MeshStandardMaterial({
        color: "#16242e", // Deep, cold North Pacific waters
        roughness: 0.22,
        metalness: 0.85,
      }),
    };
  }, []);

  return (
    <group name="st-elmo-site-terrain">
      {/* ---------------- 1. MAIN WALKABLE HEADLAND PLATEAU (Y = 0) ---------------- */}
      {/* Central walkable grounds around house, paths, and lighthouse */}
      <mesh
        position={[0, -0.02, -8]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[56, 60]} />
        <primitive object={materials.coastalTurf} attach="material" />
      </mesh>

      {/* South arrival grounds buffer (stretches past trailhead to -38) */}
      <mesh
        position={[0, -0.025, -28]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[56, 22]} />
        <primitive object={materials.coastalTurf} attach="material" />
      </mesh>

      {/* Headland seaward extension around the lighthouse base (Z = 12 to 22) */}
      <mesh
        position={[0, -0.02, 16]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[44, 16]} />
        <primitive object={materials.coastalTurf} attach="material" />
      </mesh>

      {/* ---------------- 2. COASTAL BLUFFS & SEA CLIFFS (NORTH EDGE) ---------------- */}
      {/* Rugged stepped basalt cliffs dropping down to the Pacific */}
      {/* Upper bluff shoulder (Y = -1.2 to -4.0) */}
      <mesh position={[0, -2.2, 23.5]} rotation={[-0.2, 0, 0]} receiveShadow>
        <boxGeometry args={[46, 4.2, 7.0]} />
        <primitive object={materials.basaltRock} attach="material" />
      </mesh>
      {/* Lower bluff cliff face (Y = -4.5 to -11.5) */}
      <mesh position={[0, -7.5, 27.5]} rotation={[-0.35, 0, 0]} receiveShadow>
        <boxGeometry args={[54, 8.5, 8.5]} />
        <primitive object={materials.basaltRock} attach="material" />
      </mesh>

      {/* Natural headland rock outcroppings flanking the northern viewpoint */}
      <mesh position={[-16, -1.8, 19]} rotation={[0.15, 0.35, -0.1]} receiveShadow castShadow>
        <boxGeometry args={[11, 4.5, 8]} />
        <primitive object={materials.basaltRock} attach="material" />
      </mesh>
      <mesh position={[16, -1.5, 18.5]} rotation={[-0.1, -0.4, 0.15]} receiveShadow castShadow>
        <boxGeometry args={[12, 4.8, 8.5]} />
        <primitive object={materials.basaltRock} attach="material" />
      </mesh>

      {/* ---------------- 3. FLANKING WEST & EAST COASTAL CLIFF SHELVES ---------------- */}
      {/* West Sea Bluff (X = -25 to -36) */}
      <mesh position={[-27, -4.5, -6]} rotation={[0, 0, 0.25]} receiveShadow>
        <boxGeometry args={[10, 10, 68]} />
        <primitive object={materials.basaltRock} attach="material" />
      </mesh>
      <mesh position={[-22.5, 0.35, -4]} rotation={[0.05, 0.15, -0.05]} receiveShadow castShadow>
        <boxGeometry args={[4.5, 1.2, 38]} />
        <primitive object={materials.bluffSoil} attach="material" />
      </mesh>

      {/* East Sea Bluff (X = 25 to 36) */}
      <mesh position={[27, -4.5, -6]} rotation={[0, 0, -0.25]} receiveShadow>
        <boxGeometry args={[10, 10, 68]} />
        <primitive object={materials.basaltRock} attach="material" />
      </mesh>
      <mesh position={[22.5, 0.35, -4]} rotation={[-0.05, -0.15, 0.05]} receiveShadow castShadow>
        <boxGeometry args={[4.5, 1.2, 38]} />
        <primitive object={materials.bluffSoil} attach="material" />
      </mesh>

      {/* ---------------- 4. EXPANSIVE PACIFIC OCEAN ---------------- */}
      {/* Distant ocean surface extending to the horizon */}
      <mesh position={[0, -12.0, 90]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[450, 400]} />
        <primitive object={materials.oceanWater} attach="material" />
      </mesh>
    </group>
  );
}

