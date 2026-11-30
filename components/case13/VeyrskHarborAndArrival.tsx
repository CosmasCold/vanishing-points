"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { VeyrskMaterials } from "./veyrskMaterials";
import { VeyrskBatchedBoxes, VeyrskBatchedCylinders, VeyrskBox, VeyrskCylinder } from "./VeyrskBatchedGeometry";
import StElmoRecurringVictorianLamp from "../case01/StElmoRecurringVictorianLamp";
import { VEYRSK_LAMP_POSITION } from "./veyrskLayout";

export default function VeyrskHarborAndArrival({ materials: m }: { materials: VeyrskMaterials }) {
  const data = useMemo(() => {
    const boxes: Record<string, VeyrskBox[]> = {
      concrete: [],
      timber: [],
      steel: [],
      roof: [],
      green: [],
      crates: [],
      interior: [],
      lamp: [],
    };
    const cyls: Record<string, VeyrskCylinder[]> = {
      tanks: [],
      pipes: [],
      bollards: [],
    };

    const add = (group: keyof typeof boxes, b: VeyrskBox) => boxes[group].push(b);
    const addCyl = (group: keyof typeof cyls, c: VeyrskCylinder) => cyls[group].push(c);

    // --- 1. PIER DECK & PILING FOUNDATIONS ---
    // Main Pier Deck (X in [-18, 18], Z in [128, 172], Y = 0.8, thickness = 0.8)
    add("concrete", [0, 0.4, 150, 36.0, 0.8, 44.0]);
    // Heavy timber fender wales and edge bull rails along the pier margins
    add("timber", [-18.2, 0.7, 150, 0.5, 0.6, 44.0]);
    add("timber", [18.2, 0.7, 150, 0.5, 0.6, 44.0]);
    add("timber", [0, 0.7, 172.2, 36.0, 0.6, 0.5]);

    // Cast-iron mooring bollards along pier edges
    for (let z = 134; z <= 170; z += 9) {
      addCyl("bollards", [-17.8, 1.1, z, 0.22, 0.6]);
      addCyl("bollards", [17.8, 1.1, z, 0.22, 0.6]);
    }

    // Heavy concrete foundation piers descending into the frozen fjord (Y = -1.2 to 0.0)
    for (let x = -15; x <= 15; x += 10) {
      for (let z = 135; z <= 165; z += 10) {
        add("concrete", [x, -0.6, z, 3.2, 2.0, 3.2]);
      }
    }

    // Narrow-gauge dual rail tracks embedded along the pier deck
    for (const rx of [-4.5, -3.0, 4.0, 5.5]) {
      add("steel", [rx, 0.83, 150, 0.1, 0.08, 42.0]);
    }
    // Wooden sleepers
    for (let rz = 130; rz <= 170; rz += 1.8) {
      add("timber", [-3.75, 0.81, rz, 2.4, 0.06, 0.24]);
      add("timber", [4.75, 0.81, rz, 2.4, 0.06, 0.24]);
    }

    // --- 2. RUSTED PORTAL JIB CRANE (PORTALNY KRAN) ---
    // Base gantry center at X = 8.0, Z = 152.0, height = 14m
    // Four structural steel legs spanning across the rail line
    add("steel", [4.8, 3.2, 148.5, 0.45, 4.8, 0.45, 0.12, 0, -0.12]);
    add("steel", [11.2, 3.2, 148.5, 0.45, 4.8, 0.45, 0.12, 0, 0.12]);
    add("steel", [4.8, 3.2, 155.5, 0.45, 4.8, 0.45, -0.12, 0, -0.12]);
    add("steel", [11.2, 3.2, 155.5, 0.45, 4.8, 0.45, -0.12, 0, 0.12]);
    // Gantry upper deck ring & platform
    add("steel", [8.0, 5.8, 152.0, 7.8, 0.6, 8.2]);
    add("steel", [8.0, 6.3, 152.0, 5.5, 0.4, 5.5]); // Slew ring

    // Crane Machinery House & Operator Cab (Soviet industrial green)
    add("green", [8.0, 8.2, 152.0, 4.2, 3.4, 4.8]);
    add("green", [6.2, 8.0, 150.5, 1.8, 2.6, 2.2]); // Glass cab
    add("steel", [8.0, 8.4, 155.0, 3.8, 2.2, 1.6]); // Counterweight box

    // Lattice Jib Boom extending over the frozen fjord (angle 45 deg)
    add("steel", [8.0, 12.8, 159.0, 0.65, 8.8, 0.65, 0.78, 0, 0]);
    add("steel", [8.0, 15.6, 163.5, 0.55, 6.5, 0.55, 0.85, 0, 0]);
    // Hoist cables & heavy coal grab bucket
    add("steel", [8.0, 8.5, 167.5, 0.08, 12.0, 0.08]);
    add("steel", [8.0, 2.2, 167.5, 1.6, 1.4, 1.6]); // Grab bucket

    // --- 3. COAL TRANSFER HOPPER & ELEVATED CHUTE ---
    add("steel", [-8.0, 4.5, 156.0, 4.5, 6.5, 4.5]);
    add("steel", [-8.0, 1.8, 156.0, 2.8, 2.2, 2.8]); // Chute funnel
    add("steel", [-8.0, 5.8, 148.0, 2.2, 1.8, 12.0, 0.15, 0, 0]); // Conveyor gallery link

    // --- 4. PIER WAREHOUSE (MORSKOY SKLAD) ---
    // Building dimensions: X in [-35, -15], Z in [125, 142], floor Y = 0.8, eave Y = 5.2, ridge Y = 6.8
    // Foundation plinth
    add("concrete", [-25.0, 0.4, 133.5, 20.4, 0.8, 17.4]);
    // Exterior corrugated metal walls
    add("roof", [-25.0, 3.0, 124.5, 20.0, 4.4, 0.35]); // North wall
    add("roof", [-25.0, 3.0, 142.0, 20.0, 4.4, 0.35]); // South wall
    add("roof", [-35.0, 3.0, 133.5, 0.35, 4.4, 17.2]); // West wall
    // East wall with double sliding cargo doors (doorway at X = -15, Z in [131, 135])
    add("roof", [-15.2, 3.0, 127.8, 0.35, 4.4, 6.5]);
    add("roof", [-15.2, 3.0, 138.8, 0.35, 4.4, 6.5]);
    // Sliding cargo doors (partially open)
    add("steel", [-15.0, 2.8, 131.2, 0.2, 3.8, 2.2]);
    add("steel", [-15.0, 2.8, 134.8, 0.2, 3.8, 2.2]);

    // Pitched corrugated roof
    add("roof", [-25.0, 5.8, 129.2, 21.0, 0.25, 9.8, 0.18, 0, 0]);
    add("roof", [-25.0, 5.8, 137.8, 21.0, 0.25, 9.8, -0.18, 0, 0]);

    // Warehouse Interior: Dockmaster's Office & Evidence #1 Location
    // Interior partition wall
    add("timber", [-25.0, 2.6, 136.0, 14.0, 3.6, 0.25]);
    add("timber", [-28.0, 2.6, 132.0, 0.25, 3.6, 8.0]);
    // Wooden planks flooring
    add("timber", [-25.0, 0.82, 133.5, 19.5, 0.05, 16.5]);

    // Dockmaster's examination desk (Evidence #1 Desk)
    add("timber", [-22.0, 1.25, 133.0, 1.8, 0.85, 1.0]);
    // Wooden chair
    add("timber", [-22.0, 1.15, 133.8, 0.5, 0.75, 0.5]);
    // Heavy iron file cabinet & safe
    add("steel", [-24.2, 1.8, 135.5, 1.2, 1.9, 0.8]);
    // Bulkhead inspection lamp above desk
    add("lamp", [-22.0, 2.7, 133.0, 0.22, 0.15, 0.22]);

    // Freight shipping crates & cargo pallets in warehouse storage area
    add("crates", [-31.0, 1.5, 129.0, 2.2, 1.4, 2.0]);
    add("crates", [-31.0, 2.6, 129.0, 1.8, 0.9, 1.6]);
    add("crates", [-30.5, 1.4, 138.0, 2.6, 1.2, 1.8]);
    add("crates", [12.0, 1.5, 142.0, 2.8, 1.5, 2.4]); // On open pier
    add("crates", [12.0, 2.6, 142.0, 2.0, 0.8, 1.8]);

    // Heavy fuel oil tanks at harbor edge
    addCyl("tanks", [24.0, 4.0, 135.0, 3.8, 6.5]);
    addCyl("tanks", [24.0, 4.0, 144.0, 3.8, 6.5]);
    // Interconnecting fuel transfer pipes
    addCyl("pipes", [24.0, 6.5, 139.5, 0.25, 9.0, Math.PI / 2, 0, 0]);

    return { boxes, cyls };
  }, []);

  return (
    <group name="veyrsk-harbor-and-arrival-district">
      {/* 1. Batched Concrete Dock Foundations */}
      <VeyrskBatchedBoxes
        name="harbor-concrete-piers"
        boxes={data.boxes.concrete}
        material={m.concrete}
        receiveShadow
      />

      {/* 2. Batched Heavy Timber Fender & Planks */}
      <VeyrskBatchedBoxes
        name="harbor-timber-fenders"
        boxes={data.boxes.timber}
        material={m.timberWeathered}
        receiveShadow
      />

      {/* 3. Batched Structural Steel (Crane, Rails, Hoppers) */}
      <VeyrskBatchedBoxes
        name="harbor-structural-steel"
        boxes={data.boxes.steel}
        material={m.ironRusted}
        castShadow
        receiveShadow
      />

      {/* 4. Batched Crane Machinery Housing */}
      <VeyrskBatchedBoxes
        name="crane-machinery-housing"
        boxes={data.boxes.green}
        material={m.machineryGreen}
        castShadow
        receiveShadow
      />

      {/* 5. Batched Corrugated Steel Warehouse Walls & Roof */}
      <VeyrskBatchedBoxes
        name="harbor-warehouse-walls-roof"
        boxes={data.boxes.roof}
        material={m.corrugatedSteel}
        castShadow
        receiveShadow
      />

      {/* 6. Batched Freight Crates & Cargo Containers */}
      <VeyrskBatchedBoxes
        name="harbor-freight-cargo-crates"
        boxes={data.boxes.crates}
        material={m.timberPlanks}
        castShadow
        receiveShadow
      />

      {/* 7. Batched Interior Fixtures & Lamps */}
      <VeyrskBatchedBoxes
        name="harbor-warehouse-interior-fixtures"
        boxes={data.boxes.lamp}
        material={m.lampBulb}
      />

      {/* 8. Batched Fuel Tanks & Mooring Bollards */}
      <VeyrskBatchedCylinders
        name="harbor-fuel-storage-tanks"
        cylinders={data.cyls.tanks}
        material={m.machineryTeal}
        castShadow
        receiveShadow
      />
      <VeyrskBatchedCylinders
        name="harbor-mooring-bollards"
        cylinders={data.cyls.bollards}
        material={m.ironRusted}
      />
      <VeyrskBatchedCylinders
        name="harbor-fuel-pipes"
        cylinders={data.cyls.pipes}
        material={m.ironRusted}
      />

      {/* 9. The Canonical Recurring Victorian Return Street Lamp */}
      <group position={VEYRSK_LAMP_POSITION} name="veyrsk-victorian-return-lamp">
        <StElmoRecurringVictorianLamp position={[0, 0, 0]} />
      </group>
    </group>
  );
}
