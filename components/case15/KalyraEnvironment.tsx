"use client";

import React, { useMemo } from "react";
import { createKalyraMaterials } from "./kalyraMaterials";
import KalyraTerrain from "./KalyraTerrain";
import KalyraAtmosphere from "./KalyraAtmosphere";
import KalyraLighting from "./KalyraLighting";
import KalyraGrandHotel from "./KalyraGrandHotel";
import KalyraBeachfrontHotels from "./KalyraBeachfrontHotels";
import KalyraResidentialDistrict from "./KalyraResidentialDistrict";
import KalyraCommercialCenter from "./KalyraCommercialCenter";
import KalyraCivicDistrict from "./KalyraCivicDistrict";
import KalyraConstructionDistrict from "./KalyraConstructionDistrict";
import KalyraUndergroundNetwork from "./KalyraUndergroundNetwork";
import KalyraVegetation from "./KalyraVegetation";
import KalyraInvestigationAnchors, { KalyraAnchor } from "./KalyraInvestigationAnchors";

export interface KalyraEnvironmentProps {
  onSelectAnchor: (anchor: KalyraAnchor) => void;
}

export function KalyraEnvironment({ onSelectAnchor }: KalyraEnvironmentProps) {
  const materials = useMemo(() => createKalyraMaterials(), []);

  return (
    <group name="kalyra-case15-master-environment">
      {/* 1. Mediterranean Sky, Sea-Mist Atmosphere & Golden Hour Lighting */}
      <KalyraAtmosphere />
      <KalyraLighting />

      {/* 2. Shoreline, Sloping Sandy Beach, Seawalls, Promenade & Roadways */}
      <KalyraTerrain materials={materials} />

      {/* 3. District A: Beachfront Hotel Skyline (Esperia, Sandy Beach, Marina Court) */}
      <KalyraBeachfrontHotels materials={materials} />

      {/* 4. District B: Grand Hotel Kalyra (Flagship Multi-Level Explorable Landmark) */}
      <KalyraGrandHotel materials={materials} />

      {/* 5. District C: Residential Neighborhood (Sunset Court Apartments, Mediterranean Villas) */}
      <KalyraResidentialDistrict materials={materials} />

      {/* 6. District D: Commercial Center (Shopping Arcade, Cinema Rex, Bank of Kalyra) */}
      <KalyraCommercialCenter materials={materials} />

      {/* 7. District E: Civic District (Town Hall, Municipal Records, Clinic, Plaza) */}
      <KalyraCivicDistrict materials={materials} />

      {/* 8. District F: Abandoned Construction District (Golden Sands Tower Skeletal Frame) */}
      <KalyraConstructionDistrict materials={materials} />

      {/* 9. District G: Subterranean Utility Network & Storm Drainage Culvert */}
      <KalyraUndergroundNetwork materials={materials} />

      {/* 10. Regional Vegetation (Date Palms, Italian Cypresses, Bougainvillea, Oleanders) */}
      <KalyraVegetation materials={materials} />

      {/* 11. Interactive Investigation Anchors & Victorian Return Lamp */}
      <KalyraInvestigationAnchors
        materials={materials}
        onSelectAnchor={onSelectAnchor}
      />
    </group>
  );
}
