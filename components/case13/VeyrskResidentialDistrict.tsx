"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { VeyrskMaterials } from "./veyrskMaterials";
import { VeyrskBatchedBoxes, VeyrskBox } from "./VeyrskBatchedGeometry";

export default function VeyrskResidentialDistrict({ materials: m }: { materials: VeyrskMaterials }) {
  const data = useMemo(() => {
    const boxes: Record<string, VeyrskBox[]> = {
      brick: [],
      concrete: [],
      timber: [],
      steel: [],
      interior: [],
      enamel: [],
      tile: [],
      lamp: [],
    };

    const add = (group: keyof typeof boxes, b: VeyrskBox) => boxes[group].push(b);

    // --- 1. APARTMENT BLOCK 4 ("POLYARNAYA ZVEZDA") ---
    // Footprint: X in [-75, -45], Z in [75, 95]
    // Permafrost Crawlspace: Y in [0, 1.2], Floor 1: Y = 1.7, Floor 2: Y = 4.8, Roof: Y = 8.2

    // Concrete foundation stilts / piles elevating building above permafrost
    for (let px = -73; px <= -47; px += 5.2) {
      for (let pz = 77; pz <= 93; pz += 5.3) {
        add("concrete", [px, 0.6, pz, 0.8, 1.2, 0.8]);
      }
    }

    // Ground floor insulated concrete base slab
    add("concrete", [-60.0, 1.45, 85.0, 30.8, 0.5, 20.8]);
    // Exterior entrance concrete staircase leading up to entrance porch (Z = 84.0, X = -43.0)
    for (let s = 0; s < 5; s++) {
      add("concrete", [-42.0 - s * 0.5, 0.25 + s * 0.25, 84.0, 0.6, 0.25, 2.6]);
    }
    // Entrance storm airlock porch
    add("concrete", [-43.5, 2.6, 84.0, 2.6, 2.4, 2.8]);
    add("steel", [-42.1, 2.4, 84.0, 0.1, 2.0, 1.2]); // Double storm door

    // Exterior Brick Walls
    add("brick", [-60.0, 5.0, 74.5, 30.0, 6.8, 0.5]); // North wall
    add("brick", [-60.0, 5.0, 95.5, 30.0, 6.8, 0.5]); // South wall
    add("brick", [-75.5, 5.0, 85.0, 0.5, 6.8, 20.5]); // West wall
    // East wall with entrance opening
    add("brick", [-44.5, 5.0, 78.8, 0.5, 6.8, 8.2]);
    add("brick", [-44.5, 5.0, 89.8, 0.5, 6.8, 8.2]);
    add("brick", [-44.5, 6.5, 84.0, 0.5, 3.8, 2.5]); // Above entrance

    // Window openings / frames on exterior facades
    for (let wx = -71; wx <= -49; wx += 5.5) {
      for (const wy of [2.8, 5.8]) {
        add("timber", [wx, wy, 74.45, 1.6, 1.8, 0.1]); // North windows
        add("timber", [wx, wy, 95.55, 1.6, 1.8, 0.1]); // South windows
      }
    }

    // Flat roof with snow accumulation parapet
    add("concrete", [-60.0, 8.3, 85.0, 30.6, 0.4, 20.6]);

    // --- BLOCK 4 INTERIOR LAYOUT & APARTMENT 102 ---
    // Central Corridor: Z in [82.5, 85.5], runs X in [-74, -45]
    // Interior floor slab (Floor 1: Y = 1.72)
    add("timber", [-60.0, 1.72, 85.0, 29.5, 0.04, 19.5]);
    // Floor 2 ceiling slab (Y = 4.8)
    add("concrete", [-60.0, 4.75, 85.0, 29.5, 0.2, 19.5]);

    // Corridor interior walls with apartment doorways
    add("interior", [-60.0, 3.2, 82.2, 29.0, 3.0, 0.25]); // South corridor wall
    add("interior", [-60.0, 3.2, 85.8, 29.0, 3.0, 0.25]); // North corridor wall

    // Stairwell to upper floor (X in [-48, -45], Z in [82.5, 85.5])
    for (let st = 0; st < 12; st++) {
      const stepY = 1.72 + (st + 1) * 0.25;
      const stepX = -45.5 - st * 0.22;
      add("concrete", [stepX, stepY, 84.0, 0.28, 0.25, 2.4]);
    }
    // Iron stair balustrade
    add("steel", [-46.8, 3.5, 85.1, 2.8, 0.9, 0.08]);

    // --- ACCESSIBLE APARTMENT 102 (North wing, X in [-65, -50], Z in [86, 95]) ---
    // Partition wall dividing Living Room and Bedroom
    add("interior", [-57.5, 3.2, 90.5, 0.25, 3.0, 9.0]);
    // Partition wall dividing Kitchen and Living Room
    add("interior", [-61.5, 3.2, 90.5, 0.25, 3.0, 9.0]);

    // 1. Communal / Apartment Kitchen (X in [-65, -61.5], Z in [86, 95])
    // Tiled kitchen floor
    add("tile", [-63.2, 1.73, 90.5, 3.2, 0.02, 8.5]);
    // Dual Soviet enamel kitchen ranges
    add("enamel", [-64.2, 2.2, 88.0, 0.9, 0.9, 0.8]);
    add("enamel", [-64.2, 2.2, 90.0, 0.9, 0.9, 0.8]);
    // Kitchen prep counter & zinc sink
    add("timber", [-64.2, 2.15, 93.0, 0.8, 0.85, 2.4]);
    add("steel", [-64.2, 2.58, 93.0, 0.6, 0.05, 0.8]); // Zinc sink basin
    // Kitchen shelf with tin kettle and enamel mugs
    add("timber", [-64.2, 3.4, 90.0, 0.35, 0.05, 4.2]);

    // 2. Living Room (X in [-61.5, -57.5], Z in [86, 95])
    // Parquet flooring
    add("interior", [-59.5, 1.73, 90.5, 3.8, 0.02, 8.5]);
    // Sleeper sofa against wall
    add("timber", [-59.5, 2.1, 94.2, 2.2, 0.75, 0.9]);
    // Bookshelf with Cyrillic books and Soviet valve radio
    add("timber", [-61.2, 2.8, 88.5, 0.45, 2.1, 1.6]);
    // Coffee table
    add("timber", [-59.5, 1.95, 91.0, 1.2, 0.45, 0.8]);

    // 3. Bedroom & Evidence #4 Location (X in [-57.5, -50], Z in [86, 95])
    // Iron bedstead with bolster mattress
    add("steel", [-53.5, 2.15, 93.5, 1.4, 0.85, 2.2]);
    add("interior", [-53.5, 2.3, 93.5, 1.3, 0.35, 2.1]); // Mattress & blanket
    // Wooden armoire / wardrobe
    add("timber", [-51.0, 2.8, 88.0, 0.75, 2.1, 1.4]);
    // Nightstand with rotary phone
    add("timber", [-55.0, 2.05, 94.0, 0.55, 0.65, 0.55]);

    // Writing Desk (Evidence #4 Location: [-58.0, 2.55, 84.0])
    // Replaced desk next to window
    add("timber", [-55.5, 2.15, 87.5, 1.5, 0.85, 0.85]);
    // Wooden chair
    add("timber", [-55.5, 2.05, 88.4, 0.5, 0.75, 0.5]);
    // Desk lamp
    add("lamp", [-55.5, 2.65, 87.5, 0.2, 0.22, 0.2]);

    // Cast-iron radiators under every exterior window
    for (let rx = -71; rx <= -49; rx += 5.5) {
      add("enamel", [rx, 2.25, 75.0, 1.2, 0.75, 0.2]); // North radiators
      add("enamel", [rx, 2.25, 95.0, 1.2, 0.75, 0.2]); // South radiators
    }

    // --- 2. APARTMENT BLOCK 7 ("SEVERNY") ---
    // Footprint: X in [-75, -45], Z in [27, 47], Height = 14m (4 stories)
    // Foundation stilts
    for (let px = -73; px <= -47; px += 5.2) {
      for (let pz = 29; pz <= 45; pz += 5.3) {
        add("concrete", [px, 0.6, pz, 0.8, 1.2, 0.8]);
      }
    }
    // Base slab
    add("concrete", [-60.0, 1.45, 37.0, 30.8, 0.5, 20.8]);
    // Solid 4-story residential brick masonry shell
    add("brick", [-60.0, 7.5, 26.5, 30.0, 12.0, 0.5]);
    add("brick", [-60.0, 7.5, 47.5, 30.0, 12.0, 0.5]);
    add("brick", [-75.5, 7.5, 37.0, 0.5, 12.0, 20.5]);
    add("brick", [-44.5, 7.5, 37.0, 0.5, 12.0, 20.5]);
    // Concrete roof
    add("concrete", [-60.0, 13.6, 37.0, 30.6, 0.4, 20.6]);

    return { boxes };
  }, []);

  return (
    <group name="veyrsk-residential-district">
      {/* 1. Concrete Stilts, Slabs & Stairs */}
      <VeyrskBatchedBoxes
        name="residential-concrete-stilts"
        boxes={data.boxes.concrete}
        material={m.concrete}
        castShadow
        receiveShadow
      />

      {/* 2. Soviet Red Brick Masonry */}
      <VeyrskBatchedBoxes
        name="residential-brick-facades"
        boxes={data.boxes.brick}
        material={m.brick}
        castShadow
        receiveShadow
      />

      {/* 3. Timber Windows, Floors & Furniture */}
      <VeyrskBatchedBoxes
        name="residential-timber-furnishings"
        boxes={data.boxes.timber}
        material={m.timberPlanks}
        receiveShadow
      />

      {/* 4. Steel Doors, Railings & Pipes */}
      <VeyrskBatchedBoxes
        name="residential-steel-elements"
        boxes={data.boxes.steel}
        material={m.ironRusted}
        castShadow
      />

      {/* 5. Interior Wall Paneling & Soft Furnishings */}
      <VeyrskBatchedBoxes
        name="residential-interior-partitions"
        boxes={data.boxes.interior}
        material={m.mintWall}
      />

      {/* 6. Enamel Radiators & Kitchen Ranges */}
      <VeyrskBatchedBoxes
        name="residential-enamel-appliances"
        boxes={data.boxes.enamel}
        material={m.enamelWhite}
      />

      {/* 7. Ceramic Tiled Flooring */}
      <VeyrskBatchedBoxes
        name="residential-ceramic-tiles"
        boxes={data.boxes.tile}
        material={m.sanitaryWhiteTile}
      />

      {/* 8. Interior Lamps */}
      <VeyrskBatchedBoxes
        name="residential-lamps"
        boxes={data.boxes.lamp}
        material={m.lampBulb}
      />
    </group>
  );
}
