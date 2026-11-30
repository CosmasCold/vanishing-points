"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { KalyraMaterials } from "./kalyraMaterials";

export interface KalyraVegetationProps {
  materials: KalyraMaterials;
}

/**
 * Mediterranean Coastal Flora (Botanically Plausible & Varied):
 * 1. Phoenix dactylifera (Date Palms with segmented curved trunks, dead-frond skirts, and gravity-drooped crown)
 * 2. Pinus pinea (Mediterranean Stone Pines with umbrella canopies)
 * 3. Cupressus sempervirens (Multi-lobed feathered Italian Cypress spires, zero geometric cones)
 * 4. Bougainvillea spectabilis (Cascading magenta vine blossom clusters)
 * 5. Nerium oleander (Dense coastal shrubs with floral heads)
 * 6. Wild coastal grasses sprouting through asphalt cracks
 */
export default function KalyraVegetation({ materials }: KalyraVegetationProps) {
  // Date Palm Tree coordinates along Poseidonos Boulevard & Grand Hotel forecourt
  const palmCoords: [number, number, number][] = [
    [-110, 42, 0.05], [-80, 42, -0.06], [-50, 42, 0.04], [-20, 42, -0.04],
    [10, 42, 0.06], [40, 42, -0.05], [70, 42, 0.04], [100, 42, -0.03],
    [-28, 25, 0.02], [8, 25, -0.03], [-110, 20, 0.04], [60, 42, -0.04],
  ];

  // Italian Cypress coordinates around villas & Town Hall plaza
  const cypressCoords: [number, number][] = [
    [-130, -12], [-115, -12], [-130, -48], [-110, -48],
    [68, -2], [105, -2], [68, -18], [105, -18],
    [-48, -25], [52, -25],
  ];

  // Mediterranean Umbrella Stone Pines (Pinus pinea)
  const pineCoords: [number, number, number][] = [
    [-60, -70, 0.05], [110, -60, -0.04], [-120, -90, 0.06], [85, 35, -0.03],
  ];

  // Bougainvillea climbing vine patches over walls
  const bougainvilleaCoords: [number, number, number][] = [
    [-122, 2.8, -14.5], // Villa Jasmine wall
    [-120, 2.6, -53.5], // Villa Levanda wall
    [-38, 2.4, 25.0],   // Grand Hotel garden wall
    [-80, 2.2, 45.0],   // Sandy Beach pool wall
  ];

  // Build curved palm frond geometry with natural parabolic droop
  const frondGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(0.32, 1.8, 0.0, 4.4);
    shape.quadraticCurveTo(-0.32, 1.8, 0, 0);
    const geom = new THREE.ShapeGeometry(shape);
    geom.rotateX(-Math.PI / 2);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const normZ = Math.min(1.0, Math.max(0.0, Math.abs(z) / 4.4));
      const droop = Math.pow(normZ, 2.0) * 1.25;
      pos.setY(i, -droop);
    }
    geom.computeVertexNormals();
    geom.computeBoundingBox();
    geom.computeBoundingSphere();
    return geom;
  }, []);

  return (
    <group name="kalyra-vegetation">
      {/* =========================================================================
          1. MEDITERRANEAN DATE PALMS (Phoenix dactylifera)
         ========================================================================= */}
      {palmCoords.map(([px, pz, tilt], idx) => (
        <group key={`palm-${idx}`} position={[px, 1.0, pz]} rotation={[tilt, idx * 0.7, 0]}>
          {/* Base Root Flare */}
          <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.42, 0.62, 0.7, 10]} />
            <primitive object={materials.palmTrunk} attach="material" />
          </mesh>
          {/* Lower Segmented Trunk Section */}
          <mesh position={[0, 2.6, 0.05]} rotation={[0.03, 0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.36, 0.42, 3.8, 10]} />
            <primitive object={materials.palmTrunk} attach="material" />
          </mesh>
          {/* Upper Tapered Curved Trunk Section */}
          <mesh position={[0, 6.2, 0.15]} rotation={[0.04, 0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.3, 0.36, 3.6, 10]} />
            <primitive object={materials.palmTrunk} attach="material" />
          </mesh>

          {/* Dried Hanging Dead-Frond Skirt */}
          <group position={[0, 7.8, 0.2]}>
            {Array.from({ length: 12 }).map((_, dIdx) => {
              const rotY = (dIdx / 12) * Math.PI * 2;
              return (
                <mesh
                  key={`dead-${dIdx}`}
                  rotation={[1.4, rotY, 0]}
                  position={[0, -0.3, 0]}
                  scale={[0.8, 0.8, 0.55]}
                  castShadow
                >
                  <primitive object={frondGeometry} attach="geometry" />
                  <primitive object={materials.woodTeak} attach="material" />
                </mesh>
              );
            })}
          </group>

          {/* Living Green Crown (Tiered Arching Fronds) */}
          <group position={[0, 8.2, 0.2]}>
            {/* Lower Tier: Arching horizontal fronds */}
            {Array.from({ length: 8 }).map((_, fIdx) => {
              const rotY = (fIdx / 8) * Math.PI * 2 + 0.2;
              return (
                <mesh
                  key={`frond-low-${fIdx}`}
                  rotation={[0.35, rotY, 0]}
                  scale={[1.15, 1.0, 1.15]}
                  castShadow
                >
                  <primitive object={frondGeometry} attach="geometry" />
                  <primitive object={materials.palmFrond} attach="material" />
                </mesh>
              );
            })}

            {/* Middle Tier: Ascending and arching fronds */}
            {Array.from({ length: 8 }).map((_, fIdx) => {
              const rotY = (fIdx / 8) * Math.PI * 2 + 0.6;
              return (
                <mesh
                  key={`frond-mid-${fIdx}`}
                  rotation={[0.7, rotY, 0]}
                  scale={[0.95, 1.0, 1.0]}
                  position={[0, 0.25, 0]}
                  castShadow
                >
                  <primitive object={frondGeometry} attach="geometry" />
                  <primitive object={materials.palmFrond} attach="material" />
                </mesh>
              );
            })}

            {/* Upper Tier: Emerging spear fronds */}
            {Array.from({ length: 6 }).map((_, fIdx) => {
              const rotY = (fIdx / 6) * Math.PI * 2;
              return (
                <mesh
                  key={`frond-up-${fIdx}`}
                  rotation={[1.1, rotY, 0]}
                  scale={[0.75, 1.0, 0.85]}
                  position={[0, 0.45, 0]}
                  castShadow
                >
                  <primitive object={frondGeometry} attach="geometry" />
                  <primitive object={materials.palmFrond} attach="material" />
                </mesh>
              );
            })}
          </group>
        </group>
      ))}

      {/* =========================================================================
          2. ITALIAN CYPRESSES (Cupressus sempervirens) - Multi-Lobed Natural Spires
         ========================================================================= */}
      {cypressCoords.map(([cx, cz], idx) => (
        <group key={`cypress-${idx}`} position={[cx, 1.0, cz]}>
          {/* Base Trunk */}
          <mesh position={[0, 0.6, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.26, 1.2, 8]} />
            <primitive object={materials.palmTrunk} attach="material" />
          </mesh>
          {/* Overlapping organic foliage lobes (replaces primitive geometric cones) */}
          {[1.8, 3.8, 5.8, 7.6, 9.2].map((lobY, lIdx) => {
            const rad = (1.1 - lIdx * 0.16) * (1.0 + (lIdx % 2 === 0 ? 0.08 : -0.08));
            return (
              <mesh key={`lobe-${lIdx}`} position={[0, lobY, 0]} scale={[1.0, 1.35, 1.0]} castShadow receiveShadow>
                <sphereGeometry args={[rad, 12, 10]} />
                <primitive object={materials.cypressNeedle} attach="material" />
              </mesh>
            );
          })}
        </group>
      ))}

      {/* =========================================================================
          3. MEDITERRANEAN STONE PINES (Pinus pinea) - Broad Umbrella Canopies
         ========================================================================= */}
      {pineCoords.map(([px, pz, tilt], idx) => (
        <group key={`stone-pine-${idx}`} position={[px, 1.0, pz]} rotation={[tilt, idx * 1.2, 0]}>
          {/* Rugged Textured Pine Trunk */}
          <mesh position={[0, 3.8, 0]} castShadow>
            <cylinderGeometry args={[0.35, 0.55, 7.6, 8]} />
            <primitive object={materials.palmTrunk} attach="material" />
          </mesh>
          {/* Umbrella Flat Canopy Crown (Y = 8.5 to 11.5) */}
          <mesh position={[0, 8.5, 0]} scale={[1.0, 0.45, 1.0]} castShadow receiveShadow>
            <sphereGeometry args={[5.2, 16, 12]} />
            <primitive object={materials.cypressNeedle} attach="material" />
          </mesh>
        </group>
      ))}

      {/* =========================================================================
          4. FLOWERING BOUGAINVILLEA VINES (Magenta Cascades over Walls)
         ========================================================================= */}
      {bougainvilleaCoords.map(([bx, by, bz], idx) => (
        <group key={`boug-${idx}`} position={[bx, by, bz]}>
          <mesh castShadow>
            <boxGeometry args={[3.2, 1.8, 0.6]} />
            <primitive object={materials.bougainvilleaBract} attach="material" />
          </mesh>
          <mesh position={[0.4, -0.6, 0.2]} castShadow>
            <boxGeometry args={[2.4, 1.2, 0.5]} />
            <primitive object={materials.bougainvilleaBract} attach="material" />
          </mesh>
        </group>
      ))}

      {/* =========================================================================
          5. COASTAL OLEANDER SHRUBS & CRACK WEEDS
         ========================================================================= */}
      {[-90, -45, 15, 65, 110].map((ox, idx) => (
        <group key={`oleander-${idx}`} position={[ox, 1.0, 48.5]}>
          <mesh position={[0, 0.75, 0]} scale={[1.2, 0.9, 1.1]} castShadow>
            <sphereGeometry args={[1.1, 10, 8]} />
            <primitive object={materials.oleanderLeaf} attach="material" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
