"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { VeyrskMaterials } from "./veyrskMaterials";
import { VeyrskBatchedBoxes, VeyrskBox } from "./VeyrskBatchedGeometry";

export default function VeyrskSchoolAndHospital({ materials: m }: { materials: VeyrskMaterials }) {
  const data = useMemo(() => {
    const boxes: Record<string, VeyrskBox[]> = {
      brick: [],
      concrete: [],
      timber: [],
      steel: [],
      mint: [],
      blackboard: [],
      enamel: [],
      lamp: [],
    };

    const add = (group: keyof typeof boxes, b: VeyrskBox) => boxes[group].push(b);

    // --- 1. ARCTIC SCHOOL COMPLEX ---
    // Footprint: X in [-85, -55], Z in [-10, 18], Floor Y = 0.8m, Height = 9.2m (2 stories)
    // Foundation plinth
    add("concrete", [-70.0, 0.4, 4.0, 30.8, 0.8, 28.8]);

    // Exterior brick walls
    add("brick", [-70.0, 5.0, -10.5, 30.0, 8.4, 0.5]); // North wall
    add("brick", [-70.0, 5.0, 18.5, 30.0, 8.4, 0.5]);  // South wall
    add("brick", [-85.5, 5.0, 4.0, 0.5, 8.4, 28.5]);  // West wall
    // East wall with central school entrance (doorway at Z in [2, 6])
    add("brick", [-54.5, 5.0, -4.5, 0.5, 8.4, 12.0]);
    add("brick", [-54.5, 5.0, 12.5, 0.5, 8.4, 12.0]);
    add("brick", [-54.5, 7.2, 4.0, 0.5, 4.0, 5.0]); // Above entrance

    // Entrance concrete steps
    for (let s = 0; s < 4; s++) {
      add("concrete", [-53.0 + s * 0.4, 0.2 + s * 0.2, 4.0, 0.5, 0.2, 4.2]);
    }
    // Concrete roof
    add("concrete", [-70.0, 9.4, 4.0, 30.6, 0.4, 28.6]);

    // School Interior Floor (Y = 0.82m)
    add("timber", [-70.0, 0.82, 4.0, 29.5, 0.04, 27.5]);
    // Central school hallway partition walls
    add("mint", [-70.0, 3.0, 1.5, 29.0, 4.2, 0.25]);
    add("mint", [-70.0, 3.0, 6.5, 29.0, 4.2, 0.25]);

    // Classroom 1 (North wing, X in [-84, -56], Z in [-9, 1])
    // Slate blackboard on west wall
    add("blackboard", [-84.5, 2.4, -4.0, 0.08, 1.6, 4.8]);
    // Teacher's podium and desk
    add("timber", [-81.5, 1.35, -4.0, 1.2, 0.8, 1.8]);
    // 3 rows of double wooden student desks
    for (let dx = -78.0; dx <= -62.0; dx += 5.2) {
      for (const dz of [-7.0, -4.0, -1.0]) {
        add("timber", [dx, 1.25, dz, 1.4, 0.75, 1.2]); // Desk
        add("timber", [dx, 1.1, dz + 0.8, 1.4, 0.45, 0.35]); // Attached bench
      }
    }

    // School Gymnasium (South wing, X in [-84, -56], Z in [7, 17])
    // Wooden gymnasium floor
    add("timber", [-70.0, 0.83, 12.0, 28.0, 0.04, 9.5]);
    // Wall climbing bars (Shvedskaya Stenka) along south wall
    for (let bx = -80.0; bx <= -60.0; bx += 4.5) {
      add("timber", [bx, 3.2, 18.0, 2.2, 4.2, 0.15]);
    }
    // Basketball backboard & hoop on west wall
    add("timber", [-84.5, 4.2, 12.0, 0.08, 1.4, 1.8]);
    add("steel", [-83.5, 3.8, 12.0, 0.6, 0.08, 0.6]); // Hoop

    // --- 2. ARCTIC MEDICAL CLINIC & HOSPITAL ---
    // Footprint: X in [-85, -55], Z in [-31, -13], Floor Y = 0.8m, Height = 6.5m (1 story)
    // Foundation plinth
    add("concrete", [-70.0, 0.4, -22.0, 30.8, 0.8, 18.8]);

    // Exterior brick walls
    add("brick", [-70.0, 3.8, -31.5, 30.0, 6.0, 0.5]); // North wall
    add("brick", [-70.0, 3.8, -12.5, 30.0, 6.0, 0.5]); // South wall
    add("brick", [-85.5, 3.8, -22.0, 0.5, 6.0, 18.5]); // West wall
    add("brick", [-54.5, 3.8, -22.0, 0.5, 6.0, 18.5]); // East facade
    // Roof
    add("concrete", [-70.0, 6.9, -22.0, 30.6, 0.4, 18.6]);

    // Hospital Interior Finishes (Sanitary mint green and white)
    add("concrete", [-70.0, 0.82, -22.0, 29.5, 0.04, 17.5]);
    // Corridor partition wall
    add("mint", [-70.0, 2.6, -22.0, 29.0, 3.5, 0.25]);

    // Examination Room (North wing, X in [-74, -56], Z in [-30, -23])
    // Doctor's examination gurney / operating table
    add("steel", [-65.0, 1.45, -26.5, 1.1, 0.85, 2.4]);
    // Glass medicine cabinets
    add("enamel", [-72.5, 2.4, -30.8, 2.8, 2.1, 0.55]);
    // Surgical articulated examination lamp
    add("lamp", [-65.0, 3.2, -26.5, 0.55, 0.35, 0.55]);
    // Doctor's consultation desk
    add("timber", [-58.5, 1.35, -26.5, 1.6, 0.8, 1.0]);

    // Patient Recovery Ward (South wing, X in [-84, -56], Z in [-21, -14])
    // 3 cast-iron hospital beds with mattresses
    for (let hx = -80.0; hx <= -60.0; hx += 8.5) {
      add("steel", [hx, 1.35, -17.5, 1.2, 0.85, 2.4]);
      add("enamel", [hx, 1.5, -17.5, 1.1, 0.3, 2.3]); // White mattress
      add("enamel", [hx + 1.2, 1.2, -19.0, 0.5, 0.65, 0.5]); // Bedside locker
    }

    // Corridor lights
    add("lamp", [-70.0, 4.2, 4.0, 0.25, 0.15, 0.25]);
    add("lamp", [-70.0, 3.4, -22.0, 0.25, 0.15, 0.25]);

    return { boxes };
  }, []);

  return (
    <group name="veyrsk-school-and-hospital-district">
      {/* 1. Concrete Foundations & Stairs */}
      <VeyrskBatchedBoxes
        name="school-hospital-concrete-bases"
        boxes={data.boxes.concrete}
        material={m.concrete}
        castShadow
        receiveShadow
      />

      {/* 2. Brick Walls */}
      <VeyrskBatchedBoxes
        name="school-hospital-brick-walls"
        boxes={data.boxes.brick}
        material={m.brick}
        castShadow
        receiveShadow
      />

      {/* 3. Timber Floors, School Desks & Gym Bars */}
      <VeyrskBatchedBoxes
        name="school-timber-furnishings"
        boxes={data.boxes.timber}
        material={m.timberPlanks}
        receiveShadow
      />

      {/* 4. Slate Blackboards */}
      <VeyrskBatchedBoxes
        name="school-slate-blackboards"
        boxes={data.boxes.blackboard}
        material={m.blackboardSlate}
      />

      {/* 5. Mint Green Institutional Partition Walls */}
      <VeyrskBatchedBoxes
        name="hospital-mint-partitions"
        boxes={data.boxes.mint}
        material={m.mintWall}
      />

      {/* 6. Enamel Medicine Cabinets & Beds */}
      <VeyrskBatchedBoxes
        name="hospital-enamel-fixtures"
        boxes={data.boxes.enamel}
        material={m.enamelWhite}
      />

      {/* 7. Steel Gurneys & Railings */}
      <VeyrskBatchedBoxes
        name="hospital-steel-gurneys"
        boxes={data.boxes.steel}
        material={m.ironRusted}
      />

      {/* 8. Luminaires */}
      <VeyrskBatchedBoxes
        name="school-hospital-lamps"
        boxes={data.boxes.lamp}
        material={m.lampBulb}
      />
    </group>
  );
}
