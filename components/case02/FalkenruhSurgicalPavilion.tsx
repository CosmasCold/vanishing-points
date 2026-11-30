"use client";

import React from "react";
import * as THREE from "three";
import { FalkenruhMaterials } from "./falkenruhMaterials";

export interface FalkenruhSurgicalPavilionProps {
  materials: FalkenruhMaterials;
}

/**
 * Building B: Surgical Pavilion (Chirurgischer Pavillon)
 * Coordinates: X in [70, 130], Z in [5, 45]
 * 
 * Inspired by Beelitz-Heilstätten Chirurgie:
 * - Monumental surgical operating theater with double-height volume and glass dome skylight.
 * - Articulated multi-arm shadowless surgical luminaire (Schattenfreie Operationsleuchte).
 * - Full clinical white tile wainscoting with dark base trim.
 * - Central hydraulic operating table with chrome mechanisms and stirrups.
 * - Steam autoclave sterilization battery, scrub basins, and instrument carts.
 * - Upper surgical viewing gallery overlooking the theater floor.
 * - Pre-operative preparation rooms and post-anesthesia recovery ward.
 */
export default function FalkenruhSurgicalPavilion({ materials }: FalkenruhSurgicalPavilionProps) {
  return (
    <group name="falkenruh-surgical-pavilion" position={[100.0, 0, 25.0]}>
      {/* =========================================================================
          1. PLINTH & EXTERIOR WALLS (Yellow Brandenburg Brick with Red Brick Trim)
         ========================================================================= */}
      {/* Plinth Base (Y = 0.0 to 1.2) */}
      <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[60.0, 1.2, 40.0]} />
        <primitive object={materials.redAccentBrick} attach="material" />
      </mesh>

      {/* Exterior Walls (Y = 1.2 to 10.5) */}
      {/* North Wall */}
      <mesh position={[0, 5.8, -19.6]} castShadow receiveShadow>
        <boxGeometry args={[59.0, 9.2, 0.8]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>
      {/* South Wall with Entrance Portal Cutout */}
      <mesh position={[-16.0, 5.8, 19.6]} castShadow receiveShadow>
        <boxGeometry args={[26.0, 9.2, 0.8]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>
      <mesh position={[16.0, 5.8, 19.6]} castShadow receiveShadow>
        <boxGeometry args={[26.0, 9.2, 0.8]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>
      <mesh position={[0, 8.2, 19.6]} castShadow receiveShadow>
        <boxGeometry args={[6.0, 4.4, 0.8]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>
      {/* West & East End Walls */}
      <mesh position={[-29.6, 5.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.8, 9.2, 39.0]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>
      <mesh position={[29.6, 5.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.8, 9.2, 39.0]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>

      {/* South Entrance Portico (Limestone Pillars & Pediment) */}
      <group position={[0, 1.2, 20.2]}>
        <mesh position={[-2.4, 1.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.6, 3.6, 0.6]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        <mesh position={[2.4, 1.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.6, 3.6, 0.6]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        <mesh position={[0, 3.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.8, 0.5, 0.8]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        {/* Entrance Inscription Plaque: "CHIRURGIE" */}
        <mesh position={[0, 4.3, 0.05]}>
          <boxGeometry args={[3.2, 0.45, 0.1]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          2. OPERATING THEATER 1 (CHIRURGISCHER SAAL 1, X in [-10, 10], Z in [-8, 8])
         ========================================================================= */}
      {/* Clinical Tiled Operating Floor (Y = 1.21) */}
      <mesh position={[0, 1.21, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[20.0, 18.0]} />
        <primitive object={materials.clinicalWhiteTile} attach="material" />
      </mesh>

      {/* Interior Tile Wainscoting Walls (Y = 1.2 to 5.0) */}
      <group position={[0, 3.1, 0]}>
        {/* North Theater Wall */}
        <mesh position={[0, 0, -9.0]}>
          <boxGeometry args={[20.0, 3.8, 0.2]} />
          <primitive object={materials.clinicalWhiteTile} attach="material" />
        </mesh>
        {/* West Theater Wall */}
        <mesh position={[-10.0, 0, 0]}>
          <boxGeometry args={[0.2, 3.8, 18.0]} />
          <primitive object={materials.clinicalWhiteTile} attach="material" />
        </mesh>
        {/* East Theater Wall */}
        <mesh position={[10.0, 0, 0]}>
          <boxGeometry args={[0.2, 3.8, 18.0]} />
          <primitive object={materials.clinicalWhiteTile} attach="material" />
        </mesh>
        {/* Dark Cove Baseboard Trim */}
        <mesh position={[0, -1.8, -8.9]}>
          <boxGeometry args={[20.0, 0.2, 0.05]} />
          <primitive object={materials.greenGlazedBrick} attach="material" />
        </mesh>
      </group>

      {/* Upper Viewing Gallery (Y = 4.8) overlooking the Operating Table */}
      <group position={[0, 4.8, 7.5]}>
        <mesh receiveShadow>
          <boxGeometry args={[19.6, 0.3, 3.0]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        {/* Gallery Protective Steel & Brass Balustrade */}
        <mesh position={[0, 0.5, -1.4]} castShadow>
          <boxGeometry args={[19.6, 0.9, 0.08]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          3. SURGICAL OPERATING TABLE (CENTRAL HYDRAULIC RIG)
         ========================================================================= */}
      <group position={[0, 1.2, 0]}>
        {/* Cast Iron Heavy Pedestal Base with Hydraulic Foot Pedals */}
        <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.45, 0.65, 0.4, 16]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
        {/* Chrome Hydraulic Telescoping Column */}
        <mesh position={[0, 0.55, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.18, 0.5, 16]} />
          <primitive object={materials.medicalEnamel} attach="material" />
        </mesh>
        {/* Multi-Section Articulated Surgical Table Top */}
        {/* Main Torso Section */}
        <mesh position={[0, 0.88, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.75, 0.12, 1.1]} />
          <primitive object={materials.medicalEnamel} attach="material" />
        </mesh>
        {/* Headrest */}
        <mesh position={[0, 0.92, -0.75]} rotation={[-0.1, 0, 0]} castShadow>
          <boxGeometry args={[0.5, 0.08, 0.4]} />
          <primitive object={materials.medicalEnamel} attach="material" />
        </mesh>
        {/* Leg / Stirrup Section */}
        <mesh position={[0, 0.84, 0.85]} rotation={[0.15, 0, 0]} castShadow>
          <boxGeometry args={[0.72, 0.1, 0.8]} />
          <primitive object={materials.medicalEnamel} attach="material" />
        </mesh>
        {/* Chrome Leg Stirrups */}
        <mesh position={[-0.42, 1.05, 0.5]}>
          <cylinderGeometry args={[0.015, 0.015, 0.5]} />
          <primitive object={materials.medicalEnamel} attach="material" />
        </mesh>
        <mesh position={[0.42, 1.05, 0.5]}>
          <cylinderGeometry args={[0.015, 0.015, 0.5]} />
          <primitive object={materials.medicalEnamel} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          4. MONUMENTAL SHADOWLESS SURGICAL LUMINAIRE (SCHATTENFREIE OPERATIONSLEUCHTE)
         ========================================================================= */}
      <group position={[0, 4.2, 0]}>
        {/* Suspension Tube from Skylight Truss */}
        <mesh position={[0, 1.4, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 2.8]} />
          <primitive object={materials.vintageBrass} attach="material" />
        </mesh>
        {/* Central Counterweight Balance Hub */}
        <mesh position={[0, 0.1, 0]}>
          <cylinderGeometry args={[0.25, 0.25, 0.35, 16]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
        {/* Articulated Multi-Reflector Satellite Dome (Enormous 1.6m Ring) */}
        <mesh position={[0, -0.3, 0]} rotation={[0.08, 0, 0]}>
          <cylinderGeometry args={[0.85, 0.95, 0.28, 24]} />
          <primitive object={materials.medicalEnamel} attach="material" />
        </mesh>
        {/* Mirrored Specular Interior Dish */}
        <mesh position={[0, -0.42, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.8, 24]} />
          <primitive object={materials.clinicalGlass} attach="material" />
        </mesh>
        {/* Brass Operating Handle for Surgeon Repositioning */}
        <mesh position={[0, -0.65, 0]}>
          <ringGeometry args={[0.1, 0.14, 16]} />
          <primitive object={materials.vintageBrass} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          5. STERILIZATION BATTERY, AUTOCLAVES & SCRUB SINKS
         ========================================================================= */}
      {/* Steam Autoclave Battery (North Wall, X in [-6, -2], Z = -8.2) */}
      <group position={[-4.0, 1.2, -8.0]}>
        {/* High-Pressure Cylindrical Steam Autoclave 1 */}
        <mesh position={[-0.8, 1.1, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.4, 0.4, 1.5, 16]} />
          <primitive object={materials.medicalEnamel} attach="material" />
        </mesh>
        {/* Heavy Cast-Iron Locking Handwheel */}
        <mesh position={[-0.8, 1.1, 0.42]}>
          <ringGeometry args={[0.15, 0.25, 12]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
        {/* Steam Autoclave 2 */}
        <mesh position={[0.8, 1.1, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.4, 0.4, 1.5, 16]} />
          <primitive object={materials.medicalEnamel} attach="material" />
        </mesh>
        <mesh position={[0.8, 1.1, 0.42]}>
          <ringGeometry args={[0.15, 0.25, 12]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
        {/* Overhead Brass Steam Manifold & Pressure Dial */}
        <mesh position={[0, 1.95, 0]}>
          <boxGeometry args={[2.5, 0.08, 0.08]} />
          <primitive object={materials.vintageBrass} attach="material" />
        </mesh>
        <mesh position={[0, 2.15, 0.05]}>
          <circleGeometry args={[0.12, 16]} />
          <primitive object={materials.medicalEnamel} attach="material" />
        </mesh>
      </group>

      {/* Surgical Scrub Sinks (East Wall, X = 8.8, Z in [-4, 2]) */}
      <group position={[8.8, 1.2, -1.0]}>
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.6, 0.85, 2.4]} />
          <primitive object={materials.medicalEnamel} attach="material" />
        </mesh>
        {/* Two Deep Porcelain Scrub Troughs */}
        <mesh position={[0, 0.88, -0.6]}>
          <boxGeometry args={[0.45, 0.2, 0.8]} />
          <primitive object={materials.clinicalWhiteTile} attach="material" />
        </mesh>
        <mesh position={[0, 0.88, 0.6]}>
          <boxGeometry args={[0.45, 0.2, 0.8]} />
          <primitive object={materials.clinicalWhiteTile} attach="material" />
        </mesh>
        {/* Medical Long-Elbow Wall Taps */}
        <mesh position={[-0.15, 1.2, -0.6]}>
          <cylinderGeometry args={[0.015, 0.015, 0.35]} />
          <primitive object={materials.vintageBrass} attach="material" />
        </mesh>
        <mesh position={[-0.15, 1.2, 0.6]}>
          <cylinderGeometry args={[0.015, 0.015, 0.35]} />
          <primitive object={materials.vintageBrass} attach="material" />
        </mesh>
      </group>

      {/* Mobile Stainless Steel Instrument Trolley & Dressing Drums */}
      <group position={[2.5, 1.2, -3.2]} rotation={[0, 0.25, 0]}>
        <mesh position={[0, 0.45, 0]} castShadow>
          <boxGeometry args={[0.6, 0.75, 0.9]} />
          <primitive object={materials.medicalEnamel} attach="material" />
        </mesh>
        {/* Surgical Trays & Forceps */}
        <mesh position={[0, 0.84, 0]}>
          <boxGeometry args={[0.5, 0.04, 0.75]} />
          <primitive object={materials.medicalEnamel} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          6. MONUMENTAL GLASS DOME SKYLIGHT & HIPPED ROOF
         ========================================================================= */}
      {/* Octagonal Skylight Ring Frame (Y = 8.5) */}
      <group position={[0, 8.5, 0]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[3.2, 3.4, 0.6, 8]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        {/* Domed Steel Glazing Frame */}
        <mesh position={[0, 1.4, 0]} castShadow>
          <sphereGeometry args={[3.1, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <primitive object={materials.clinicalGlass} attach="material" />
        </mesh>
        {/* Verdigris Copper Skylight Flashing */}
        <mesh position={[0, 0.35, 0]}>
          <ringGeometry args={[3.2, 3.6, 16]} />
          <primitive object={materials.verdigrisCopper} attach="material" />
        </mesh>
      </group>

      {/* Pavilion Main Hipped Clay Tile Roof */}
      <mesh position={[0, 11.2, 0]} castShadow receiveShadow>
        <coneGeometry args={[34.0, 4.5, 4]} />
        <primitive object={materials.clayRoofTile} attach="material" />
      </mesh>
    </group>
  );
}
