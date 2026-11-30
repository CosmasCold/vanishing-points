import { UNIFIED_LOCOMOTION } from "../shared/UnifiedLocomotion";

/**
 * Human-scale architectural contract for Hashima.
 *
 * Every dimension here is derived from the actual shared controller, not from
 * an idealised human. Anything built into the island must clear PLAYER.HEAD —
 * if an opening is shorter than that, the architecture is at fault, not the
 * player.
 *
 * Measured from the shipped systems:
 *  - components/shared/UnifiedLocomotion.ts  eye height, head offset, speeds
 *  - components/case09/hashimaLayout.ts      maxStep / maxDrop and the ±0.22 m
 *                                            body sampling used by canOccupy()
 *
 * The walker is a point body with a 0.22 m clearance sample in each axis, so
 * its effective radius is 0.22 m (a 0.44 m wide slot is the hard minimum).
 */
export const PLAYER = {
  EYE_HEIGHT: UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING, // 1.9484
  HEAD_HEIGHT: UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING + UNIFIED_LOCOMOTION.HEAD_OFFSET, // 2.0684
  CROUCH_EYE_HEIGHT: UNIFIED_LOCOMOTION.EYE_HEIGHT_CROUCHING,
  RADIUS: 0.22,
  MAX_STEP: 0.46,
  MAX_DROP: 0.58,
  WALK_SPEED: UNIFIED_LOCOMOTION.WALK_SPEED,
} as const;

/** Clearance targets. Door/opening height leaves 5 cm above the head. */
export const SCALE = {
  /** Clear headroom above HEAD_HEIGHT for any traversable opening. */
  HEAD_CLEARANCE: 0.05,
  DOOR_CLEAR_H: Math.round((PLAYER.HEAD_HEIGHT + 0.05) * 100) / 100, // 2.12
  DOOR_CLEAR_W: 0.9,
  MAIN_ENTRANCE_W: 1.4,
  CORRIDOR_MIN_W: 1.2,
  PUBLIC_CORRIDOR_MIN_W: 1.5,
  CEILING_MIN_H: 2.25,
  STAIR_MIN_W: 0.9,
  STAIR_TREAD: 0.28,
  STAIR_RISER: 0.175,
  LANDING_MIN_D: 1.1,
  HANDRAIL_H: 0.95,
  /** Public/residential flights steeper than this feel wrong to walk. */
  MAX_STAIR_SLOPE: 0.72, // ~36°, allows the historic hillside stone flights
  /** Industrial service stairs are allowed to be steeper, but not ladders. */
  MAX_INDUSTRIAL_STAIR_SLOPE: 1.0, // 45°
} as const;

/**
 * True if a vertical opening clears the standing player. `sill` is the height
 * of the opening's bottom above the walking floor.
 */
export function openingClearsPlayer(clearHeight: number, sill = 0): boolean {
  return sill + clearHeight >= SCALE.DOOR_CLEAR_H;
}

/** Hardware minimum slot width for the point-with-clearance body. */
export function openingWidthClearsPlayer(clearWidth: number): boolean {
  return clearWidth >= PLAYER.RADIUS * 2 + 0.06;
}

/**
 * Step count / landing check for a rebuilt flight. Returns the number of
 * risers and whether the tread and total landing fit the contract.
 */
export function flightMetrics(
  run: number,
  rise: number,
): { risers: number; riser: number; tread: number; slope: number; walkable: boolean } {
  const risers = Math.max(1, Math.round(rise / SCALE.STAIR_RISER));
  const riser = rise / risers;
  const tread = run / Math.max(1, risers - 1 > 0 ? risers : 1);
  const slope = rise / Math.max(0.001, run);
  return {
    risers,
    riser,
    tread,
    slope,
    walkable:
      riser <= 0.2 && tread >= 0.24 && slope <= SCALE.MAX_STAIR_SLOPE && run >= 1.0,
  };
}
