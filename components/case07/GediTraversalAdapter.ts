/**
 * Gedi (case-07) traversal descriptor for the shared framework.
 *
 * The canonical source is `GEDI_WALKER`, a TerrainWalkerConfig; the
 * framework descriptor is derived from it by
 * `createTraversalAdapterFromWalker`, so runtime movement and diagnostics
 * read the same ground, colliders and bounds.
 *
 * P2 scope notes:
 * - No water volume (wells/conduits are P5), no authored elevated walking
 *   surfaces: wall tops are NOT enterable in P2 (no stairs/gates to them;
 *   wall-walk access awaits justified access in later phases). Wall
 *   colliders use the padded convention (base−3 … height+3).
 * - No case-specific traversal rules: stepped/mantle limits come from the
 *   shared traversal standard (INVESTIGATOR_BODY). Streets and pads are
 *   graded into `groundHeight` itself.
 */

import { COLLIDERS, SPAWN, WALK_BOUNDS, groundHeight } from "./gediLayout";
import type { TerrainWalkerConfig } from "../shared/terrainCollision";
import { createTraversalAdapterFromWalker } from "../shared/traversal/createTraversalAdapterFromTerrain";

export const GEDI_WALKER: TerrainWalkerConfig = {
  caseId: "case-07",
  height: groundHeight,
  colliders: COLLIDERS,
  spawn: SPAWN,
  bounds: WALK_BOUNDS,
};

export const GEDI_TRAVERSAL = createTraversalAdapterFromWalker(GEDI_WALKER, {
  notes:
    "streams terrain tiles, wall quarters and vegetation cells; coral-rag streets and pads graded into groundHeight; no elevated surfaces in P2",
});

export default GEDI_TRAVERSAL;
