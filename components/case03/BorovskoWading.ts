import { UNIFIED_LOCOMOTION } from "@/components/shared/UnifiedLocomotion";

export const WADING_DEPTHS = {
  ankle: UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING * 0.09,
  knee: UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING * 0.27,
  waist: UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING * 0.5,
  maximum: UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING * 0.58,
} as const;

export type WadingBand = "dry" | "shallow" | "knee" | "waist" | "blocked";

export interface WadingProfile {
  band: WadingBand;
  speedScale: number;
  acceleration: number;
  turnScale: number;
  rippleStrength: number;
}

export function getWadingProfile(depth: number): WadingProfile {
  if (depth <= WADING_DEPTHS.ankle) {
    return { band: "dry", speedScale: 1, acceleration: 15, turnScale: 1, rippleStrength: 0 };
  }
  if (depth <= WADING_DEPTHS.knee) {
    return { band: "shallow", speedScale: 0.78, acceleration: 9, turnScale: 0.92, rippleStrength: 0.48 };
  }
  if (depth <= WADING_DEPTHS.waist) {
    return { band: "knee", speedScale: 0.52, acceleration: 5.5, turnScale: 0.78, rippleStrength: 0.7 };
  }
  if (depth <= WADING_DEPTHS.maximum) {
    return { band: "waist", speedScale: 0.28, acceleration: 3, turnScale: 0.6, rippleStrength: 0.95 };
  }
  return { band: "blocked", speedScale: 0, acceleration: 2, turnScale: 0.5, rippleStrength: 0 };
}

export function isMovingTowardShallowerWater(currentDepth: number, nextDepth: number): boolean {
  return nextDepth < currentDepth - 0.0001;
}
