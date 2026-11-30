"use client";

import React, { useMemo } from "react";
import { createKamenMaterials } from "./kamenMaterials";
import KamenAtmosphere from "./KamenAtmosphere";
import KamenLighting from "./KamenLighting";
import KamenSurface from "./KamenSurface";
import KamenPortals from "./KamenPortals";
import KamenGalleries from "./KamenGalleries";
import KamenInteriors from "./KamenInteriors";
import KamenInvestigationAnchors, { KamenAnchor } from "./KamenInvestigationAnchors";

export function KamenEnvironment({ onSelectAnchor }: { onSelectAnchor: (a: KamenAnchor) => void }) {
  const materials = useMemo(() => createKamenMaterials(), []);
  return (
    <group name="kamen-12-master-environment">
      <KamenAtmosphere />
      <KamenLighting />
      <KamenSurface materials={materials} />
      <KamenPortals materials={materials} />
      <KamenGalleries materials={materials} />
      <KamenInteriors materials={materials} />
      <KamenInvestigationAnchors onSelectAnchor={onSelectAnchor} materials={materials} />
    </group>
  );
}
