/**
 * Unified traversal state model — one vocabulary, one transition table.
 *
 * Before Phase 3 the player state was named in three places that did not agree:
 * `AdvancedLocomotionController.state` (idle…ledge_hang), the water mode from
 * `WaterLocomotion` (dry…underwater) and the two controllers' own branches
 * (Borovsko's swim block vs `TerrainLocomotion`'s swim block). Each system
 * could claim the player was in a different state in the same frame.
 *
 * This module is the single naming authority. It is pure TypeScript (no three,
 * no React, no DOM) so the verification suite imports it directly.
 *
 * Rules:
 *  - Every state is declared once, with an explicit list of states it may
 *    enter next. Nothing else may invent a transition.
 *  - Controllers keep their own physics; they only report what physically
 *    happened. `resolveTraversalState` turns those observations into one id.
 *  - The resolver has a fixed priority order, so two observations in the same
 *    frame always produce the same state.
 */

export const TRAVERSAL_MODEL_VERSION = 1;

export type TraversalStateId =
  | "idle"
  | "walk"
  | "run"
  | "crouch"
  | "crawl"
  | "sidle"
  | "squeeze"
  | "climb"
  | "ladder"
  | "stumble"
  | "jump"
  | "fall"
  | "land"
  | "ledge-hang"
  | "wade"
  | "swim-surface"
  | "swim-dive"
  | "interact";

/**
 * Allowed next states. Reflexive moves (a state staying itself) are always
 * allowed and are not repeated here.
 *
 * `interact` is a contextual action, not a movement mode: any grounded state
 * may begin it and it always returns to `idle`.
 */
export const TRAVERSAL_TRANSITIONS: Readonly<
  Record<TraversalStateId, readonly TraversalStateId[]>
> = {
  idle: ["walk", "run", "crouch", "crawl", "sidle", "squeeze", "climb", "ladder", "jump", "fall", "wade", "swim-surface", "swim-dive", "interact", "land"],
  walk: ["idle", "run", "crouch", "crawl", "sidle", "squeeze", "climb", "ladder", "stumble", "jump", "fall", "land", "ledge-hang", "wade", "swim-surface", "swim-dive", "interact"],
  run: ["idle", "walk", "crouch", "crawl", "sidle", "squeeze", "stumble", "jump", "fall", "land", "ledge-hang", "wade", "swim-surface", "swim-dive", "interact"],
  crouch: ["idle", "walk", "run", "crawl", "sidle", "squeeze", "climb", "ladder", "stumble", "jump", "fall", "land", "wade", "swim-surface", "swim-dive", "interact"],
  crawl: ["idle", "walk", "crouch", "sidle", "squeeze", "stumble", "fall", "land", "wade", "swim-surface", "swim-dive", "interact"],
  sidle: ["idle", "walk", "crouch", "squeeze", "stumble", "fall", "land", "wade", "swim-surface", "swim-dive", "interact"],
  squeeze: ["idle", "walk", "crouch", "sidle", "stumble", "fall", "land", "wade", "swim-surface", "swim-dive", "interact"],
  climb: ["idle", "walk", "fall", "land", "ladder"],
  ladder: ["idle", "walk", "climb", "fall"],
  stumble: ["idle", "walk", "run", "crouch", "fall", "land", "wade", "swim-surface", "swim-dive"],
  jump: ["fall", "land", "ledge-hang", "wade", "swim-surface", "swim-dive", "idle"],
  fall: ["land", "swim-surface", "swim-dive", "ledge-hang", "idle"],
  land: ["idle", "walk", "crouch", "stumble", "jump", "fall", "wade", "swim-surface", "swim-dive", "interact"],
  "ledge-hang": ["climb", "fall", "idle", "walk", "land", "wade", "swim-surface", "swim-dive"],
  wade: ["idle", "walk", "crouch", "swim-surface", "swim-dive", "stumble", "fall", "land", "interact"],
  "swim-surface": ["swim-dive", "wade", "idle", "walk", "fall", "land", "crouch", "run", "stumble", "ledge-hang"],
  "swim-dive": ["swim-surface", "wade", "idle", "walk", "fall", "land", "ledge-hang"],
  interact: ["idle", "walk", "crouch"],
};

export const TRAVERSAL_STATES: readonly TraversalStateId[] = Object.keys(
  TRAVERSAL_TRANSITIONS,
) as TraversalStateId[];

/** States in which the player has physical support (no gravity integration). */
export const SUPPORTED_TRAVERSAL_STATES: ReadonlySet<TraversalStateId> = new Set([
  "idle",
  "walk",
  "run",
  "crouch",
  "crawl",
  "sidle",
  "squeeze",
  "climb",
  "ladder",
  "stumble",
  "land",
  "wade",
  "interact",
]);

/** States in which the player is in or on water. */
export const WATER_TRAVERSAL_STATES: ReadonlySet<TraversalStateId> = new Set([
  "wade",
  "swim-surface",
  "swim-dive",
]);

export const TRAVERSAL_STATE_TEXT: Record<TraversalStateId, string> = {
  idle: "Standing",
  walk: "Walking",
  run: "Running",
  crouch: "Crouched",
  crawl: "Crawling",
  sidle: "Sidling along a wall",
  squeeze: "Squeezing through a gap",
  climb: "Climbing a face",
  ladder: "On a ladder",
  stumble: "Stumbling",
  jump: "Jumping",
  fall: "Falling",
  land: "Landing",
  "ledge-hang": "Hanging from a ledge",
  wade: "Wading",
  "swim-surface": "Swimming on the surface",
  "swim-dive": "Diving",
  interact: "Interacting",
};

export interface TraversalTransition {
  ok: boolean;
  from: TraversalStateId;
  to: TraversalStateId;
  /** Stable code when refused; shown in diagnostics and asserted by tests. */
  code?: "unknown-state" | "illegal-transition";
}

/** True when `to` may follow `from` under the shared table. */
export function canTransition(
  from: TraversalStateId,
  to: TraversalStateId,
): boolean {
  if (!TRAVERSAL_STATES.includes(from) || !TRAVERSAL_STATES.includes(to)) {
    return false;
  }
  if (from === to) return true;
  return TRAVERSAL_TRANSITIONS[from].includes(to);
}

/**
 * Validate one transition. Controllers call this before publishing a state
 * change; a refusal is a programming error, never a silent state loss.
 */
export function transitionTraversalState(
  from: TraversalStateId,
  to: TraversalStateId,
): TraversalTransition {
  if (!TRAVERSAL_STATES.includes(from) || !TRAVERSAL_STATES.includes(to)) {
    return { ok: false, from, to, code: "unknown-state" };
  }
  if (!canTransition(from, to)) {
    return { ok: false, from, to, code: "illegal-transition" };
  }
  return { ok: true, from, to };
}

/**
 * Every state must be reachable from `idle` through legal transitions. A false
 * result means the table has a dead end (asserted in the test suite).
 */
export function reachableTraversalStates(): Set<TraversalStateId> {
  const seen = new Set<TraversalStateId>(["idle"]);
  const queue: TraversalStateId[] = ["idle"];
  while (queue.length > 0) {
    const from = queue.shift() as TraversalStateId;
    for (const to of TRAVERSAL_TRANSITIONS[from]) {
      if (seen.has(to)) continue;
      seen.add(to);
      queue.push(to);
    }
  }
  return seen;
}

/* ------------------------------------------------------------ resolver ---- */

export type TraversalWaterPhase =
  | "dry"
  | "wading"
  | "surface-swim"
  | "dive";

/** What a case controller physically observed this frame. */
export interface TraversalObservation {
  /** Feet have verified support (or the body is on a ladder/ledge). */
  grounded: boolean;
  /** Resolved water phase from the shared water classification. */
  water: TraversalWaterPhase;
  /** Non-dry when a climb face or ladder is attached. */
  climbing?: "none" | "face" | "ladder";
  crouched?: boolean;
  /** The low-clearance crawl posture is active this frame. */
  crawling?: boolean;
  /** The wall-contact sidle move is active this frame. */
  sidling?: boolean;
  /** Body is in a verified narrow passage. */
  squeezing?: boolean;
  /** Horizontal speed, m/s. */
  speed: number;
  /** Vertical velocity, m/s (negative = descending). */
  verticalVelocity: number;
  /** A landing reaction is playing. */
  landing?: boolean;
  /** The body is rising under its own jump impulse. */
  jumping?: boolean;
  /** Hanging from a ledge. */
  ledgeHang?: boolean;
  /** A stumble reaction is playing. */
  stumbling?: boolean;
  /** A contextual interaction is active. */
  interacting?: boolean;
  /** Sprint input reached the body and the condition allows running. */
  wantsRun?: boolean;
}

/** Speed at which sprinting reads as a run rather than a fast walk. */
export const RUN_STATE_SPEED = 2.4;
/** Minimum speed for `walk`; below it the player is standing still. */
export const WALK_STATE_SPEED = 0.05;

/**
 * Resolve the one authoritative traversal state.
 *
 * Priority (highest first): dive → surface swim → fall → ledge hang → landing
 * → climb/ladder → interaction → stumble → wading → squeeze → sidle → crawl →
 * crouch →
 * run → walk → idle.
 *
 * Water outranks falling: a body under the surface is diving even while it
 * sinks, which is what the swim integrator and the breath model both expect.
 * Climbing outranks interaction on purpose: a held use key must not replace the
 * movement mode while a ladder or face is attached.
 */
export function resolveTraversalState(
  observation: TraversalObservation,
): TraversalStateId {
  if (observation.water === "dive") return "swim-dive";
  if (observation.water === "surface-swim") return "swim-surface";
  if (!observation.grounded) {
    if (observation.ledgeHang) return "ledge-hang";
    return observation.jumping || observation.verticalVelocity > 0.05 ? "jump" : "fall";
  }
  if (observation.ledgeHang) return "ledge-hang";
  if (observation.landing) return "land";
  if (observation.climbing === "face") return "climb";
  if (observation.climbing === "ladder") return "ladder";
  if (observation.interacting) return "interact";
  if (observation.stumbling) return "stumble";
  if (observation.water === "wading") return "wade";
  if (observation.squeezing) return "squeeze";
  if (observation.sidling) return "sidle";
  if (observation.crawling) return "crawl";
  if (observation.crouched) return "crouch";
  if (observation.wantsRun && observation.speed > RUN_STATE_SPEED) return "run";
  if (observation.speed > WALK_STATE_SPEED) return "walk";
  return "idle";
}

/** Human-readable reason a state was chosen. Used by diagnostics only. */
export function describeTraversalState(state: TraversalStateId): string {
  return TRAVERSAL_STATE_TEXT[state] ?? state;
}

/** Map the legacy water-mode vocabulary onto the unified observation. */
export function waterPhaseOf(
  mode: "dry" | "wading-shallow" | "wading-deep" | "surface-swim" | "underwater",
): TraversalWaterPhase {
  switch (mode) {
    case "surface-swim":
      return "surface-swim";
    case "underwater":
      return "dive";
    case "wading-shallow":
    case "wading-deep":
      return "wading";
    default:
      return "dry";
  }
}
