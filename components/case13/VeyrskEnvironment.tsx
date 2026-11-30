"use client";

import React, { useMemo } from "react";
import { createVeyrskMaterials } from "./veyrskMaterials";
import VeyrskTerrain from "./VeyrskTerrain";
import VeyrskAtmosphere from "./VeyrskAtmosphere";
import VeyrskLighting from "./VeyrskLighting";
import VeyrskHarborAndArrival from "./VeyrskHarborAndArrival";
import VeyrskBoulevardAndCivic from "./VeyrskBoulevardAndCivic";
import VeyrskResidentialDistrict from "./VeyrskResidentialDistrict";
import VeyrskCulturalPalace from "./VeyrskCulturalPalace";
import VeyrskSportsAndPool from "./VeyrskSportsAndPool";
import VeyrskSchoolAndHospital from "./VeyrskSchoolAndHospital";
import VeyrskPowerAndHeating from "./VeyrskPowerAndHeating";
import VeyrskMountainMineSurface from "./VeyrskMountainMineSurface";
import VeyrskUndergroundMine from "./VeyrskUndergroundMine";
import VeyrskInvestigationAnchors, { VeyrskAnchor } from "./VeyrskInvestigationAnchors";
import VeyrskWinterDressing from "./VeyrskWinterDressing";

export interface VeyrskEnvironmentProps {
  onSelectAnchor: (anchor: VeyrskAnchor) => void;
}

export function VeyrskEnvironment({ onSelectAnchor }: VeyrskEnvironmentProps) {
  const materials = useMemo(() => createVeyrskMaterials(), []);

  return (
    <group name="veyrsk-case13-master-environment">
      {/* 1. Dynamic Arctic Sky, Twilight Lighting & Atmospheric Wind */}
      <VeyrskAtmosphere />
      <VeyrskLighting />

      {/* 2. High Arctic Terrain, Mount Veyrsk & Frozen Fjord */}
      <VeyrskTerrain materials={materials} />

      {/* 2b. Façade windows, roof snow, icicles and pipe-rack winter dressing */}
      <VeyrskWinterDressing materials={materials} />

      {/* 3. District A: Coastal Arrival & Harbor */}
      <VeyrskHarborAndArrival materials={materials} />

      {/* 4. District B: Central Soviet Boulevard & Monument Square */}
      <VeyrskBoulevardAndCivic materials={materials} />

      {/* 5. District C: Residential Apartment Blocks */}
      <VeyrskResidentialDistrict materials={materials} />

      {/* 6. District D: Cultural Palace (Dom Kultury) */}
      <VeyrskCulturalPalace materials={materials} />

      {/* 7. District E: Sports Complex & Swimming Pool */}
      <VeyrskSportsAndPool materials={materials} />

      {/* 8. District F: School Complex & Medical Clinic */}
      <VeyrskSchoolAndHospital materials={materials} />

      {/* 9. District G: Thermal Power & District Heating Plant */}
      <VeyrskPowerAndHeating materials={materials} />

      {/* 10. District H: Mountain Mine Surface Works & Conveyor Gallery */}
      <VeyrskMountainMineSurface materials={materials} />

      {/* 11. District I: Subterranean Mining & Archival Vault Complex */}
      <VeyrskUndergroundMine materials={materials} />

      {/* 12. Interactive Investigation Anchors & Return Lamp */}
      <VeyrskInvestigationAnchors
        onSelectAnchor={onSelectAnchor}
        materials={materials}
      />
    </group>
  );
}
