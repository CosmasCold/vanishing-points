"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { VeyrskMaterials } from "./veyrskMaterials";
import { VeyrskBatchedBoxes, VeyrskBatchedCylinders, VeyrskBox, VeyrskCylinder } from "./VeyrskBatchedGeometry";

export default function VeyrskBoulevardAndCivic({ materials: m }: { materials: VeyrskMaterials }) {
  const data = useMemo(() => {
    const boxes: Record<string, VeyrskBox[]> = {
      granite: [],
      bronze: [],
      concrete: [],
      brick: [],
      timber: [],
      steel: [],
      pipes: [],
      interior: [],
      lamp: [],
    };
    const cyls: Record<string, VeyrskCylinder[]> = {
      stanchions: [],
      lanterns: [],
      pipes: [],
    };

    const add = (group: keyof typeof boxes, b: VeyrskBox) => boxes[group].push(b);
    const addCyl = (group: keyof typeof cyls, c: VeyrskCylinder) => cyls[group].push(c);

    // --- 1. CENTRAL MONUMENT SQUARE (PLOSHCHAD SHAKHTERA) ---
    // Monument Center: X = 0.0, Z = 60.0
    // Stepped Karelian red granite pedestal
    add("granite", [0, 0.45, 60.0, 5.8, 0.45, 5.8]); // Bottom tier
    add("granite", [0, 1.15, 60.0, 4.2, 0.95, 4.2]); // Middle tier
    add("granite", [0, 2.25, 60.0, 2.8, 1.25, 2.8]); // Top pedestal column

    // Dedication plaque
    add("bronze", [0, 1.95, 58.55, 1.4, 0.65, 0.1]);

    // Monumental Bronze Statue of the Soviet Arctic Miner / Pioneer
    // Torso, legs, raised arm with miner's safety lamp, and pickaxe
    add("bronze", [0, 3.4, 60.0, 1.2, 1.1, 0.9]); // Plinth base & boots
    add("bronze", [0, 4.4, 60.0, 1.1, 1.2, 0.8]); // Overcoat & torso
    add("bronze", [0, 5.3, 60.0, 0.7, 0.7, 0.7]); // Head & miner's helmet
    add("bronze", [0.75, 4.6, 60.0, 0.35, 1.2, 0.35, 0, 0, -0.45]); // Right arm holding drill/pick
    add("bronze", [-0.65, 4.8, 59.5, 0.35, 1.3, 0.35, -0.55, 0, 0.35]); // Raised left arm holding lamp
    add("bronze", [-0.95, 5.6, 59.1, 0.3, 0.5, 0.3]); // Miner's carbide lamp in hand

    // Monument Square park benches & concrete planters
    for (const bz of [52.0, 68.0]) {
      for (const bx of [-8.5, 8.5]) {
        add("timber", [bx, 0.65, bz, 2.4, 0.1, 0.6]); // Bench seat
        add("steel", [bx, 0.35, bz, 2.2, 0.6, 0.5]); // Cast-iron legs
        add("concrete", [bx * 1.5, 0.45, bz, 1.8, 0.75, 1.8]); // Square snow planter
      }
    }

    // --- 2. PERIOD SOVIET BOULEVARD STREETLIGHTS ---
    // Gooseneck steel streetlight poles lining both sides of the boulevard
    for (let lz = 18; lz <= 110; lz += 16) {
      for (const lx of [-8.5, 8.5]) {
        addCyl("stanchions", [lx, 2.6, lz, 0.12, 5.2]);
        // Curved outreach arm pointing towards boulevard center
        const armDir = lx < 0 ? 1 : -1;
        add("steel", [lx + armDir * 0.75, 5.2, lz, 1.6, 0.08, 0.08]);
        // Hanging bell reflector & luminaire bulb
        add("steel", [lx + armDir * 1.4, 5.0, lz, 0.45, 0.3, 0.45]);
        add("lamp", [lx + armDir * 1.4, 4.85, lz, 0.22, 0.15, 0.22]);
      }
    }

    // --- 3. ELEVATED DISTRICT HEATING CONDUIT (TEPLOTRASSA) ---
    // Insulated wooden box pipe rack snaking along X = 11.5 from Z = 15 to Z = 110
    // Steel trestle bents every 12 meters
    for (let pz = 18; pz <= 105; pz += 12) {
      add("steel", [12.0, 1.8, pz, 0.3, 3.6, 0.3]);
      add("steel", [13.2, 1.8, pz, 0.3, 3.6, 0.3]);
      add("steel", [12.6, 3.5, pz, 1.6, 0.2, 0.3]);
    }
    // Main insulated wooden utility conduit
    add("timber", [12.6, 3.8, 62.5, 1.5, 0.85, 95.0]);
    // Large steam and condensate pipes running inside
    addCyl("pipes", [12.3, 3.8, 62.5, 0.22, 95.0, Math.PI / 2, 0, 0]);
    addCyl("pipes", [12.9, 3.8, 62.5, 0.22, 95.0, Math.PI / 2, 0, 0]);

    // Overhead pipe gantry bridging over the boulevard at Z = 70
    add("steel", [0, 4.8, 70.0, 16.0, 0.3, 0.6]); // Steel truss span
    add("timber", [0, 5.3, 70.0, 15.6, 0.8, 1.2]); // Pipe box bridge
    addCyl("pipes", [0, 5.3, 70.0, 0.22, 15.0, 0, 0, Math.PI / 2]);

    // --- 4. TOWN SOVIET / MUNICIPAL ADMINISTRATION (GORISPOLKOM) ---
    // Location: X in [-45, -21], Z in [45, 71], Floor Y = 1.0, Height = 9.2m
    // Foundation plinth
    add("concrete", [-33.0, 0.5, 58.0, 24.8, 1.0, 26.8]);
    // Exterior brick walls
    add("brick", [-33.0, 5.2, 44.5, 24.0, 8.4, 0.5]); // North wall
    add("brick", [-33.0, 5.2, 71.5, 24.0, 8.4, 0.5]); // South wall
    add("brick", [-45.0, 5.2, 58.0, 0.5, 8.4, 26.5]); // West wall
    // East facade with entrance portico (entrance at Z in [56, 60])
    add("brick", [-21.0, 5.2, 50.2, 0.5, 8.4, 11.0]); // East north
    add("brick", [-21.0, 5.2, 65.8, 0.5, 8.4, 11.0]); // East south
    // Classical entrance portico with 4 square pilasters
    for (const pz of [55.2, 57.0, 59.0, 60.8]) {
      add("concrete", [-19.5, 5.0, pz, 0.6, 8.0, 0.6]);
    }
    // Portico pediment
    add("concrete", [-19.5, 9.4, 58.0, 1.8, 1.2, 7.5]);
    // Flat bitumen roof with perimeter parapet
    add("concrete", [-33.0, 9.5, 58.0, 24.4, 0.4, 26.4]);

    // Gorispolkom Interior: Council Chamber & Evidence #2 Location
    // Interior floor
    add("interior", [-33.0, 1.02, 58.0, 23.5, 0.05, 25.5]);
    // Council chamber partition walls
    add("interior", [-33.0, 5.0, 62.0, 23.0, 8.0, 0.3]);
    add("interior", [-28.0, 5.0, 53.0, 0.3, 8.0, 17.0]);

    // Town council long conference table (Evidence #2 Table)
    add("timber", [-32.0, 1.45, 54.0, 5.5, 0.85, 1.8]);
    // Council armchairs around table
    for (let cx = -34.0; cx <= -30.0; cx += 1.3) {
      add("timber", [cx, 1.35, 52.6, 0.55, 0.8, 0.55]);
      add("timber", [cx, 1.35, 55.4, 0.55, 0.8, 0.55]);
    }
    add("timber", [-35.2, 1.4, 54.0, 0.6, 0.9, 0.6]); // Chairman's chair

    // Wall map of High Arctic archipelago & relief coat of arms
    add("timber", [-32.0, 3.2, 45.0, 3.6, 2.2, 0.08]);
    // Chandelier / ceiling light fixtures
    add("lamp", [-32.0, 4.6, 54.0, 0.8, 0.3, 0.8]);

    return { boxes, cyls };
  }, []);

  return (
    <group name="veyrsk-boulevard-and-civic-district">
      {/* 1. Red Granite Pedestal */}
      <VeyrskBatchedBoxes
        name="monument-red-granite-pedestal"
        boxes={data.boxes.granite}
        material={m.redGranite}
        castShadow
        receiveShadow
      />

      {/* 2. Monumental Bronze Miner Statue */}
      <VeyrskBatchedBoxes
        name="monument-bronze-statue"
        boxes={data.boxes.bronze}
        material={m.statueBronze}
        castShadow
      />

      {/* 3. Concrete Plinths & Portico Elements */}
      <VeyrskBatchedBoxes
        name="civic-concrete-elements"
        boxes={data.boxes.concrete}
        material={m.concrete}
        castShadow
        receiveShadow
      />

      {/* 4. Gorispolkom Brick Masonry */}
      <VeyrskBatchedBoxes
        name="gorispolkom-brick-walls"
        boxes={data.boxes.brick}
        material={m.brick}
        castShadow
        receiveShadow
      />

      {/* 5. Timber Park Benches, Council Tables & Pipe Conduit */}
      <VeyrskBatchedBoxes
        name="civic-timber-furnishings"
        boxes={data.boxes.timber}
        material={m.timberPlanks}
        receiveShadow
      />

      {/* 6. Structural Steel Trestles & Light Poles */}
      <VeyrskBatchedBoxes
        name="civic-structural-steel"
        boxes={data.boxes.steel}
        material={m.ironRusted}
        castShadow
      />

      {/* 7. Interior Parquet & Partition Walls */}
      <VeyrskBatchedBoxes
        name="gorispolkom-interior-finishes"
        boxes={data.boxes.interior}
        material={m.woodParquet}
      />

      {/* 8. Lamps & Luminaires */}
      <VeyrskBatchedBoxes
        name="civic-luminaires"
        boxes={data.boxes.lamp}
        material={m.lampBulb}
      />

      {/* 9. Cylinders: Steel Poles, Pipes & Stanchions */}
      <VeyrskBatchedCylinders
        name="boulevard-streetlight-poles"
        cylinders={data.cyls.stanchions}
        material={m.ironRusted}
        castShadow
      />
      <VeyrskBatchedCylinders
        name="district-heating-steam-pipes"
        cylinders={data.cyls.pipes}
        material={m.pipeInsulation}
      />
    </group>
  );
}
