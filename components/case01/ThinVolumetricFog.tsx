"use client";

import CoastalVolumetricFog, {
  DEFAULT_COASTAL_FOG_BANKS,
} from "@/components/shared/CoastalVolumetricFog";

/**
 * ThinVolumetricFog
 *
 * St. Elmo wrapper around the shared CoastalVolumetricFog runtime, preserving
 * the exact St. Elmo coastal headland terrain function, bank positions, and
 * opacity/drift tuning.
 */
export default function ThinVolumetricFog() {
  return (
    <CoastalVolumetricFog
      count={1500}
      radius={140.0}
      fogColor="#141818"
      opacityMultiplier={1.0}
      driftMultiplier={1.0}
      wrapHalfExtent={45.0}
      distanceFadeRange={[30.0, 48.0]}
      localBanks={DEFAULT_COASTAL_FOG_BANKS}
      localBankCount={360}
      meshName="st-elmo-ground-fog"
    />
  );
}
