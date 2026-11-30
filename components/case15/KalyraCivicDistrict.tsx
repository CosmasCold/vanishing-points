"use client";

import React from "react";
import * as THREE from "three";
import { KalyraMaterials } from "./kalyraMaterials";

export interface KalyraCivicDistrictProps {
  materials: KalyraMaterials;
}

/**
 * Civic District (Dimokratias Avenue & Municipal Plaza):
 * 1. Municipal Town Hall & Public Records Office (X in [65, 110], Z in [-55, -20])
 * 2. Municipal Medical Clinic & Pharmacy (X in [115, 140], Z in [-50, -25])
 * 3. Central Municipal Plaza (Stone fountain, benches, obelisk, X in [65, 110], Z in [-20, 5])
 */
export default function KalyraCivicDistrict({ materials }: KalyraCivicDistrictProps) {
  return (
    <group name="kalyra-civic-district">
      {/* =========================================================================
          1. MUNICIPAL TOWN HALL & ARCHIVES (X: [65, 110], Z: [-55, -20])
         ========================================================================= */}
      <group position={[87.5, 1.0, -37.5]}>
        {/* Main Civic Hall Body Structure */}
        <mesh position={[0, 6.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[42.0, 13.0, 32.0]} />
          <primitive object={materials.limestoneSeawall} attach="material" />
        </mesh>

        {/* Monumental Classical Portico & Fluted Columns (South toward Plaza) */}
        <group position={[0, 0, 16.5]}>
          {/* Triangular Classical Pediment */}
          <mesh position={[0, 12.0, 0]} castShadow receiveShadow>
            <boxGeometry args={[36.0, 2.0, 5.0]} />
            <primitive object={materials.limestoneSeawall} attach="material" />
          </mesh>
          {/* 6 Fluted Classical Columns */}
          {[-15, -9, -3, 3, 9, 15].map((colX) => (
            <mesh key={`town-col-${colX}`} position={[colX, 5.5, 0]} castShadow>
              <cylinderGeometry args={[0.5, 0.55, 11.0, 16]} />
              <primitive object={materials.whiteStucco} attach="material" />
            </mesh>
          ))}
          {/* Broad Entrance Steps */}
          {Array.from({ length: 5 }).map((_, stepIdx) => (
            <mesh
              key={`town-step-${stepIdx}`}
              position={[0, stepIdx * 0.18 + 0.09, stepIdx * 0.45 + 2.5]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[34.0, 0.18, 0.5]} />
              <primitive object={materials.limestoneSeawall} attach="material" />
            </mesh>
          ))}
        </group>

        {/* Explorable Public Records Office & Municipal Archives (Ground Floor) */}
        <group position={[0, 0, 0]}>
          {/* Terrazzo Floor */}
          <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[40.0, 30.0]} />
            <primitive object={materials.terrazzoFloor} attach="material" />
          </mesh>
          {/* Clerk's Wooden Counter with Brass Rail */}
          <mesh position={[0, 0.55, 6.0]} castShadow receiveShadow>
            <boxGeometry args={[16.0, 1.1, 1.8]} />
            <primitive object={materials.woodTeak} attach="material" />
          </mesh>
          {/* Rows of Olive-Drab Metal Filing Cabinets holding 1974 Registers */}
          {[-14, -9, 9, 14].map((cabX) => (
            <group key={`archive-row-${cabX}`} position={[cabX, 0, -6.0]}>
              <mesh position={[0, 1.4, 0]} castShadow>
                <boxGeometry args={[2.8, 2.8, 1.2]} />
                <primitive object={materials.oliveStucco} attach="material" />
              </mesh>
              <mesh position={[0, 1.4, 3.5]} castShadow>
                <boxGeometry args={[2.8, 2.8, 1.2]} />
                <primitive object={materials.oliveStucco} attach="material" />
              </mesh>
            </group>
          ))}
          {/* Inspection Desk with Vintage Mechanical Typewriter & Document Ledgers */}
          <group position={[0, 0, -6.0]}>
            <mesh position={[0, 0.4, 0]} castShadow>
              <boxGeometry args={[3.2, 0.8, 1.6]} />
              <primitive object={materials.woodTeak} attach="material" />
            </mesh>
            <mesh position={[-0.6, 0.88, 0]}>
              <boxGeometry args={[0.5, 0.18, 0.45]} />
              <primitive object={materials.aluminumFrame} attach="material" />
            </mesh>
            <mesh position={[0.7, 0.84, 0]}>
              <boxGeometry args={[0.8, 0.08, 0.6]} />
              <primitive object={materials.whiteStucco} attach="material" />
            </mesh>
          </group>
        </group>
      </group>

      {/* =========================================================================
          2. MUNICIPAL MEDICAL CLINIC & PHARMACY (X: [115, 140], Z: [-50, -25])
         ========================================================================= */}
      <group position={[127.5, 1.0, -37.5]}>
        <mesh position={[0, 2.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[22.0, 5.0, 22.0]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
        {/* Medical Clinic Green Cross Signage */}
        <mesh position={[-11.05, 3.2, 0]}>
          <boxGeometry args={[0.1, 1.2, 1.2]} />
          <primitive object={materials.oliveStucco} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          3. CENTRAL MUNICIPAL PLAZA (X: [65, 110], Z: [-20, 5])
         ========================================================================= */}
      <group position={[87.5, 1.0, -7.5]}>
        {/* Paved Flagstone Public Square */}
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[44.0, 24.0]} />
          <primitive object={materials.promenadePaving} attach="material" />
        </mesh>
        {/* Dry Decorative Stone Fountain Basin with Lion Head Spouts */}
        <group position={[0, 0, 0]}>
          <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[4.2, 4.4, 0.9, 16]} />
            <primitive object={materials.limestoneSeawall} attach="material" />
          </mesh>
          <mesh position={[0, 1.4, 0]} castShadow>
            <cylinderGeometry args={[1.2, 1.4, 1.8, 12]} />
            <primitive object={materials.limestoneSeawall} attach="material" />
          </mesh>
        </group>
        {/* Perimeter Stone Benches */}
        {[-14, 14].map((bx) => (
          <group key={`plaza-bench-${bx}`} position={[bx, 0, 0]}>
            <mesh position={[0, 0.45, 0]} castShadow>
              <boxGeometry args={[1.2, 0.45, 4.2]} />
              <primitive object={materials.limestoneSeawall} attach="material" />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
