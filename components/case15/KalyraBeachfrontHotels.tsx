"use client";

import React from "react";
import * as THREE from "three";
import { KalyraMaterials } from "./kalyraMaterials";

export interface KalyraBeachfrontHotelsProps {
  materials: KalyraMaterials;
}

/**
 * Beachfront Hotels & Promenade Landmarks:
 * 1. Hotel Esperia (Modernist 10-Story High-Rise, X in [35, 85], Z in [5, 42])
 * 2. Sandy Beach Hotel & Drained Mosaic Pool (8-Story Resort, X in [-115, -55], Z in [5, 42])
 * 3. Marina Court Apartments (6-Story Residential, X in [95, 135], Z in [10, 38])
 * 4. Mid-Century Promenade Street Lamps & Coastal Planters
 */
export default function KalyraBeachfrontHotels({ materials }: KalyraBeachfrontHotelsProps) {
  // Esperia 10 Floors (Y elevations)
  const esperiaFloors = Array.from({ length: 10 }).map((_, i) => 1.2 + i * 3.1);

  // Sandy Beach 8 Floors (Y elevations)
  const sandyFloors = Array.from({ length: 8 }).map((_, i) => 1.2 + i * 3.1);

  return (
    <group name="kalyra-beachfront-hotels">
      {/* =========================================================================
          1. HOTEL ESPERIA (Modernist 10-Story High-Rise, X: [35, 85], Z: [5, 42])
         ========================================================================= */}
      <group position={[60.0, 0, 23.5]}>
        {/* Reinforced Concrete Floor Slabs (10 Floors) */}
        {esperiaFloors.map((fY, idx) => (
          <group key={`esperia-slab-${idx}`} position={[0, fY, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[48.0, 0.35, 34.0]} />
              <primitive object={materials.agedConcrete} attach="material" />
            </mesh>
          </group>
        ))}

        {/* Vertical Structural End Shear Walls (East and West Facades) */}
        <mesh position={[-23.8, 16.0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.4, 31.0, 34.0]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        <mesh position={[23.8, 16.0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.4, 31.0, 34.0]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        {/* Rear North Wall with Corridor Window Slits */}
        <mesh position={[0, 16.0, -16.8]} castShadow receiveShadow>
          <boxGeometry args={[48.0, 31.0, 0.4]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>

        {/* South Ocean-Facing Balcony Assemblies across Floors 2F through 10F */}
        {esperiaFloors.slice(1).map((fY, fIdx) => (
          <group key={`esperia-balc-${fIdx}`} position={[0, fY, 18.2]}>
            {/* Projecting Cantilever Balcony Slab */}
            <mesh castShadow receiveShadow>
              <boxGeometry args={[47.0, 0.35, 2.8]} />
              <primitive object={materials.agedConcrete} attach="material" />
            </mesh>
            {/* Balcony Railing: Anodized Bronze with Vertical Slats */}
            <mesh position={[0, 0.5, 1.35]} castShadow>
              <boxGeometry args={[46.8, 0.85, 0.08]} />
              <primitive object={materials.aluminumFrame} attach="material" />
            </mesh>
            {/* Horizontal Cantilevered Brise-Soleil Concrete Sunshades */}
            {[-15, 0, 15].map((lx) => (
              <mesh key={`e-louver-${lx}`} position={[lx, 1.4, 0.2]} castShadow>
                <boxGeometry args={[13.5, 0.10, 1.1]} />
                <primitive object={materials.whiteStucco} attach="material" />
              </mesh>
            ))}
            {/* Deep Recessed Window Glazing Assemblies (set back behind balcony) */}
            <mesh position={[0, 1.25, -1.35]}>
              <boxGeometry args={[46.0, 2.2, 0.06]} />
              <primitive object={materials.seaSaltGlass} attach="material" />
            </mesh>
          </group>
        ))}

        {/* Ground Floor Open Colonnade & Glazed Lobby Portico */}
        <group position={[0, 1.2, 16.0]}>
          {/* Ground Columns Array */}
          {[-20, -10, 0, 10, 20].map((colX) => (
            <mesh key={`e-col-${colX}`} position={[colX, 1.5, 0]} castShadow>
              <boxGeometry args={[0.9, 3.0, 0.9]} />
              <primitive object={materials.agedConcrete} attach="material" />
            </mesh>
          ))}
          {/* Recessed Lobby Glass Walls */}
          <mesh position={[0, 1.5, -4.0]}>
            <boxGeometry args={[44.0, 2.8, 0.08]} />
            <primitive object={materials.seaSaltGlass} attach="material" />
          </mesh>
        </group>

        {/* Rooftop Elevator Machine Penthouse & Cooling Cisterns (Y = 32.2 to 37.0) */}
        <group position={[0, 32.2, 0]}>
          <mesh position={[0, 2.0, 0]} castShadow receiveShadow>
            <boxGeometry args={[16.0, 4.0, 14.0]} />
            <primitive object={materials.agedConcrete} attach="material" />
          </mesh>
          {/* Ventilation Louver Screen */}
          <mesh position={[0, 2.0, 7.05]} castShadow>
            <boxGeometry args={[10.0, 2.2, 0.1]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>
          {/* Twin Industrial Water Cisterns */}
          <mesh position={[-4.5, 4.8, 0]} castShadow>
            <cylinderGeometry args={[2.0, 2.0, 2.4, 16]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>
          <mesh position={[4.5, 4.8, 0]} castShadow>
            <cylinderGeometry args={[2.0, 2.0, 2.4, 16]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>
          {/* Hotel Esperia Modernist Roof Sign Plinth */}
          <mesh position={[0, 3.2, 7.5]} castShadow>
            <boxGeometry args={[18.0, 1.2, 0.2]} />
            <primitive object={materials.terracottaStucco} attach="material" />
          </mesh>
        </group>
      </group>

      {/* =========================================================================
          2. SANDY BEACH HOTEL & POOL TERRACE (X: [-115, -55], Z: [5, 42])
         ========================================================================= */}
      <group position={[-85.0, 0, 23.5]}>
        {/* Structural Floor Slabs (8 Floors) in Warm Ochre Terracotta */}
        {sandyFloors.map((fY, idx) => (
          <group key={`sandy-slab-${idx}`} position={[0, fY, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[56.0, 0.35, 34.0]} />
              <primitive object={materials.terracottaStucco} attach="material" />
            </mesh>
          </group>
        ))}

        {/* Structural End Walls in Terracotta Plaster */}
        <mesh position={[-27.8, 12.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.4, 24.5, 34.0]} />
          <primitive object={materials.terracottaStucco} attach="material" />
        </mesh>
        <mesh position={[27.8, 12.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.4, 24.5, 34.0]} />
          <primitive object={materials.terracottaStucco} attach="material" />
        </mesh>
        <mesh position={[0, 12.5, -16.8]} castShadow receiveShadow>
          <boxGeometry args={[56.0, 24.5, 0.4]} />
          <primitive object={materials.terracottaStucco} attach="material" />
        </mesh>

        {/* Balcony Tiers with Decorative Iron Grilles across Floors 2F through 8F */}
        {sandyFloors.slice(1).map((fY, fIdx) => (
          <group key={`sandy-balc-${fIdx}`} position={[0, fY, 17.8]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[55.0, 0.35, 2.5]} />
              <primitive object={materials.agedConcrete} attach="material" />
            </mesh>
            <mesh position={[0, 0.45, 1.2]} castShadow>
              <boxGeometry args={[54.6, 0.85, 0.08]} />
              <primitive object={materials.rustedSteel} attach="material" />
            </mesh>
            <mesh position={[0, 1.2, -1.2]}>
              <boxGeometry args={[54.0, 2.2, 0.06]} />
              <primitive object={materials.seaSaltGlass} attach="material" />
            </mesh>
          </group>
        ))}

        {/* Drained Cyan Mosaic Swimming Pool Terrace (South towards Beach) */}
        <group position={[-2.5, 0, 18.0]}>
          {/* Surrounding Pool Terrace Stone Decking (Y = 1.0) */}
          <mesh position={[0, 1.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[28.0, 18.0]} />
            <primitive object={materials.promenadePaving} attach="material" />
          </mesh>
          {/* Sunken Pool Basin (Depth 1.6m, Basin Floor at Y = -0.6) */}
          <group position={[0, 0, 0]}>
            {/* Pool Floor with Dried Algae & Dust Drift */}
            <mesh position={[0, -0.58, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[20.0, 10.0]} />
              <primitive object={materials.culvertConcrete} attach="material" />
            </mesh>
            {/* Pool Basin North/South Walls */}
            <mesh position={[0, 0.22, -5.0]} castShadow receiveShadow>
              <boxGeometry args={[20.0, 1.6, 0.3]} />
              <primitive object={materials.whiteStucco} attach="material" />
            </mesh>
            <mesh position={[0, 0.22, 5.0]} castShadow receiveShadow>
              <boxGeometry args={[20.0, 1.6, 0.3]} />
              <primitive object={materials.whiteStucco} attach="material" />
            </mesh>
            {/* Pool Basin East/West Walls */}
            <mesh position={[-10.0, 0.22, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.3, 1.6, 10.0]} />
              <primitive object={materials.whiteStucco} attach="material" />
            </mesh>
            <mesh position={[10.0, 0.22, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.3, 1.6, 10.0]} />
              <primitive object={materials.whiteStucco} attach="material" />
            </mesh>
            {/* Rusted Tubular Stainless Steel Pool Ladder */}
            <group position={[9.6, 0.3, 0]}>
              <mesh position={[0, 0, -0.4]} castShadow>
                <cylinderGeometry args={[0.03, 0.03, 1.6, 8]} />
                <primitive object={materials.rustedSteel} attach="material" />
              </mesh>
              <mesh position={[0, 0, 0.4]} castShadow>
                <cylinderGeometry args={[0.03, 0.03, 1.6, 8]} />
                <primitive object={materials.rustedSteel} attach="material" />
              </mesh>
            </group>
            {/* Abandoned 1970s Diving Board Platform */}
            <group position={[-9.8, 0.9, 0]}>
              <mesh position={[0, 0.4, 0]} castShadow>
                <boxGeometry args={[0.8, 0.8, 0.6]} />
                <primitive object={materials.agedConcrete} attach="material" />
              </mesh>
              <mesh position={[1.2, 0.85, 0]} castShadow>
                <boxGeometry args={[2.8, 0.08, 0.55]} />
                <primitive object={materials.weatheredTeak} attach="material" />
              </mesh>
            </group>
          </group>
        </group>
      </group>

      {/* =========================================================================
          3. MARINA COURT APARTMENTS (6-Story Modernist, X: [95, 135], Z: [10, 38])
         ========================================================================= */}
      <group position={[115.0, 0, 24.0]}>
        {/* 6 Structural Floor Slabs with Rounded Ocean-Facing Corner Balconies */}
        {Array.from({ length: 6 }).map((_, fIdx) => {
          const fY = 1.2 + fIdx * 3.2;
          return (
            <group key={`marina-slab-${fIdx}`} position={[0, fY, 0]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[38.0, 0.35, 26.0]} />
                <primitive object={materials.whiteStucco} attach="material" />
              </mesh>
              {/* Rounded Projecting Balconies */}
              <mesh position={[0, 0.45, 13.5]} castShadow>
                <boxGeometry args={[36.0, 0.85, 0.08]} />
                <primitive object={materials.aluminumFrame} attach="material" />
              </mesh>
              <mesh position={[0, 1.2, 11.5]}>
                <boxGeometry args={[35.0, 2.2, 0.06]} />
                <primitive object={materials.seaSaltGlass} attach="material" />
              </mesh>
            </group>
          );
        })}
        {/* Exterior End Shear Walls */}
        <mesh position={[-18.8, 10.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.4, 20.0, 26.0]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        <mesh position={[18.8, 10.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.4, 20.0, 26.0]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          4. PROMENADE STREET LAMPS & MUNICIPAL URBAN FURNITURE
         ========================================================================= */}
      {[-120, -85, -45, -15, 20, 55, 85, 120].map((lampX) => (
        <group key={`promenade-lamp-${lampX}`} position={[lampX, 1.0, 50.0]}>
          {/* Concrete Base Plinth */}
          <mesh position={[0, 0.25, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.28, 0.5, 8]} />
            <primitive object={materials.agedConcrete} attach="material" />
          </mesh>
          {/* Cast-Iron Fluted Lamp Column */}
          <mesh position={[0, 2.5, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.10, 4.2, 8]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>
          {/* Curved Gooseneck Lamp Arm */}
          <mesh position={[0, 4.7, 0.5]} rotation={[0.4, 0, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.04, 1.1, 8]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>
          {/* Modernist Spherical Glass Luminaire */}
          <mesh position={[0, 5.0, 0.9]}>
            <sphereGeometry args={[0.26, 12, 8]} />
            <primitive object={materials.seaSaltGlass} attach="material" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
