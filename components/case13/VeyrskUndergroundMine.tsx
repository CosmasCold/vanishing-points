"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { VeyrskMaterials } from "./veyrskMaterials";
import {
  VeyrskBatchedBoxes,
  VeyrskBatchedCylinders,
  VeyrskBox,
  VeyrskCylinder,
  createVeyrskMiningArchGeometry,
} from "./VeyrskBatchedGeometry";

export default function VeyrskUndergroundMine({ materials: m }: { materials: VeyrskMaterials }) {
  const archGeometry = useMemo(() => createVeyrskMiningArchGeometry(4.2, 3.8, 0.16), []);

  const data = useMemo(() => {
    const boxes: Record<string, VeyrskBox[]> = {
      rock: [],
      coal: [],
      timber: [],
      steel: [],
      concrete: [],
      machinery: [],
      lamp: [],
      water: [],
    };
    const cyls: Record<string, VeyrskCylinder[]> = {
      pipes: [],
      pumps: [],
    };

    const add = (group: keyof typeof boxes, b: VeyrskBox) => boxes[group].push(b);
    const addCyl = (group: keyof typeof cyls, c: VeyrskCylinder) => cyls[group].push(c);

    // --- 1. MAIN HAULAGE DRIFT (GLAVNY SHTREK) ---
    // Runs from portal at Z = -75 (Y = 5.0) down slope to Z = -92 (Y = -6.0), then horizontal to Z = -140
    // Tunnel cross section: Width = 4.2m, Height = 3.8m

    // Inclined descent ramp (Z in [-92, -75])
    const rampLen = 17.0;
    const rampRise = 11.0;
    const rampAngle = Math.atan2(rampRise, rampLen); // ~33 degrees downward

    // Ramp rock floor
    add("rock", [0, -0.6, -83.5, 4.4, 0.35, rampLen * 1.05, rampAngle, 0, 0]);
    // Ramp rock walls and arched ceiling
    add("rock", [-2.2, 1.2, -83.5, 0.35, 3.8, rampLen * 1.05, rampAngle, 0, 0]);
    add("rock", [2.2, 1.2, -83.5, 0.35, 3.8, rampLen * 1.05, rampAngle, 0, 0]);
    add("rock", [0, 3.0, -83.5, 4.6, 0.35, rampLen * 1.05, rampAngle, 0, 0]);

    // Horizontal Deep Haulage Drift (Z in [-140, -92], Floor Y = -6.0m, Ceiling Y = -2.2m)
    // Dark rock floor, walls, and ceiling
    add("rock", [0, -6.15, -116.0, 4.4, 0.35, 48.0]);  // Floor
    add("rock", [-2.2, -4.1, -116.0, 0.35, 3.8, 48.0]); // West wall
    add("rock", [2.2, -4.1, -116.0, 0.35, 3.8, 48.0]);  // East wall
    add("rock", [0, -2.15, -116.0, 4.6, 0.35, 48.0]);  // Ceiling
    add("rock", [0, -4.1, -140.2, 4.4, 3.8, 0.4]);      // Deep drift end bulkhead

    // Narrow-gauge 600mm steel rail tracks running full length of the drift
    for (const rx of [-0.65, 0.65]) {
      add("steel", [rx, -5.92, -116.0, 0.08, 0.08, 48.0]);
      add("steel", [rx, -0.45, -83.5, 0.08, 0.08, rampLen * 1.05, rampAngle, 0, 0]); // On ramp
    }
    // Wooden rail ties every 1.4m
    for (let tz = -138; tz <= -92; tz += 1.4) {
      add("timber", [0, -5.96, tz, 1.8, 0.06, 0.22]);
    }

    // Drainage ditch along west tunnel wall with shallow standing water puddles
    add("water", [-1.5, -5.98, -116.0, 0.5, 0.04, 46.0]);

    // Overhead high-pressure compressed air and water drainage pipes
    addCyl("pipes", [1.6, -2.8, -116.0, 0.12, 48.0, Math.PI / 2, 0, 0]);
    addCyl("pipes", [1.6, -3.2, -116.0, 0.08, 48.0, Math.PI / 2, 0, 0]);

    // Bulkhead explosion-proof cage lamps lighting the tunnel
    for (let lz = -135; lz <= -78; lz += 9.0) {
      const ly = lz > -92 ? THREE.MathUtils.lerp(-4.2, 6.2, (lz - (-92)) / 17) : -2.5;
      add("lamp", [0, ly, lz, 0.18, 0.22, 0.18]);
    }

    // Ore skips / mine cars parked along the rails
    for (const cz of [-102.0, -112.0, -125.0]) {
      add("steel", [0, -5.3, cz, 1.5, 1.1, 2.2]); // Heavy steel tub
      add("steel", [-0.75, -5.7, cz - 0.7, 0.35, 0.35, 0.35]); // Wheels
      add("steel", [0.75, -5.7, cz - 0.7, 0.35, 0.35, 0.35]);
      add("steel", [-0.75, -5.7, cz + 0.7, 0.35, 0.35, 0.35]);
      add("steel", [0.75, -5.7, cz + 0.7, 0.35, 0.35, 0.35]);
      // Loaded raw black coal inside skip
      add("coal", [0, -4.7, cz, 1.3, 0.35, 2.0]);
    }

    // --- 2. EXTRACTION WORKING FACE (LAVA) ---
    // Chamber on east side: X in [3, 14], Z in [-108, -96], Floor Y = -6.0m
    add("coal", [8.5, -4.1, -102.0, 10.5, 3.8, 11.5]); // Massive coal face chamber
    // Exposed glistening black coal seam wall
    add("coal", [13.8, -4.1, -102.0, 0.5, 3.8, 11.0]);
    // Heavy timber cribbing (koster) and friction props holding the roof
    for (let kx = 4.5; kx <= 11.5; kx += 3.5) {
      for (let kz = -105.0; kz <= -98.0; kz += 3.5) {
        add("timber", [kx, -4.1, kz, 1.2, 3.8, 1.2]); // 4-post timber pack
      }
    }

    // --- 3. UNDERGROUND SUBSTATION & PUMPING STATION ---
    // Chamber on west side: X in [-14, -3], Z in [-112, -100], Floor Y = -6.0m
    add("concrete", [-8.5, -6.1, -106.0, 10.8, 0.25, 11.8]); // Concrete floor
    add("concrete", [-8.5, -2.1, -106.0, 10.8, 0.25, 11.8]); // Ceiling
    add("concrete", [-13.8, -4.1, -106.0, 0.4, 3.8, 11.5]);  // Outer wall

    // Flameproof explosion-proof transformer enclosure (VREV)
    add("machinery", [-10.5, -4.8, -102.5, 2.2, 2.2, 3.4]);
    // High-voltage isolator bushings & cables
    add("steel", [-10.5, -3.4, -102.5, 1.6, 0.6, 2.8]);

    // Centrifugal slurry drainage pumps & sump pit
    addCyl("pumps", [-6.5, -5.2, -108.5, 0.75, 1.4]);
    addCyl("pumps", [-9.5, -5.2, -108.5, 0.75, 1.4]);
    addCyl("pipes", [-8.0, -4.2, -108.5, 0.22, 6.5, 0, 0, Math.PI / 2]);

    // --- 4. THE SECRET ARCHIVAL VAULT (SPETSARKHIV / OB'YEKT 14) ---
    // Location: X in [-10, 10], Z in [-135, -120], Floor Y = -8.0m (descending flight at Z = -120)
    // Reinforced concrete security bunker chamber
    // Steps down from main drift (Y = -6.0m -> -8.0m, Z in [-120, -123])
    for (let s = 0; s < 8; s++) {
      add("concrete", [0, -6.0 - (s + 1) * 0.25, -120.0 - s * 0.38, 2.8, 0.25, 0.4]);
    }

    // Heavy airtight steel blast door with circular locking wheel
    add("steel", [0, -7.0, -123.4, 2.2, 2.8, 0.35]);
    add("steel", [0, -7.0, -123.2, 0.65, 0.65, 0.15]); // Locking wheel

    // Vault Interior: X in [-9.5, 9.5], Z in [-134.5, -124.0], Floor Y = -8.0m, Ceiling Y = -4.8m
    // Reinforced concrete floor, walls, and ceiling
    add("concrete", [0, -8.1, -129.0, 19.5, 0.25, 11.5]); // Floor
    add("concrete", [0, -4.7, -129.0, 19.5, 0.25, 11.5]); // Ceiling
    add("concrete", [-9.6, -6.4, -129.0, 0.35, 3.2, 11.2]); // West wall
    add("concrete", [9.6, -6.4, -129.0, 0.35, 3.2, 11.2]);  // East wall
    add("concrete", [0, -6.4, -134.8, 19.2, 3.2, 0.35]);   // North rear wall
    add("concrete", [-5.5, -6.4, -123.8, 8.5, 3.2, 0.35]); // South front wall west
    add("concrete", [5.5, -6.4, -123.8, 8.5, 3.2, 0.35]);  // South front wall east

    // Steel document filing cabinets lining the north and east walls
    for (let fx = -7.5; fx <= 7.5; fx += 2.5) {
      add("steel", [fx, -6.6, -134.0, 2.2, 2.6, 0.75]);
    }
    for (let fz = -131.0; fz <= -126.0; fz += 2.5) {
      add("steel", [9.0, -6.6, fz, 0.75, 2.6, 2.2]);
    }

    // Stainless steel central examination table (Evidence #7 Table)
    add("steel", [0, -7.55, -128.0, 2.6, 0.85, 1.4]);
    // Swivel metal stool
    add("steel", [0, -7.5, -126.8, 0.5, 0.65, 0.5]);
    // Directional overhead surgical inspection lamp
    add("lamp", [0, -5.4, -128.0, 0.45, 0.25, 0.45]);

    // Red emergency telephone on wall
    add("steel", [-8.8, -6.5, -125.0, 0.35, 0.45, 0.15]);

    return { boxes, cyls };
  }, []);

  return (
    <group name="veyrsk-subterranean-mining-and-archival-complex">
      {/* 1. Arched Steel Mining Sets (Arkovaya Krep) placed along the drift */}
      <group name="mine-arched-steel-support-sets">
        {Array.from({ length: 15 }).map((_, i) => {
          const z = -93.0 - i * 3.2;
          return (
            <mesh
              key={i}
              geometry={archGeometry}
              material={m.ironRusted}
              position={[0, -4.1, z]}
              castShadow
            />
          );
        })}
      </group>

      {/* 2. Dark Rock Drift Walls & Ceilings */}
      <VeyrskBatchedBoxes
        name="subterranean-rock-walls"
        boxes={data.boxes.rock}
        material={m.tundraRock}
        receiveShadow
      />

      {/* 3. Black Coal Seam & Extraction Chamber */}
      <VeyrskBatchedBoxes
        name="subterranean-coal-face"
        boxes={data.boxes.coal}
        material={m.coalSeam}
      />

      {/* 4. Timber Cribs, Sleepers & Lagging */}
      <VeyrskBatchedBoxes
        name="subterranean-timber-props"
        boxes={data.boxes.timber}
        material={m.timberWeathered}
        receiveShadow
      />

      {/* 5. Steel Rails, Mine Skips, Cabinets & Blast Door */}
      <VeyrskBatchedBoxes
        name="subterranean-steel-fixtures"
        boxes={data.boxes.steel}
        material={m.ironRusted}
        castShadow
      />

      {/* 6. Concrete Archival Bunker & Substation Floor */}
      <VeyrskBatchedBoxes
        name="subterranean-concrete-vault"
        boxes={data.boxes.concrete}
        material={m.concrete}
        receiveShadow
      />

      {/* 6b. Electrical Transformer Machinery */}
      <VeyrskBatchedBoxes
        name="subterranean-machinery"
        boxes={data.boxes.machinery}
        material={m.machineryGreen}
        castShadow
        receiveShadow
      />

      {/* 7. Drainage Ditch Standing Water Puddles */}
      <VeyrskBatchedBoxes
        name="subterranean-drainage-puddles"
        boxes={data.boxes.water}
        material={m.fjordWater}
      />

      {/* 8. Explosion-Proof Bulkhead Lamps */}
      <VeyrskBatchedBoxes
        name="subterranean-bulkhead-lamps"
        boxes={data.boxes.lamp}
        material={m.lampBulb}
      />

      {/* 9. Compressed Air Pipes & Slurry Pumps */}
      <VeyrskBatchedCylinders
        name="subterranean-utility-pipes"
        cylinders={data.cyls.pipes}
        material={m.ironRusted}
      />
      <VeyrskBatchedCylinders
        name="subterranean-slurry-pumps"
        cylinders={data.cyls.pumps}
        material={m.machineryTeal}
      />
    </group>
  );
}
