"use client";

import React from "react";
import * as THREE from "three";
import { KalyraMaterials } from "./kalyraMaterials";

export interface KalyraCommercialCenterProps {
  materials: KalyraMaterials;
}

/**
 * Commercial Center (District D):
 * 1. Eleftherias Shopping Arcade (2-Story Skylit Pedestrian Street, X in [-20, 20], Z in [-45, -15])
 * 2. Cinema Rex (1960s Modernist Cinema with Explorable Auditorium & Marquee, X in [22, 55], Z in [-50, -20])
 * 3. Commercial Bank of Kalyra (Banking Hall & Archival Vault, X in [-42, -22], Z in [-65, -45])
 */
export default function KalyraCommercialCenter({ materials }: KalyraCommercialCenterProps) {
  return (
    <group name="kalyra-commercial-center">
      {/* =========================================================================
          1. ELEFTHERIAS SHOPPING ARCADE (X: [-20, 20], Z: [-45, -15])
         ========================================================================= */}
      <group position={[0, 1.0, -30.0]}>
        {/* Central Pedestrian Arcade Paving (Width 8m, Length 30m, Z in [-15, 15]) */}
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[8.0, 30.0]} />
          <primitive object={materials.promenadePaving} attach="material" />
        </mesh>

        {/* West Commercial Wing (2 Floors, Boutiques & Tailor) */}
        <group position={[-12.0, 0, 0]}>
          <mesh position={[0, 4.0, 0]} castShadow receiveShadow>
            <boxGeometry args={[14.0, 8.0, 30.0]} />
            <primitive object={materials.whiteStucco} attach="material" />
          </mesh>
          {/* Ground Floor Storefront Glass Vitrines */}
          <mesh position={[6.95, 2.0, 0]} castShadow>
            <boxGeometry args={[0.1, 3.2, 28.0]} />
            <primitive object={materials.seaSaltGlass} attach="material" />
          </mesh>
          {/* Period Shop Fascias & Signage */}
          <mesh position={[7.05, 3.8, -8.0]} castShadow>
            <boxGeometry args={[0.15, 0.75, 8.0]} />
            <primitive object={materials.terracottaStucco} attach="material" />
          </mesh>
          <mesh position={[7.05, 3.8, 4.0]} castShadow>
            <boxGeometry args={[0.15, 0.75, 10.0]} />
            <primitive object={materials.oxidizedBrass} attach="material" />
          </mesh>
        </group>

        {/* East Commercial Wing (2 Floors, Cafe & Pharmacy) */}
        <group position={[12.0, 0, 0]}>
          <mesh position={[0, 4.0, 0]} castShadow receiveShadow>
            <boxGeometry args={[14.0, 8.0, 30.0]} />
            <primitive object={materials.whiteStucco} attach="material" />
          </mesh>
          <mesh position={[-6.95, 2.0, 0]} castShadow>
            <boxGeometry args={[0.1, 3.2, 28.0]} />
            <primitive object={materials.seaSaltGlass} attach="material" />
          </mesh>
          <mesh position={[-7.05, 3.8, 0]} castShadow>
            <boxGeometry args={[0.15, 0.75, 12.0]} />
            <primitive object={materials.terracottaStucco} attach="material" />
          </mesh>
        </group>

        {/* Glazed Barrel-Vault Skylight Canopy over Central Arcade */}
        <group position={[0, 8.2, 0]}>
          <mesh position={[0, 0.8, 0]} rotation={[0, 0, 0]}>
            <cylinderGeometry args={[4.2, 4.2, 30.0, 16, 1, true, 0, Math.PI]} />
            <primitive object={materials.seaSaltGlass} attach="material" />
          </mesh>
          {/* Structural Steel Rib Trusses */}
          {[-12, -6, 0, 6, 12].map((rz) => (
            <mesh key={`arcade-rib-${rz}`} position={[0, 0.8, rz]}>
              <cylinderGeometry args={[4.25, 4.25, 0.25, 16, 1, true, 0, Math.PI]} />
              <primitive object={materials.rustedSteel} attach="material" />
            </mesh>
          ))}
        </group>
      </group>

      {/* =========================================================================
          2. CINEMA REX (Modernist Cinema & Explorable Auditorium, X: [22, 55], Z: [-50, -20])
         ========================================================================= */}
      <group position={[38.5, 1.0, -35.0]}>
        {/* Main Cinema Auditorium Hall Structure (33m x 11m x 30m) */}
        <mesh position={[0, 5.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[32.0, 11.0, 28.0]} />
          <primitive object={materials.agedConcrete} attach="material" />
        </mesh>

        {/* Cantilevered Cinema Marquee Canopy (South toward Boulevard) */}
        <group position={[0, 4.2, 14.5]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[18.0, 0.5, 5.0]} />
            <primitive object={materials.agedConcrete} attach="material" />
          </mesh>
          {/* Cinema Rex Marquee Fascia with Neon Frame */}
          <mesh position={[0, 0.45, 2.55]} castShadow>
            <boxGeometry args={[18.2, 0.8, 0.1]} />
            <primitive object={materials.terracottaStucco} attach="material" />
          </mesh>
          {/* Ticket Kiosk Booth with Brass Speaking Grill */}
          <group position={[0, -2.6, 1.5]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[2.8, 2.6, 2.4]} />
              <primitive object={materials.aluminumFrame} attach="material" />
            </mesh>
            <mesh position={[0, 0.4, 1.25]}>
              <boxGeometry args={[1.8, 1.1, 0.05]} />
              <primitive object={materials.seaSaltGlass} attach="material" />
            </mesh>
          </group>
        </group>

        {/* Explorable Sloped Auditorium Interior (Y = 1.0 to 4.5) */}
        <group position={[0, 0, -2.0]}>
          {/* Cinema Screen (White Projection Canvas at North Wall) */}
          <mesh position={[0, 4.5, -13.6]}>
            <boxGeometry args={[16.0, 7.5, 0.1]} />
            <primitive object={materials.whiteStucco} attach="material" />
          </mesh>
          {/* Tiered / Raked Floor Seating Rows */}
          {Array.from({ length: 7 }).map((_, rowIdx) => {
            const rowZ = -8.0 + rowIdx * 2.8;
            const rowY = rowIdx * 0.35 + 0.2;
            return (
              <group key={`cinema-row-${rowIdx}`} position={[0, rowY, rowZ]}>
                {/* Concrete Tier Riser */}
                <mesh position={[0, 0, 0]} castShadow receiveShadow>
                  <boxGeometry args={[22.0, 0.35, 2.6]} />
                  <primitive object={materials.agedConcrete} attach="material" />
                </mesh>
                {/* Velvet Fold-Up Theater Seating Blocks */}
                {[-7, -3.5, 0, 3.5, 7].map((seatX, sIdx) => (
                  <mesh key={`seat-${sIdx}`} position={[seatX, 0.45, 0]} castShadow>
                    <boxGeometry args={[2.2, 0.65, 0.75]} />
                    <primitive object={materials.terracottaStucco} attach="material" />
                  </mesh>
                ))}
              </group>
            );
          })}
        </group>
      </group>

      {/* =========================================================================
          3. COMMERCIAL BANK OF KALYRA (X: [-42, -22], Z: [-65, -45])
         ========================================================================= */}
      <group position={[-32.0, 1.0, -55.0]}>
        {/* Neoclassical-Modernist Banking Hall Structure */}
        <mesh position={[0, 4.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[19.0, 9.0, 18.0]} />
          <primitive object={materials.limestoneSeawall} attach="material" />
        </mesh>
        {/* Classical Entrance Portico & Fluted Columns */}
        <group position={[0, 0, 9.5]}>
          {/* Triangular Pediment */}
          <mesh position={[0, 8.2, 0]} castShadow>
            <boxGeometry args={[19.5, 1.6, 2.5]} />
            <primitive object={materials.limestoneSeawall} attach="material" />
          </mesh>
          {/* Fluted Stone Columns Array */}
          {[-7.5, -2.5, 2.5, 7.5].map((colX) => (
            <mesh key={`bank-col-${colX}`} position={[colX, 3.6, 0.8]} castShadow>
              <cylinderGeometry args={[0.55, 0.6, 7.2, 16]} />
              <primitive object={materials.limestoneSeawall} attach="material" />
            </mesh>
          ))}
        </group>
        {/* Interior Vault Heavy Steel Circular Door */}
        <group position={[0, 1.6, -7.5]}>
          <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[1.4, 1.4, 0.45, 24]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>
          {/* Vault Locking Wheel & Spokes */}
          <mesh position={[0, 0, 0.3]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.55, 0.55, 0.1, 16]} />
            <primitive object={materials.aluminumFrame} attach="material" />
          </mesh>
        </group>
      </group>
    </group>
  );
}
