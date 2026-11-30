"use client";

import React from "react";

/**
 * Voron's nocturnal lighting:
 * Very slight ambient/hemisphere night fill so silhouettes remain faintly
 * legible in darkness, while the investigator's flashlight remains the
 * primary illumination across the facility.
 */
export default function VoronLighting() {
  return (
    <group name="voron-lighting">
      <ambientLight color="#1e2b3e" intensity={0.22} />
      <hemisphereLight args={["#263850", "#0e141c", 0.24]} />
    </group>
  );
}
