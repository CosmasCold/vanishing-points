"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { FalkenruhMaterials } from "./falkenruhMaterials";
import { FALKENRUH_LAMP_POSITION } from "./falkenruhLayout";

export interface FalkenruhForestAndGroundsProps {
  materials: FalkenruhMaterials;
}

/**
 * Forest, Grounds, Roads & Victorian Return Lamp for Falkenruh Sanatorium
 * 
 * - Natural rolling Brandenburg forest terrain with needle bed & moss.
 * - Compacted granite gravel carriage avenues and connecting service paths.
 * - Dense mature Scots Pines (Pinus sylvestris) with tall furrowed trunks and high canopies.
 * - Autumn oaks and beeches with russet, ochre, and golden leaves.
 * - Historic south gatehouse brick piers and ornamental wrought-iron gates.
 * - Victorian Return Lamp (Arrival & Departure Anchor).
 */
export default function FalkenruhForestAndGrounds({ materials }: FalkenruhForestAndGroundsProps) {
  // Scots Pine Tree Coordinates (Arranged in natural groves around campus perimeters & courtyards)
  const pineCoords = useMemo(() => {
    const coords: [number, number, number, number][] = [
      // South Arrival Avenue Groves (X, Z, height, scale)
      [-18, 62, 18, 1.1], [-26, 58, 21, 1.2], [-35, 65, 17, 0.95],
      [22, 60, 19, 1.05], [30, 64, 22, 1.25], [38, 56, 18, 1.0],
      // West Boundary Pine Forest (around Bathhouse C & Pavilion D)
      [-145, 25, 22, 1.2], [-155, 10, 20, 1.1], [-160, 40, 23, 1.3],
      [-140, -10, 19, 1.0], [-150, -35, 22, 1.2], [-145, -55, 21, 1.15],
      [-135, -80, 20, 1.05], [-155, -95, 24, 1.3],
      // East Boundary Pine Forest (around Surgical B & Admin E)
      [145, 25, 22, 1.2], [155, 10, 20, 1.1], [160, 40, 23, 1.3],
      [140, -10, 19, 1.0], [150, -35, 22, 1.2], [145, -55, 21, 1.15],
      [135, -80, 20, 1.05], [155, -95, 24, 1.3],
      // North Deep Forest behind Powerhouse H
      [-60, -125, 24, 1.3], [-30, -130, 22, 1.2], [0, -135, 25, 1.35],
      [30, -130, 23, 1.25], [60, -125, 24, 1.3],
      // Interior Courtyards (Main Sanatorium South Forecourt & Side Parks)
      [-58, 38, 16, 0.9], [-64, 48, 19, 1.05], [58, 38, 17, 0.95], [64, 48, 19, 1.05],
      [-35, 2, 18, 1.0], [35, 2, 18, 1.0],
    ];
    return coords;
  }, []);

  // Autumn Oak & Beech Tree Coordinates (Deciduous golden-russet foliage)
  // Deterministic leaf drifts and low scrub so the grounds stop reading as a
  // bare plane between the avenue and the tree line.
  const leafDrift = useMemo<[number, number, number][]>(() => {
    const out: [number, number, number][] = [];
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 34; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      out.push([side * (5.2 + rnd() * 9), 58 - rnd() * 128, 0.5 + rnd() * 1.4]);
    }
    return out;
  }, []);

  const undergrowth = useMemo<[number, number, number][]>(() => {
    const out: [number, number, number][] = [];
    let seed = 23;
    const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
    for (let i = 0; i < 48; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      out.push([side * (12 + rnd() * 118), 66 - rnd() * 165, 0.45 + rnd() * 0.75]);
    }
    return out;
  }, []);

  const oakCoords = useMemo(() => {
    return [
      [-12, 54, 14], [14, 52, 15],
      [-52, 56, 13], [52, 56, 14],
      [-85, 2, 15], [85, 2, 15],
      [-110, -75, 16], [110, -75, 16],
    ];
  }, []);

  return (
    <group name="falkenruh-forest-and-grounds">
      {/* =========================================================================
          1. GROUND TERRAIN & CARRIAGE GRAVEL ROADS
         ========================================================================= */}
      {/* Main Forest Loam & Soil Ground Plane */}
      <mesh position={[0, 0.98, 0.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[400.0, 340.0]} />
        <primitive object={materials.forestLoam} attach="material" />
      </mesh>

      {/* Central Gravel Carriage Avenue (Allee, Z in [-95, 75], X in [-4.0, 4.0]) */}
      <mesh position={[0, 1.005, 10.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[8.0, 230.0]} />
        <primitive object={materials.carriageGravel} attach="material" />
      </mesh>

      {/* South Main Transverse Avenue (Z in [50, 56], X in [-135, 135]) */}
      <mesh position={[0, 1.006, 53.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[270.0, 6.0]} />
        <primitive object={materials.carriageGravel} attach="material" />
      </mesh>

      {/* Mid-Campus Service Transverse Avenue (Z in [-18, -12], X in [-135, 135]) */}
      <mesh position={[0, 1.006, -15.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[270.0, 6.0]} />
        <primitive object={materials.carriageGravel} attach="material" />
      </mesh>

      {/* Fallen leaf litter along the avenue verges and in the forecourt */}
      {leafDrift.map(([lx, lz, lr], idx) => (
        <mesh key={`leaf-drift-${idx}`} position={[lx, 1.012, lz]} rotation={[-Math.PI / 2, 0, idx * 0.7]} receiveShadow>
          <circleGeometry args={[lr, 14]} />
          <meshStandardMaterial color={idx % 3 === 0 ? "#6b441f" : "#55381c"} roughness={0.98} />
        </mesh>
      ))}

      {/* Low undergrowth and bramble clumps at the forest edge */}
      {undergrowth.map(([ux, uz, us], idx) => (
        <mesh key={`undergrowth-${idx}`} position={[ux, 1.0 + us * 0.5, uz]} castShadow>
          <sphereGeometry args={[us, 7, 5]} />
          <primitive object={materials.pineFoliage} attach="material" />
        </mesh>
      ))}

      {/* Curbed Stone Cobblestone Gutters along Central Avenue */}
      <mesh position={[-4.1, 1.04, 10.0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.3, 230.0]} />
        <primitive object={materials.weatheredLimestone} attach="material" />
      </mesh>
      <mesh position={[4.1, 1.04, 10.0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.3, 230.0]} />
        <primitive object={materials.weatheredLimestone} attach="material" />
      </mesh>

      {/* =========================================================================
          2. SOUTH GATEHOUSE PIERS & ORNAMENTAL WROUGHT-IRON GATES (Z = 71.0)
         ========================================================================= */}
      <group position={[0, 1.0, 71.0]}>
        {/* Low Perimeter Brick Wall with Iron Railing (as at Beelitz, the wall
            is a plinth for railings rather than a sight-blocking screen). */}
        <mesh position={[-27.0, 0.75, 0]} castShadow receiveShadow>
          <boxGeometry args={[46.0, 1.5, 0.55]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        <mesh position={[27.0, 0.75, 0]} castShadow receiveShadow>
          <boxGeometry args={[46.0, 1.5, 0.55]} />
          <primitive object={materials.redAccentBrick} attach="material" />
        </mesh>
        {/* Stone Wall Coping */}
        <mesh position={[-27.0, 1.58, 0]} castShadow>
          <boxGeometry args={[46.2, 0.16, 0.68]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        <mesh position={[27.0, 1.58, 0]} castShadow>
          <boxGeometry args={[46.2, 0.16, 0.68]} />
          <primitive object={materials.weatheredLimestone} attach="material" />
        </mesh>
        {/* Railing: two continuous rails with posts every 7.6 m */}
        {([-27.0, 27.0] as const).map((sx) => (
          <group key={`railing-${sx}`}>
            {[2.35, 1.95].map((ry) => (
              <mesh key={`rail-${ry}`} position={[sx, ry, 0]} castShadow>
                <boxGeometry args={[45.4, 0.06, 0.06]} />
                <primitive object={materials.castIron} attach="material" />
              </mesh>
            ))}
            {Array.from({ length: 7 }).map((_, pi) => (
              <mesh key={`post-${pi}`} position={[sx - 22.8 + pi * 7.6, 2.05, 0]} castShadow>
                <boxGeometry args={[0.1, 1.1, 0.1]} />
                <primitive object={materials.castIron} attach="material" />
              </mesh>
            ))}
          </group>
        ))}

        {/* Monumental Gatehouse Brick Piers (Flanking the central carriageway) */}
        {[-4.0, 4.0].map((px) => (
          <group key={`pier-${px}`} position={[px, 0, 0]}>
            <mesh position={[0, 2.0, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.2, 4.0, 1.2]} />
              <primitive object={materials.redAccentBrick} attach="material" />
            </mesh>
            {/* Carved Limestone Pier Cap & Stone Spheres */}
            <mesh position={[0, 4.15, 0]} castShadow>
              <boxGeometry args={[1.4, 0.3, 1.4]} />
              <primitive object={materials.weatheredLimestone} attach="material" />
            </mesh>
            <mesh position={[0, 4.7, 0]} castShadow>
              <sphereGeometry args={[0.4, 16, 16]} />
              <primitive object={materials.weatheredLimestone} attach="material" />
            </mesh>
          </group>
        ))}

        {/* Ornate Wrought-Iron Carriage Gates (Ajar for Explorer Transit) */}
        {/* Left Gate Wing */}
        <mesh position={[-2.0, 1.6, -0.6]} rotation={[0, 0.5, 0]} castShadow>
          <boxGeometry args={[3.2, 2.6, 0.08]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
        {/* Right Gate Wing */}
        <mesh position={[2.0, 1.6, -0.6]} rotation={[0, -0.6, 0]} castShadow>
          <boxGeometry args={[3.2, 2.6, 0.08]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
      </group>

      {/* =========================================================================
          3. SCOTS PINES (PINUS SYLVESTRIS) & BRANDENBURG WOODLAND GROVES
         ========================================================================= */}
      {pineCoords.map(([px, pz, h, s], idx) => (
        <group key={`pine-${idx}`} position={[px, 1.0, pz]} scale={[s, s, s]}>
          {/* Tall Conifer Trunk with Rough Furrowed Bark */}
          <mesh position={[0, h * 0.45, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.3, 0.55, h * 0.9, 10]} />
            <primitive object={materials.scotsPineBark} attach="material" />
          </mesh>
          {/* High Tiered Pine Canopy (Dark Bluish-Green Needles) */}
          <mesh position={[0, h * 0.72, 0]} castShadow>
            <coneGeometry args={[3.6, h * 0.3, 9]} />
            <primitive object={materials.pineFoliage} attach="material" />
          </mesh>
          <mesh position={[0.25, h * 0.84, -0.2]} castShadow>
            <coneGeometry args={[2.7, h * 0.26, 8]} />
            <primitive object={materials.pineFoliage} attach="material" />
          </mesh>
          <mesh position={[-0.2, h * 0.95, 0.15]} castShadow>
            <coneGeometry args={[1.7, h * 0.2, 8]} />
            <primitive object={materials.pineFoliage} attach="material" />
          </mesh>
          {/* Storm-broken lower limbs */}
          <mesh position={[0.9, h * 0.52, 0.4]} rotation={[0.5, 0.3, -0.4]} castShadow>
            <cylinderGeometry args={[0.06, 0.14, h * 0.3, 5]} />
            <primitive object={materials.scotsPineBark} attach="material" />
          </mesh>
        </group>
      ))}

      {/* Autumn Oaks & Beeches (Russet and Golden-Brown Leaves) */}
      {oakCoords.map(([ox, oz, h], idx) => (
        <group key={`oak-${idx}`} position={[ox, 1.0, oz]}>
          <mesh position={[0, h * 0.4, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.45, 0.7, h * 0.8, 10]} />
            <primitive object={materials.scotsPineBark} attach="material" />
          </mesh>
          {/* Spreading Autumn Foliage: low-poly clusters rather than one ball */}
          <mesh position={[0, h * 0.74, 0]} castShadow>
            <sphereGeometry args={[3.9, 9, 7]} />
            <primitive object={materials.autumnFoliage} attach="material" />
          </mesh>
          <mesh position={[2.3, h * 0.66, 1.1]} castShadow>
            <sphereGeometry args={[2.4, 8, 6]} />
            <primitive object={materials.autumnFoliage} attach="material" />
          </mesh>
          <mesh position={[-2.1, h * 0.7, -0.9]} castShadow>
            <sphereGeometry args={[2.1, 8, 6]} />
            <primitive object={materials.autumnFoliage} attach="material" />
          </mesh>
          <mesh position={[0.4, h * 0.62, -2.2]} castShadow>
            <sphereGeometry args={[1.7, 7, 5]} />
            <primitive object={materials.autumnFoliage} attach="material" />
          </mesh>
          <mesh position={[1.2, h * 0.55, 1.6]} rotation={[0, 0, -0.6]} castShadow>
            <cylinderGeometry args={[0.12, 0.22, h * 0.35, 6]} />
            <primitive object={materials.scotsPineBark} attach="material" />
          </mesh>
        </group>
      ))}

      {/* Historic cast-iron avenue lamps marking the approach to the portal.
          Unlit in daylight, but they give the avenue scale and rhythm. */}
      {[78, 92, 106].map((lz) => [-6.4, 6.4].map((lx) => (
        <group key={`avenue-lamp-${lx}-${lz}`} position={[lx, 1.0, lz]}>
          <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.24, 0.34, 0.36, 8]} />
            <primitive object={materials.castIron} attach="material" />
          </mesh>
          <mesh position={[0, 1.9, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.12, 3.1, 10]} />
            <primitive object={materials.castIron} attach="material" />
          </mesh>
          <mesh position={[0, 3.5, 0]} castShadow>
            <boxGeometry args={[0.42, 0.52, 0.42]} />
            <primitive object={materials.stainedGlass} attach="material" />
          </mesh>
          <mesh position={[0, 3.86, 0]} castShadow>
            <coneGeometry args={[0.34, 0.32, 4]} />
            <primitive object={materials.verdigrisCopper} attach="material" />
          </mesh>
        </group>
      )))}

      {/* =========================================================================
          4. VICTORIAN RETURN LAMP (ARRIVAL & DEPARTURE ANCHOR)
             Position: FALKENRUH_LAMP_POSITION [8.0, 1.0, 62.0]
         ========================================================================= */}
      <group position={FALKENRUH_LAMP_POSITION}>
        {/* Cast-Iron Stepped Octagonal Base */}
        <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.3, 0.45, 0.4, 8]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
        {/* Fluted Cast-Iron Lamp Post Column (Height 2.4m) */}
        <mesh position={[0, 1.4, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.12, 2.0, 12]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
        {/* Decorative Scrolled Ladder Rung Brackets */}
        <mesh position={[0, 2.2, 0]}>
          <boxGeometry args={[0.55, 0.04, 0.04]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
        {/* Four-Sided Historic Glass Lantern Housing */}
        <mesh position={[0, 2.65, 0]} castShadow>
          <boxGeometry args={[0.45, 0.6, 0.45]} />
          <primitive object={materials.castIron} attach="material" />
        </mesh>
        {/* Beveled Lantern Glass Panes with Amber Luminescence */}
        <mesh position={[0, 2.65, 0]}>
          <boxGeometry args={[0.38, 0.52, 0.38]} />
          <primitive object={materials.stainedGlass} attach="material" />
        </mesh>
        {/* Glowing Tungsten Core Filament */}
        <mesh position={[0, 2.65, 0]}>
          <sphereGeometry args={[0.08, 12, 12]} />
          <meshBasicMaterial color="#ffcc66" />
        </mesh>
        {/* Copper Lantern Hood & Spirelet */}
        <mesh position={[0, 3.1, 0]} castShadow>
          <coneGeometry args={[0.32, 0.35, 4]} />
          <primitive object={materials.verdigrisCopper} attach="material" />
        </mesh>
      </group>
    </group>
  );
}
