"use client";

import React from "react";
import * as THREE from "three";
import { FalkenruhMaterials } from "./falkenruhMaterials";

export interface FalkenruhUndergroundNetworkProps {
  materials: FalkenruhMaterials;
}

/**
 * Subterranean Service Network (Fernwärmetunnel & Versorgungsgänge)
 * Floor Elevation: Y = -3.5m, Clear Height: 2.8m (Vault Apex Y = -0.7m)
 * 
 * Authentic Institutional German Engineering:
 * - Segmental arched red brick ceiling vaults with concrete wall footings.
 * - Central drainage trough down the center of the walkway.
 * - Massive insulated high-pressure steam distribution mains & condensate return piping.
 * - Cantilevered cast-iron wall brackets and overhead pipe hangers.
 * - Heavy bronze gate valves, expansion loops, and pressure indicators.
 * - Electrical cable trays with vintage porcelain stand-off insulators.
 * - Interconnected vertical connections:
 *   - North terminal connects to Central Powerhouse (Heizkraftwerk) Boiler Hall.
 *   - South-Central connection to Building A (Grand Main Sanatorium) Basement.
 *   - East branch to Building B (Surgical Pavilion).
 *   - West branch to Building C (Hydrotherapy Bathhouse).
 *   - Southeast branch to Building E (Administration Subterranean Vault).
 */
export default function FalkenruhUndergroundNetwork({ materials }: FalkenruhUndergroundNetworkProps) {
  return (
    <group name="falkenruh-underground-network">
      {/* =========================================================================
          1. NORTH-SOUTH CENTRAL HEATING SPINE (X in [-1.6, 1.6], Z in [-85, 22])
         ========================================================================= */}
      {/* Concrete Walkway Floor (Y = -3.5) with Central Drainage Trough */}
      <mesh position={[0, -3.505, -31.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.2, 107.0]} />
        <primitive object={materials.weatheredLimestone} attach="material" />
      </mesh>
      {/* Drainage Gutter Inset */}
      <mesh position={[0, -3.52, -31.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.3, 107.0]} />
        <primitive object={materials.rustedSteel} attach="material" />
      </mesh>

      {/* Vaulted Brick Tunnel Sidewalls & Ceiling (Y = -3.5 to -0.7) */}
      {/* West Tunnel Sidewall */}
      <mesh position={[-1.6, -2.1, -31.5]} castShadow receiveShadow>
        <boxGeometry args={[0.4, 2.8, 107.0]} />
        <primitive object={materials.redAccentBrick} attach="material" />
      </mesh>
      {/* East Tunnel Sidewall */}
      <mesh position={[1.6, -2.1, -31.5]} castShadow receiveShadow>
        <boxGeometry args={[0.4, 2.8, 107.0]} />
        <primitive object={materials.redAccentBrick} attach="material" />
      </mesh>
      {/* Arched Brick Vault Ceiling */}
      <mesh position={[0, -0.7, -31.5]} castShadow>
        <boxGeometry args={[3.6, 0.4, 107.0]} />
        <primitive object={materials.redAccentBrick} attach="material" />
      </mesh>

      {/* High-Pressure Steam Piping & Condensate Returns (Mounted on West Wall) */}
      <group position={[-1.2, -2.2, -31.5]}>
        {/* Main Steam Distribution Pipe (250mm Diameter) */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.14, 107.0, 16]} />
          <primitive object={materials.rustedSteel} attach="material" />
        </mesh>
        {/* Condensate Return Pipe (120mm Diameter) */}
        <mesh position={[0, -0.45, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.08, 107.0, 16]} />
          <primitive object={materials.rustedSteel} attach="material" />
        </mesh>
        {/* Wall Cantilever Pipe Brackets every 6 meters */}
        {Array.from({ length: 18 }).map((_, i) => (
          <group key={`spine-brk-${i}`} position={[-0.2, -0.2, -50 + i * 6]}>
            <mesh castShadow>
              <boxGeometry args={[0.4, 0.08, 0.12]} />
              <primitive object={materials.castIron} attach="material" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Electrical Cable Tray & Wire Conduit (Mounted on East Wall) */}
      <group position={[1.3, -1.8, -31.5]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <boxGeometry args={[0.25, 0.05, 107.0]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
        {/* Caged Incandescent Utility Bulbs every 14 meters */}
        {[-70, -56, -42, -28, -14, 0, 14].map((lz) => (
          <group key={`cage-bulb-${lz}`} position={[-0.2, 0.4, lz]}>
            <mesh>
              <cylinderGeometry args={[0.06, 0.06, 0.15, 8]} />
              <primitive object={materials.vintageBrass} attach="material" />
            </mesh>
            <mesh position={[0, -0.08, 0]}>
              <sphereGeometry args={[0.05, 8, 8]} />
              <primitive object={materials.vintageBrass} attach="material" />
            </mesh>
          </group>
        ))}
      </group>

      {/* =========================================================================
          2. EAST-WEST TUNNEL CROSS-JUNCTION (Z = 24.0, X in [-75, 75])
             Connecting Building C (Bathhouse) <--> Main Spine <--> Building B (Surgical)
         ========================================================================= */}
      {/* East Branch to Surgical Pavilion (X in [1.6, 75.0], Z = 24.0) */}
      <group position={[38.3, 0, 24.0]}>
        <mesh position={[0, -3.505, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[73.4, 3.0]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        {/* Sidewalls */}
        <mesh position={[0, -2.1, -1.5]} castShadow receiveShadow>
          <boxGeometry args={[73.4, 2.8, 0.4]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        <mesh position={[0, -2.1, 1.5]} castShadow receiveShadow>
          <boxGeometry args={[73.4, 2.8, 0.4]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        {/* Ceiling */}
        <mesh position={[0, -0.7, 0]} castShadow>
          <boxGeometry args={[73.4, 0.4, 3.4]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        {/* Steam Pipe running to Surgical Pavilion */}
        <mesh position={[0, -2.2, -1.1]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.12, 0.12, 73.4, 16]} />
          <primitive object={materials.rustedSteel} attach="material" />
        </mesh>
      </group>

      {/* West Branch to Hydrotherapy Bathhouse (X in [-75.0, -1.6], Z = 24.0) */}
      <group position={[-38.3, 0, 24.0]}>
        <mesh position={[0, -3.505, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[73.4, 3.0]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        <mesh position={[0, -2.1, -1.5]} castShadow receiveShadow>
          <boxGeometry args={[73.4, 2.8, 0.4]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        <mesh position={[0, -2.1, 1.5]} castShadow receiveShadow>
          <boxGeometry args={[73.4, 2.8, 0.4]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        <mesh position={[0, -0.7, 0]} castShadow>
          <boxGeometry args={[73.4, 0.4, 3.4]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        {/* Steam Pipe running to Bathhouse */}
        <mesh position={[0, -2.2, -1.1]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.14, 0.14, 73.4, 16]} />
          <primitive object={materials.rustedSteel} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          3. SOUTHEAST BRANCH TO ADMINISTRATION VAULT (Z = -35.0, X in [1.6, 75])
         ========================================================================= */}
      <group position={[38.3, 0, -35.0]}>
        <mesh position={[0, -3.505, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[73.4, 2.8]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        <mesh position={[0, -2.1, -1.4]} castShadow receiveShadow>
          <boxGeometry args={[73.4, 2.8, 0.4]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        <mesh position={[0, -2.1, 1.4]} castShadow receiveShadow>
          <boxGeometry args={[73.4, 2.8, 0.4]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        <mesh position={[0, -0.7, 0]} castShadow>
          <boxGeometry args={[73.4, 0.4, 3.2]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
      </group>

      {/* Bronze Gate Isolation Valves at Central Junction (X = 0, Z = 24.0) */}
      <group position={[0, -2.2, 24.0]}>
        {/* East Valve Handwheel */}
        <mesh position={[1.8, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <ringGeometry args={[0.12, 0.25, 16]} />
          <primitive object={materials.vintageBrass} attach="material" />
        </mesh>
        {/* West Valve Handwheel */}
        <mesh position={[-1.8, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <ringGeometry args={[0.12, 0.25, 16]} />
          <primitive object={materials.vintageBrass} attach="material" />
        </mesh>
        {/* Pressure Dial */}
        <mesh position={[0, 0.6, 0]}>
          <circleGeometry args={[0.14, 16]} />
          <primitive object={materials.medicalEnamel} attach="material" />
        </mesh>
      </group>
    </group>
  );
}
