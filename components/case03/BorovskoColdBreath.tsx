"use client";

import ColdBreath from "@/components/shared/ColdBreath";
import { playerWaterState } from "@/components/shared/PlayerWaterState";

/**
 * Borovsko's breath is the shared implementation (extracted from this exact
 * component) driven by the reservoir immersion state. Tint, intensity, cadence
 * and shader are unchanged.
 */
export default function BorovskoColdBreath() {
  return (
    <ColdBreath
      underwater={() => playerWaterState.underwater}
      triggerName="__triggerBorovskoBreath"
    />
  );
}
