"use client";

import React from "react";
import * as THREE from "three";
import { KalyraMaterials } from "./kalyraMaterials";

export interface KalyraResidentialDistrictProps {
  materials: KalyraMaterials;
}

/**
 * Hermes Residential Quarter (Districts C & D):
 * 1. Sunset Court Apartments (4-Story Modernist Mid-Rise with Explorable Apt 3B, X in [-105, -65], Z in [-45, -15])
 * 2. Villa Jasmine (2-Story Traditional Whitewashed Mediterranean Villa with Terracotta Roof, X in [-80, -50], Z in [-75, -50])
 * 3. Villa Levanda (Mediterranean Villa with Walled Garden & Pergola, X in [-135, -95], Z in [-75, -50])
 */
export default function KalyraResidentialDistrict({ materials }: KalyraResidentialDistrictProps) {
  // Sunset Court 4 Floor levels
  const sunsetFloors = [1.2, 4.4, 7.6, 10.8];

  return (
    <group name="kalyra-residential-district">
      {/* =========================================================================
          1. SUNSET COURT APARTMENTS (X: [-105, -65], Z: [-45, -15])
         ========================================================================= */}
      <group position={[-85.0, 0, -30.0]}>
        {/* Structural Floor Slabs (4 Floors) */}
        {sunsetFloors.map((fY, idx) => (
          <group key={`sunset-slab-${idx}`} position={[0, fY, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[38.0, 0.35, 28.0]} />
              <primitive object={materials.whiteStucco} attach="material" />
            </mesh>
          </group>
        ))}

        {/* Structural End Walls */}
        <mesh position={[-18.8, 7.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.4, 13.5, 28.0]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        <mesh position={[18.8, 7.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.4, 13.5, 28.0]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        <mesh position={[0, 7.2, -13.8]} castShadow receiveShadow>
          <boxGeometry args={[38.0, 13.5, 0.4]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>

        {/* External Concrete Stairwell Tower with Perforated Breeze Blocks */}
        <group position={[19.5, 0, 4.0]}>
          {/* Stair Core Concrete Walls */}
          <mesh position={[0, 7.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[4.5, 14.5, 6.0]} />
            <primitive object={materials.agedConcrete} attach="material" />
          </mesh>
          {/* Perforated Breeze Block Screen Panels */}
          {Array.from({ length: 4 }).map((_, stIdx) => (
            <mesh key={`breeze-${stIdx}`} position={[2.3, 2.5 + stIdx * 3.2, 0]}>
              <boxGeometry args={[0.1, 1.8, 3.8]} />
              <primitive object={materials.limestoneSeawall} attach="material" />
            </mesh>
          ))}
          {/* Open Staircase Flight connecting Ground to 4F */}
          {Array.from({ length: 24 }).map((_, stepIdx) => (
            <mesh
              key={`apt-stair-${stepIdx}`}
              position={[0, stepIdx * 0.22 + 1.2, (stepIdx % 6) * 0.45 - 1.2]}
              castShadow
            >
              <boxGeometry args={[3.2, 0.22, 0.45]} />
              <primitive object={materials.agedConcrete} attach="material" />
            </mesh>
          ))}
        </group>

        {/* South Balconies on Floors 2F and 3F */}
        {[4.4, 7.6].map((balcY, bIdx) => (
          <group key={`apt-balc-${bIdx}`} position={[0, balcY, 14.8]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[36.0, 0.35, 2.2]} />
              <primitive object={materials.agedConcrete} attach="material" />
            </mesh>
            <mesh position={[0, 0.45, 1.05]} castShadow>
              <boxGeometry args={[35.6, 0.85, 0.08]} />
              <primitive object={materials.rustedSteel} attach="material" />
            </mesh>
            <mesh position={[0, 1.2, -1.05]}>
              <boxGeometry args={[35.0, 2.2, 0.06]} />
              <primitive object={materials.seaSaltGlass} attach="material" />
            </mesh>
          </group>
        ))}

        {/* Rooftop Solar Water Heater Panels & Boiler Cylinders (Y = 14.0) */}
        <group position={[0, 14.0, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[37.0, 27.0]} />
            <primitive object={materials.promenadePaving} attach="material" />
          </mesh>
          {[-10, 0, 10].map((hX) => (
            <group key={`solar-${hX}`} position={[hX, 0.4, -4.0]}>
              <mesh position={[0, 0.4, 0]} rotation={[0.45, 0, 0]} castShadow>
                <boxGeometry args={[3.2, 0.15, 2.4]} />
                <primitive object={materials.seaSaltGlass} attach="material" />
              </mesh>
              <mesh position={[0, 1.2, -1.2]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.45, 0.45, 3.2, 12]} />
                <primitive object={materials.aluminumFrame} attach="material" />
              </mesh>
            </group>
          ))}
        </group>

        {/* =====================================================================
            EXPLORABLE APARTMENT 3B (Floor 3F, Y = 7.6m)
           ===================================================================== */}
        <group position={[-5.0, 7.6, 0]}>
          {/* Interior Division Walls */}
          <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[18.0, 3.0, 0.2]} />
            <primitive object={materials.whiteStucco} attach="material" />
          </mesh>
          <mesh position={[0, 1.5, -4.0]} castShadow receiveShadow>
            <boxGeometry args={[0.2, 3.0, 8.0]} />
            <primitive object={materials.whiteStucco} attach="material" />
          </mesh>
          {/* Living Room Retro Teak Credenza */}
          <group position={[-5.5, 0, 4.0]}>
            <mesh position={[0, 0.45, 0]} castShadow>
              <boxGeometry args={[3.2, 0.9, 0.8]} />
              <primitive object={materials.weatheredTeak} attach="material" />
            </mesh>
            {/* Framed Family Photographs */}
            <mesh position={[-0.8, 1.05, 0]}>
              <boxGeometry args={[0.4, 0.35, 0.05]} />
              <primitive object={materials.whiteStucco} attach="material" />
            </mesh>
            <mesh position={[0.6, 1.05, 0]}>
              <boxGeometry args={[0.5, 0.38, 0.05]} />
              <primitive object={materials.whiteStucco} attach="material" />
            </mesh>
          </group>
          {/* Armchair in Vintage Upholstery */}
          <group position={[-5.5, 0, 8.0]}>
            <mesh position={[0, 0.4, 0]} castShadow>
              <boxGeometry args={[1.1, 0.8, 1.1]} />
              <primitive object={materials.terracottaStucco} attach="material" />
            </mesh>
          </group>
          {/* Formica L-Shaped Kitchenette */}
          <group position={[4.0, 0, 6.0]}>
            <mesh position={[0, 0.45, 0]} castShadow>
              <boxGeometry args={[3.2, 0.9, 0.9]} />
              <primitive object={materials.whiteStucco} attach="material" />
            </mesh>
            <mesh position={[-1.2, 0.45, -1.5]} castShadow>
              <boxGeometry args={[0.9, 0.9, 2.2]} />
              <primitive object={materials.whiteStucco} attach="material" />
            </mesh>
          </group>
          {/* Bedroom Bed Frame */}
          <group position={[4.0, 0, -8.0]}>
            <mesh position={[0, 0.25, 0]} castShadow>
              <boxGeometry args={[2.2, 0.5, 2.4]} />
              <primitive object={materials.weatheredTeak} attach="material" />
            </mesh>
          </group>
        </group>
      </group>

      {/* =========================================================================
          2. VILLA JASMINE (Traditional Mediterranean Villa, X: [-80, -50], Z: [-75, -50])
         ========================================================================= */}
      <group position={[-65.0, 1.0, -62.5]}>
        {/* Whitewashed Plaster Ground Floor Walls (Y = 1.0 to 4.5) */}
        <mesh position={[0, 1.75, 0]} castShadow receiveShadow>
          <boxGeometry args={[18.0, 3.5, 14.0]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        {/* First Floor Upper Level (Y = 4.5 to 7.5) */}
        <mesh position={[0, 5.0, 0]} castShadow receiveShadow>
          <boxGeometry args={[16.0, 3.0, 12.0]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        {/* Pitched Terracotta Clay Barrel-Tile Roof (Y = 6.5 to 8.5) */}
        <group position={[0, 7.2, 0]}>
          <mesh position={[0, 0.6, 0]} rotation={[0, 0, 0.28]} castShadow>
            <boxGeometry args={[9.5, 0.25, 13.5]} />
            <primitive object={materials.terracottaStucco} attach="material" />
          </mesh>
          <mesh position={[0, 0.6, 0]} rotation={[0, 0, -0.28]} castShadow>
            <boxGeometry args={[9.5, 0.25, 13.5]} />
            <primitive object={materials.terracottaStucco} attach="material" />
          </mesh>
        </group>
        {/* Arched Ground Floor Loggia Veranda & Pillars */}
        <group position={[0, 0, 8.0]}>
          <mesh position={[0, 1.6, 0]} castShadow receiveShadow>
            <boxGeometry args={[18.0, 3.2, 2.4]} />
            <primitive object={materials.whiteStucco} attach="material" />
          </mesh>
        </group>
        {/* Walled Mediterranean Courtyard Garden with Citrus Planters */}
        <mesh position={[0, 0.75, 14.0]} castShadow>
          <boxGeometry args={[22.0, 1.5, 0.35]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        <mesh position={[-11.0, 0.75, 6.0]} castShadow>
          <boxGeometry args={[0.35, 1.5, 16.0]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        <mesh position={[11.0, 0.75, 6.0]} castShadow>
          <boxGeometry args={[0.35, 1.5, 16.0]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          3. VILLA LEVANDA (Mediterranean Villa with Walled Garden, X: [-135, -95], Z: [-75, -50])
         ========================================================================= */}
      <group position={[-115.0, 1.0, -62.5]}>
        {/* 2-Story Plaster Villa Mass */}
        <mesh position={[0, 3.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[20.0, 6.4, 15.0]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        {/* Pitched Terracotta Roof */}
        <mesh position={[0, 7.0, 0]} rotation={[0, 0, 0.25]} castShadow>
          <boxGeometry args={[21.0, 0.25, 16.0]} />
          <primitive object={materials.terracottaStucco} attach="material" />
        </mesh>
        {/* Weathered Timber Pergola for Bougainvillea */}
        <group position={[0, 1.5, 9.5]}>
          <mesh position={[0, 1.6, 0]} castShadow>
            <boxGeometry args={[12.0, 0.15, 4.0]} />
            <primitive object={materials.weatheredTeak} attach="material" />
          </mesh>
          {[-5, 0, 5].map((pX) => (
            <mesh key={`lev-post-${pX}`} position={[pX, 0.8, 1.9]} castShadow>
              <cylinderGeometry args={[0.08, 0.08, 1.6, 8]} />
              <primitive object={materials.weatheredTeak} attach="material" />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}
