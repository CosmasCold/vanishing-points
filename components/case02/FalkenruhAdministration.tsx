"use client";

import React from "react";
import * as THREE from "three";
import { FalkenruhMaterials } from "./falkenruhMaterials";

export interface FalkenruhAdministrationProps {
  materials: FalkenruhMaterials;
}

/**
 * Building E: Administration & Records (Verwaltungsgebäude)
 * Coordinates: X in [60, 115], Z in [-55, -15]
 * Center: X = 87.5, Z = -35.0
 * 
 * Includes:
 * - Administrative Reception & Registry Office (Erdgeschoss Y = 1.2m).
 * - Director's Office with walnut desk, period furnishings, and archival safe.
 * - Central Clinical Records Archive with rows of wooden document shelving.
 * - Basement Access Stairs descending to Y = -3.5m.
 * - Subterranean Vault with heavy iron grille gate and classified archive crates.
 */
export default function FalkenruhAdministration({ materials }: FalkenruhAdministrationProps) {
  return (
    <group name="falkenruh-administration" position={[87.5, 0, -35.0]}>
      {/* =========================================================================
          1. PLINTH & EXTERIOR WALLS
         ========================================================================= */}
      {/* Plinth (Y = 0.0 to 1.2) */}
      <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[55.0, 1.2, 40.0]} />
        <primitive object={materials.redAccentBrick} attach="material" />
      </mesh>

      {/* Exterior Yellow Brick Walls (Y = 1.2 to 10.5) */}
      {/* South Wall with Portal Cutout */}
      <mesh position={[-14.0, 5.8, 19.6]} castShadow receiveShadow>
        <boxGeometry args={[26.0, 9.2, 0.8]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>
      <mesh position={[14.0, 5.8, 19.6]} castShadow receiveShadow>
        <boxGeometry args={[26.0, 9.2, 0.8]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>
      <mesh position={[0, 8.2, 19.6]} castShadow receiveShadow>
        <boxGeometry args={[6.0, 4.4, 0.8]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>
      {/* North Wall */}
      <mesh position={[0, 5.8, -19.6]} castShadow receiveShadow>
        <boxGeometry args={[54.0, 9.2, 0.8]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>
      {/* West & East End Walls */}
      <mesh position={[-27.1, 5.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.8, 9.2, 39.0]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>
      <mesh position={[27.1, 5.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.8, 9.2, 39.0]} />
        <primitive object={materials.yellowBrick} attach="material" />
      </mesh>

      {/* Entrance Portico Pediment */}
      <group position={[0, 1.2, 20.2]}>
        <mesh position={[-2.2, 1.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.5, 3.6, 0.5]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        <mesh position={[2.2, 1.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.5, 3.6, 0.5]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        <mesh position={[0, 3.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.4, 0.5, 0.7]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        {/* Plaque: "VERWALTUNG & ARCHIV" */}
        <mesh position={[0, 4.3, 0.05]}>
          <boxGeometry args={[3.6, 0.45, 0.1]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          2. GROUND FLOOR REGISTRY & ARCHIVE INTERIOR (Y = 1.2)
         ========================================================================= */}
      {/* Parquet Floor */}
      <mesh position={[0, 1.205, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[52.0, 38.0]} />
        <primitive object={materials.herringboneParquet} attach="material" />
      </mesh>

      {/* Central Medical Records Archive (Krankenakten-Archiv, X in [-10, 12], Z in [-12, 8]) */}
      <group position={[0, 1.2, -2.0]}>
        {/* 6 Tall Double-Sided Oak Document Shelving Ranges */}
        {[-8, -4, 0, 4, 8].map((sx) => (
          <group key={`shelf-${sx}`} position={[sx, 1.4, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.7, 2.8, 12.0]} />
              <primitive object={materials.herringboneParquet} attach="material" />
            </mesh>
            {/* Rows of Cardboard Archive Boxes & Ledger Binders */}
            {[-4, -2, 0, 2, 4].map((bz) => (
              <mesh key={`binder-${bz}`} position={[0, 0.8, bz]}>
                <boxGeometry args={[0.72, 0.35, 1.6]} />
                <primitive object={materials.agedPlaster} attach="material" />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* Director's Executive Office (Direktorenzimmer, West Wing, X in [-22, -12], Z in [2, 16]) */}
      <group position={[-18.0, 1.2, 9.0]}>
        {/* Executive Oak Desk */}
        <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.9, 0.84, 1.1]} />
          <primitive object={materials.herringboneParquet} attach="material" />
        </mesh>
        {/* Green Velvet Executive Armchair */}
        <mesh position={[0, 0.5, -0.9]} castShadow>
          <boxGeometry args={[0.75, 0.9, 0.7]} />
          <primitive object={materials.greenGlazedBrick} attach="material" />
        </mesh>
        {/* Brass Desk Practical Lamp */}
        <mesh position={[0.4, 0.95, 0]}>
          <cylinderGeometry args={[0.04, 0.06, 0.25]} />
          <primitive object={materials.vintageBrass} attach="material" />
        </mesh>
        {/* Heavy Steel Wall Safe */}
        <mesh position={[-6.2, 1.2, 0]} castShadow>
          <boxGeometry args={[0.7, 1.4, 0.9]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          3. BASEMENT RECORDS VAULT (Y = -3.5m) & STAIRWELL
         ========================================================================= */}
      {/* Stone Service Stairs descending from Y = 1.2 to Y = -3.5 (X = 18.0, Z in [8, 16]) */}
      <group position={[18.0, 0, 12.0]}>
        {Array.from({ length: 16 }).map((_, stepIdx) => {
          const t = stepIdx / 15;
          const sz = 16.0 - t * 6.5;
          const sy = 1.2 - t * 4.7;
          return (
            <mesh key={`vault-step-${stepIdx}`} position={[0, sy, sz]} receiveShadow>
              <boxGeometry args={[1.6, 0.22, 0.42]} />
              <primitive object={materials.weatheredLimestone} attach="material" />
            </mesh>
          );
        })}
      </group>

      {/* Subterranean Vault Chamber Floor (Y = -3.5, X in [8, 24], Z in [-8, 8]) */}
      <group position={[16.0, -3.5, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[15.0, 15.0]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        {/* Vault Perimeter Heavy Masonry Walls */}
        <mesh position={[0, 1.4, -7.5]}>
          <boxGeometry args={[15.0, 2.8, 0.6]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        <mesh position={[0, 1.4, 7.5]}>
          <boxGeometry args={[15.0, 2.8, 0.6]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>

        {/* Heavy Wrought Iron Security Grille Gate (Ajar) */}
        <group position={[-7.4, 1.4, 0]} rotation={[0, 0.6, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.08, 2.6, 1.8]} />
            <primitive object={materials.castIron} attach="material" />
          </mesh>
        </group>

        {/* Sealed Steel File Lockers & Wooden Specimen Crates */}
        <mesh position={[3.5, 0.9, -5.5]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 1.8, 0.6]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
        <mesh position={[5.5, 0.5, 3.5]} castShadow receiveShadow>
          <boxGeometry args={[1.4, 1.0, 1.4]} />
          <primitive object={materials.herringboneParquet} attach="material" />
        </mesh>
      </group>

      {/* Main Hipped Roof Structure */}
      <mesh position={[0, 11.0, 0]} castShadow receiveShadow>
        <coneGeometry args={[32.0, 4.4, 4]} />
        <primitive object={materials.clayRoofTile} attach="material" />
      </mesh>
    </group>
  );
}
