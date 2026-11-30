"use client";

import React from "react";
import * as THREE from "three";
import { FalkenruhMaterials } from "./falkenruhMaterials";

export interface FalkenruhIndustrialFacilitiesProps {
  materials: FalkenruhMaterials;
}

/**
 * Falkenruh Industrial & Support Facilities:
 * 
 * 1. Building H: Central Powerhouse & Boiler Building (Heizkraftwerk)
 *    - Coordinates: X in [-40, 40], Z in [-115, -75]
 *    - Monumental 38m octagonal red brick industrial smokestack (Schornstein).
 *    - Massive horizontal cylindrical steam boilers, steam turbines, pressure distribution manifolds, coal bunkers.
 * 2. Building D: Patient Pavilion (Frauen-Lungenheilstätte)
 *    - Coordinates: X in [-120, -60], Z in [-55, -15]
 *    - Distinctive decorative stepped brick gables, sun verandas, multi-floor wards.
 * 3. Building F: Institutional Kitchen (Großküche & Speisesaal)
 *    - Coordinates: X in [-50, 10], Z in [-60, -25]
 * 4. Building G: Laundry & Disinfection Facility (Wäscherei & Desinfektion)
 *    - Coordinates: X in [15, 55], Z in [-60, -25]
 */
export default function FalkenruhIndustrialFacilities({ materials }: FalkenruhIndustrialFacilitiesProps) {
  return (
    <group name="falkenruh-industrial-facilities">
      {/* =========================================================================
          1. BUILDING H: POWERHOUSE & BOILER BUILDING (HEIZKRAFTWERK)
         ========================================================================= */}
      <group position={[0, 0, -95.0]}>
        {/* Plinth (Y = 0.0 to 1.0) */}
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[80.0, 1.0, 40.0]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>

        {/* Industrial Brick Walls (Y = 1.0 to 12.0) with High Arched Steel Windows */}
        {/* North Wall */}
        <mesh position={[0, 6.5, -19.5]} castShadow receiveShadow>
          <boxGeometry args={[79.0, 11.0, 0.9]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        {/* South Wall with Massive Equipment Loading Doors */}
        <mesh position={[-22.0, 6.5, 19.5]} castShadow receiveShadow>
          <boxGeometry args={[35.0, 11.0, 0.9]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        <mesh position={[22.0, 6.5, 19.5]} castShadow receiveShadow>
          <boxGeometry args={[35.0, 11.0, 0.9]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        <mesh position={[0, 9.5, 19.5]} castShadow receiveShadow>
          <boxGeometry args={[9.0, 5.0, 0.9]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        {/* West & East Gable Walls */}
        <mesh position={[-39.5, 6.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.9, 11.0, 39.0]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        <mesh position={[39.5, 6.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.9, 11.0, 39.0]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>

        {/* Boiler Hall Concrete Floor (Y = 1.01) */}
        <mesh position={[0, 1.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[78.0, 38.0]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>

        {/* 3 Massive Horizontal Steam Boilers (Großwasserraumkessel, X in [-22, -6, 10], Z = 0) */}
        {[-20.0, -4.0, 12.0].map((bx, idx) => (
          <group key={`boiler-${idx}`} position={[bx, 1.0, 0]}>
            {/* Cylindrical Riveted Steel Boiler Shell */}
            <mesh position={[0, 2.5, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
              <cylinderGeometry args={[2.2, 2.2, 7.5, 20]} />
              <primitive object={materials.rustedSteel} attach="material" />
            </mesh>
            {/* Front Boiler Door & Coal Stoking Chute */}
            <mesh position={[0, 1.4, 3.8]} castShadow>
              <boxGeometry args={[1.4, 1.6, 0.3]} />
              <primitive object={materials.castIron} attach="material" />
            </mesh>
            {/* Top Steam Dome & Safety Relief Valve */}
            <mesh position={[0, 5.0, 0]} castShadow>
              <cylinderGeometry args={[0.65, 0.65, 0.9, 16]} />
              <primitive object={materials.castIron} attach="material" />
            </mesh>
            {/* Primary Steam Header Pipe Connection */}
            <mesh position={[0, 5.8, 0]}>
              <cylinderGeometry args={[0.16, 0.16, 1.2]} />
              <primitive object={materials.vintageBrass} attach="material" />
            </mesh>
          </group>
        ))}

        {/* High-Level Overhead Steel Crane Catwalk (Y = 8.5) */}
        <group position={[0, 8.5, 0]}>
          <mesh castShadow>
            <boxGeometry args={[76.0, 0.4, 1.6]} />
            <primitive object={materials.castIron} attach="material" />
          </mesh>
        </group>

        {/* Central Heating Distribution Manifold (Fernwärme-Hauptverteiler) */}
        <group position={[26.0, 1.0, 4.0]}>
          <mesh position={[0, 1.8, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.45, 0.45, 8.5, 16]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>
          {/* Main Subterranean Feeder Branch descending into floor */}
          <mesh position={[0, 0.5, 0]}>
            <cylinderGeometry args={[0.35, 0.35, 1.8]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>
        </group>

        {/* Boiler Hall Pitched Roof with Steel Trusses & Skylight */}
        <mesh position={[0, 13.5, 0]} castShadow receiveShadow>
          <coneGeometry args={[44.0, 4.0, 4]} />
          <primitive object={materials.clayRoofTile} attach="material" />
        </mesh>

        {/* =========================================================================
            MONUMENTAL 38M RED BRICK INDUSTRIAL SMOKESTACK (SCHORNSTEIN)
           ========================================================================= */}
        <group position={[0, 1.0, -15.0]}>
          {/* Octagonal Stepped Plinth Base */}
          <mesh position={[0, 3.0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[4.2, 4.8, 6.0, 8]} />
            <primitive object={materials.redAccentBrick} attach="material" />
          </mesh>
          {/* Tapering High Industrial Brick Chimney Shaft (Y = 7.0 to 38.0) */}
          <mesh position={[0, 20.0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[2.1, 4.0, 30.0, 16]} />
            <primitive object={materials.redAccentBrick} attach="material" />
          </mesh>
          {/* Ornamental Corbelled Brick Chimney Crown & Cast-Iron Flue Band */}
          <mesh position={[0, 35.8, 0]} castShadow>
            <cylinderGeometry args={[2.5, 2.1, 1.8, 16]} />
            <primitive object={materials.redAccentBrick} attach="material" />
          </mesh>
          <mesh position={[0, 36.8, 0]}>
            <cylinderGeometry args={[2.55, 2.55, 0.3, 16]} />
            <primitive object={materials.castIron} attach="material" />
          </mesh>
        </group>
      </group>

      {/* =========================================================================
          2. BUILDING D: PATIENT PAVILION (WOMEN'S WARD / FRAUEN-LUNGENHEILSTÄTTE)
         ========================================================================= */}
      <group position={[-90.0, 0, -35.0]}>
        {/* Plinth */}
        <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
          <boxGeometry args={[60.0, 1.2, 40.0]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        {/* Yellow Brick Façade with Multiple Patient Windows */}
        <mesh position={[0, 6.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[59.0, 10.0, 39.0]} />
          <primitive object={materials.yellowBrick} attach="material" />
        </mesh>
        {/* Stepped Brick Gable Finials */}
        <mesh position={[-28.0, 12.0, 0]} castShadow>
          <boxGeometry args={[1.2, 3.5, 18.0]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        <mesh position={[28.0, 12.0, 0]} castShadow>
          <boxGeometry args={[1.2, 3.5, 18.0]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        {/* South-Facing Garden Veranda / Balcony */}
        <group position={[0, 5.2, 20.2]}>
          <mesh receiveShadow>
            <boxGeometry args={[36.0, 0.3, 2.8]} />
            <primitive object={materials.herringboneParquet} attach="material" />
          </mesh>
          <mesh position={[0, 0.55, 1.3]} castShadow>
            <boxGeometry args={[36.0, 1.1, 0.1]} />
            <primitive object={materials.herringboneParquet} attach="material" />
          </mesh>
        </group>
        {/* Hipped Roof */}
        <mesh position={[0, 12.5, 0]} castShadow receiveShadow>
          <coneGeometry args={[34.0, 4.5, 4]} />
          <primitive object={materials.clayRoofTile} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          3. BUILDING F: INSTITUTIONAL KITCHEN (GROSSKÜCHE & SPEISESAAL)
         ========================================================================= */}
      <group position={[-20.0, 0, -42.5]}>
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[60.0, 1.0, 35.0]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        <mesh position={[0, 4.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[59.0, 7.6, 34.0]} />
          <primitive object={materials.yellowBrick} attach="material" />
        </mesh>
        {/* Kitchen Steam Cauldrons (Dampfkessel) */}
        {[-8, 0, 8].map((kx) => (
          <group key={`cauldron-${kx}`} position={[kx, 1.0, 0]}>
            <mesh position={[0, 0.7, 0]} castShadow>
              <cylinderGeometry args={[0.7, 0.5, 1.1, 16]} />
              <primitive object={materials.castIron} attach="material" />
            </mesh>
            <mesh position={[0, 1.3, 0]}>
              <coneGeometry args={[0.72, 0.25, 16]} />
              <primitive object={materials.vintageBrass} attach="material" />
            </mesh>
          </group>
        ))}
        {/* Roof with Ventilation Hood */}
        <mesh position={[0, 9.5, 0]} castShadow receiveShadow>
          <coneGeometry args={[34.0, 3.5, 4]} />
          <primitive object={materials.clayRoofTile} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          4. BUILDING G: LAUNDRY & DISINFECTION FACILITY (WÄSCHEREI & DESINFEKTION)
         ========================================================================= */}
      <group position={[35.0, 0, -42.5]}>
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[40.0, 1.0, 35.0]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        <mesh position={[0, 4.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[39.0, 7.0, 34.0]} />
          <primitive object={materials.yellowBrick} attach="material" />
        </mesh>
        {/* Industrial Rotary Wash Drums & Disinfection Chambers */}
        {[-6, 6].map((lx) => (
          <mesh key={`washdrum-${lx}`} position={[lx, 1.8, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[1.2, 1.2, 2.5, 16]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>
        ))}
        {/* Roof */}
        <mesh position={[0, 9.0, 0]} castShadow receiveShadow>
          <coneGeometry args={[24.0, 3.2, 4]} />
          <primitive object={materials.clayRoofTile} attach="material" />
        </mesh>
      </group>
    </group>
  );
}
