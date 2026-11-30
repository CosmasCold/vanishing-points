"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { VeyrskMaterials } from "./veyrskMaterials";
import { VeyrskBatchedBoxes, VeyrskBatchedCylinders, VeyrskBox, VeyrskCylinder } from "./VeyrskBatchedGeometry";

export default function VeyrskSportsAndPool({ materials: m }: { materials: VeyrskMaterials }) {
  const data = useMemo(() => {
    const boxes: Record<string, VeyrskBox[]> = {
      concrete: [],
      brick: [],
      timber: [],
      poolTile: [],
      sanitaryTile: [],
      steel: [],
      roof: [],
      lamp: [],
    };
    const cyls: Record<string, VeyrskCylinder[]> = {
      pumps: [],
      pipes: [],
    };

    const add = (group: keyof typeof boxes, b: VeyrskBox) => boxes[group].push(b);
    const addCyl = (group: keyof typeof cyls, c: VeyrskCylinder) => cyls[group].push(c);

    // --- 1. BUILDING SHELL & TIMBER ARCHES ---
    // Footprint: X in [34, 76], Z in [14, 52], Floor Y = 0.8, Height = 11.5m
    // Foundation plinth
    add("concrete", [55.0, 0.4, 33.0, 42.8, 0.8, 38.8]);

    // Exterior brick walls with large high clerestory window embrasures
    add("brick", [55.0, 5.8, 14.5, 42.0, 9.6, 0.5]); // North wall
    add("brick", [55.0, 5.8, 51.5, 42.0, 9.6, 0.5]); // South wall
    add("brick", [75.5, 5.8, 33.0, 0.5, 9.6, 36.5]); // East wall
    // West facade with entrance doors (doorway at Z in [30, 34])
    add("brick", [34.5, 5.8, 22.0, 0.5, 9.6, 15.0]);
    add("brick", [34.5, 5.8, 43.0, 0.5, 9.6, 17.0]);
    add("brick", [34.5, 7.8, 32.0, 0.5, 5.6, 4.0]); // Above entrance

    // Laminated timber arch portal bents (Guggen sports hall style)
    for (let ax = 38; ax <= 72; ax += 6.8) {
      // Arch legs
      add("timber", [ax, 5.8, 15.2, 0.45, 9.5, 0.65, 0.12, 0, 0]);
      add("timber", [ax, 5.8, 50.8, 0.45, 9.5, 0.65, -0.12, 0, 0]);
      // Arch crown beam
      add("timber", [ax, 10.6, 33.0, 0.45, 0.75, 36.0]);
    }
    // Curved timber deck roof with corrugated zinc cover
    add("roof", [55.0, 11.2, 33.0, 42.4, 0.35, 37.5]);

    // --- 2. 25-METER RECESSED SWIMMING POOL BASIN ---
    // Pool dimensions: X in [42, 68] (26m long), Z in [22, 45] (23m wide)
    // Deep end at X = 42 (Y = -1.4m), Shallow end at X = 68 (Y = -0.4m)
    // Pool basin bottom floor (sloping from -1.4m to -0.4m)
    add("poolTile", [55.0, -0.9, 33.5, 26.0, 0.15, 23.0, 0, 0, 0.038]);
    // Pool vertical basin walls (tiled in rich azure blue)
    add("poolTile", [55.0, 0.0, 22.1, 26.0, 1.6, 0.25]); // North pool wall
    add("poolTile", [55.0, 0.0, 44.9, 26.0, 1.6, 0.25]); // South pool wall
    add("poolTile", [42.1, -0.6, 33.5, 0.25, 2.4, 22.8]); // Deep end west wall
    add("poolTile", [67.9, 0.2, 33.5, 0.25, 1.4, 22.8]);  // Shallow end east wall

    // Surrounding pool concourse deck (Floor Y = 0.8m)
    add("sanitaryTile", [55.0, 0.81, 18.0, 36.0, 0.02, 7.8]); // North concourse
    add("sanitaryTile", [55.0, 0.81, 48.0, 36.0, 0.02, 6.0]); // South concourse
    add("sanitaryTile", [38.5, 0.81, 33.5, 6.8, 0.02, 23.0]); // West concourse
    add("sanitaryTile", [71.5, 0.81, 33.5, 7.0, 0.02, 23.0]); // East concourse

    // Stainless steel recessed pool ladder rungs & handrails
    for (const lz of [24.0, 43.0]) {
      add("steel", [42.4, 0.2, lz, 0.1, 1.6, 0.7]); // Deep end ladder
      add("steel", [67.6, 0.5, lz, 0.1, 0.9, 0.7]); // Shallow end ladder
    }
    // Starting blocks along the deep end concourse
    for (let bz = 25.5; bz <= 41.5; bz += 4.0) {
      add("steel", [40.8, 1.15, bz, 0.7, 0.65, 0.7]);
    }

    // --- 3. ELEVATED SPECTATOR VIEWING GALLERY ---
    // Location along the north wall (Z in [15, 19], Floor Y = 3.2m)
    add("timber", [55.0, 3.2, 17.0, 34.0, 0.2, 3.8]);
    // Tiered wooden bleachers
    add("timber", [55.0, 3.65, 16.0, 32.0, 0.45, 1.2]);
    add("timber", [55.0, 4.15, 15.0, 32.0, 0.45, 1.2]);
    // Safety guardrail overlooking the pool basin
    add("steel", [55.0, 3.75, 18.8, 34.0, 0.9, 0.08]);

    // --- 4. CHANGING ROOMS, SHOWERS & SAUNA (EAST ANNEX) ---
    // Location: X in [68, 75], Z in [20, 50]
    // Shower partition stalls
    for (let sz = 24; sz <= 36; sz += 3.0) {
      add("sanitaryTile", [71.5, 1.9, sz, 4.5, 2.2, 0.15]);
      add("steel", [73.5, 2.5, sz, 0.08, 0.8, 0.08]); // Shower heads
    }
    // Siberian pine dry sauna (Banya) at X in [68, 75], Z in [40, 50]
    add("timber", [71.5, 2.0, 45.0, 6.5, 2.4, 0.25]); // Sauna front wall
    add("timber", [71.5, 1.3, 47.0, 5.5, 0.45, 1.2]); // Lower bench
    add("timber", [71.5, 1.8, 48.2, 5.5, 0.45, 1.2]); // Upper bench
    add("steel", [69.2, 1.4, 48.0, 0.8, 0.9, 0.8]);  // Cast-iron sauna stove with stones

    // --- 5. MECHANICAL BASEMENT: BOILER & FILTRATION EQUIPMENT ---
    // Access cellar under west concourse (X = 36.5, Y = -1.2m)
    addCyl("pumps", [37.0, -0.6, 26.0, 0.85, 1.4]);
    addCyl("pumps", [37.0, -0.6, 32.0, 0.85, 1.4]);
    // Interconnecting water circulation pipes
    addCyl("pipes", [37.0, 0.2, 29.0, 0.18, 7.5, Math.PI / 2, 0, 0]);

    // Ceiling industrial floodlights hanging from timber bents
    for (let lx = 42; lx <= 68; lx += 8.5) {
      for (const lz of [28.0, 39.0]) {
        add("lamp", [lx, 9.8, lz, 0.5, 0.35, 0.5]);
      }
    }

    return { boxes, cyls };
  }, []);

  return (
    <group name="veyrsk-sports-and-swimming-pool-district">
      {/* 1. Concrete Foundations & Slabs */}
      <VeyrskBatchedBoxes
        name="sports-concrete-foundations"
        boxes={data.boxes.concrete}
        material={m.concrete}
        castShadow
        receiveShadow
      />

      {/* 2. Brick Walls */}
      <VeyrskBatchedBoxes
        name="sports-brick-walls"
        boxes={data.boxes.brick}
        material={m.brick}
        castShadow
        receiveShadow
      />

      {/* 3. Laminated Timber Arches & Bleachers */}
      <VeyrskBatchedBoxes
        name="sports-timber-arches-and-bleachers"
        boxes={data.boxes.timber}
        material={m.timberPlanks}
        castShadow
        receiveShadow
      />

      {/* 4. Azure Blue Ceramic Pool Tiles */}
      <VeyrskBatchedBoxes
        name="swimming-pool-basin-tiles"
        boxes={data.boxes.poolTile}
        material={m.poolTileBlue}
        receiveShadow
      />

      {/* 5. Sanitary Concourse & Shower Tiles */}
      <VeyrskBatchedBoxes
        name="sports-concourse-sanitary-tiles"
        boxes={data.boxes.sanitaryTile}
        material={m.sanitaryWhiteTile}
        receiveShadow
      />

      {/* 6. Stainless Steel Ladders & Railings */}
      <VeyrskBatchedBoxes
        name="sports-stainless-steel-fixtures"
        boxes={data.boxes.steel}
        material={m.ironRusted}
      />

      {/* 7. Corrugated Zinc Roof */}
      <VeyrskBatchedBoxes
        name="sports-corrugated-roof"
        boxes={data.boxes.roof}
        material={m.zincRoof}
      />

      {/* 8. Luminaires */}
      <VeyrskBatchedBoxes
        name="sports-pool-floodlights"
        boxes={data.boxes.lamp}
        material={m.lampBulb}
      />

      {/* 9. Mechanical Filtration Pumps & Pipes */}
      <VeyrskBatchedCylinders
        name="sports-filtration-pumps"
        cylinders={data.cyls.pumps}
        material={m.machineryTeal}
      />
      <VeyrskBatchedCylinders
        name="sports-filtration-pipes"
        cylinders={data.cyls.pipes}
        material={m.ironRusted}
      />
    </group>
  );
}
