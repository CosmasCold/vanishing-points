/**
 * Borovsko (case-03) traversal descriptor for the shared framework.
 *
 * Canonical source for the shared fields is `BOROVSKO_WALKER`, a
 * TerrainWalkerConfig. Borovsko keeps its own analytic valley collision, so
 * `blocked` is intentionally omitted (`null` bridge option) and the framework
 * descriptor does not become a second collision authority. Framework-only water
 * fields (`kind`, `bedAt`) are supplied as a bridge override, not duplicated.
 */

import { borovskoTreeColliders, getValleyElevation } from "./BorovskoValleyTerrain";
import { sampleBorovskoWaterVolume } from "./BorovskoWaterVolume";
import { WATER_LEVEL } from "./BorovskoReservoirWater";
import type { TerrainWalkerConfig } from "../shared/terrainCollision";
import { createTraversalAdapterFromWalker } from "../shared/traversal/createTraversalAdapterFromTerrain";

/** Bridge-approach spawn, matching `BorovskoCamera` (feet elevation). */
export const BOROVSKO_SPAWN = {
  x: -4,
  z: 55,
  yaw: Math.PI / 5,
  pitch: 0,
} as const;

export const BOROVSKO_WALKER: TerrainWalkerConfig = {
  caseId: "case-03",
  height: getValleyElevation,
  colliders: [],
  spawn: BOROVSKO_SPAWN,
  bounds: { minX: -50, maxX: 50, minZ: -280, maxZ: 200 },
  water: {
    surfaceY: WATER_LEVEL,
    depthAt: (x, z) => sampleBorovskoWaterVolume(x, z).depth,
    temperatureC: 9,
  },
};

export const BOROVSKO_TRAVERSAL = createTraversalAdapterFromWalker(BOROVSKO_WALKER, {
  blocked: null,
  water: {
    kind: "reservoir",
    bedAt: (x, z) => sampleBorovskoWaterVolume(x, z).bottom,
  },
  notes:
    "analytic valley collision; continuous reservoir; streams terrain tiles and vegetation cells (Phase 2)",
});

/** Tree colliders the case registers for physical continuity diagnostics. */
export const BOROVSKO_TREE_COLLIDER_COUNT = borovskoTreeColliders.length;

export default BOROVSKO_TRAVERSAL;
