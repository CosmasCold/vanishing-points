"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { VeyrskMaterials } from "./veyrskMaterials";
import { VeyrskBatchedBoxes, VeyrskBatchedCylinders, VeyrskBox, VeyrskCylinder } from "./VeyrskBatchedGeometry";

export default function VeyrskPowerAndHeating({ materials: m }: { materials: VeyrskMaterials }) {
  const data = useMemo(() => {
    const boxes: Record<string, VeyrskBox[]> = {
      brick: [],
      concrete: [],
      steel: [],
      machinery: [],
      timber: [],
      lamp: [],
    };
    const cyls: Record<string, VeyrskCylinder[]> = {
      chimneys: [],
      pipes: [],
      drums: [],
    };

    const add = (group: keyof typeof boxes, b: VeyrskBox) => boxes[group].push(b);
    const addCyl = (group: keyof typeof cyls, c: VeyrskCylinder) => cyls[group].push(c);

    // --- 1. BOILER HOUSE BUILDING SHELL ---
    // Footprint: X in [34, 88], Z in [-36, 5], Floor Y = 0.5, Height = 14.5m
    // Reinforced foundation slab
    add("concrete", [61.0, 0.25, -15.5, 54.8, 0.5, 41.8]);

    // Heavy red brick masonry walls
    add("brick", [61.0, 7.5, -35.5, 54.0, 14.0, 0.6]); // North wall
    add("brick", [61.0, 7.5, 4.5, 54.0, 14.0, 0.6]);   // South wall
    add("brick", [87.5, 7.5, -15.5, 0.6, 14.0, 39.5]); // East wall
    // West facade with heavy double steel rolling door (doorway at Z in [-17.5, -12.5])
    add("brick", [34.5, 7.5, -26.5, 0.6, 14.0, 17.5]);
    add("brick", [34.5, 7.5, -4.0, 0.6, 14.0, 16.5]);
    add("brick", [34.5, 11.2, -15.0, 0.6, 6.6, 5.5]); // Above doorway
    // Concrete industrial roof with monitor roof skylights
    add("concrete", [61.0, 14.6, -15.5, 54.4, 0.4, 40.4]);

    // --- 2. TWIN MONUMENTAL 35-METER BRICK CHIMNEYS ---
    // Positions: [85.0, 17.5, -15.0] and [85.0, 17.5, -25.0]
    addCyl("chimneys", [85.0, 17.5, -15.0, 2.4, 35.0]);
    addCyl("chimneys", [85.0, 17.5, -25.0, 2.4, 35.0]);
    // Steel tension reinforcing bands around chimneys
    for (const cy of [8, 14, 20, 26, 32]) {
      add("steel", [85.0, cy, -15.0, 5.2, 0.25, 5.2]);
      add("steel", [85.0, cy, -25.0, 5.2, 0.25, 5.2]);
    }

    // --- 3. IMMENSE COAL-FIRED WATER-TUBE BOILERS (BOILER 1 & 2) ---
    // Boiler 1: Center [52.0, 4.5, -20.0], Size: 8m wide, 7.5m high, 12m deep
    add("machinery", [52.0, 4.25, -20.0, 7.8, 7.5, 11.8]);
    // Firebox inspection doors
    add("steel", [47.9, 1.8, -20.0, 0.25, 1.4, 2.8]);
    add("steel", [47.9, 3.8, -20.0, 0.25, 1.4, 2.8]); // Upper stoker door
    // Overhead steam drum on top of boiler
    addCyl("drums", [52.0, 8.6, -20.0, 1.2, 10.5, Math.PI / 2, 0, 0]);

    // Boiler 2: Center [66.0, 4.5, -20.0]
    add("machinery", [66.0, 4.25, -20.0, 7.8, 7.5, 11.8]);
    add("steel", [61.9, 1.8, -20.0, 0.25, 1.4, 2.8]);
    add("steel", [61.9, 3.8, -20.0, 0.25, 1.4, 2.8]);
    addCyl("drums", [66.0, 8.6, -20.0, 1.2, 10.5, Math.PI / 2, 0, 0]);

    // Steel maintenance catwalks around boilers at Y = 4.5m
    add("steel", [59.0, 4.5, -20.0, 2.4, 0.15, 14.0]); // Catwalk between boilers
    add("steel", [46.0, 4.5, -20.0, 2.2, 0.15, 14.0]); // Front access catwalk
    add("steel", [46.0, 5.3, -20.0, 0.08, 0.9, 14.0]);  // Guardrail
    // Access ladder from floor to catwalk
    add("steel", [46.0, 2.5, -12.5, 0.6, 4.2, 0.15]);

    // --- 4. STEAM DISTRIBUTION MANIFOLD & PIPE HEADERS ---
    // Main high-pressure steam distribution header running across north boiler wall
    addCyl("pipes", [59.0, 6.5, -32.0, 0.55, 34.0, 0, 0, Math.PI / 2]);
    // Gate valve handwheels on steam headers
    for (let vx = 48.0; vx <= 72.0; vx += 6.0) {
      add("steel", [vx, 7.4, -32.0, 0.75, 0.75, 0.2]); // Handwheel
    }
    // Heavy steam main pipe leaving the building westward toward the town Teplotrassa
    addCyl("pipes", [36.0, 5.2, -8.0, 0.45, 16.0, Math.PI / 2, 0, 0]);

    // --- 5. PLANT SUPERVISOR'S CONTROL OFFICE & EVIDENCE #5 LOCATION ---
    // Location: X in [36, 46], Z in [-34, -22], Floor Y = 0.5m
    // Office partition walls with wire-glass observation window overlooking boiler hall
    add("concrete", [41.0, 2.4, -22.0, 10.0, 3.8, 0.25]);
    add("concrete", [46.0, 2.4, -28.0, 0.25, 3.8, 11.5]);

    // Supervisor's heavy metal desk (Evidence #5 Desk)
    add("timber", [42.0, 1.15, -26.0, 2.2, 0.85, 1.2]);
    // Swivel chair
    add("timber", [42.0, 1.05, -24.8, 0.55, 0.75, 0.55]);
    // Electrical switchgear control panels with analog dials and indicator lamps
    add("steel", [38.0, 2.2, -33.5, 6.5, 2.4, 0.8]);
    // Wall schematic diagram of Veyrsk district heating grid
    add("timber", [42.0, 2.6, -22.2, 2.8, 1.6, 0.08]);
    // Desk lamp
    add("lamp", [42.0, 1.65, -26.0, 0.25, 0.2, 0.25]);

    // High bay industrial floodlights hanging from roof beams
    for (let lx = 48; lx <= 74; lx += 12) {
      for (const lz of [-12.0, -26.0]) {
        add("lamp", [lx, 13.5, lz, 0.6, 0.4, 0.6]);
      }
    }

    return { boxes, cyls };
  }, []);

  return (
    <group name="veyrsk-power-and-district-heating-district">
      {/* 1. Concrete Foundations, Catwalks & Slabs */}
      <VeyrskBatchedBoxes
        name="power-plant-concrete"
        boxes={data.boxes.concrete}
        material={m.concrete}
        castShadow
        receiveShadow
      />

      {/* 2. Red Brick Boiler House Walls */}
      <VeyrskBatchedBoxes
        name="power-plant-brick-walls"
        boxes={data.boxes.brick}
        material={m.brick}
        castShadow
        receiveShadow
      />

      {/* 3. Water-Tube Boilers Machinery Green */}
      <VeyrskBatchedBoxes
        name="power-plant-boilers"
        boxes={data.boxes.machinery}
        material={m.machineryGreen}
        castShadow
        receiveShadow
      />

      {/* 4. Structural Steel Catwalks, Doors & Valves */}
      <VeyrskBatchedBoxes
        name="power-plant-structural-steel"
        boxes={data.boxes.steel}
        material={m.ironRusted}
        castShadow
      />

      {/* 5. Supervisor's Office Timber Furnishings */}
      <VeyrskBatchedBoxes
        name="power-plant-timber-furnishings"
        boxes={data.boxes.timber}
        material={m.timberPlanks}
      />

      {/* 6. Luminaires */}
      <VeyrskBatchedBoxes
        name="power-plant-lamps"
        boxes={data.boxes.lamp}
        material={m.lampBulb}
      />

      {/* 7. Cylinders: Twin 35m Brick Chimneys */}
      <VeyrskBatchedCylinders
        name="power-plant-twin-chimneys"
        cylinders={data.cyls.chimneys}
        material={m.brickDark}
        castShadow
      />

      {/* 8. Steam Header Drums & Distribution Pipes */}
      <VeyrskBatchedCylinders
        name="power-plant-steam-drums"
        cylinders={data.cyls.drums}
        material={m.machineryTeal}
      />
      <VeyrskBatchedCylinders
        name="power-plant-steam-pipes"
        cylinders={data.cyls.pipes}
        material={m.pipeInsulation}
      />
    </group>
  );
}
