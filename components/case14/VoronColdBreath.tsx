"use client";

import { useCallback } from "react";
import { useThree } from "@react-three/fiber";
import ColdBreath from "@/components/shared/ColdBreath";
import { voronTerrainHeight } from "./voronLayout";

/**
 * Cold-weather exhalation for Voron-2.
 *
 * Reuses the shared ColdBreath system (the one Borovsko and St. Elmo use), fed
 * with the flashlight spot from FlashlightRig so the condensation scatters in
 * the beam exactly like the other cases. It is suppressed in the deep
 * underground complex, where the air is still and comparatively warm, and kept
 * in the unheated above-ground interiors.
 */
export default function VoronColdBreath() {
  const camera = useThree((state) => state.camera);

  const breathable = useCallback(() => {
    const { x, y, z } = camera.position;
    // Below the basement ceiling there is no visible breath.
    if (y < -1.6) return false;
    // Outside, the body is above the terrain surface; a little tolerance keeps
    // breath alive while crouched in a ditch.
    return y > voronTerrainHeight(x, z) - 1.4;
  }, [camera]);

  return (
    <ColdBreath
      enabled={breathable}
      intensity={0.92}
      ambientColor={[0.115, 0.125, 0.135]}
    />
  );
}
