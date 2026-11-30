"use client";

import React, { useMemo } from "react";
import { createFalkenruhMaterials } from "./falkenruhMaterials";
import FalkenruhAtmosphere from "./FalkenruhAtmosphere";
import FalkenruhLighting from "./FalkenruhLighting";
import FalkenruhMainSanatorium from "./FalkenruhMainSanatorium";
import FalkenruhSurgicalPavilion from "./FalkenruhSurgicalPavilion";
import FalkenruhBathhouse from "./FalkenruhBathhouse";
import FalkenruhAdministration from "./FalkenruhAdministration";
import FalkenruhIndustrialFacilities from "./FalkenruhIndustrialFacilities";
import FalkenruhUndergroundNetwork from "./FalkenruhUndergroundNetwork";
import FalkenruhForestAndGrounds from "./FalkenruhForestAndGrounds";
import FalkenruhInvestigationAnchors, { FalkenruhAnchor } from "./FalkenruhInvestigationAnchors";

export interface FalkenruhEnvironmentProps {
  onSelectAnchor?: (anchor: FalkenruhAnchor) => void;
}

export function FalkenruhEnvironment({ onSelectAnchor }: FalkenruhEnvironmentProps) {
  const materials = useMemo(() => createFalkenruhMaterials(), []);

  return (
    <group name="falkenruh-environment">
      {/* 1. Atmospheric Sky Dome & Overcast Brandenburg Fog */}
      <FalkenruhAtmosphere />

      {/* 2. Overcast Autumn Natural Daylight & Architectural Interior Lighting */}
      <FalkenruhLighting />

      {/* 3. Forest Terrain, Gravel Avenues, Scots Pines & Return Lamp */}
      <FalkenruhForestAndGrounds materials={materials} />

      {/* 4. Building A: Grand Main Sanatorium (Monumental Benchmark Landmark) */}
      <FalkenruhMainSanatorium materials={materials} />

      {/* 5. Building B: Surgical Pavilion (Operating Theaters & Domed Skylight) */}
      <FalkenruhSurgicalPavilion materials={materials} />

      {/* 6. Building C: Hydrotherapy & Bathhouse (Vaulted Thermal Baths & Pools) */}
      <FalkenruhBathhouse materials={materials} />

      {/* 7. Building E: Administration & Records (Registry & Subterranean Vault) */}
      <FalkenruhAdministration materials={materials} />

      {/* 8. Buildings D, F, G, H: Powerhouse, 38m Smokestack, Kitchen, Laundry, Pavilion */}
      <FalkenruhIndustrialFacilities materials={materials} />

      {/* 9. Subterranean Service Network (Fernwärmetunnel & Utility Piping) */}
      <FalkenruhUndergroundNetwork materials={materials} />

      {/* 10. Investigation Anchors & Return Portal */}
      <FalkenruhInvestigationAnchors
        materials={materials}
        onSelectAnchor={onSelectAnchor}
      />
    </group>
  );
}
