"use client";

import React, { useMemo } from "react";
import { VallencourtBatchGroup } from "./VallencourtBatchBuilder";
import type { VallencourtMaterialSet } from "./vallencourtMaterials";
import { HOUSE_EXTENTS } from "./vallencourtLayout";
import { buildFacade } from "./vallencourtFacade";

export interface VallencourtChateauShellProps {
  materials: VallencourtMaterialSet;
  visible?: boolean;
}

/**
 * The exterior. Its geometry lives in vallencourtFacade.ts, which derives the four-storey
 * limestone elevations, the entrance and stair towers, the rear tower pair, the roofscape of
 * mansards, dormers and sixteen chimneys from the same plan the interiors are built from.
 */
export default function VallencourtChateauShell({ materials, visible = true }: VallencourtChateauShellProps) {
  const facade = useMemo(() => buildFacade(), []);

  return (
    <group name="vallencourt-chateau-shell" visible={visible}>
      <VallencourtBatchGroup name="shell-stone" boxes={facade.stone} materials={materials} />
      <VallencourtBatchGroup name="shell-roof" boxes={facade.roof} materials={materials} />
      <VallencourtBatchGroup name="shell-detail" boxes={facade.detail} materials={materials} />
      <VallencourtBatchGroup name="shell-glass" boxes={facade.glass} materials={materials} />
      <group name="shell-extents" userData={{ ...HOUSE_EXTENTS }} />
    </group>
  );
}
