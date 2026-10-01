"use client";

import { useMemo } from "react";
import * as THREE from "three";

/**
 * Realistic Pacific Northwest Coastal Shore Pine (Pinus contorta subsp. contorta)
 *
 * Gnarled, asymmetrical wind-swept trunk leaning inland from coastal westerlies,
 * with layered horizontal evergreen boughs and weathered bark.
 */
function ShorePine({
  position,
  scale = 1,
  rotationY = 0,
  lean = 0.18,
}: {
  position: [number, number, number];
  scale?: number;
  rotationY?: number;
  lean?: number;
}) {
  const materials = useMemo(() => {
    return {
      bark: new THREE.MeshStandardMaterial({
        color: "#2e2319", // Deep weathered cedar/pine bark
        roughness: 0.90,
        metalness: 0.04,
      }),
      foliage: new THREE.MeshStandardMaterial({
        color: "#182817", // Deep Pacific shore pine needle cluster
        roughness: 0.82,
        metalness: 0.02,
      }),
      foliageHighlight: new THREE.MeshStandardMaterial({
        color: "#253b23", // Upper windward needle tips
        roughness: 0.80,
        metalness: 0.02,
      }),
    };
  }, []);

  return (
    <group position={position} scale={[scale, scale, scale]} rotation={[0, rotationY, 0]}>
      {/* 1. Gnarled Trunk (3 tapering curved segments with natural wind sweep) */}
      {/* Lower base trunk rooted into headland soil */}
      <mesh position={[0, 1.4, 0]} rotation={[0.04, 0, -lean * 0.6]} castShadow receiveShadow>
        <cylinderGeometry args={[0.22, 0.40, 2.8, 12]} />
        <primitive object={materials.bark} attach="material" />
      </mesh>
      {/* Mid trunk with characteristic coastal wind-sculpted sweep */}
      <mesh position={[lean * 0.9, 3.8, 0.1]} rotation={[0.08, 0, -lean * 1.1]} castShadow receiveShadow>
        <cylinderGeometry args={[0.16, 0.22, 2.6, 12]} />
        <primitive object={materials.bark} attach="material" />
      </mesh>
      {/* Upper crown trunk */}
      <mesh position={[lean * 2.2, 5.8, 0.2]} rotation={[0.12, 0, -lean * 1.4]} castShadow receiveShadow>
        <cylinderGeometry args={[0.09, 0.16, 2.0, 10]} />
        <primitive object={materials.bark} attach="material" />
      </mesh>

      {/* 2. Layered Windswept Foliage Boughs (Organic horizontal needle cushions) */}
      {/* Tier 1: Lower downwind sweeping branch */}
      <group position={[lean * 1.2 + 0.6, 3.2, 0.2]} rotation={[0.08, 0.2, -0.15]}>
        <mesh position={[-0.4, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.06, 0.10, 1.2, 8]} />
          <primitive object={materials.bark} attach="material" />
        </mesh>
        <mesh scale={[1.7, 0.5, 1.3]} castShadow receiveShadow>
          <sphereGeometry args={[1.0, 14, 10]} />
          <primitive object={materials.foliage} attach="material" />
        </mesh>
        <mesh position={[0.4, 0.18, 0.1]} scale={[1.3, 0.42, 1.0]} castShadow>
          <sphereGeometry args={[0.85, 12, 8]} />
          <primitive object={materials.foliageHighlight} attach="material" />
        </mesh>
      </group>

      {/* Tier 2: Mid canopy broad foliage shelf */}
      <group position={[lean * 1.8 + 0.8, 4.6, -0.1]} rotation={[0.12, -0.25, -0.22]}>
        <mesh position={[-0.5, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.05, 0.09, 1.4, 8]} />
          <primitive object={materials.bark} attach="material" />
        </mesh>
        <mesh scale={[1.9, 0.55, 1.4]} castShadow receiveShadow>
          <sphereGeometry args={[1.1, 14, 10]} />
          <primitive object={materials.foliage} attach="material" />
        </mesh>
        <mesh position={[0.35, 0.22, 0.15]} scale={[1.4, 0.45, 1.1]} castShadow>
          <sphereGeometry args={[0.9, 12, 8]} />
          <primitive object={materials.foliageHighlight} attach="material" />
        </mesh>
      </group>

      {/* Tier 3: Upper windward horizontal bough */}
      <group position={[lean * 2.2 + 0.6, 5.9, 0.2]} rotation={[0.15, 0.35, -0.28]}>
        <mesh position={[-0.35, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.04, 0.08, 1.0, 8]} />
          <primitive object={materials.bark} attach="material" />
        </mesh>
        <mesh scale={[1.6, 0.48, 1.2]} castShadow receiveShadow>
          <sphereGeometry args={[0.95, 14, 10]} />
          <primitive object={materials.foliage} attach="material" />
        </mesh>
        <mesh position={[0.25, 0.18, 0.1]} scale={[1.2, 0.38, 0.9]} castShadow>
          <sphereGeometry args={[0.8, 12, 8]} />
          <primitive object={materials.foliageHighlight} attach="material" />
        </mesh>
      </group>

      {/* Tier 4: Crown wind-sculpted apex */}
      <group position={[lean * 2.5 + 0.4, 7.0, 0.15]} rotation={[0.18, 0.1, -0.32]}>
        <mesh scale={[1.2, 0.55, 0.95]} castShadow receiveShadow>
          <sphereGeometry args={[0.85, 12, 8]} />
          <primitive object={materials.foliage} attach="material" />
        </mesh>
        <mesh position={[0.15, 0.18, 0.05]} scale={[0.95, 0.42, 0.75]} castShadow>
          <sphereGeometry args={[0.7, 10, 8]} />
          <primitive object={materials.foliageHighlight} attach="material" />
        </mesh>
      </group>
    </group>
  );
}

/**
 * CoastalScrub: Dense salt-spray resistant salal, wax myrtle, and gorse clumps
 */
function CoastalScrub({
  position,
  scale = 1,
  rotationY = 0,
}: {
  position: [number, number, number];
  scale?: number;
  rotationY?: number;
}) {
  const materials = useMemo(() => {
    return {
      scrub: new THREE.MeshStandardMaterial({
        color: "#243521",
        roughness: 0.88,
        metalness: 0.02,
      }),
      dryTips: new THREE.MeshStandardMaterial({
        color: "#32442e",
        roughness: 0.85,
        metalness: 0.02,
      }),
    };
  }, []);

  return (
    <group position={position} scale={[scale, scale, scale]} rotation={[0, rotationY, 0]}>
      {/* Primary creeping mound */}
      <mesh position={[0, 0.22, 0]} scale={[1.4, 0.45, 1.1]} castShadow receiveShadow>
        <sphereGeometry args={[1.0, 12, 8]} />
        <primitive object={materials.scrub} attach="material" />
      </mesh>
      {/* Offset cluster lobe 1 */}
      <mesh position={[0.55, 0.18, 0.25]} scale={[1.0, 0.38, 0.8]} castShadow receiveShadow>
        <sphereGeometry args={[0.8, 10, 8]} />
        <primitive object={materials.dryTips} attach="material" />
      </mesh>
      {/* Offset cluster lobe 2 */}
      <mesh position={[-0.45, 0.15, -0.2]} scale={[0.9, 0.35, 0.9]} castShadow receiveShadow>
        <sphereGeometry args={[0.75, 10, 8]} />
        <primitive object={materials.scrub} attach="material" />
      </mesh>
    </group>
  );
}

/**
 * SiteVegetation: Natural Pacific Northwest Coastal Flora Distribution
 *
 * Organic groupings along property perimeters, rocky shoulders, and windbreaks.
 * Preserves clear central circulation and sightlines between Keeper's House and Lighthouse.
 */
export default function SiteVegetation() {
  // Pre-authored organic clusters
  const pineTrees = useMemo(() => {
    return [
      // ---------------- WEST WINDBREAK GROVE (Behind Keeper's House) ----------------
      { pos: [-24.0, 0, -22.0] as [number, number, number], scale: 1.35, rotY: 0.4, lean: 0.22 },
      { pos: [-26.5, 0, -15.0] as [number, number, number], scale: 1.55, rotY: 1.2, lean: 0.25 },
      { pos: [-25.0, 0, -8.0] as [number, number, number], scale: 1.40, rotY: 2.1, lean: 0.20 },
      { pos: [-28.0, 0, 0.0] as [number, number, number], scale: 1.65, rotY: 0.8, lean: 0.26 },
      { pos: [-25.5, 0, 8.0] as [number, number, number], scale: 1.45, rotY: 2.8, lean: 0.22 },
      { pos: [-23.0, 0, 13.0] as [number, number, number], scale: 1.25, rotY: 1.5, lean: 0.18 },

      // ---------------- SOUTH TRAILHEAD / ARRIVAL ENTRY STANDS ----------------
      // West gate flank
      { pos: [-7.5, 0, -32.0] as [number, number, number], scale: 1.30, rotY: 0.3, lean: 0.18 },
      { pos: [-12.0, 0, -30.0] as [number, number, number], scale: 1.45, rotY: 1.7, lean: 0.22 },
      { pos: [-16.0, 0, -28.0] as [number, number, number], scale: 1.20, rotY: 2.5, lean: 0.19 },
      // East gate flank
      { pos: [6.5, 0, -31.0] as [number, number, number], scale: 1.35, rotY: 3.1, lean: 0.20 },
      { pos: [11.0, 0, -28.0] as [number, number, number], scale: 1.50, rotY: 0.9, lean: 0.24 },
      { pos: [15.5, 0, -25.0] as [number, number, number], scale: 1.25, rotY: 2.2, lean: 0.17 },

      // ---------------- EAST BLUFF & OVERLOOK MARGINS ----------------
      { pos: [22.0, 0, -14.0] as [number, number, number], scale: 1.20, rotY: 1.4, lean: 0.24 },
      { pos: [23.5, 0, -4.0] as [number, number, number], scale: 1.30, rotY: 2.6, lean: 0.26 },
      { pos: [24.0, 0, 6.0] as [number, number, number], scale: 1.15, rotY: 0.5, lean: 0.28 },
      { pos: [21.5, 0, 14.0] as [number, number, number], scale: 1.05, rotY: 1.9, lean: 0.30 },

      // ---------------- FAR NORTH CLIFF TOP OUTPOSTS ----------------
      { pos: [-12.0, 0, 14.5] as [number, number, number], scale: 1.00, rotY: 0.7, lean: 0.25 },
      { pos: [-1.5, 0, 14.8] as [number, number, number], scale: 0.95, rotY: 2.4, lean: 0.28 },
    ];
  }, []);

  const scrubClusters = useMemo(() => {
    return [
      // Cliff edge safety rail border
      { pos: [-4.5, 0, 13.8] as [number, number, number], scale: 1.2, rotY: 0.5 },
      { pos: [1.2, 0, 14.2] as [number, number, number], scale: 1.1, rotY: 1.2 },
      { pos: [7.8, 0, 14.5] as [number, number, number], scale: 1.3, rotY: 2.1 },
      { pos: [16.5, 0, 14.8] as [number, number, number], scale: 1.4, rotY: 0.8 },
      { pos: [21.0, 0, 13.0] as [number, number, number], scale: 1.2, rotY: 2.9 },
      // House yard borders
      { pos: [-15.0, 0, -25.0] as [number, number, number], scale: 1.3, rotY: 0.4 },
      { pos: [-22.5, 0, -18.0] as [number, number, number], scale: 1.4, rotY: 1.6 },
      { pos: [-23.0, 0, 4.0] as [number, number, number], scale: 1.2, rotY: 2.3 },
      // Path edges & apron borders
      { pos: [2.5, 0, -21.0] as [number, number, number], scale: 0.9, rotY: 1.1 },
      { pos: [7.0, 0, -11.0] as [number, number, number], scale: 1.1, rotY: 0.7 },
      { pos: [8.5, 0, -2.0] as [number, number, number], scale: 1.2, rotY: 2.4 },
      { pos: [8.0, 0, 8.5] as [number, number, number], scale: 1.3, rotY: 1.5 },
      { pos: [18.5, 0, 4.0] as [number, number, number], scale: 1.2, rotY: 0.2 },
    ];
  }, []);

  return (
    <group name="st-elmo-site-vegetation">
      {/* Authentic Shore Pine Conifers */}
      {pineTrees.map((tree, idx) => (
        <ShorePine
          key={`pine-${idx}`}
          position={tree.pos}
          scale={tree.scale}
          rotationY={tree.rotY}
          lean={tree.lean}
        />
      ))}

      {/* Coastal Salal / Gorse Scrub Clumps */}
      {scrubClusters.map((scrub, idx) => (
        <CoastalScrub
          key={`scrub-${idx}`}
          position={scrub.pos}
          scale={scrub.scale}
          rotationY={scrub.rotY}
        />
      ))}
    </group>
  );
}
