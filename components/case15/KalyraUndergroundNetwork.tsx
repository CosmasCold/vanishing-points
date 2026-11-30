"use client";

import React from "react";
import * as THREE from "three";
import { KalyraMaterials } from "./kalyraMaterials";

export interface KalyraUndergroundNetworkProps {
  materials: KalyraMaterials;
}

export default function KalyraUndergroundNetwork({ materials }: KalyraUndergroundNetworkProps) {
  return (
    <group name="kalyra-underground-network">
      {/* =========================================================================
          1. CENTRAL MUNICIPAL STORM DRAINAGE CULVERT (Y = -3.8, Z: [-55, 75])
         ========================================================================= */}
      <group position={[5.0, -3.8, 10.0]}>
        {/* Concrete Culvert Floor with Invert Water Channel */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[6.0, 130.0]} />
          <primitive object={materials.culvertConcrete} attach="material" />
        </mesh>
        {/* Culvert Arched Vault Ceiling & Walls (Width 5.5m, Height 3.8m) */}
        <mesh position={[0, 1.9, 0]}>
          <boxGeometry args={[5.6, 3.8, 130.0]} />
          <primitive object={materials.culvertConcrete} attach="material" />
        </mesh>
        {/* Maintenance Walkway Catwalk with Steel Grate */}
        <mesh position={[1.8, 0.4, 0]} receiveShadow>
          <boxGeometry args={[1.6, 0.15, 128.0]} />
          <primitive object={materials.rustedSteel} attach="material" />
        </mesh>
        {/* Safety Pipe Handrail along Catwalk */}
        <mesh position={[0.9, 1.25, 0]} castShadow>
          <boxGeometry args={[0.08, 0.08, 128.0]} />
          <primitive object={materials.rustedSteel} attach="material" />
        </mesh>
        {/* Lateral Wall-Mounted Water Utility Conduits & Valves */}
        {[-40, -10, 20, 50].map((valvZ) => (
          <group key={`valve-${valvZ}`} position={[-2.4, 1.2, valvZ]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.2, 0.2, 1.2, 12]} />
              <primitive object={materials.rustedSteel} attach="material" />
            </mesh>
            {/* Cast Iron Handwheel */}
            <mesh position={[0.6, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.35, 0.04, 8, 16]} />
              <primitive object={materials.oxidizedBrass} attach="material" />
            </mesh>
          </group>
        ))}
        {/* Access Iron Ladder Rungs to Surface Manhole (at Z = 30) */}
        <group position={[2.5, 0, 30.0]}>
          {Array.from({ length: 9 }).map((_, rIdx) => (
            <mesh key={`rung-${rIdx}`} position={[0, 0.5 + rIdx * 0.4, 0]} castShadow>
              <boxGeometry args={[0.1, 0.06, 0.65]} />
              <primitive object={materials.rustedSteel} attach="material" />
            </mesh>
          ))}
        </group>
      </group>

      {/* =========================================================================
          2. LATERAL TUNNEL LINK TO GRAND HOTEL KALYRA BASEMENT (X: [-35, 5])
         ========================================================================= */}
      <group position={[-15.0, -3.8, 15.0]}>
        <mesh position={[0, 1.6, 0]}>
          <boxGeometry args={[35.0, 3.2, 4.0]} />
          <primitive object={materials.culvertConcrete} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          3. MUNICIPAL ELECTRICAL DISTRIBUTION VAULT (X: [65, 95], Z: [-40, -20])
         ========================================================================= */}
      <group position={[80.0, -3.8, -30.0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[26.0, 18.0]} />
          <primitive object={materials.culvertConcrete} attach="material" />
        </mesh>
        <mesh position={[0, 1.6, 0]}>
          <boxGeometry args={[26.0, 3.2, 18.0]} />
          <primitive object={materials.culvertConcrete} attach="material" />
        </mesh>
        {/* Heavy High-Voltage Cast Iron Transformer Cabinets */}
        {[-8, 0, 8].map((tX) => (
          <group key={`transf-${tX}`} position={[tX, 0.9, -4.0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[3.2, 1.8, 2.2]} />
              <primitive object={materials.oliveStucco} attach="material" />
            </mesh>
            {/* Ceramic Bushing Insulators */}
            {[-0.8, 0, 0.8].map((bX, bi) => (
              <mesh key={`insul-${bi}`} position={[bX, 1.2, 0]}>
                <cylinderGeometry args={[0.08, 0.12, 0.5, 8]} />
                <primitive object={materials.terracottaTiles} attach="material" />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    </group>
  );
}
