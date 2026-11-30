"use client";
import React from "react";

/**
 * High Pyrenean mountain valley atmosphere for Case 06 (Canfranc).
 * - Slate/asphalt ambient sky tint
 * - Atmospheric depth fog for mountain ridges and valley distances
 */
export function CanfrancAtmosphere() {
  return (
    <group name="canfranc-atmosphere">
      <color attach="background" args={["#1c252d"]} />
      <fog attach="fog" args={["#1c252d", 35, 230]} />
    </group>
  );
}
