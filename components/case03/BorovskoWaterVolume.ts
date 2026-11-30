import { getValleyElevation } from "./BorovskoValleyTerrain";
import { WATER_LEVEL } from "./BorovskoReservoirWater";

export interface WaterVolumeSample {
  bottom: number;
  depth: number;
  inside: boolean;
}

/**
 * The reservoir volume is implicit: the existing terrain is its bottom and
 * the existing animated surface is its upper boundary.
 */
export function sampleBorovskoWaterVolume(x: number, z: number): WaterVolumeSample {
  const bottom = getValleyElevation(x, z);
  const depth = Math.max(0, WATER_LEVEL - bottom);
  return { bottom, depth, inside: depth > 0.05 };
}

export function isInsideBorovskoWater(x: number, y: number, z: number): boolean {
  const sample = sampleBorovskoWaterVolume(x, z);
  return sample.inside && y < WATER_LEVEL && y > sample.bottom;
}
