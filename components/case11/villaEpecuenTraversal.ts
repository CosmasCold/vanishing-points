/**
 * Villa Epecuén (case-11) — traversal configuration.
 *
 * The walker is the shared terrain controller. Colliders come from
 * `villaArchitecture.ts`, which generates them from the same masonry data the
 * renderer draws, so geometry and collision cannot drift apart.
 */

import type { TerrainWalkerConfig } from "../shared/terrainCollision";
import { createTraversalAdapterFromWalker } from "../shared/traversal/createTraversalAdapterFromTerrain";
import {
  LAKE_LEVEL,
  SPAWN,
  WALK_BOUNDS,
  groundHeight,
} from "./villaEpecuenLayout";
import { villaColliders } from "./villaArchitecture";

export const COLLIDERS: TerrainWalkerConfig["colliders"] = villaColliders();

export const VILLA_EPECUEN_WALKER: TerrainWalkerConfig = {
  caseId: "case-11",
  height: groundHeight,
  // The lagoon margin is shallow: bare feet in brine at the present
  // shoreline, never open-water swimming. Depth derives from groundHeight so
  // the water surface, collision and the visible bed agree.
  water: {
    surfaceY: LAKE_LEVEL,
    depthAt: (x, z) => Math.max(0, LAKE_LEVEL - groundHeight(x, z)),
    temperatureC: 17,
  },
  colliders: COLLIDERS,
  spawn: SPAWN,
  bounds: WALK_BOUNDS,
};

export const VILLA_EPECUEN_TRAVERSAL = createTraversalAdapterFromWalker(
  VILLA_EPECUEN_WALKER,
  {
    notes:
      "900 x 760 m former resort town on the eastern margin of Laguna Epecuén: street grid, hotel row and fire-site footings, balneario pool complex, civic plaza and church, railway halt, flood dyke breach, exposed salt flat and shallow saline shore. Interiors are ground-floor only: the upper slabs of the ruined hotels did not survive.",
  },
);
