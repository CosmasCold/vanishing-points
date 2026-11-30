"use client";

import React from "react";
import * as THREE from "three";
import { FalkenruhMaterials } from "./falkenruhMaterials";

export interface FalkenruhBathhouseProps {
  materials: FalkenruhMaterials;
}

/**
 * Building C: Hydrotherapy & Bathhouse (Badehaus & Hydrotherapie)
 * Coordinates: X in [-130, -70], Z in [5, 45]
 * Center: X = -100.0, Z = 25.0
 * 
 * Inspired by Beelitz-Heilstätten historic thermal bathhouse:
 * - Monumental vaulted central bath hall lined with turquoise Art-Nouveau glazed tiles.
 * - Sunken central hydrotherapy plunge pool (Y = -0.4m) with submerged tiled steps.
 * - Perimeter treatment cubicles with freestanding enameled clawfoot baths and Scottish shower apparatus.
 * - High-pressure steam and hot water manifold banks with brass gate valves and pressure gauges.
 * - Arched thermal clerestory windows letting in diffuse daylight.
 * - High hipped clay tile roof with verdigris copper ventilation dormers.
 */
export default function FalkenruhBathhouse({ materials }: FalkenruhBathhouseProps) {
  return (
    <group name="falkenruh-bathhouse" position={[-100.0, 0, 25.0]}>
      {/* =========================================================================
          1. PLINTH & EXTERIOR WALLS (Yellow Brandenburg Brick with Red Brick Arches)
         ========================================================================= */}
      {/* Plinth Base (Y = 0.0 to 1.2) */}
      <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[60.0, 1.2, 40.0]} />
        <primitive object={materials.redAccentBrick} attach="material" />
      </mesh>

      {/* Exterior Walls (Y = 1.2 to 10.0) */}
      {/* North Wall */}
      <mesh position={[0, 5.6, -19.6]} castShadow receiveShadow>
        <boxGeometry args={[59.0, 8.8, 0.8]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>
      {/* South Wall with Entrance Archway */}
      <mesh position={[-16.0, 5.6, 19.6]} castShadow receiveShadow>
        <boxGeometry args={[26.0, 8.8, 0.8]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>
      <mesh position={[16.0, 5.6, 19.6]} castShadow receiveShadow>
        <boxGeometry args={[26.0, 8.8, 0.8]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>
      <mesh position={[0, 8.2, 19.6]} castShadow receiveShadow>
        <boxGeometry args={[6.0, 3.6, 0.8]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>
      {/* West & East Walls */}
      <mesh position={[-29.6, 5.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.8, 8.8, 39.0]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>
      <mesh position={[29.6, 5.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.8, 8.8, 39.0]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>

      {/* Entrance Portal Arched Header (Z = 20.0) */}
      <group position={[0, 1.2, 20.1]}>
        <mesh position={[-2.4, 1.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.6, 3.6, 0.5]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        <mesh position={[2.4, 1.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.6, 3.6, 0.5]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        <mesh position={[0, 3.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.6, 0.5, 0.6]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        {/* Plaque: "BADEHAUS" */}
        <mesh position={[0, 4.3, 0.05]}>
          <boxGeometry args={[3.2, 0.45, 0.1]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          2. CENTRAL HYDROTHERAPY HALL & SUNKEN PLUNGE POOL
         ========================================================================= */}
      {/* Surrounding Pool Deck Floor (Y = 1.21) */}
      <mesh position={[0, 1.205, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[32.0, 26.0]} />
        <primitive object={materials.hydrotherapyTealTile} attach="material" />
      </mesh>

      {/* Sunken Immersion Basin (X in [-5.0, 5.0], Z in [-5.0, 5.0], Y drops from 1.2 down to -0.4) */}
      <group position={[0, 0, 0]}>
        {/* Pool Bottom Basin (Y = -0.4) */}
        <mesh position={[0, -0.4, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[9.6, 9.6]} />
          <primitive object={materials.hydrotherapyTealTile} attach="material" />
        </mesh>
        {/* Basin Submerged Water Volume (Translucent Aquatic Surface at Y = 0.8) */}
        <mesh position={[0, 0.8, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[9.5, 9.5]} />
          <primitive object={materials.clinicalGlass} attach="material" />
        </mesh>
        {/* Basin Interior Tiled Walls */}
        <mesh position={[0, 0.4, -4.85]}>
          <boxGeometry args={[9.8, 1.6, 0.2]} />
          <primitive object={materials.hydrotherapyTealTile} attach="material" />
        </mesh>
        <mesh position={[0, 0.4, 4.85]}>
          <boxGeometry args={[9.8, 1.6, 0.2]} />
          <primitive object={materials.hydrotherapyTealTile} attach="material" />
        </mesh>
        <mesh position={[-4.85, 0.4, 0]}>
          <boxGeometry args={[0.2, 1.6, 9.8]} />
          <primitive object={materials.hydrotherapyTealTile} attach="material" />
        </mesh>
        <mesh position={[4.85, 0.4, 0]}>
          <boxGeometry args={[0.2, 1.6, 9.8]} />
          <primitive object={materials.hydrotherapyTealTile} attach="material" />
        </mesh>

        {/* Tiled Pool Steps (South End, Z in [3.0, 4.8]) */}
        {[0, 1, 2, 3].map((stepIdx) => {
          const t = stepIdx / 3;
          const sy = 1.2 - t * 1.5;
          const sz = 3.2 + t * 1.5;
          return (
            <mesh key={`pool-step-${stepIdx}`} position={[0, sy, sz]} receiveShadow>
              <boxGeometry args={[4.2, 0.2, 0.5]} />
              <primitive object={materials.hydrotherapyTealTile} attach="material" />
            </mesh>
          );
        })}

        {/* Handrail: Brass Rail flanking the steps */}
        <mesh position={[-2.2, 1.2, 4.0]} rotation={[-0.4, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 2.2]} />
          <primitive object={materials.vintageBrass} attach="material" />
        </mesh>
        <mesh position={[2.2, 1.2, 4.0]} rotation={[-0.4, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 2.2]} />
          <primitive object={materials.vintageBrass} attach="material" />
        </mesh>

        {/* Decorative Cast Bronze Water Gargoyle / Spout at North Edge */}
        <mesh position={[0, 1.5, -4.75]}>
          <boxGeometry args={[0.4, 0.3, 0.35]} />
          <primitive object={materials.vintageBrass} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          3. PERIMETER TREATMENT CUBICLES & CLAWFOOT TUBS
         ========================================================================= */}
      {/* West Wing Treatment Cubicles (X in [-24, -16], Z in [-8, 8]) */}
      {[-6.0, 0, 6.0].map((cz) => (
        <group key={`cubicle-w-${cz}`} position={[-20.0, 1.2, cz]}>
          {/* Tiled Partition Wall */}
          <mesh position={[0, 1.2, 2.8]}>
            <boxGeometry args={[7.5, 2.4, 0.15]} />
            <primitive object={materials.hydrotherapyTealTile} attach="material" />
          </mesh>
          {/* Freestanding Cast-Iron Enameled Clawfoot Bathtub */}
          <group position={[0, 0, 0]}>
            <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.9, 0.65, 1.8]} />
              <primitive object={materials.medicalEnamel} attach="material" />
            </mesh>
            {/* Brass Hot & Cold Mixer Taps and Overhead Douche Tube */}
            <mesh position={[0, 0.85, -0.85]}>
              <cylinderGeometry args={[0.015, 0.015, 0.4]} />
              <primitive object={materials.vintageBrass} attach="material" />
            </mesh>
            <mesh position={[0, 1.4, -0.85]}>
              <cylinderGeometry args={[0.015, 0.015, 1.1]} />
              <primitive object={materials.vintageBrass} attach="material" />
            </mesh>
            {/* Douche Rose / Shower Head */}
            <mesh position={[0, 1.95, -0.7]} rotation={[0.4, 0, 0]}>
              <cylinderGeometry args={[0.12, 0.04, 0.1, 16]} />
              <primitive object={materials.vintageBrass} attach="material" />
            </mesh>
          </group>
        </group>
      ))}

      {/* =========================================================================
          4. WATER HEATING MANIFOLDS, VALVES & STEAM PIPES
         ========================================================================= */}
      {/* High-Pressure Thermal Manifold Bank (East Wall, X = 18.0, Z = 0) */}
      <group position={[18.0, 1.2, 0]}>
        {/* Heavy Steam Distribution Pipe */}
        <mesh position={[0, 2.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.15, 0.15, 16.0, 16]} />
          <primitive object={materials.rustedSteel} attach="material" />
        </mesh>
        {/* Hot Water Return Pipe */}
        <mesh position={[0, 1.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 16.0, 16]} />
          <primitive object={materials.rustedSteel} attach="material" />
        </mesh>
        {/* Brass Handwheel Gate Valves */}
        {[-4.0, -1.0, 2.0, 5.0].map((vz) => (
          <group key={`valve-${vz}`} position={[-0.2, 2.2, vz]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <ringGeometry args={[0.1, 0.22, 12]} />
              <primitive object={materials.vintageBrass} attach="material" />
            </mesh>
            {/* Pressure Bourdon Gauge */}
            <mesh position={[0, 0.35, 0]}>
              <circleGeometry args={[0.14, 16]} />
              <primitive object={materials.medicalEnamel} attach="material" />
            </mesh>
          </group>
        ))}
      </group>

      {/* =========================================================================
          5. BARREL VAULTED ROOF & COPPER VENTILATION HOODS
         ========================================================================= */}
      {/* High Central Hall Vault Ribs (Y = 8.5) */}
      <group position={[0, 8.5, 0]}>
        {[-8, -2, 4, 10].map((rz) => (
          <mesh key={`vault-rib-${rz}`} position={[0, 0, rz]}>
            <boxGeometry args={[32.0, 0.4, 0.5]} />
            <primitive object={materials.redAccentBrick} attach="material" />
          </mesh>
        ))}
        {/* High Ceiling Plaster Barrel Webbing */}
        <mesh position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[32.0, 26.0]} />
          <primitive object={materials.agedPlaster} attach="material" />
        </mesh>
      </group>

      {/* Main Hipped Roof Structure */}
      <mesh position={[0, 10.8, 0]} castShadow receiveShadow>
        <coneGeometry args={[34.0, 4.2, 4]} />
        <primitive object={materials.clayRoofTile} attach="material" />
      </mesh>
      {/* Copper Steam Vent Cupolas on Ridge */}
      {[-8.0, 8.0].map((vx) => (
        <group key={`cupola-${vx}`} position={[vx, 13.0, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.8, 1.1, 1.8, 8]} />
            <primitive object={materials.verdigrisCopper} attach="material" />
          </mesh>
          <mesh position={[0, 1.2, 0]} castShadow>
            <coneGeometry args={[0.9, 0.8, 8]} />
            <primitive object={materials.verdigrisCopper} attach="material" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
