"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { VeyrskMaterials } from "./veyrskMaterials";
import { VeyrskBatchedBoxes, VeyrskBox } from "./VeyrskBatchedGeometry";

export default function VeyrskCulturalPalace({ materials: m }: { materials: VeyrskMaterials }) {
  const data = useMemo(() => {
    const boxes: Record<string, VeyrskBox[]> = {
      concrete: [],
      brick: [],
      timber: [],
      seats: [],
      velvet: [],
      terrazzo: [],
      plaster: [],
      steel: [],
      lamp: [],
    };

    const add = (group: keyof typeof boxes, b: VeyrskBox) => boxes[group].push(b);

    // --- 1. EXTERIOR FAÇADE & MONUMENTAL PORTICO ---
    // Footprint: X in [-26, 26], Z in [-31, 15], Base Y = 0.5, Height = 17m
    // Monumental stone entrance steps (Z in [14, 21], X in [-14, 14])
    for (let st = 0; st < 6; st++) {
      const stepY = 0.5 + st * 0.17;
      const stepZ = 20.5 - st * 0.9;
      add("concrete", [0, stepY, stepZ, 26.0 - st * 0.8, 0.17, 1.0]);
    }
    // Main entrance porch platform at Y = 1.5m
    add("concrete", [0, 1.45, 15.5, 30.0, 0.3, 3.5]);

    // Colonnade of 6 classical square fluted pilasters across the south entrance
    for (const cx of [-12.5, -7.5, -2.5, 2.5, 7.5, 12.5]) {
      add("concrete", [cx, 7.8, 14.5, 1.2, 12.0, 1.2]); // Pilaster shaft
      add("concrete", [cx, 1.9, 14.5, 1.6, 0.8, 1.6]);  // Base plinth
      add("concrete", [cx, 13.9, 14.5, 1.6, 0.6, 1.6]); // Capital
      // Shallow flutes on the visible south face of each pilaster
      for (const fx of [-0.32, 0, 0.32]) {
        add("concrete", [cx + fx, 7.6, 15.12, 0.1, 11.2, 0.08]);
      }
    }
    // Classical entablature & pediment ("ДОМ КУЛЬТУРЫ")
    add("concrete", [0, 14.8, 14.5, 32.0, 1.4, 1.8]);
    add("concrete", [0, 16.5, 14.5, 24.0, 2.0, 1.4]); // Triangular pediment peak

    // Exterior brick walls
    add("brick", [-25.5, 8.5, -8.0, 0.6, 14.0, 44.0]); // West flank
    add("brick", [25.5, 8.5, -8.0, 0.6, 14.0, 44.0]);  // East flank
    add("brick", [0, 8.5, -30.5, 51.6, 14.0, 0.6]);   // North rear wall
    // South front facade flanking portal
    add("brick", [-19.0, 8.5, 14.0, 12.0, 14.0, 0.6]);
    add("brick", [19.0, 8.5, 14.0, 12.0, 14.0, 0.6]);
    // Infill the open colonnade with a proper pierced front wall: the former
    // 26 m void exposed the unlit foyer and read as a black hole from the square.
    add("brick", [-8.75, 8.5, 14.0, 8.5, 14.0, 0.6]);
    add("brick", [8.75, 8.5, 14.0, 8.5, 14.0, 0.6]);
    add("concrete", [0, 13.0, 14.0, 9.2, 3.0, 0.7]); // Lintel over the entrance
    add("concrete", [0, 11.1, 14.35, 9.6, 0.5, 0.5]); // Door head cornice
    // Recessed double entrance doors, glazed upper panels
    add("timber", [-2.2, 2.6, 14.32, 4.4, 4.4, 0.22]);
    add("timber", [2.2, 2.6, 14.32, 4.4, 4.4, 0.22]);
    add("steel", [0, 2.6, 14.42, 0.08, 4.4, 0.08]);
    add("concrete", [0, 16.2, -8.0, 51.8, 0.5, 45.0]); // Flat reinforced roof

    // --- 2. MONUMENTAL ENTRANCE VESTIBULE & GRAND FOYER ---
    // Foyer: X in [-24, 24], Z in [2, 14], Floor Y = 1.5m, Ceiling Y = 9.5m
    // Terrazzo floor
    add("terrazzo", [0, 1.52, 8.0, 48.0, 0.04, 11.5]);
    // Foyer decorative wall moldings
    add("plaster", [0, 9.2, 8.0, 48.0, 0.3, 11.5]); // Ceiling cornice

    // Bifurcated Grand Staircase leading to first floor balcony (Y = 1.5 -> 5.2)
    // Central primary flight (Z = 6.0 -> 3.0)
    for (let fs = 0; fs < 8; fs++) {
      add("concrete", [0, 1.52 + (fs + 1) * 0.22, 6.5 - fs * 0.35, 4.2, 0.22, 0.4]);
    }
    // Mid-landing (Y = 3.3m)
    add("concrete", [0, 3.25, 3.2, 7.8, 0.25, 2.5]);
    // Split flights to Left (West) and Right (East)
    for (let ss = 0; ss < 8; ss++) {
      const sy = 3.3 + (ss + 1) * 0.24;
      add("concrete", [-4.5 - ss * 0.45, sy, 3.2, 0.5, 0.24, 2.4]); // Left flight
      add("concrete", [4.5 + ss * 0.45, sy, 3.2, 0.5, 0.24, 2.4]);  // Right flight
    }
    // Polished brass stair balustrades
    add("steel", [0, 2.8, 5.0, 0.08, 0.85, 3.2, 0.42, 0, 0]);

    // Coat check counter (Garderob) along east foyer wall
    add("timber", [18.0, 2.1, 8.0, 0.8, 1.1, 7.5]);
    add("steel", [18.8, 2.5, 8.0, 0.08, 1.8, 7.5]); // Coat rack rails

    // --- 3. DIRECTOR'S OFFICE & EVIDENCE #3 LOCATION ---
    // Location: X in [-24, -12], Z in [-2, 4], Floor Y = 1.5m
    // Office partition walls
    add("plaster", [-18.0, 3.4, 4.2, 12.0, 3.8, 0.25]);
    add("plaster", [-12.0, 3.4, 1.0, 0.25, 3.8, 6.5]);
    // Parquet floor
    add("timber", [-18.0, 1.53, 1.0, 11.8, 0.02, 6.2]);

    // Director's massive oak partner desk (Evidence #3 Desk)
    add("timber", [-16.0, 2.05, -1.0, 2.4, 0.85, 1.2]);
    // High-backed leatherette director's chair
    add("timber", [-16.0, 2.15, -2.0, 0.7, 1.1, 0.7]);
    // Steel document safe & bookshelf
    add("steel", [-22.5, 2.4, -1.0, 1.4, 1.8, 1.0]);
    add("timber", [-22.5, 2.8, 2.2, 0.6, 2.2, 2.8]);
    // Desk lamp
    add("lamp", [-16.0, 2.6, -1.0, 0.25, 0.25, 0.25]);

    // --- 4. GRAND AUDITORIUM (ZRITELNY ZAL) ---
    // Footprint: X in [-22, 22], Z in [-28, -2], Floor sloped Y = 1.5 -> 0.9m
    // Sloped raked auditorium floor
    add("concrete", [0, 1.15, -12.0, 42.0, 0.3, 20.0, 0.035, 0, 0]);

    // Banked rows of historic theater flip seats with armrests
    for (let rz = -6.0; rz >= -18.0; rz -= 1.8) {
      const rowY = 1.35 + (rz - (-6.0)) * 0.035;
      for (const side of [-1, 1]) {
        for (let s = 1; s <= 7; s++) {
          const sx = side * (2.2 + s * 1.15);
          // Seat cushion
          add("velvet", [sx, rowY, rz, 0.75, 0.12, 0.65]);
          // Seat backrest
          add("velvet", [sx, rowY + 0.38, rz - 0.28, 0.75, 0.65, 0.12]);
          // Wooden armrest frames
          add("seats", [sx - 0.42, rowY + 0.22, rz, 0.08, 0.55, 0.6]);
          add("seats", [sx + 0.42, rowY + 0.22, rz, 0.08, 0.55, 0.6]);
        }
      }
    }

    // Elevated Proscenium Stage (Z in [-28, -20], Deck Y = 1.6m)
    add("timber", [0, 1.55, -24.0, 36.0, 0.5, 8.0]);
    // Proscenium arch portal frame
    add("plaster", [-14.0, 6.2, -20.0, 2.2, 9.2, 0.6]); // Left pillar
    add("plaster", [14.0, 6.2, -20.0, 2.2, 9.2, 0.6]);  // Right pillar
    add("plaster", [0, 10.4, -20.0, 30.0, 1.8, 0.6]);   // Arch header
    // Theatrical red velvet stage curtains (draped open at sides)
    add("velvet", [-11.0, 6.2, -20.4, 4.2, 8.8, 0.35]);
    add("velvet", [11.0, 6.2, -20.4, 4.2, 8.8, 0.35]);

    // Concert Grand Piano on stage (Krasny Oktyabr)
    add("timber", [6.5, 2.2, -24.0, 1.8, 0.95, 2.4]);
    // Orchestra pit barrier
    add("timber", [0, 1.45, -19.4, 24.0, 0.6, 0.2]);

    // --- 5. UPPER FLOOR: BALCONY, LIBRARY & MUSIC ROOM (Y = 5.2m) ---
    // Horseshoe auditorium balcony overlooking stage
    add("timber", [-16.0, 5.2, -10.0, 6.5, 0.25, 16.0]); // Left balcony
    add("timber", [16.0, 5.2, -10.0, 6.5, 0.25, 16.0]);  // Right balcony
    add("timber", [0, 5.2, -3.0, 38.0, 0.25, 4.5]);      // Rear balcony
    // Balcony brass railings
    add("steel", [0, 5.75, -5.2, 36.0, 0.85, 0.08]);

    // Library Room (X in [6, 24], Z in [2, 12], Floor Y = 5.2m)
    add("timber", [15.0, 5.22, 7.0, 17.5, 0.04, 9.5]); // Parquet
    // Floor-to-ceiling wooden bookshelves
    for (const bz of [3.5, 7.0, 10.5]) {
      add("timber", [21.5, 6.8, bz, 0.5, 3.2, 3.4]);
    }
    // Reading tables & green banker lamps
    add("timber", [12.0, 5.75, 7.0, 1.8, 0.8, 3.8]);
    add("lamp", [12.0, 6.25, 7.0, 0.3, 0.2, 0.3]);

    return { boxes };
  }, []);

  return (
    <group name="veyrsk-cultural-palace-district">
      {/* 1. Concrete Entrance Steps, Columns & Roof */}
      <VeyrskBatchedBoxes
        name="cultural-palace-concrete-columns"
        boxes={data.boxes.concrete}
        material={m.concrete}
        castShadow
        receiveShadow
      />

      {/* 2. Red Brick Exterior Flanks */}
      <VeyrskBatchedBoxes
        name="cultural-palace-brick-walls"
        boxes={data.boxes.brick}
        material={m.brick}
        castShadow
        receiveShadow
      />

      {/* 3. Terrazzo Foyer Flooring */}
      <VeyrskBatchedBoxes
        name="cultural-palace-terrazzo-floor"
        boxes={data.boxes.terrazzo}
        material={m.terrazzoFloor}
        receiveShadow
      />

      {/* 4. Classical Plaster Cornices & Proscenium Arch */}
      <VeyrskBatchedBoxes
        name="cultural-palace-plaster-moldings"
        boxes={data.boxes.plaster}
        material={m.creamPlaster}
      />

      {/* 5. Auditorium Theater Seats Velvet */}
      <VeyrskBatchedBoxes
        name="auditorium-theater-seats-velvet"
        boxes={data.boxes.velvet}
        material={m.theaterVelvet}
      />

      {/* 6. Auditorium Seat Wood & Stage Decking */}
      <VeyrskBatchedBoxes
        name="auditorium-seat-wood-and-stage"
        boxes={data.boxes.seats}
        material={m.auditoriumWood}
      />

      {/* 7. Timber Furnishings, Library Shelves & Director's Desk */}
      <VeyrskBatchedBoxes
        name="cultural-palace-timber-furnishings"
        boxes={data.boxes.timber}
        material={m.timberPlanks}
      />

      {/* 8. Structural Steel & Brass Railings */}
      <VeyrskBatchedBoxes
        name="cultural-palace-railings"
        boxes={data.boxes.steel}
        material={m.brass}
      />

      {/* 9. Luminaires & Lamps */}
      <VeyrskBatchedBoxes
        name="cultural-palace-lamps"
        boxes={data.boxes.lamp}
        material={m.lampBulb}
      />
    </group>
  );
}
