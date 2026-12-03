/**
 * Physical traversal layer for the shared Survey Tablet.
 *
 * Consumes the same authored surface metadata the locomotion system reads
 * (lib/physics/surfaceClassification), restricted to areas the investigator has
 * actually revealed. Undiscovered areas contribute nothing, so the tablet never
 * leaks geometry or hazards it has not measured.
 */

import {
  getSurfaceClass,
  surfaceHazardSeverity,
  type SurfaceRegion,
} from "@/lib/physics/surfaceClassification";

export interface TraversalLayerSummary {
  /** Authored regions inside the visible area. */
  regions: number;
  /** Surface classes present, most common first. */
  surfaces: { id: string; count: number }[];
  /** Regions whose physical hazard severity reaches the warning band. */
  hazards: { id: string; label: string; severity: number }[];
  climbable: number;
  narrow: number;
  /** 0..1 mean impact softness of the visible footing (1 = cushions a fall). */
  softness: number;
  /** True when nothing visible needs a warning. */
  clear: boolean;
}

const WARNING = 0.45;

const overlaps = (region: SurfaceRegion, box: readonly [number, number, number, number]) =>
  region.minX <= box[2] && region.maxX >= box[0] && region.minZ <= box[3] && region.maxZ >= box[1];

/**
 * @param regions authored physical regions (e.g. traversalSurfaces.regions())
 * @param visibleBounds XZ boxes of revealed areas; omit to consider everything
 */
export function summariseTraversalRegions(
  regions: readonly SurfaceRegion[],
  visibleBounds?: readonly (readonly [number, number, number, number])[],
): TraversalLayerSummary {
  const visible = visibleBounds
    ? regions.filter((region) => visibleBounds.some((box) => overlaps(region, box)))
    : [...regions];
  const counts = new Map<string, number>();
  const hazards: TraversalLayerSummary["hazards"] = [];
  let climbable = 0;
  let narrow = 0;
  let softnessTotal = 0;
  for (const region of visible) {
    counts.set(region.surface, (counts.get(region.surface) ?? 0) + 1);
    const physics = { ...getSurfaceClass(region.surface), ...(region.override ?? {}) };
    const severity = surfaceHazardSeverity(physics);
    if (region.feature === "climbable" || region.feature === "ladder" || region.feature === "handhold") climbable++;
    if (region.feature === "narrow") narrow++;
    if (severity >= WARNING || region.feature === "slippery" || region.feature === "rubble" || region.feature === "unstable" || region.feature === "hazard") {
      hazards.push({ id: region.id, label: region.label ?? region.id, severity });
    }
    softnessTotal += 1 - physics.hardness;
  }
  const surfaces = [...counts.entries()]
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count);
  return {
    regions: visible.length,
    surfaces,
    hazards,
    climbable,
    narrow,
    softness: visible.length > 0 ? softnessTotal / visible.length : 0,
    clear: hazards.length === 0,
  };
}
