/**
 * Wittenoom (case-04) traversal descriptor for the shared framework.
 *
 * The canonical source is `WITTENOOM_WALKER`, a TerrainWalkerConfig. The
 * framework descriptor is derived from it by `createTraversalAdapterFromWalker`,
 * so runtime movement and diagnostics read the same geometry.
 */

import {
  CAVE_SURFACES,
  CIT_SURFACES,
  COLLIDERS,
  LION_SURFACES,
  RIVER_SURFACE_Y,
  SPAWN,
  WALK_BOUNDS,
  groundHeight,
  riverDepth,
} from "./wittenoomLayout";
import type { TerrainWalkerConfig } from "../shared/terrainCollision";
import { createTraversalAdapterFromWalker } from "../shared/traversal/createTraversalAdapterFromTerrain";
import { getTraversalStandard } from "../../lib/physics/traversalStandard";

// Phase 10.9.4/10.9.5: elevated walking surfaces the terrain mesh cannot
// shape (8 m grid): the hollow west Lion tower + sanctioned run
// (LION_SURFACES), the northern citadel circuit — NE tower stair, citwall-n
// slab, gw/ge bypass galleries (CIT_SURFACES) — and the Cave W2 rock-cut
// floor (CAVE_SURFACES). The adapter height function — the documented
// floorHeight(x, z, previous) extension point — resolves those tops against
// the analytic terrain inside each system's bbox. Selection: a surface
// within one shared step (step.maxRise + tolerance) of the previous floor
// wins (nearest), else the highest surface below the previous floor (fall
// landing), else terrain; with no previous floor (diagnostic pose seeding)
// the highest containing surface wins. Outside every bbox this is exactly
// groundHeight, unchanged everywhere else. The three bboxes are disjoint.
interface SurfaceSet {
  bbox: { minX: number; maxX: number; minZ: number; maxZ: number };
  surfaces: readonly { minX: number; maxX: number; minZ: number; maxZ: number; topY: number }[];
}
const SURFACE_SETS: readonly SurfaceSet[] = [
  { bbox: { minX: -210.6, maxX: -185.1, minZ: -5.4, maxZ: 3.6 }, surfaces: LION_SURFACES },
  { bbox: { minX: -17.4, maxX: 100.1, minZ: 402.9, maxZ: 413.6 }, surfaces: CIT_SURFACES },
  { bbox: { minX: -378.2, maxX: -363.8, minZ: 334.4, maxZ: 343.8 }, surfaces: CAVE_SURFACES },
];
const SURFACE_STEP = getTraversalStandard().step.maxRise + 0.02;
function resolveSurfaces(
  x: number,
  z: number,
  previous: number | undefined,
  base: number,
  surfaces: SurfaceSet["surfaces"],
): number {
  let near: number | null = null;
  let below: number | null = null;
  let topmost: number | null = null;
  for (const s of surfaces) {
    if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
    if (topmost === null || s.topY > topmost) topmost = s.topY;
    if (previous === undefined) continue;
    const d = s.topY - previous;
    if (d >= -SURFACE_STEP && d <= SURFACE_STEP) {
      if (near === null || Math.abs(d) < Math.abs(near - previous)) near = s.topY;
    } else if (s.topY < previous) {
      if (below === null || s.topY > below) below = s.topY;
    }
  }
  if (previous === undefined) return topmost ?? base;
  return near ?? below ?? base;
}
function authoredSurfaceHeight(x: number, z: number, previous?: number): number {
  const base = groundHeight(x, z);
  for (const set of SURFACE_SETS) {
    const b = set.bbox;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ)
      return resolveSurfaces(x, z, previous, base, set.surfaces);
  }
  return base;
}

export const WITTENOOM_WALKER: TerrainWalkerConfig = {
  caseId: "case-04",
  height: authoredSurfaceHeight,
  colliders: COLLIDERS,
  spawn: SPAWN,
  bounds: WALK_BOUNDS,
  // Akhuryan River volume in the east gorge channel (Phase 10.5): the
  // shared terrain controller owns wading/swimming; depth derives from
  // groundHeight so physics and the visible bed agree. Cold mountain
  // water (<14 C) engages the shared cold-shock response.
  water: {
    surfaceY: RIVER_SURFACE_Y,
    depthAt: (x, z) => riverDepth(x, z),
    temperatureC: 8,
  },
};

export const WITTENOOM_TRAVERSAL = createTraversalAdapterFromWalker(WITTENOOM_WALKER, {
  notes: "streams terrain tiles and vegetation cells; Akhuryan River volume in the east gorge channel (Phase 10.5)",
});

export default WITTENOOM_TRAVERSAL;
