"use client";

import { useMemo } from "react";
import * as THREE from "three";

/**
 * InvestigationTargets: Case 01 Physical Evidence & Departure Markers
 *
 * Preserves all canonical interactable targets without altering IDs or logic:
 * - `st-elmo-exit`: Field Trailhead Marker (Z = -21)
 * - `vance-recording` [E-02]: Keeper's Study Recording Machine (Inside House, Z = -6.5)
 * - `st-elmo-lamp-mechanism` [E-03]: Lighthouse Lantern Clockwork & Fresnel Drive (Y = 18.8, Z = 10.5)
 * - `case-01-field-observation` [E-04]: Headland Observation Station (Z = 14.5)
 */
export default function InvestigationTargets() {
  const materials = useMemo(() => {
    return {
      brass: new THREE.MeshStandardMaterial({
        color: "#c29b4e",
        metalness: 0.85,
        roughness: 0.28,
      }),
      darkWood: new THREE.MeshStandardMaterial({
        color: "#251c14",
        roughness: 0.88,
        metalness: 0.05,
      }),
      iron: new THREE.MeshStandardMaterial({
        color: "#181b1f",
        metalness: 0.80,
        roughness: 0.45,
      }),
      leatherNotebook: new THREE.MeshStandardMaterial({
        color: "#3a281a",
        roughness: 0.82,
        metalness: 0.08,
      }),
      waxCylinder: new THREE.MeshStandardMaterial({
        color: "#4a3c28",
        roughness: 0.55,
        metalness: 0.15,
      }),
    };
  }, []);

  return (
    <group name="st-elmo-investigation-targets">
      {/* ---------------- 1. TRAILHEAD DEPARTURE MARKER (RETURN TO ARCHIVE) ---------------- */}
      {/* Located at the southern entrance trail (Z = -21.0) */}
      <group
        name="target-st-elmo-exit"
        position={[0, 0, -21.0]}
        userData={{ interactable: "st-elmo-exit" }}
      >
        {/* Weathered timber trailhead marker post */}
        <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.24, 1.5, 0.24]} />
          <primitive object={materials.darkWood} attach="material" />
        </mesh>
        {/* Brass Archival Field Inspection Marker plate */}
        <mesh position={[0, 1.15, 0.13]} castShadow>
          <boxGeometry args={[0.18, 0.26, 0.02]} />
          <primitive object={materials.brass} attach="material" />
        </mesh>
        {/* Cast iron foundation mounting collar */}
        <mesh position={[0, 0.05, 0]} receiveShadow>
          <boxGeometry args={[0.42, 0.1, 0.42]} />
          <primitive object={materials.iron} attach="material" />
        </mesh>
        {/* Extended Raycast Interaction Hitbox */}
        <mesh position={[0, 0.8, 0]}>
          <boxGeometry args={[1.0, 1.8, 1.0]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>

      {/* ---------------- 2. E-02: VANCE RECORDING (KEEPER'S QUARTERS INTERIOR) ---------------- */}
      {/* Inside the Keeper's Quarters parlor/study table at [1.0, 0.65, -6.5] */}
      <group
        name="target-vance-recording"
        position={[1.0, 0.65, -6.5]}
        userData={{ interactable: "vance-recording" }}
      >
        {/* Small period table desk stand */}
        <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.9, 0.72, 0.6]} />
          <primitive object={materials.darkWood} attach="material" />
        </mesh>
        {/* Dictaphone / wax cylinder recorder housing */}
        <mesh position={[0, 0.78, 0]} castShadow>
          <boxGeometry args={[0.38, 0.16, 0.28]} />
          <primitive object={materials.darkWood} attach="material" />
        </mesh>
        {/* Brass acoustic horn */}
        <mesh position={[0.12, 0.95, -0.05]} rotation={[0.4, -0.3, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.03, 0.28, 16]} />
          <primitive object={materials.brass} attach="material" />
        </mesh>
        {/* Wax recording cylinder on spindle */}
        <mesh position={[-0.06, 0.88, 0.02]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 0.14, 16]} />
          <primitive object={materials.waxCylinder} attach="material" />
        </mesh>
        {/* Extended Raycast Hitbox */}
        <mesh position={[0, 0.8, 0]}>
          <boxGeometry args={[1.2, 1.4, 1.0]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>

      {/* ---------------- 3. E-03: ST. ELMO LAMP MECHANISM (LANTERN ROOM) ---------------- */}
      {/* Located in the upper lantern room platform at Y = 18.8, Z = 10.5 */}
      <group
        name="target-st-elmo-lamp-mechanism"
        position={[0, 18.8, 10.5]}
        userData={{ interactable: "st-elmo-lamp-mechanism" }}
      >
        {/* Central cast iron pedestal column */}
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.35, 0.45, 0.9, 16]} />
          <primitive object={materials.iron} attach="material" />
        </mesh>
        {/* Clockwork drive housing */}
        <mesh position={[0, 1.05, 0]} castShadow>
          <boxGeometry args={[0.65, 0.45, 0.65]} />
          <primitive object={materials.brass} attach="material" />
        </mesh>
        {/* Revolving brass gear drum */}
        <mesh position={[0, 1.35, 0]} castShadow>
          <cylinderGeometry args={[0.5, 0.5, 0.18, 24]} />
          <primitive object={materials.brass} attach="material" />
        </mesh>
        {/* Fresnel lens support ring */}
        <mesh position={[0, 1.65, 0]} castShadow>
          <cylinderGeometry args={[0.7, 0.6, 0.4, 24]} />
          <primitive object={materials.brass} attach="material" />
        </mesh>
        {/* Extended Raycast Hitbox for player interaction in lantern room */}
        <mesh position={[0, 1.2, 0]}>
          <boxGeometry args={[2.0, 2.2, 2.0]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>

      {/* ---------------- 4. E-04: FIELD OBSERVATION (COASTAL LOOKOUT) ---------------- */}
      {/* Located at the headland overlook north-east of the lighthouse at [4.5, 0.0, 14.5] */}
      <group
        name="target-case-01-field-observation"
        position={[4.5, 0.0, 14.5]}
        userData={{ interactable: "case-01-field-observation" }}
      >
        {/* Timber survey observation stanchion */}
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.22, 1.1, 0.22]} />
          <primitive object={materials.darkWood} attach="material" />
        </mesh>
        {/* Slanted reading desk / lectern shelf */}
        <mesh position={[0, 1.08, 0]} rotation={[0.25, 0, 0]} castShadow>
          <boxGeometry args={[0.5, 0.05, 0.38]} />
          <primitive object={materials.darkWood} attach="material" />
        </mesh>
        {/* Field investigation notebook */}
        <mesh position={[0, 1.12, 0]} rotation={[0.25, 0, 0]} castShadow>
          <boxGeometry args={[0.3, 0.04, 0.22]} />
          <primitive object={materials.leatherNotebook} attach="material" />
        </mesh>
        {/* Brass inspection plaque */}
        <mesh position={[0, 0.82, 0.12]} castShadow>
          <boxGeometry args={[0.16, 0.2, 0.02]} />
          <primitive object={materials.brass} attach="material" />
        </mesh>
        {/* Extended Raycast Hitbox */}
        <mesh position={[0, 0.9, 0]}>
          <boxGeometry args={[1.2, 1.8, 1.2]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

