/**
 * Physical surface metadata for Canfranc International Station (case 06).
 *
 * Only the ground the station's own plan states explicitly, and only where the
 * rendered geometry confirms the material:
 *
 * - The passenger platform is a raised paved slab 30 cm above the yard
 *   (`canfrancSpatialPlan`, `x 6.25..13.5`, `y = 0.30`).
 * - Beyond it the track bed drops to `y = -0.15` and is laid with the coarse
 *   ballast and exposed stone chippings the rail infrastructure builds
 *   (`canfranc-batched-coarse-ballast-chippings`): loose footing, not paving.
 *
 * Everything else — the vestibule, the waiting rooms, the upper floors, the
 * underpass and the stair flights — keeps the environment default. Their
 * materials vary room by room, so classifying them without per-room evidence
 * would be invention, and the shared standard already reads the voxel steps,
 * thresholds and the platform lip from collision.
 *
 * Classification only: nothing here adds geometry, colliders or triggers.
 */

import type { SurfaceRegion } from "@/lib/physics/surfaceClassification";

/** Playable extent of the case (see the adapter bounds). */
const Z_MIN = -125;
const Z_MAX = 125;

export const CANFRANC_TRAVERSAL_SURFACES: readonly SurfaceRegion[] = Object.freeze([
  {
    id: "case06:platform",
    surface: "concrete",
    minX: 6.25,
    maxX: 13.5,
    minZ: Z_MIN,
    maxZ: Z_MAX,
    minY: 0.1,
    maxY: 0.55,
    priority: 4,
    label: "Passenger platform — raised paved slab",
  },
  {
    id: "case06:track-ballast",
    surface: "gravel",
    minX: 13.5,
    maxX: 39.5,
    minZ: Z_MIN,
    maxZ: Z_MAX,
    minY: -0.45,
    maxY: 0.05,
    priority: 4,
    label: "Track bed — coarse ballast and exposed chippings",
  },
]);
