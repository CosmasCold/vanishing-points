import React from "react";
import { CanfrancStationArchitecture } from "./CanfrancStationArchitecture";
import { CanfrancStationInterior } from "./CanfrancStationInterior";
import { CanfrancGroundFloorPlan } from "./CanfrancGroundFloorPlan";
import { CanfrancUpperFloors } from "./CanfrancUpperFloors";
import { CanfrancUndergroundPassages } from "./CanfrancUndergroundPassages";
import { CanfrancVestibuleStair } from "./CanfrancVestibuleStair";
import { CanfrancRailInfrastructure } from "./CanfrancRailInfrastructure";
import { CanfrancTerrain } from "./CanfrancTerrain";
import { CanfrancLighting } from "./CanfrancLighting";
import {
  CanfrancInvestigationAnchors,
  CanfrancAnchor,
} from "./CanfrancInvestigationAnchors";
import StElmoRecurringVictorianLamp from "../case01/StElmoRecurringVictorianLamp";

export function CanfrancEnvironment({
  onSelectAnchor,
}: {
  onSelectAnchor?: (anchor: CanfrancAnchor) => void;
}) {
  return (
    <group name="canfranc-complete-environment">
      {/* 1. Alpine Lighting Configuration */}
      <CanfrancLighting />

      {/* 2. Pyrenean Valley Terrain & Mountains */}
      <CanfrancTerrain />

      {/* 3. The 241-Meter Monumental Main Station Building Exterior & Roofs */}
      <CanfrancStationArchitecture />

      {/* 4. Complete Ground Floor Interiors (Great Hall, Customs, Dining Hall, Kitchen, Administration) */}
      <CanfrancStationInterior />
      <CanfrancGroundFloorPlan />

      {/* 5. Complete Upper Floors (Hotel Internacional Guest Rooms, Offices, Attic & Trusses) */}
      <CanfrancUpperFloors />

      {/* 6. Complete Subterranean Underpass Network (Monumental Stairs, Tunnels, "Antigua Puerta", Culverts) */}
      <CanfrancVestibuleStair />
      <CanfrancUndergroundPassages />

      {/* 7. Railway Platforms, Freight Transshipment Building, Engine Depot, Dual-Gauge Tracks */}
      <CanfrancRailInfrastructure />

      {/* 8. The Canonical Recurring Victorian Return Street Lamp */}
      <group position={[-18.0, 0.0, 10.0]} name="canfranc-victorian-return-lamp">
        <StElmoRecurringVictorianLamp position={[0, 0, 0]} />
        {/* Warm amber pool of light around the return landmark */}
        <pointLight position={[0, 3.2, 0]} color="#ffe8cd" intensity={25} distance={12} decay={2} />
      </group>

      {/* 9. Canonical Investigation Anchors */}
      <CanfrancInvestigationAnchors onSelectAnchor={onSelectAnchor} />
    </group>
  );
}

