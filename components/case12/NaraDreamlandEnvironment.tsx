"use client";

import React from "react";
import { NaraDreamlandTerrain } from "./NaraDreamlandTerrain";
import { NaraDreamlandCastle } from "./NaraDreamlandCastle";
import { NaraDreamlandMainStreet } from "./NaraDreamlandMainStreet";
import { NaraDreamlandAskaCoaster } from "./NaraDreamlandAskaCoaster";
import { NaraDreamlandScrewCoaster } from "./NaraDreamlandScrewCoaster";
import { NaraDreamlandDreamhorn } from "./NaraDreamlandDreamhorn";
import { NaraDreamlandAttractions } from "./NaraDreamlandAttractions";
import { NaraDreamlandInteriors } from "./NaraDreamlandInteriors";
import { NaraDreamlandVegetation } from "./NaraDreamlandVegetation";
import { NaraDreamlandLighting } from "./NaraDreamlandLighting";
import { NaraDreamlandSky } from "./NaraDreamlandSky";
import {
  NaraDreamlandInvestigationAnchors,
  NaraAnchor,
} from "./NaraDreamlandInvestigationAnchors";
import StElmoRecurringVictorianLamp from "../case01/StElmoRecurringVictorianLamp";
import { NARA_LAMP_POSITION } from "./naraLayout";

interface NaraDreamlandEnvironmentProps {
  onSelectAnchor?: (anchor: NaraAnchor) => void;
}

export function NaraDreamlandEnvironment({
  onSelectAnchor,
}: NaraDreamlandEnvironmentProps) {
  return (
    <group name="nara-dreamland-environment">
      {/* 1. Atmospheric Sky & Overcast Late-Afternoon Lighting */}
      <NaraDreamlandSky />
      <NaraDreamlandLighting />

      {/* 2. Continuous Georeferenced GSI DEM5A Topography, Plazas, Moat & Lagoons */}
      <NaraDreamlandTerrain />

      {/* 3. Dream Station Entrance Gatehouse & Accessible Main Street Commercial Storefronts */}
      <NaraDreamlandMainStreet />

      {/* 4. Dream Castle (Sleeping Beauty Replica) with Accessible Walkthrough Vault & 2F Lookout */}
      <NaraDreamlandCastle />

      {/* 5. Monumental Aska (飛鳥) 1,081 m Wooden Roller Coaster & Accessible Station */}
      <NaraDreamlandAskaCoaster />

      {/* 6. Arrow Dynamics Double Corkscrew: Screw Coaster & Accessible Station */}
      <NaraDreamlandScrewCoaster />

      {/* 7. Bobsleigh & 32 m Artificial Alpine Mountain ("Dreamhorn") */}
      <NaraDreamlandDreamhorn />

      {/* 8. Verified Surviving 2013–2014 Attractions */}
      <NaraDreamlandAttractions />

      {/* 8b. Multi-Room Constructed Interiors, Partitions, Maintenance Workshop & Microdetails */}
      <NaraDreamlandInteriors />

      {/* 9. Authentic 2013–2014 Overgrown Japanese Vegetation */}
      <NaraDreamlandVegetation />

      {/* 10. Canonical Recurring Victorian Return Street Lamp near Entrance Oval Plaza */}
      <group position={NARA_LAMP_POSITION} name="nara-victorian-return-lamp">
        <StElmoRecurringVictorianLamp position={[0, 0, 0]} />
      </group>

      {/* 11. Georeferenced Archival Investigation Anchors */}
      <NaraDreamlandInvestigationAnchors onSelectAnchor={onSelectAnchor} />
    </group>
  );
}
