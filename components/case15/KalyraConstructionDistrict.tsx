"use client";

import React from "react";
import * as THREE from "three";
import { KalyraMaterials } from "./kalyraMaterials";

export interface KalyraConstructionDistrictProps {
  materials: KalyraMaterials;
}

/**
 * Abandoned Construction District (District F):
 * 1. Golden Sands Tower Phase II (12-Story Raw Reinforced Concrete Frame, X in [-135, -70], Z in [-135, -80], 38m height)
 *    Caught mid-construction during the July 1974 freeze: exposed rebar dowels, timber formwork, crane mast, tile pallets.
 * 2. Contractor Site Office Shack & Concrete Batching Plant
 */
export default function KalyraConstructionDistrict({ materials }: KalyraConstructionDistrictProps) {
  // 12 Floor levels elevations
  const slabLevels = Array.from({ length: 12 }).map((_, i) => i * 3.2);

  return (
    <group name="kalyra-construction-district">
      {/* =========================================================================
          1. GOLDEN SANDS TOWER PHASE II (12-Story Skeletal Frame)
         ========================================================================= */}
      <group position={[-102.5, 1.0, -107.5]}>
        {/* Structural Column Array (4 x 4 Grid across 50m x 45m Footprint) */}
        {[-22, -7.5, 7.5, 22].map((cx) =>
          [-18, -6, 6, 18].map((cz) => (
            <group key={`skelet-col-${cx}-${cz}`} position={[cx, 19.0, cz]}>
              {/* Cast Reinforced Concrete Column */}
              <mesh castShadow receiveShadow>
                <boxGeometry args={[1.2, 38.0, 1.2]} />
                <primitive object={materials.agedConcrete} attach="material" />
              </mesh>
              {/* Exposed Protruding Vertical Rebar Dowels on Top Column Head */}
              <mesh position={[0, 19.8, 0]} castShadow>
                <cylinderGeometry args={[0.03, 0.03, 1.8, 6]} />
                <primitive object={materials.rustedSteel} attach="material" />
              </mesh>
            </group>
          ))
        )}

        {/* 12 Open Reinforced Concrete Floor Plates (Zero solid exterior walls!) */}
        {slabLevels.map((slabY, sIdx) => (
          <group key={`skelet-slab-${sIdx}`} position={[0, slabY, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[48.0, 0.45, 40.0]} />
              <primitive object={materials.agedConcrete} attach="material" />
            </mesh>
            {/* Wooden Timber Shuttering / Formwork Planks on Upper Construction Levels */}
            {sIdx >= 7 && (
              <group position={[0, 0.6, 20.1]}>
                <mesh castShadow>
                  <boxGeometry args={[48.2, 1.2, 0.08]} />
                  <primitive object={materials.woodTeak} attach="material" />
                </mesh>
              </group>
            )}
          </group>
        ))}

        {/* Central Concrete Elevator Shear Core (X in [-5, 5], Z in [-5, 5]) */}
        <mesh position={[0, 19.0, 0]} castShadow receiveShadow>
          <boxGeometry args={[8.0, 38.0, 8.0]} />
          <primitive object={materials.spalledConcrete} attach="material" />
        </mesh>

        {/* Stacks of Red Clay Hollow Building Blocks on Ground & Lower Slabs */}
        {[-14, 14].map((px) => (
          <group key={`pallet-${px}`} position={[px, 0.6, 14.0]}>
            <mesh position={[0, 0.4, 0]} castShadow>
              <boxGeometry args={[2.4, 0.8, 2.4]} />
              <primitive object={materials.terracottaTiles} attach="material" />
            </mesh>
          </group>
        ))}

        {/* Stationary Tower Crane Mast Base & Lattice Steel Trusses */}
        <group position={[18.0, 0, -14.0]}>
          <mesh position={[0, 20.0, 0]} castShadow>
            <boxGeometry args={[2.4, 40.0, 2.4]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>
          {/* Horizontal Jib Arm at Top (Y = 40m) */}
          <mesh position={[-12.0, 40.5, 0]} castShadow>
            <boxGeometry args={[28.0, 1.4, 1.4]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>
        </group>
      </group>

      {/* =========================================================================
          2. CONTRACTOR SITE OFFICE SHACK & CONCRETE MIXER
         ========================================================================= */}
      <group position={[-75.0, 1.0, -90.0]}>
        {/* Corrugated Steel & Timber Site Shack */}
        <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.5, 3.0, 4.5]} />
          <primitive object={materials.aluminumFrame} attach="material" />
        </mesh>
        {/* Architect's Drafting Table with Blueprints */}
        <mesh position={[0, 1.1, 0]} rotation={[0.2, 0, 0]}>
          <boxGeometry args={[1.8, 0.05, 1.2]} />
          <primitive object={materials.woodTeak} attach="material" />
        </mesh>
        {/* Diesel Concrete Mixer Machine */}
        <group position={[8.0, 0, 0]}>
          <mesh position={[0, 1.1, 0]} rotation={[0.4, 0, 0]} castShadow>
            <cylinderGeometry args={[0.9, 0.7, 1.8, 12]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>
          <mesh position={[0, 0.4, 0]} castShadow>
            <boxGeometry args={[1.8, 0.8, 1.8]} />
            <primitive object={materials.agedConcrete} attach="material" />
          </mesh>
        </group>
      </group>
    </group>
  );
}
