/**
 * Shared water locomotion semantics.
 *
 * Environments describe their water as a surface plus a bed (or a depth), and
 * the shared player controller classifies the resulting movement mode from the
 * player's feet/eye positions. Case cameras keep their own terrain, collision
 * and presentation; only the classification and tuned swim constants are shared
 * so every environment responds to water the same way.
 */

export type WaterMode = "dry" | "wading-shallow" | "wading-deep" | "surface-swim" | "underwater";

export interface WaterRegion {
  /** World-space height of the water surface. */
  surfaceY: number;
  /** World-space height of the bed under this sample point, or null for unbounded. */
  bedY: number | null;
}

export interface WaterSample {
  inWater: boolean;
  surfaceY: number;
  depth: number;
}

export const WATER_LOCOMOTION = {
  /** Deepest depth a player can still wade through rather than swim. */
  maximumWadingDepth: 1.02,
  /** Knee/waist bands used for drag and ripple strength. */
  shallowDepth: 0.47,
  waistDepth: 0.87,
  /** Speed multiplier while wading shallow / deep. */
  shallowWadeScale: 0.78,
  deepWadeScale: 0.28,
  /** Blocked wading (too deep to stand, too shallow to swim). */
  blockedWadeScale: 0.22,
  /** Surface/underwater swim paces. */
  swimSpeed: 2.35,
  swimAcceleration: 1.8,
  swimSpeedScale: 0.62,
  swimTurnScale: 0.78,
  /** Vertical swim response: ascend/descend rate and buoyant pull to the surface. */
  swimVerticalRate: 2.1,
  buoyancyGain: 0.45,
  surfaceFloatOffset: 0.12,
  /** Feet must be within this distance of the surface to enter swimming. */
  waterEntryTolerance: 0.15,
} as const;

export function sampleWater(
  region: WaterRegion | null,
  x?: number,
  z?: number,
  bedAt?: (x: number, z: number) => number | null,
): WaterSample {
  if (!region) return { inWater: false, surfaceY: 0, depth: 0 };
  const bed = bedAt && x !== undefined && z !== undefined ? bedAt(x, z) : region.bedY;
  if (bed === null) return { inWater: false, surfaceY: region.surfaceY, depth: 0 };
  const depth = Math.max(0, region.surfaceY - bed);
  return { inWater: depth > 0.02, surfaceY: region.surfaceY, depth };
}

/**
 * Classify the water mode for the player. `swimming` is the previously resolved
 * swim state, which keeps the transition stable frame to frame.
 */
export function resolveWaterMode(input: {
  sample: WaterSample;
  feetY: number;
  eyeY: number;
  swimming: boolean;
  canSwim?: boolean;
}): WaterMode {
  const { sample, feetY, eyeY, swimming } = input;
  const canSwim = input.canSwim !== false;
  if (!canSwim || !sample.inWater) return "dry";
  if (!swimming && feetY > sample.surfaceY + WATER_LOCOMOTION.waterEntryTolerance) return "dry";
  if (sample.depth > WATER_LOCOMOTION.maximumWadingDepth) {
    if (swimming || feetY <= sample.surfaceY + WATER_LOCOMOTION.waterEntryTolerance) {
      return eyeY <= sample.surfaceY ? "underwater" : "surface-swim";
    }
    // Above a deep surface (mid-air entry) the player is still falling, not swimming.
    return "dry";
  }
  if (sample.depth <= WATER_LOCOMOTION.shallowDepth) return "wading-shallow";
  return "wading-deep";
}

export function isSwimmingMode(mode: WaterMode) {
  return mode === "surface-swim" || mode === "underwater";
}

/** Wading pace declines continuously as immersion increases. */
export function wadingSpeedScale(depth: number) {
  const interpolate = (a: number, b: number, from: number, to: number) => {
    const t = Math.max(0, Math.min(1, (depth - a) / (b - a)));
    const smooth = t * t * (3 - 2 * t);
    return from + (to - from) * smooth;
  };
  if (depth <= WATER_LOCOMOTION.shallowDepth)
    return interpolate(0, WATER_LOCOMOTION.shallowDepth, 1, WATER_LOCOMOTION.shallowWadeScale);
  if (depth <= WATER_LOCOMOTION.waistDepth)
    return interpolate(WATER_LOCOMOTION.shallowDepth, WATER_LOCOMOTION.waistDepth, WATER_LOCOMOTION.shallowWadeScale, 0.52);
  if (depth <= WATER_LOCOMOTION.maximumWadingDepth)
    return interpolate(WATER_LOCOMOTION.waistDepth, WATER_LOCOMOTION.maximumWadingDepth, 0.52, WATER_LOCOMOTION.deepWadeScale);
  return interpolate(WATER_LOCOMOTION.maximumWadingDepth, WATER_LOCOMOTION.maximumWadingDepth + 0.15, WATER_LOCOMOTION.deepWadeScale, WATER_LOCOMOTION.blockedWadeScale);
}
