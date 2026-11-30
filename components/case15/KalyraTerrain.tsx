"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { KalyraMaterials } from "./kalyraMaterials";

export interface KalyraTerrainProps {
  materials: KalyraMaterials;
}

/**
 * Kalyra Terrain, Coastline & Urban Ground Infrastructure:
 * 1. Mediterranean Sea Basin (1400m x 700m continuous surface to horizon)
 * 2. Sloped Sandy Beach with natural dunes, driftwood, and weathered lifeguard tower
 * 3. Precast Limestone Seawall with Balustrades & Beach Access Stairs
 * 4. Leoforos Poseidonos: Asphalt Boulevard with Raised Curbs, Zebra Crosswalks, Manholes & Sand Drifts
 * 5. Paved Promenade with Pavers & Street Drainage Outfalls
 */
export default function KalyraTerrain({ materials }: KalyraTerrainProps) {
  // Procedural geometry for continuous shoreline & beach slope
  const beachGeometry = useMemo(() => {
    // 32 segments across X, 24 segments along Z
    const geom = new THREE.PlaneGeometry(320, 55, 32, 24);
    geom.rotateX(-Math.PI / 2);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      // z is in [-27.5, 27.5], map to actual beach coords Z: [65, 120]
      const t = (z + 27.5) / 55.0; // 0 at promenade edge, 1 at sea waterline
      const y = THREE.MathUtils.lerp(1.0, -0.85, t) + Math.sin(pos.getX(i) * 0.08) * 0.12;
      pos.setY(i, y);
    }
    geom.computeVertexNormals();
    return geom;
  }, []);

  return (
    <group name="kalyra-terrain-and-shoreline">
      {/* =========================================================================
          1. MEDITERRANEAN SEA WATER SURFACE (Continuous Horizon)
         ========================================================================= */}
      <mesh position={[0, -1.2, 450]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1400, 700, 32, 32]} />
        <primitive object={materials.seaWater} attach="material" />
      </mesh>

      {/* Gentle Shoreline Surf / Foam Line (Z = 117.5) */}
      <mesh position={[0, -0.68, 117.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[340, 2.4]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.65} />
      </mesh>

      {/* =========================================================================
          2. SANDY BEACH SLOPE & DUNES (Z: 65 to 120)
         ========================================================================= */}
      <mesh
        geometry={beachGeometry}
        position={[0, 0, 92.5]}
        receiveShadow
      >
        <primitive object={materials.beachSand} attach="material" />
      </mesh>

      {/* Wet Sand Shoreline Band at Water's Edge (Z: 110 to 125) */}
      <mesh position={[0, -0.75, 117.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[320, 16]} />
        <primitive object={materials.wetSand} attach="material" />
      </mesh>

      {/* Weathered Wooden Lifeguard Observation Tower on Beach */}
      <group position={[25.0, 0.4, 92.0]}>
        {/* Timber Support Legs */}
        {[-1.2, 1.2].map((lx) =>
          [-1.2, 1.2].map((lz) => (
            <mesh key={`lg-leg-${lx}-${lz}`} position={[lx, 1.6, lz]} castShadow>
              <boxGeometry args={[0.15, 3.2, 0.15]} />
              <primitive object={materials.weatheredTeak} attach="material" />
            </mesh>
          ))
        )}
        {/* Elevated Lookout Platform (Y = 3.2) */}
        <mesh position={[0, 3.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.8, 0.15, 2.8]} />
          <primitive object={materials.weatheredTeak} attach="material" />
        </mesh>
        {/* Safety Railing */}
        <mesh position={[0, 3.75, 1.3]} castShadow>
          <boxGeometry args={[2.8, 0.85, 0.08]} />
          <primitive object={materials.weatheredTeak} attach="material" />
        </mesh>
        {/* Lookout Chair */}
        <mesh position={[0, 3.7, -0.4]} castShadow>
          <boxGeometry args={[0.8, 0.8, 0.8]} />
          <primitive object={materials.whiteStucco} attach="material" />
        </mesh>
      </group>

      {/* Beach Umbrella Skeletons on Sand */}
      {[-75, -25, 45, 95].map((umbX, i) => (
        <group key={`beach-umb-${i}`} position={[umbX, 0.2, 82.0]}>
          <mesh position={[0, 1.1, 0]} castShadow>
            <cylinderGeometry args={[0.03, 0.03, 2.2, 8]} />
            <primitive object={materials.rustedSteel} attach="material" />
          </mesh>
          <mesh position={[0, 2.1, 0]} castShadow>
            <coneGeometry args={[1.4, 0.45, 8, 1, true]} />
            <primitive object={materials.vintageFabric} attach="material" />
          </mesh>
        </group>
      ))}

      {/* =========================================================================
          3. CONCRETE SEAWALL, PROMENADE & BALUSTRADES (Along Z = 64.5)
         ========================================================================= */}
      <mesh position={[0, 0.4, 64.8]} castShadow receiveShadow>
        <boxGeometry args={[300, 1.8, 1.2]} />
        <primitive object={materials.limestoneSeawall} attach="material" />
      </mesh>

      {/* Promenade Balustrade Railings with Openings for Beach Stairs */}
      {[-100, -30, 30, 100].map((x, idx) => (
        <group key={`balustrade-${idx}`} position={[x, 1.45, 64.5]}>
          <mesh castShadow>
            <boxGeometry args={[56, 0.9, 0.25]} />
            <primitive object={materials.agedConcrete} attach="material" />
          </mesh>
          {Array.from({ length: 14 }).map((_, bIdx) => (
            <mesh
              key={bIdx}
              position={[(bIdx - 6.5) * 3.8, 0, 0]}
              castShadow
            >
              <cylinderGeometry args={[0.08, 0.08, 0.8, 8]} />
              <primitive object={materials.limestoneSeawall} attach="material" />
            </mesh>
          ))}
        </group>
      ))}

      {/* Beach Access Stairs at X = -60, X = 0, X = 60 */}
      {[-60, 0, 60].map((stairX) => (
        <group key={`beach-stairs-${stairX}`} position={[stairX, 0.4, 68.0]}>
          {Array.from({ length: 6 }).map((_, stepIdx) => (
            <mesh
              key={stepIdx}
              position={[0, -stepIdx * 0.22, stepIdx * 0.8]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[5.5, 0.22, 0.85]} />
              <primitive object={materials.agedConcrete} attach="material" />
            </mesh>
          ))}
        </group>
      ))}

      {/* Stormwater Drainage Outfalls piercing the seawall onto the beach */}
      {[-80, 25, 80].map((pipeX) => (
        <group key={`drain-outfall-${pipeX}`} position={[pipeX, -0.1, 65.5]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.7, 0.7, 2.4, 16, 1, true]} />
            <primitive object={materials.culvertConcrete} attach="material" />
          </mesh>
          <mesh position={[0, -0.6, 2.5]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[2.0, 16]} />
            <primitive object={materials.wetSand} attach="material" />
          </mesh>
        </group>
      ))}

      {/* =========================================================================
          4. COASTAL PROMENADE PAVING (Z in [50, 64.5])
         ========================================================================= */}
      <mesh position={[0, 0.99, 57.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[300, 14.5]} />
        <primitive object={materials.promenadePaving} attach="material" />
      </mesh>

      {/* Raised Granite Curb separating Promenade from Boulevard Roadway */}
      <mesh position={[0, 1.08, 50.1]} castShadow receiveShadow>
        <boxGeometry args={[300, 0.18, 0.35]} />
        <primitive object={materials.limestoneSeawall} attach="material" />
      </mesh>

      {/* =========================================================================
          5. COASTAL BOULEVARD ROADWAY (Leoforos Poseidonos, Z in [30, 50])
         ========================================================================= */}
      
      {/* South Carriage Lane (Z in [40, 50]) */}
      <mesh position={[0, 0.98, 45.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[300, 10.0]} />
        <primitive object={materials.asphaltRoad} attach="material" />
      </mesh>

      {/* Painted White Pedestrian Crosswalk Stripes (Zebra Crossing at X = 0) */}
      {[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((zX, i) => (
        <mesh key={`crosswalk-s-${i}`} position={[zX, 0.99, 45.0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.6, 8.5]} />
          <meshBasicMaterial color="#dedede" />
        </mesh>
      ))}

      {/* Sand drifts accumulated on asphalt roadway */}
      {[-70, -15, 45, 95].map((driftX, i) => (
        <mesh
          key={`sand-drift-${i}`}
          position={[driftX, 1.01, 46.5]}
          rotation={[-Math.PI / 2, 0, Math.sin(driftX) * 0.3]}
        >
          <planeGeometry args={[14, 5.0]} />
          <primitive object={materials.beachSand} attach="material" />
        </mesh>
      ))}

      {/* Central Boulevard Median Island (Z = 40.0) */}
      <mesh position={[0, 1.12, 40.0]} castShadow receiveShadow>
        <boxGeometry args={[280, 0.25, 1.8]} />
        <primitive object={materials.limestoneSeawall} attach="material" />
      </mesh>

      {/* North Carriage Lane (Z in [30, 40]) */}
      <mesh position={[0, 0.98, 35.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[300, 10.0]} />
        <primitive object={materials.asphaltRoad} attach="material" />
      </mesh>

      {/* Raised North Curb separating Boulevard from Hotel Sidewalk */}
      <mesh position={[0, 1.08, 30.0]} castShadow receiveShadow>
        <boxGeometry args={[300, 0.18, 0.35]} />
        <primitive object={materials.limestoneSeawall} attach="material" />
      </mesh>

      {/* Hotel Sidewalk & Forecourt Pavement (Z in [22, 30]) */}
      <mesh position={[0, 1.01, 26.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[300, 8.0]} />
        <primitive object={materials.promenadePaving} attach="material" />
      </mesh>

      {/* Cast-Iron Sewer Manhole Covers */}
      {[-40, 0, 40, 80].map((mhX) => (
        <mesh key={`manhole-${mhX}`} position={[mhX, 0.99, 36.0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.42, 16]} />
          <primitive object={materials.rustedSteel} attach="material" />
        </mesh>
      ))}

      {/* =========================================================================
          6. URBAN CORE GROUND PLANE & PLAZAS (Z in [-140, 22])
         ========================================================================= */}
      <mesh position={[0, 0.97, -59.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[300, 162]} />
        <primitive object={materials.asphaltRoad} attach="material" />
      </mesh>

      {/* Municipal Plaza Stone Paving (Civic Center, X: [65, 110], Z: [-20, 5]) */}
      <mesh position={[87.5, 1.02, -7.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[45, 25]} />
        <primitive object={materials.promenadePaving} attach="material" />
      </mesh>

      {/* Construction Site Gravel & Red Soil (X: [-135, -70], Z: [-135, -80]) */}
      <mesh position={[-102.5, 1.01, -107.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[65, 55]} />
        <primitive object={materials.wetSand} attach="material" />
      </mesh>
    </group>
  );
}
