"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { VeyrskMaterials } from "./veyrskMaterials";
import { VeyrskBatchedBoxes, VeyrskBatchedCylinders, VeyrskBox, VeyrskCylinder } from "./VeyrskBatchedGeometry";

export default function VeyrskMountainMineSurface({ materials: m }: { materials: VeyrskMaterials }) {
  const data = useMemo(() => {
    const boxes: Record<string, VeyrskBox[]> = {
      concrete: [],
      timber: [],
      steel: [],
      roof: [],
      brick: [],
      lamp: [],
    };
    const cyls: Record<string, VeyrskCylinder[]> = {
      rollers: [],
      cables: [],
    };

    const add = (group: keyof typeof boxes, b: VeyrskBox) => boxes[group].push(b);
    const addCyl = (group: keyof typeof cyls, c: VeyrskCylinder) => cyls[group].push(c);

    // --- 1. MAIN MINE PORTAL (SHTOLNYA NO. 1) ---
    // Position: X = 0.0, Z = -75.0, Floor Y = 5.0m
    // Reinforced concrete portal entrance archway
    add("concrete", [-4.2, 7.8, -75.0, 1.8, 6.2, 2.2]); // Left portal pylon
    add("concrete", [4.2, 7.8, -75.0, 1.8, 6.2, 2.2]);  // Right portal pylon
    add("concrete", [0, 11.2, -75.0, 10.2, 1.8, 2.2]);  // Heavy portal lintel
    // Inscribed relief panel "ШТОЛЬНЯ №1 1948"
    add("concrete", [0, 12.4, -75.0, 7.5, 0.9, 1.8]);

    // Retaining wing walls holding back the mountain scree
    add("concrete", [-10.5, 7.5, -74.0, 11.0, 6.0, 1.5, 0, 0.25, 0]);
    add("concrete", [10.5, 7.5, -74.0, 11.0, 6.0, 1.5, 0, -0.25, 0]);

    // Portal entrance timber lagging header & heavy rubber blast curtains
    add("timber", [0, 9.8, -75.6, 6.8, 0.6, 0.4]);
    add("steel", [-2.6, 7.5, -75.4, 1.4, 4.2, 0.05]); // Rubber blast curtain panel
    add("steel", [2.6, 7.5, -75.4, 1.4, 4.2, 0.05]);

    // Narrow-gauge 600mm mine cart tracks emerging from the portal
    for (const rx of [-0.6, 0.6]) {
      add("steel", [rx, 5.08, -62.0, 0.08, 0.08, 26.0]);
    }
    // Wooden rail ties
    for (let rz = -75; rz <= -49; rz += 1.4) {
      add("timber", [0, 5.04, rz, 1.8, 0.06, 0.22]);
    }

    // --- 2. THE GREAT INCLINED CONVEYOR GALLERY (NAKLONNAYA GALEREYA) ---
    // Climbs the steep 30° mountain scree slope from Z = -65, Y = 6.0m up to Z = -115, Y = 32.0m!
    // Length along slope ~ 56m, vertical rise = 26m
    const slopeAngle = Math.atan2(26.0, 50.0); // ~27.5 degrees

    // Structural timber bents supporting the gallery every 7 meters up the mountain
    for (let t = 0; t <= 7; t++) {
      const frac = t / 7;
      const gz = THREE.MathUtils.lerp(-65.0, -115.0, frac);
      const gy = THREE.MathUtils.lerp(6.0, 32.0, frac);

      // Support tower bents descending to mountain rock
      add("timber", [-2.4, gy / 2, gz, 0.45, gy, 0.45]);
      add("timber", [2.4, gy / 2, gz, 0.45, gy, 0.45]);
      add("timber", [0, gy - 0.2, gz, 5.2, 0.4, 0.45]); // Cross beam
    }

    // Gallery enclosed corridor (Corrugated steel siding & zinc roof)
    // Modeled as segmented inclined sections
    for (let s = 0; s < 6; s++) {
      const fMid = (s + 0.5) / 6;
      const sz = THREE.MathUtils.lerp(-65.0, -115.0, fMid);
      const sy = THREE.MathUtils.lerp(6.0, 32.0, fMid);
      const segLen = 50.0 / 6 * 1.05;

      // Gallery floor deck (Y + 1.2m)
      add("timber", [0, sy + 0.1, sz, 4.4, 0.2, segLen, -slopeAngle, 0, 0]);
      // Left and right corrugated walls
      add("roof", [-2.2, sy + 1.8, sz, 0.2, 3.4, segLen, -slopeAngle, 0, 0]);
      add("roof", [2.2, sy + 1.8, sz, 0.2, 3.4, segLen, -slopeAngle, 0, 0]);
      // Pitched roof
      add("roof", [0, sy + 3.6, sz, 4.8, 0.25, segLen, -slopeAngle, 0, 0]);

      // Interior rubber conveyor belt with continuous coal lumps
      add("steel", [0.8, sy + 0.9, sz, 1.2, 0.15, segLen, -slopeAngle, 0, 0]);
      // Inspection stairway alongside belt
      add("timber", [-1.2, sy + 0.3, sz, 1.2, 0.12, segLen, -slopeAngle, 0, 0]);
    }

    // --- 3. MINE ADMINISTRATION & LAMP ROOM (LAMPOVAYA) ---
    // Location: X in [-26, 0], Z in [-66, -48], Floor Y = 2.5m, Height = 6.2m
    // Concrete foundation plinth
    add("concrete", [-13.0, 2.0, -57.0, 26.8, 1.0, 18.8]);

    // Brick exterior walls (doorway at X = -12.0, Z = -48.0)
    add("brick", [-13.0, 5.4, -66.5, 26.0, 6.0, 0.5]); // North wall
    add("brick", [-20.0, 5.4, -47.5, 12.0, 6.0, 0.5]); // South wall west
    add("brick", [-6.0, 5.4, -47.5, 12.0, 6.0, 0.5]);  // South wall east
    add("brick", [-26.5, 5.4, -57.0, 0.5, 6.0, 18.5]); // West wall
    add("brick", [0.5, 5.4, -57.0, 0.5, 6.0, 18.5]);   // East wall
    add("concrete", [-13.0, 8.5, -57.0, 26.5, 0.4, 18.5]); // Concrete roof

    // Lamp Room Interior (Floor Y = 2.52m)
    add("concrete", [-13.0, 2.52, -57.0, 25.5, 0.04, 17.5]);
    // Partition wall dividing Lamp Room and Shift Foreman's Office
    add("brick", [-13.0, 5.2, -55.0, 0.25, 5.4, 17.0]);

    // Lamp Room charging racks (Shelves filled with miners' cap lamps & battery packs)
    for (let rz = -63.0; rz <= -57.0; rz += 2.8) {
      add("steel", [-19.0, 3.8, rz, 8.5, 2.4, 0.65]); // Multi-tier charging rack
      // Glowing battery charging status lamps
      add("lamp", [-19.0, 4.6, rz + 0.35, 8.0, 0.1, 0.08]);
    }

    // Shift Foreman's Office & Evidence #6 Location (X in [-12, 0], Z in [-65, -48])
    // Foreman's heavy wooden desk (Evidence #6 Desk)
    add("timber", [-6.5, 3.05, -57.0, 2.2, 0.85, 1.2]);
    // Swivel chair
    add("timber", [-6.5, 2.95, -58.2, 0.55, 0.75, 0.55]);
    // Wooden key pigeonhole cabinet & shift tag board
    add("timber", [-1.0, 4.2, -57.0, 0.25, 2.2, 3.8]);
    // Steel safe for explosive blasting caps
    add("steel", [-11.5, 3.3, -64.5, 1.4, 1.6, 1.1]);
    // Desk lamp
    add("lamp", [-6.5, 3.55, -57.0, 0.25, 0.22, 0.25]);

    // --- 4. COAL TIPPLE & SCREENING PLANT ---
    // Location: X in [6, 28], Z in [-70, -50], Height = 18m
    // Heavy structural steel tower frame
    for (const tx of [8, 26]) {
      for (const tz of [-68, -52]) {
        add("steel", [tx, 9.0, tz, 0.6, 18.0, 0.6]); // Main column
      }
    }
    // Tipple upper screening house (Corrugated steel)
    add("roof", [17.0, 14.5, -60.0, 19.5, 8.5, 17.5]);
    // Discharge hoppers at bottom (Y = 3.0m)
    add("steel", [17.0, 4.2, -60.0, 14.0, 4.5, 12.0]);

    return { boxes, cyls };
  }, []);

  return (
    <group name="veyrsk-mountain-mine-surface-district">
      {/* 1. Concrete Portal, Retaining Walls & Slabs */}
      <VeyrskBatchedBoxes
        name="mine-portal-concrete-arch"
        boxes={data.boxes.concrete}
        material={m.concrete}
        castShadow
        receiveShadow
      />

      {/* 2. Brick Lamp Room Walls */}
      <VeyrskBatchedBoxes
        name="mine-lamp-room-brick-walls"
        boxes={data.boxes.brick}
        material={m.brick}
        castShadow
        receiveShadow
      />

      {/* 3. Timber Bents, Sleepers & Furniture */}
      <VeyrskBatchedBoxes
        name="mine-timber-gallery-bents"
        boxes={data.boxes.timber}
        material={m.timberWeathered}
        castShadow
        receiveShadow
      />

      {/* 4. Structural Steel Rails, Hoppers & Towers */}
      <VeyrskBatchedBoxes
        name="mine-structural-steel-frames"
        boxes={data.boxes.steel}
        material={m.ironRusted}
        castShadow
      />

      {/* 5. Corrugated Gallery & Tipple Cladding */}
      <VeyrskBatchedBoxes
        name="mine-corrugated-gallery-cladding"
        boxes={data.boxes.roof}
        material={m.corrugatedSteel}
        castShadow
        receiveShadow
      />

      {/* 6. Luminaires & Status Lights */}
      <VeyrskBatchedBoxes
        name="mine-surface-lamps"
        boxes={data.boxes.lamp}
        material={m.lampBulb}
      />
    </group>
  );
}
