"use client";

import { useMemo } from "react";
import * as THREE from "three";

/**
 * WindsweptShorePine: Authored coastal Oregon shore pine (Pinus contorta subsp. contorta)
 *
 * Gnarled, asymmetrical trunk leaning slightly from prevailing Pacific westerlies,
 * with horizontal layered evergreen needle pads.
 */
function WindsweptShorePine({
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
      bark: new THREE.MeshStandardMaterial({
        color: "#3d3328", // Weathered coastal bark with wood grain tone
        roughness: 0.90,
      }),
      needles: new THREE.MeshStandardMaterial({
        color: "#2e3f2a", // Pacific shore pine needles with diffused light readability
        roughness: 0.85,
      }),
    };
  }, []);

  return (
    <group position={position} scale={[scale, scale, scale]} rotation={[0, rotationY, 0]}>
      {/* Lower trunk rooted into headland soil */}
      <mesh position={[0, 1.2, 0]} rotation={[0.08, 0, -0.12]} castShadow receiveShadow>
        <cylinderGeometry args={[0.18, 0.26, 2.4, 8]} />
        <primitive object={materials.bark} attach="material" />
      </mesh>

      {/* Mid trunk with wind-sculpted lean */}
      <mesh position={[0.2, 3.1, 0.1]} rotation={[0.12, 0, -0.22]} castShadow receiveShadow>
        <cylinderGeometry args={[0.13, 0.18, 2.0, 7]} />
        <primitive object={materials.bark} attach="material" />
      </mesh>

      {/* Upper branches */}
      <mesh position={[0.5, 4.4, 0.2]} rotation={[0.2, 0, -0.35]} castShadow receiveShadow>
        <cylinderGeometry args={[0.08, 0.13, 1.5, 6]} />
        <primitive object={materials.bark} attach="material" />
      </mesh>

      {/* Foliage Tier 1 (Lower horizontal wind-flattened bough) */}
      <mesh position={[-0.2, 2.4, -0.1]} rotation={[0.05, 0.2, 0.1]} castShadow receiveShadow>
        <boxGeometry args={[1.8, 0.45, 1.4]} />
        <primitive object={materials.needles} attach="material" />
      </mesh>

      {/* Foliage Tier 2 (Mid-canopy bough leaning downwind) */}
      <mesh position={[0.6, 3.6, 0.2]} rotation={[-0.05, 0.4, -0.15]} castShadow receiveShadow>
        <boxGeometry args={[2.4, 0.55, 1.8]} />
        <primitive object={materials.needles} attach="material" />
      </mesh>

      {/* Foliage Tier 3 (Upper crown pad) */}
      <mesh position={[0.9, 4.8, 0.3]} rotation={[0.08, -0.3, -0.2]} castShadow receiveShadow>
        <boxGeometry args={[1.9, 0.5, 1.5]} />
        <primitive object={materials.needles} attach="material" />
      </mesh>

      {/* Top crown tuft */}
      <mesh position={[1.1, 5.4, 0.35]} rotation={[0, 0.1, -0.25]} castShadow receiveShadow>
        <boxGeometry args={[1.1, 0.4, 0.9]} />
        <primitive object={materials.needles} attach="material" />
      </mesh>
    </group>
  );
}

/**
 * CoastalScrub: Low salt-tolerant coastal salal / gorse clump
 */
function CoastalScrub({
  position,
  scale = 1,
}: {
  position: [number, number, number];
  scale?: number;
}) {
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#384732",
        roughness: 0.90,
      }),
    []
  );

  return (
    <group position={position} scale={[scale, scale, scale]}>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.4, 0.6, 1.2]} />
        <primitive object={material} attach="material" />
      </mesh>
      <mesh position={[0.3, 0.25, 0.2]} rotation={[0, 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.0, 0.5, 0.9]} />
        <primitive object={material} attach="material" />
      </mesh>
    </group>
  );
}

/**
 * SiteVegetation: Authentic Coastal Vegetation Placement
 *
 * Flanks the outer perimeter to frame the site and establish geographic scale
 * while keeping the central arrival vista completely clear.
 */
export default function SiteVegetation() {
  return (
    <group name="st-elmo-site-vegetation">
      {/* ---------------- WEST FLANK SHORE PINES ---------------- */}
      <WindsweptShorePine position={[-15.5, 0, -16.5]} scale={1.25} rotationY={0.4} />
      <WindsweptShorePine position={[-18.0, 0, -9.0]} scale={1.4} rotationY={-0.6} />
      <WindsweptShorePine position={[-14.5, 0, -1.0]} scale={1.1} rotationY={0.9} />
      <WindsweptShorePine position={[-17.0, 0, 7.5]} scale={1.3} rotationY={-0.2} />

      {/* ---------------- EAST FLANK SHORE PINES ---------------- */}
      <WindsweptShorePine position={[15.5, 0, -17.0]} scale={1.2} rotationY={-0.8} />
      <WindsweptShorePine position={[18.5, 0, -8.5]} scale={1.45} rotationY={0.3} />
      <WindsweptShorePine position={[15.0, 0, 0.5]} scale={1.15} rotationY={-0.5} />
      <WindsweptShorePine position={[17.5, 0, 8.0]} scale={1.35} rotationY={0.7} />

      {/* ---------------- PERIMETER COASTAL SCRUB ---------------- */}
      {/* Flanking arrival path edge (outside timber border) */}
      <CoastalScrub position={[-2.4, 0, -17.0]} scale={0.9} />
      <CoastalScrub position={[2.5, 0, -15.5]} scale={1.05} />
      <CoastalScrub position={[-2.6, 0, -13.0]} scale={0.85} />
      <CoastalScrub position={[2.4, 0, -11.5]} scale={1.1} />

      {/* West and East headland rock edges */}
      <CoastalScrub position={[-12.0, 0, -7.5]} scale={1.2} />
      <CoastalScrub position={[-13.5, 0, 4.0]} scale={1.3} />
      <CoastalScrub position={[12.5, 0, -6.0]} scale={1.25} />
      <CoastalScrub position={[13.0, 0, 5.5]} scale={1.1} />

      {/* Northern headland cliff edge scrub clumps */}
      <CoastalScrub position={[-8.5, 0, 16.5]} scale={1.15} />
      <CoastalScrub position={[8.0, 0, 17.0]} scale={1.2} />
    </group>
  );
}

