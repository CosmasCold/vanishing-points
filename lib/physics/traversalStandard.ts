/**
 * Shared physical traversal standard.
 *
 * One authority for every geometric limit in the game: step heights, clearance,
 * passage widths, ledge and mantle windows, climb and ladder limits, slope and
 * drop hazards, landing speeds and the condition modifiers that scale them.
 *
 * Rules:
 *  - Thresholds are derived from the investigator's collider, not from taste.
 *  - Environments supply geometry and surface physics; this module decides what
 *    is physically possible. Cases must not restate these numbers.
 *  - Nothing here touches three.js, React or the DOM: the module is pure math so
 *    the verification scripts can drive it directly.
 */

/* ---------------------------------------------------------------- body ---- */

/** The investigator's collider and reach, in metres, at world scale 1. */
export interface InvestigatorBody {
  /** Total standing height (feet to crown). */
  height: number;
  /** Horizontal collision radius used by every probe. */
  radius: number;
  /** Narrower lateral collision radius while sidling along a wall. */
  sidleRadius: number;
  /** Eye height standing / crouching / crawling / sidling, matching the camera model. */
  standingEye: number;
  crouchEye: number;
  crawlEye: number;
  sidleEye: number;
  /** Highest point of the crouched body. */
  crouchHeight: number;
  /** Highest point of the crawling body (low crawl, hands and knees). */
  crawlHeight: number;
  /** Sternum height: where hands meet a ledge for a low mantle. */
  chestHeight: number;
  /** Highest reliably reachable point with both hands overhead. */
  handReach: number;
  /** Half a walking stride: the depth of support a foot needs. */
  halfStride: number;
  /** World scale multiplier (1 = metres). */
  worldScale: number;
}

export const INVESTIGATOR_BODY: InvestigatorBody = {
  height: 1.80,
  radius: 0.32,
  sidleRadius: 0.26,
  standingEye: 1.70,
  crouchEye: 1.08,
  crawlEye: 0.50,
  sidleEye: 1.66,
  crouchHeight: 1.18,
  crawlHeight: 0.60,
  chestHeight: 1.30,
  handReach: 2.05,
  halfStride: 0.40,
  worldScale: 1,
};

/* ------------------------------------------------------------- standard ---- */

export interface TraversalStandard {
  readonly version: number;
  step: {
    /** Rise a walker absorbs in stride without a mantle. */
    maxRise: number;
    /** Minimum tread depth a stepped surface needs to read as a step. */
    minTread: number;
    /** Above this approach speed an unexpected rise costs balance. */
    autoStepSpeed: number;
  };
  clearance: {
    /** Headroom needed by a standing body. */
    standing: number;
    /** Headroom needed by a crouched body. */
    crouch: number;
    /** Headroom needed by a crawling body. */
    crawl: number;
    /** Safety margin added to every clearance test. */
    margin: number;
  };
  passage: {
    /** Walkable passage width for a body of this radius. */
    walkWidth: number;
    /** Below this the body must sidle along the wall. */
    sidleWidth: number;
    /** Absolute squeeze limit: nothing narrower is traversable. */
    squeezeWidth: number;
    /** Speed cap while sidling or squeezing (m/s). */
    sidleSpeed: number;
  };
  ledge: {
    /** Lowest ledge (above the feet) worth grabbing. */
    minHeight: number;
    /** Highest grab: hands at full reach. */
    maxHeight: number;
    /** Support depth a ledge top must offer to be stood on. */
    minDepth: number;
    /** Body drop below the hands while hanging. */
    hangDrop: number;
    /** Fastest downward speed that can still be arrested by a grab. */
    maxGrabFallSpeed: number;
    /** Longest fall that can still be arrested by a grab. */
    maxGrabFallDistance: number;
  };
  mantle: {
    /** Rise a chest-height press-up (low mantle) can clear. */
    lowMax: number;
    /** Rise a full-reach pull-up (high mantle) can clear. */
    highMax: number;
  };
  climb: {
    minHeight: number;
    maxHeight: number;
    /** Minimum physical climb suitability (0..1) of the face. */
    minSuitability: number;
    /** Free space required in front of the face while climbing. */
    faceClearance: number;
  };
  ladder: {
    minHeight: number;
    maxHeight: number;
    /** Distance from the ladder axis at which the mount is offered. */
    mountReach: number;
    minSuitability: number;
  };
  slope: {
    /** Steepest slope walked at full speed. */
    walkableRad: number;
    /** Beyond walkable the surface counts as hazardous footing. */
    slipRad: number;
    /** Steepest stepped flight (discrete risers within the step limit). */
    stairRad: number;
    /** Absolute stand-able slope: no support is granted beyond it. */
    maxStandingRad: number;
  };
  drop: {
    /** Predicted drop that reads as an edge hazard. */
    hazard: number;
    /** A drop beyond this while grounded starts a real fall. */
    fall: number;
  };
  velocity: {
    walk: number;
    run: number;
    crouch: number;
    /** Deliberate crawl pace (hands-and-knees) in m/s. */
    crawl: number;
    /** A cautious walk: the pace that safely negotiates hazards. */
    cautious: number;
  };
  impact: {
    /** Vertical speed that separates a step from a fall landing. */
    step: number;
    ordinary: number;
    heavy: number;
    severe: number;
  };
  condition: {
    /** Tallest feature an impaired investigator can still reach, as a ratio. */
    reachScale: number;
    /** Extra slip per unit of wetness. */
    wetnessSlip: number;
    /** Below this stamina the investigator moves as exhausted. */
    exhaustedSpeedScale: number;
  };
  /** Bounded probe spacing/step sizes used by the automatic detection layer. */
  probe: {
    /** Longitudinal distance of the near ground probes. */
    near: number;
    /** Horizontal step between passage-width probes. */
    lateralStep: number;
    /** Lateral reach of the passage/width scan. */
    lateralReach: number;
    /** Distance used for the forward obstacle scan. */
    forwardReach: number;
    /** Vertical step used when scanning a climb face for obstructions. */
    climbStep: number;
    /** Wall proximity that counts as "against a wall". */
    wallNear: number;
  };
}

const round = (value: number) => Math.round(value * 1000) / 1000;
const scale = (body: InvestigatorBody) => Math.max(0.2, body.worldScale);

/** Derive every geometric limit from the body. Sole source of the numbers. */
export function deriveTraversalStandard(body: InvestigatorBody = INVESTIGATOR_BODY): TraversalStandard {
  const s = scale(body);
  const reach = body.handReach * s;
  // Human step-up clearance ~21% of stature (1.80 m -> 0.378 m).
  const stepRise = round(body.height * 0.21 * s);
  return {
    version: 1,
    step: {
      maxRise: stepRise,
      minTread: round(body.halfStride * 0.55 * s),
      autoStepSpeed: 2.0,
    },
    clearance: {
      standing: round(body.height * s),
      crouch: round(body.crouchHeight * s),
      crawl: round(body.crawlHeight * s),
      margin: 0.1,
    },
    passage: {
      // Free shoulders: walk straight through. Body width: sidle. Turned
      // shoulders: the absolute squeeze limit.
      walkWidth: round(body.radius * 2 * s + 0.12),
      sidleWidth: round(body.radius * 2 * s),
      squeezeWidth: round(body.radius * 2 * s * 0.85),
      sidleSpeed: 0.65,
    },
    ledge: {
      minHeight: round(body.height * 0.3 * s),
      maxHeight: round(reach * s),
      minDepth: round(body.halfStride * 0.62 * s),
      hangDrop: round(body.height * 0.77 * s),
      maxGrabFallSpeed: 8.5,
      maxGrabFallDistance: 5.5,
    },
    mantle: {
      lowMax: round(body.chestHeight * s),
      highMax: round(reach * s),
    },
    climb: {
      minHeight: round(body.height * 0.72 * s),
      maxHeight: 6,
      minSuitability: 0.45,
      faceClearance: round(body.radius * s + 0.02),
    },
    ladder: {
      minHeight: round(body.height * 0.72 * s),
      maxHeight: 12,
      mountReach: round(body.radius * s + 0.55),
      minSuitability: 0.5,
    },
    slope: {
      walkableRad: round((37 * Math.PI) / 180),
      slipRad: round((42 * Math.PI) / 180),
      stairRad: round((44 * Math.PI) / 180),
      maxStandingRad: round((48 * Math.PI) / 180),
    },
    drop: { hazard: 0.6, fall: 0.45 },
    velocity: { walk: 1.45, run: 2.85, crouch: 0.95, crawl: 0.55, cautious: 1.0 },
    impact: { step: 1.2, ordinary: 1.2, heavy: 4.0, severe: 7.5 },
    condition: { reachScale: 0.88, wetnessSlip: 0.55, exhaustedSpeedScale: 0.7 },
    probe: {
      near: 0.35,
      lateralStep: 0.17,
      lateralReach: 1.05,
      forwardReach: 0.95,
      climbStep: 0.3,
      wallNear: 0.62,
    },
  };
}

/** The active standard. Mutable only through configure/reset, for tests/tools. */
let active: TraversalStandard = deriveTraversalStandard();

export function getTraversalStandard(): TraversalStandard {
  return active;
}

type SectionPatch = Record<string, number>;

/**
 * Adjust the active standard. Unknown keys are ignored and values are clamped
 * to non-negative numbers, so a bad override cannot desynchronise the world.
 * Geometry limits stay authoritative for every environment.
 */
export function configureTraversalStandard(
  patch: Partial<Record<keyof TraversalStandard, SectionPatch>>,
): TraversalStandard {
  const next = JSON.parse(JSON.stringify(deriveTraversalStandard())) as Record<
    string,
    Record<string, number> | number
  >;
  for (const section of Object.keys(patch) as Array<keyof TraversalStandard>) {
    const target = next[section as string];
    const source = patch[section];
    if (!source || !target || typeof target !== "object") continue;
    for (const key of Object.keys(source)) {
      const value = source[key];
      if (typeof value !== "number" || !Number.isFinite(value)) continue;
      if (!(key in target)) continue;
      target[key] = Math.max(0, value);
    }
  }
  active = next as unknown as TraversalStandard;
  return active;
}

export function resetTraversalStandard(): TraversalStandard {
  active = deriveTraversalStandard();
  return active;
}

/* ------------------------------------------------------- decisions ---- */

/** Every ordinary traversal action the shared system understands. */
export type TraversalActionId =
  | "walk"
  | "step-up"
  | "descend"
  | "crouch-under"
  | "sidle"
  | "squeeze"
  | "low-mantle"
  | "high-mantle"
  | "ledge-grab"
  | "climb"
  | "ladder"
  | "fall";

/** Stable codes: they are shown in the debug overlay and asserted by tests. */
export type TraversalRejectionCode =
  | "no-support"
  | "no-obstacle"
  | "rise-too-high"
  | "rise-beyond-reach"
  | "no-support-on-top"
  | "top-too-narrow"
  | "insufficient-headroom"
  | "ceiling-obstructed"
  | "passage-too-narrow"
  | "body-clearance-blocked"
  | "not-climbable"
  | "no-handhold"
  | "slope-too-steep"
  | "drop-too-deep"
  | "no-landing-space"
  | "wall-too-far"
  | "surface-unstable"
  | "condition-impaired"
  | "no-feature";

export interface TraversalDecision {
  action: TraversalActionId;
  ok: boolean;
  code?: TraversalRejectionCode;
  /** Measured value that drove the decision. */
  value?: number;
  /** Limit it was compared against. */
  limit?: number;
}

const yes = (action: TraversalActionId, value?: number): TraversalDecision => ({
  action,
  ok: true,
  value,
});
const no = (
  action: TraversalActionId,
  code: TraversalRejectionCode,
  value?: number,
  limit?: number,
): TraversalDecision => ({ action, ok: false, code, value, limit });

export const TRAVERSAL_REJECTION_TEXT: Record<TraversalRejectionCode, string> = {
  "no-support": "No standable ground under the body",
  "no-obstacle": "Nothing solid in front to climb over",
  "rise-too-high": "Rise is taller than a step",
  "rise-beyond-reach": "Rise is beyond arm's reach",
  "no-support-on-top": "The top is not a standable surface",
  "top-too-narrow": "Not enough depth on top to stand",
  "insufficient-headroom": "Not enough headroom above the top",
  "ceiling-obstructed": "Ceiling blocks the body",
  "passage-too-narrow": "Passage narrower than the body",
  "body-clearance-blocked": "Obstruction at body height in the way",
  "not-climbable": "Surface is not physically climbable",
  "no-handhold": "No load-bearing handhold within reach",
  "slope-too-steep": "Surface too steep to hold footing",
  "drop-too-deep": "Drop is too deep to step down",
  "no-landing-space": "No valid space to land",
  "wall-too-far": "Wall is out of reach",
  "surface-unstable": "Footing is too unstable",
  "condition-impaired": "Injury or exhaustion prevents it",
  "no-feature": "No available traversal feature",
};

/* --------------------------------------------------- ability modifiers ---- */

export interface TraversalAbility {
  /** 0..1: how much of the investigator's physical ability remains. */
  factor: number;
}

export interface ConditionModifiers {
  /** Injury impairment 0..1 (see lib/expedition/condition). */
  impairment?: number;
  /** Stamina 0..1. */
  stamina?: number;
  exhausted?: boolean;
  /** Surface wetness 0..1 (rain, puddles, soaked clothing). */
  wetness?: number;
  /** Speed the body is trying to maintain (m/s). */
  speed?: number;
  sprinting?: boolean;
  crouched?: boolean;
}

/** Injury and exhaustion reduce control, never geometric possibility. */
export function traversalAbility(mods: ConditionModifiers = {}): TraversalAbility {
  const impairment = clamp01(mods.impairment ?? 0);
  const stamina = clamp01(mods.stamina ?? 1);
  const tired = mods.exhausted ? 1 - stamina : 1 - stamina * 0.5;
  const factor = clamp01(1 - impairment * 0.75 - tired * 0.25);
  return { factor };
}

/** Reach in metres allowed by condition (arms still reach; strength fades). */
export function effectiveReach(body: InvestigatorBody, mods: ConditionModifiers = {}): number {
  const S = getTraversalStandard();
  const { factor } = traversalAbility(mods);
  const floorScale = S.condition.reachScale;
  return body.handReach * body.worldScale * (floorScale + (1 - floorScale) * factor);
}

export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

/* ------------------------------------------------------------- verdicts ---- */

/** Can the walker absorb this rise in stride? */
export function stepDecision(rise: number, speed: number, mods: ConditionModifiers = {}): TraversalDecision {
  const S = getTraversalStandard();
  if (!(rise > 0.001)) return yes("walk", 0);
  const ability = traversalAbility(mods).factor;
  // A tired or injured walker still clears an ordinary step; only a fast
  // approach onto an unusual rise is affected.
  const limit = Math.max(0.12, S.step.maxRise * (0.75 + 0.25 * ability));
  if (rise > limit) return no("step-up", "rise-too-high", rise, limit);
  if (rise > limit * 0.75 && speed > S.step.autoStepSpeed) {
    return no("step-up", "surface-unstable", rise, limit);
  }
  return yes("step-up", rise);
}

/** Vertical space above the feet. */
export function clearanceDecision(headroom: number, crouched: boolean): TraversalDecision {
  const S = getTraversalStandard();
  const need = (crouched ? S.clearance.crouch : S.clearance.standing) + S.clearance.margin;
  if (headroom < need) return no(crouched ? "squeeze" : "walk", "insufficient-headroom", headroom, need);
  return yes(crouched ? "squeeze" : "walk", headroom);
}

/** Horizontal passage width at body height. */
export function passageDecision(width: number): TraversalDecision {
  const S = getTraversalStandard();
  if (width < S.passage.squeezeWidth) return no("walk", "passage-too-narrow", width, S.passage.squeezeWidth);
  if (width < S.passage.walkWidth) return yes("sidle", width);
  return yes("walk", width);
}

/** Steepness of the support surface, already corrected for traction. */
export function slopeDecision(slopeRad: number, traction = 1): TraversalDecision {
  const S = getTraversalStandard();
  const t = clamp01(traction);
  const walkable = S.slope.walkableRad * (0.55 + 0.45 * t);
  const standable = S.slope.maxStandingRad * (0.7 + 0.3 * t);
  if (slopeRad > standable) return no("walk", "slope-too-steep", slopeRad, standable);
  if (slopeRad > walkable) return no("walk", "surface-unstable", slopeRad, walkable);
  return yes("walk", slopeRad);
}

export interface LedgeInput {
  /** Rise from the feet to the ledge top. */
  rise: number;
  /** Standable depth on top of the ledge. */
  depth: number;
  /** Vertical space above the ledge top. */
  headroom: number;
  /** Physical handhold suitability of the face/edge (0..1). */
  handhold: number;
  /** True when the top is verified solid and reachable without geometry in between. */
  topSupported: boolean;
}

/** Low/high mantle and step decisions for the same obstacle. */
export function mantleDecision(input: LedgeInput, mods: ConditionModifiers = {}): {
  step: TraversalDecision;
  low: TraversalDecision;
  high: TraversalDecision;
} {
  const S = getTraversalStandard();
  const reach = effectiveReach(INVESTIGATOR_BODY, mods);
  const step = stepDecision(input.rise, mods.speed ?? 0, mods);
  const riseDepthOk = input.depth >= S.ledge.minDepth;
  const headOk = input.headroom >= S.clearance.standing + S.clearance.margin;
  const base = () => {
    if (input.rise <= 0.001) return no("low-mantle", "no-obstacle", 0);
    if (!input.topSupported) return no("low-mantle", "no-support-on-top", input.rise);
    return null;
  };
  const rejected = base();
  if (rejected) return { step, low: rejected, high: { ...rejected, action: "high-mantle" } };
  if (!riseDepthOk) {
    return {
      step,
      low: no("low-mantle", "top-too-narrow", input.depth, S.ledge.minDepth),
      high: no("high-mantle", "top-too-narrow", input.depth, S.ledge.minDepth),
    };
  }
  if (!headOk) {
    return {
      step,
      low: no("low-mantle", "insufficient-headroom", input.headroom, S.clearance.standing + S.clearance.margin),
      high: no("high-mantle", "insufficient-headroom", input.headroom, S.clearance.standing + S.clearance.margin),
    };
  }
  const handOK = input.handhold >= 0.25;
  const low = input.rise <= S.mantle.lowMax
    ? yes("low-mantle", input.rise)
    : no("low-mantle", "rise-too-high", input.rise, S.mantle.lowMax);
  const highLimit = Math.min(S.mantle.highMax, reach);
  const high = !handOK
    ? no("high-mantle", "no-handhold", input.handhold, 0.25)
    : input.rise <= highLimit
      ? yes("high-mantle", input.rise)
      : no("high-mantle", "rise-beyond-reach", input.rise, highLimit);
  return { step, low, high };
}

/** Grabbing a ledge while airborne. */
export function ledgeGrabDecision(
  input: { rise: number; depth: number; fallSpeed: number; fallDistance: number; handhold: number },
  mods: ConditionModifiers = {},
): TraversalDecision {
  const S = getTraversalStandard();
  const reach = effectiveReach(INVESTIGATOR_BODY, mods);
  if (input.rise < S.ledge.minHeight) return no("ledge-grab", "wall-too-far", input.rise, S.ledge.minHeight);
  if (input.rise > Math.min(S.ledge.maxHeight, reach)) {
    return no("ledge-grab", "rise-beyond-reach", input.rise, Math.min(S.ledge.maxHeight, reach));
  }
  if (input.depth < S.ledge.minDepth) return no("ledge-grab", "top-too-narrow", input.depth, S.ledge.minDepth);
  if (input.handhold < 0.25) return no("ledge-grab", "no-handhold", input.handhold, 0.25);
  if (input.fallSpeed > S.ledge.maxGrabFallSpeed) {
    return no("ledge-grab", "condition-impaired", input.fallSpeed, S.ledge.maxGrabFallSpeed);
  }
  if (input.fallDistance > S.ledge.maxGrabFallDistance) {
    return no("ledge-grab", "condition-impaired", input.fallDistance, S.ledge.maxGrabFallDistance);
  }
  return yes("ledge-grab", input.rise);
}

/** Climbing a face: suitability comes from physical surface metadata only. */
export function climbDecision(input: {
  height: number;
  suitability: number;
  topSupported: boolean;
  /** Depth of standable ground on top. */
  topDepth: number;
  /** Free space measured in front of the face at every height increment. */
  faceClear: boolean;
  /** Free vertical space above the top. */
  headroom: number;
}): TraversalDecision {
  const S = getTraversalStandard();
  if (input.suitability < S.climb.minSuitability) {
    return no("climb", "not-climbable", input.suitability, S.climb.minSuitability);
  }
  if (!input.topSupported) return no("climb", "no-support-on-top", input.height);
  if (input.height < S.climb.minHeight) return no("climb", "no-obstacle", input.height, S.climb.minHeight);
  if (input.height > S.climb.maxHeight) return no("climb", "rise-beyond-reach", input.height, S.climb.maxHeight);
  if (input.topDepth < S.ledge.minDepth) return no("climb", "top-too-narrow", input.topDepth, S.ledge.minDepth);
  if (!input.faceClear) return no("climb", "body-clearance-blocked", 0, S.climb.faceClearance);
  if (input.headroom < S.clearance.standing + S.clearance.margin) {
    return no("climb", "insufficient-headroom", input.headroom, S.clearance.standing + S.clearance.margin);
  }
  return yes("climb", input.height);
}

/** Explicit ladders and climbing mechanisms. */
export function ladderDecision(input: { height: number; suitability: number; distance: number }): TraversalDecision {
  const S = getTraversalStandard();
  if (input.suitability < S.ladder.minSuitability) {
    return no("ladder", "no-handhold", input.suitability, S.ladder.minSuitability);
  }
  if (input.distance > S.ladder.mountReach) return no("ladder", "wall-too-far", input.distance, S.ladder.mountReach);
  if (input.height < S.ladder.minHeight) return no("ladder", "no-obstacle", input.height, S.ladder.minHeight);
  if (input.height > S.ladder.maxHeight) return no("ladder", "rise-beyond-reach", input.height, S.ladder.maxHeight);
  return yes("ladder", input.height);
}

/** Stepping down a small drop versus falling off it. */
export function descentDecision(drop: number): TraversalDecision {
  const S = getTraversalStandard();
  if (drop <= 0.001) return yes("walk", 0);
  if (drop <= S.step.maxRise) return yes("descend", drop);
  if (drop <= S.drop.fall) return yes("descend", drop);
  return no("descend", "drop-too-deep", drop, S.drop.fall);
}

/** Landing space check, used by mantle/climb/vault and the edge guard. */
export function landingDecision(width: number, depth: number): TraversalDecision {
  const S = getTraversalStandard();
  const need = S.ledge.minDepth;
  if (width < need) return no("high-mantle", "no-landing-space", width, need);
  if (depth < need) return no("high-mantle", "no-landing-space", depth, need);
  return yes("high-mantle", Math.min(width, depth));
}

/** Convenience: the whole standard as a plain object for diagnostics. */
export function describeTraversalStandard(): string {
  const S = getTraversalStandard();
  return [
    `step ${S.step.maxRise.toFixed(2)} m (tread ≥ ${S.step.minTread.toFixed(2)} m)`,
    `clearance stand ${S.clearance.standing.toFixed(2)} / crouch ${S.clearance.crouch.toFixed(2)} m`,
    `passage walk ${S.passage.walkWidth.toFixed(2)} / sidle ${S.passage.sidleWidth.toFixed(2)} / squeeze ${S.passage.squeezeWidth.toFixed(2)} m`,
    `mantle low ≤ ${S.mantle.lowMax.toFixed(2)} / high ≤ ${S.mantle.highMax.toFixed(2)} m`,
    `ledge grab ${S.ledge.minHeight.toFixed(2)}–${S.ledge.maxHeight.toFixed(2)} m, depth ≥ ${S.ledge.minDepth.toFixed(2)} m`,
    `slope walk ${((S.slope.walkableRad * 180) / Math.PI).toFixed(0)}° / slip ${((S.slope.slipRad * 180) / Math.PI).toFixed(0)}°`,
    `drop hazard ${S.drop.hazard.toFixed(2)} / fall ${S.drop.fall.toFixed(2)} m`,
  ].join("; ");
}
