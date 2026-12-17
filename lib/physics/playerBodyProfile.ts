import { INVESTIGATOR_BODY } from "./traversalStandard";

/**
 * Shared player body profile contract.
 *
 * This module defines physical body dimensions and anchors for the player.
 * It does not simulate a full body. It provides one source of truth for
 * collision height, radius, and eye anchor.
 */

export type PlayerPosture = "standing" | "crouched" | "sidling";

export interface PlayerBodyProfile {
  id: PlayerPosture;
  posture: PlayerPosture;
  /** Total body height from feet to top of body, meters. */
  height: number;
  /** Horizontal collision radius, meters. */
  radius: number;
  /** Eye/head anchor height above feet, meters. */
  eyeHeight: number;
  /** Minimum standing clearance required above feet, meters. */
  standingClearance: number;
}

export interface PlayerBodyProfileContract {
  /** Feet are the origin (0). All vertical values are meters above feet. */
  origin: "feet";
  standing: PlayerBodyProfile;
  crouched: PlayerBodyProfile;
  sidling: PlayerBodyProfile;
}

export const PLAYER_BODY_PROFILE_CONTRACT: PlayerBodyProfileContract = {
  origin: "feet",
  standing: {
    id: "standing",
    posture: "standing",
    height: INVESTIGATOR_BODY.height,
    radius: INVESTIGATOR_BODY.radius,
    eyeHeight: INVESTIGATOR_BODY.standingEye,
    standingClearance: INVESTIGATOR_BODY.height,
  },
  crouched: {
    id: "crouched",
    posture: "crouched",
    height: INVESTIGATOR_BODY.crouchHeight,
    radius: INVESTIGATOR_BODY.radius,
    eyeHeight: INVESTIGATOR_BODY.crouchEye,
    standingClearance: INVESTIGATOR_BODY.height,
  },
  sidling: {
    id: "sidling",
    posture: "sidling",
    height: INVESTIGATOR_BODY.height,
    radius: INVESTIGATOR_BODY.sidleRadius,
    eyeHeight: INVESTIGATOR_BODY.sidleEye,
    standingClearance: INVESTIGATOR_BODY.height,
  },
};

export function getPlayerBodyProfile(posture: PlayerPosture): PlayerBodyProfile {
  return PLAYER_BODY_PROFILE_CONTRACT[posture];
}

export function getPlayerBodyProfileForCrouch(crouched: boolean): PlayerBodyProfile {
  return getPlayerBodyProfile(crouched ? "crouched" : "standing");
}

/** Scale any environment collision radius to the narrower sidling envelope. */
export function sidleRadiusFor(radius: number): number {
  return radius * (INVESTIGATOR_BODY.sidleRadius / INVESTIGATOR_BODY.radius);
}

export function isValidPlayerBodyProfile(profile: unknown): profile is PlayerBodyProfile {
  if (!profile || typeof profile !== "object") return false;
  const p = profile as Partial<PlayerBodyProfile>;
  return (
    (p.posture === "standing" || p.posture === "crouched" || p.posture === "sidling") &&
    p.id === p.posture &&
    typeof p.height === "number" &&
    Number.isFinite(p.height) &&
    p.height > 0 &&
    typeof p.radius === "number" &&
    Number.isFinite(p.radius) &&
    p.radius > 0 &&
    typeof p.eyeHeight === "number" &&
    Number.isFinite(p.eyeHeight) &&
    p.eyeHeight > 0 &&
    p.eyeHeight <= p.height &&
    typeof p.standingClearance === "number" &&
    Number.isFinite(p.standingClearance) &&
    p.standingClearance >= p.height
  );
}
