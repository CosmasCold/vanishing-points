"use client";

import React, { useMemo } from "react";
import { createVoronMaterials } from "./voronMaterials";
import VoronAtmosphere from "./VoronAtmosphere";
import VoronLighting from "./VoronLighting";
import VoronLightBudget from "./VoronLightBudget";
import VoronTerrain from "./VoronTerrain";
import VoronVegetation from "./VoronVegetation";
import VoronForest from "./VoronForest";
import VoronDryGrass from "./VoronDryGrass";
import VoronEngineeredArray from "./VoronEngineeredArray";
import VoronBuildings from "./VoronBuildings";
import VoronUnderground from "./VoronUnderground";
import VoronUtilities from "./VoronUtilities";
import VoronPerimeter from "./VoronPerimeter";
import VoronInvestigationAnchors, { VoronAnchor } from "./VoronInvestigationAnchors";
import VoronSubstationYard from "./VoronSubstationYard";
import VoronSubstationBuilding from "./VoronSubstationBuilding";

const VoronEnvironment = React.memo(function VoronEnvironment({
  onSelectAnchor,
  wicketOpen = false,
  serviceGateOpen = true,
  substationGateOpen = true,
}: {
  onSelectAnchor: (anchor: VoronAnchor) => void;
  wicketOpen?: boolean;
  serviceGateOpen?: boolean;
  substationGateOpen?: boolean;
}) {
  const materials = useMemo(() => createVoronMaterials(), []);

  return (
    <group name="voron-case14-master-environment">
      <VoronAtmosphere />
      <VoronLighting />
      <VoronLightBudget />
      <VoronTerrain materials={materials} />
      <VoronVegetation />
      <VoronForest />
      <VoronDryGrass />
      <VoronEngineeredArray materials={materials} />
      <VoronBuildings materials={materials} />
      <VoronUnderground materials={materials} />
      <VoronUtilities materials={materials} />
      <VoronSubstationYard materials={materials} />
      <VoronSubstationBuilding materials={materials} />
      <VoronPerimeter materials={materials} wicketOpen={wicketOpen} serviceGateOpen={serviceGateOpen} substationGateOpen={substationGateOpen} />
      <VoronInvestigationAnchors onSelectAnchor={onSelectAnchor} materials={materials} />
    </group>
  );
});

export default VoronEnvironment;
