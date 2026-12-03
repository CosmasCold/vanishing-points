/**
 * Automatic physical traversal detection and eligibility.
 *
 * Bounded collision-geometry probes answer the questions the shared standard
 * needs: is there support, how wide, how steep, what is in front, is there room
 * above, how wide is the passage, is there a ledge and is it standable, is the
 * face climbable, is there a valid landing, how much drop is ahead.
 *
 * The probe budget is fixed and documented: at most ~24 bounded samples per
 * assessment, no scene traversal and no raycasters. Callers decide how often to
 * run it (the shared controller runs it at ~10 Hz).
 *
 * Physical decisions are made here and only here; environments supply geometry
 * and surface metadata through the source callbacks.
 */

import {
  INVESTIGATOR_BODY,
  clearanceDecision,
  clamp01,
  climbDecision,
  descentDecision,
  effectiveReach,
  getTraversalStandard,
  ladderDecision,
  ledgeGrabDecision,
  mantleDecision,
  passageDecision,
  slopeDecision,
  stepDecision,
  type ConditionModifiers,
  type TraversalActionId,
  type TraversalDecision,
} from "./traversalStandard";
import {
  DEFAULT_SURFACE,
  effectiveTraction,
  impactSoftness,
  sampleTraversalSurface,
  slipRisk,
  tripRisk,
  type SurfacePhysics,
  type SurfaceSample,
} from "./surfaceClassification";

export interface ProbeSample {
  height: number;
  solid: boolean;
}

/** Explicit authored traversal features (ladders, climbable faces, handholds). */
export interface TraversalFeature {
  kind: "ladder" | "climbable" | "handhold" | "ledge" | "narrow-passage" | "hazard";
  id?: string;
  /** Feet elevation at the reachable top of the feature. */
  topY?: number;
  /** Physical suitability 0..1 for this feature; defaults come from surfaces. */
  suitability?: number;
}

/**
 * Everything the traversal layer may ask of an environment. `sample` and
 * `blocked` already exist for the shared locomotion controller; the rest is
 * optional and lets an environment describe physical surfaces and features.
 */
export interface TraversalProbeSource {
  sample: (x: number, z: number) => ProbeSample;
  /**
   * Body-height obstruction test. `feetY` is optional: callers pass the feet
   * height at which the body would stand, so a surface that is solid at ankle
   * height can still be verified as a standable top (or rejected when a slab
   * hangs above it). Omitted, it means the body's current feet.
   */
  blocked?: (x: number, z: number, feetY?: number) => boolean;
  /** Physical surface at a point; falls back to the shared region registry. */
  surface?: (x: number, z: number, feetY: number) => SurfaceSample | null;
  /** Free vertical space above (x,z), measured from feetY, in metres. */
  headroom?: (x: number, z: number, feetY: number) => number;
  /** Load-bearing handhold suitability of the geometry at a point 0..1. */
  handhold?: (x: number, z: number, feetY: number) => number;
  /** Authored feature at a point, if any. */
  feature?: (x: number, z: number, feetY: number) => TraversalFeature | null;
}

export interface TraversalContext extends ConditionModifiers {
  x: number;
  z: number;
  feetY: number;
  yaw: number;
  /** Movement direction (normalised by the callee). Defaults to facing. */
  dirX?: number;
  dirZ?: number;
  /** Current horizontal speed (m/s). */
  speed?: number;
  crouched?: boolean;
  /** Airborne fall state, for the ledge-grab window. */
  airborne?: boolean;
  fallSpeed?: number;
  fallDistance?: number;
  /** Pre-resolved physical surface at the body (avoids a second registry query). */
  surfaceSample?: SurfaceSample;
}

export interface TraversalAssessment {
  support: {
    supported: boolean;
    height: number;
    /** Free lateral span at body height (passage, not ledge width). */
    width: number;
    /** Rise/run of the support ring. */
    slope: number;
    slopeRad: number;
  };
  obstacle: {
    present: boolean;
    rise: number;
    distance: number;
    topSupported: boolean;
    topDepth: number;
    headroomAbove: number;
  };
  clearance: { headroom: number };
  passage: { width: number };
  wall: { side: -1 | 0 | 1; distance: number };
  drop: { ahead: number; distance: number };
  surface: SurfaceSample;
  feature: TraversalFeature | null;
  traction: number;
  slip: number;
  trip: number;
  softness: number;
  /** One decision per action, in a stable order. */
  decisions: TraversalDecision[];
  /** Decisions that passed, i.e. physically available actions. */
  eligible: TraversalActionId[];
  /** Decisions that failed, with the reason. */
  rejected: TraversalDecision[];
}

const EMPTY_SOURCE_SURFACE = DEFAULT_SURFACE;

const ACTION_ORDER: TraversalActionId[] = [
  "walk",
  "step-up",
  "descend",
  "crouch-under",
  "sidle",
  "squeeze",
  "low-mantle",
  "high-mantle",
  "ledge-grab",
  "climb",
  "ladder",
  "fall",
];

export function createTraversalAssessment(): TraversalAssessment {
  return {
    support: { supported: false, height: 0, width: 0, slope: 0, slopeRad: 0 },
    obstacle: { present: false, rise: 0, distance: Infinity, topSupported: false, topDepth: 0, headroomAbove: Infinity },
    clearance: { headroom: Infinity },
    passage: { width: Infinity },
    wall: { side: 0, distance: Infinity },
    drop: { ahead: 0, distance: Infinity },
    surface: { id: "default", label: "Unclassified (dry, firm)", physics: EMPTY_SOURCE_SURFACE, regionId: null, source: "default" },
    feature: null,
    traction: 1,
    slip: 0,
    trip: 0,
    softness: 0,
    decisions: [],
    eligible: [],
    rejected: [],
  };
}

/** Read the physical surface at a point, preferring the environment callback. */
function surfaceAt(source: TraversalProbeSource, x: number, z: number, feetY: number): SurfaceSample {
  const provided = source.surface?.(x, z, feetY);
  if (provided && provided.physics) return provided;
  return sampleTraversalSurface(x, z, feetY);
}

/**
 * Evaluate every traversal action available to the investigator at this pose.
 *
 * `out` is reused when supplied, so a per-frame caller allocates nothing.
 */
export function assessTraversal(
  context: TraversalContext,
  source: TraversalProbeSource,
  out: TraversalAssessment = createTraversalAssessment(),
): TraversalAssessment {
  const S = getTraversalStandard();
  const P = S.probe;
  const { x, z, feetY } = context;
  const crouched = Boolean(context.crouched);
  const speed = Math.max(0, context.speed ?? 0);
  const mods: ConditionModifiers = {
    impairment: context.impairment,
    stamina: context.stamina,
    exhausted: context.exhausted,
    wetness: context.wetness,
    speed,
    sprinting: context.sprinting,
    crouched,
  };

  let dx = context.dirX ?? -Math.sin(context.yaw);
  let dz = context.dirZ ?? -Math.cos(context.yaw);
  const len = Math.hypot(dx, dz);
  if (len > 0.0001) {
    dx /= len;
    dz /= len;
  } else {
    dx = 0;
    dz = -1;
  }
  const rightX = Math.cos(context.yaw);
  const rightZ = -Math.sin(context.yaw);
  const blocked = source.blocked;

  /* ---- ground support, slope and drop ---------------------------------- */
  const centre = source.sample(x, z);
  const stepTol = S.step.maxRise;
  const supported = centre.solid;
  const ahead = source.sample(x + dx * P.near, z + dz * P.near);
  const aheadOk = ahead.solid && Math.abs(ahead.height - centre.height) <= stepTol;
  const behind = source.sample(x - dx * P.near, z - dz * P.near);
  const behindOk = behind.solid && Math.abs(behind.height - centre.height) <= stepTol;

  // Worst observed rise/run over the near ring (bounded: left/right at 0.4 m).
  let slope = 0;
  const leftSide = source.sample(x - rightX * 0.4, z - rightZ * 0.4);
  const rightSide = source.sample(x + rightX * 0.4, z + rightZ * 0.4);
  if (leftSide.solid) slope = Math.max(slope, Math.abs(leftSide.height - centre.height) / 0.4);
  if (rightSide.solid) slope = Math.max(slope, Math.abs(rightSide.height - centre.height) / 0.4);
  if (aheadOk) slope = Math.max(slope, Math.abs(ahead.height - centre.height) / P.near);
  if (behindOk) slope = Math.max(slope, Math.abs(behind.height - centre.height) / P.near);
  const slopeRad = Math.atan(slope);

  /* ---- passage width (first obstruction each side, bounded scan) ------- */
  let leftFree = P.lateralReach;
  let rightFree = P.lateralReach;
  if (blocked) {
    for (let d = P.lateralStep; d <= P.lateralReach + 1e-4; d += P.lateralStep) {
      if (d < leftFree && blocked(x - rightX * d, z - rightZ * d)) leftFree = d;
      if (d < rightFree && blocked(x + rightX * d, z + rightZ * d)) rightFree = d;
    }
  }
  const passageWidth = leftFree + rightFree;

  /* ---- headroom and wall proximity ------------------------------------ */
  const headroom = source.headroom ? source.headroom(x, z, feetY) : Infinity;
  let wallSide: -1 | 0 | 1 = 0;
  let wallDistance = Infinity;
  if (blocked) {
    for (let d = 0.2; d <= P.wallNear + 1e-4; d += 0.07) {
      if (blocked(x + rightX * d, z + rightZ * d)) { wallSide = 1; wallDistance = d; break; }
      if (blocked(x - rightX * d, z - rightZ * d)) { wallSide = -1; wallDistance = d; break; }
    }
  }

  /* ---- forward obstacle: height, top support, top depth --------------- */
  let obstaclePresent = false;
  let obstacleDistance = Infinity;
  let obstacleRise = 0;
  let topSupported = false;
  let topDepth = 0;
  let headroomAbove = headroom;
  if (blocked) {
    for (let d = INVESTIGATOR_BODY.radius; d <= P.forwardReach + 1e-4; d += 0.2) {
      if (!blocked(x + dx * d, z + dz * d)) continue;
      obstaclePresent = true;
      obstacleDistance = d;
      break;
    }
  }
  if (obstaclePresent) {
    // Standable ground just beyond the face, then its depth.
    const probeBase = obstacleDistance + INVESTIGATOR_BODY.radius * 0.5;
    for (const extra of [0.15, 0.45, 0.8]) {
      const tx = x + dx * (probeBase + extra);
      const tz = z + dz * (probeBase + extra);
      const top = source.sample(tx, tz);
      if (!top.solid) continue;
      // The space above the sampled top must hold a standing body: a slab with
      // no clearance above it is not a mantling destination.
      if (blocked?.(tx, tz, top.height + 0.05)) continue;
      topSupported = true;
      obstacleRise = Math.max(obstacleRise, top.height - feetY);
      topDepth = extra + INVESTIGATOR_BODY.radius * 0.5;
    }
    if (topSupported && source.headroom) {
      headroomAbove = source.headroom(
        x + dx * (probeBase + 0.45),
        z + dz * (probeBase + 0.45),
        feetY + obstacleRise,
      );
    }
  }

  /* ---- drop ahead ------------------------------------------------------ */
  let dropAhead = 0;
  let dropDistance = Infinity;
  if (!aheadOk) {
    dropAhead = ahead.solid ? Math.max(0, centre.height - ahead.height) : S.drop.hazard;
    dropDistance = P.near;
  }
  if (blocked && dropDistance === Infinity) {
    for (let d = 0.5; d <= P.forwardReach + 1e-4; d += 0.25) {
      if (blocked(x + dx * d, z + dz * d)) continue;
      const s = source.sample(x + dx * d, z + dz * d);
      if (!s.solid || s.height < feetY - S.drop.hazard) {
        dropAhead = s.solid ? feetY - s.height : S.drop.hazard;
        dropDistance = d;
        break;
      }
    }
  }

  /* ---- physical surface, traction, slip and trip ---------------------- */
  const surface = context.surfaceSample ?? surfaceAt(source, x, z, feetY);
  const physics = surface.physics;
  const wetness = clamp01(context.wetness ?? 0);
  const traction = effectiveTraction(physics, wetness);
  const slip = slipRisk(physics, { slopeRad, speed, wetness, crouched });
  const trip = tripRisk(physics, { speed, slopeRad, obstacleRise, narrow: passageWidth < S.passage.walkWidth, crouched });

  /* ---- explicit features ---------------------------------------------- */
  const feature = source.feature?.(x, z, feetY) ?? null;
  const featureSuitability = feature?.suitability ?? Math.max(physics.climb, physics.handhold);

  /* ---- decisions ------------------------------------------------------- */
  const decisions: TraversalDecision[] = [];
  const push = (decision: TraversalDecision) => decisions.push(decision);

  // Standing/walking. A flight of stairs reads as a steep continuous slope at
  // probe resolution, so a discrete riser within the step limit is judged as
  // stairs (steeper allowance) rather than as an unwalkable ramp.
  const aheadRiseForSlope = aheadOk ? Math.abs(ahead.height - centre.height) : 0;
  const stepped =
    aheadOk && aheadRiseForSlope > 0.02 && aheadRiseForSlope <= S.step.maxRise && slopeRad <= S.slope.stairRad;
  const supportDecision: TraversalDecision = supported
    ? stepped
      ? { action: "walk", ok: true, value: slopeRad, limit: S.slope.stairRad }
      : slopeDecision(slopeRad, traction)
    : { action: "walk", ok: false, code: "no-support" };
  push(supportDecision);
  if (supported && crouched) push(clearanceDecision(headroom, true));
  else push(clearanceDecision(headroom, false));

  // Rise directly ahead, stepped surfaces included.
  const directRise = aheadOk ? Math.max(0, ahead.height - feetY) : 0;
  push(stepDecision(directRise, speed, mods));

  // Stepping down.
  const directDrop = ahead.solid && ahead.height < feetY ? feetY - ahead.height : 0;
  push(descentDecision(directDrop));

  // Passage: walk freely, sidle when tight, squeeze at the body limit.
  const passage = supported
    ? passageDecision(passageWidth)
    : ({ action: "sidle", ok: false, code: "no-support" } as TraversalDecision);
  push(passage);
  const squeezeOk =
    supported && passageWidth >= S.passage.squeezeWidth && passageWidth < S.passage.walkWidth;
  push({
    action: "squeeze",
    ok: squeezeOk,
    code: squeezeOk ? undefined : "passage-too-narrow",
    value: passageWidth,
    limit: S.passage.squeezeWidth,
  });

  // Mantles (low press-up and high pull-up).
  const mantleHandhold = Math.max(
    physics.handhold,
    feature?.kind === "handhold" || feature?.kind === "ledge" ? featureSuitability : 0,
  );
  const mantle = mantleDecision(
    {
      rise: obstaclePresent ? obstacleRise : 0,
      depth: topDepth,
      headroom: headroomAbove,
      handhold: mantleHandhold,
      topSupported: topSupported && obstaclePresent,
    },
    mods,
  );
  push(mantle.low);
  push(mantle.high);

  // Ledge grab while airborne.
  if (context.airborne) {
    push(
      ledgeGrabDecision(
        {
          rise: obstaclePresent ? Math.max(0, obstacleRise) : 0,
          depth: topDepth,
          fallSpeed: Math.abs(context.fallSpeed ?? 0),
          fallDistance: Math.max(0, context.fallDistance ?? 0),
          handhold: mantleHandhold,
        },
        mods,
      ),
    );
  } else {
    push({ action: "ledge-grab", ok: false, code: "no-feature" });
  }

  // Climbing a face: suitability must be physical and the face free of overhead
  // geometry for the whole ascent. `blocked` is a body-height cylinder query, so
  // vertical obstruction is measured through the environment's headroom callback
  // sampled at the face: a ceiling or overhang inside the ascent rejects it.
  const climbHeight = obstaclePresent && topSupported ? obstacleRise : 0;
  const faceHeadroom = source.headroom && obstaclePresent
    ? source.headroom(
        x + dx * Math.max(0.02, obstacleDistance - INVESTIGATOR_BODY.radius * 0.4),
        z + dz * Math.max(0.02, obstacleDistance - INVESTIGATOR_BODY.radius * 0.4),
        feetY,
      )
    : Infinity;
  const faceClear = faceHeadroom >= climbHeight + S.clearance.margin;
  push(
    climbDecision({
      height: climbHeight,
      suitability: feature?.kind === "climbable" ? Math.max(featureSuitability, physics.climb) : physics.climb,
      topSupported,
      topDepth,
      faceClear,
      headroom: headroomAbove,
    }),
  );

  // Explicit ladders.
  if (feature?.kind === "ladder") {
    const top = feature.topY ?? feetY + climbHeight;
    push(
      ladderDecision({
        height: Math.max(0, top - feetY),
        suitability: feature.suitability ?? Math.max(physics.handhold, physics.climb),
        distance: 0,
      }),
    );
  } else {
    push({ action: "ladder", ok: false, code: "no-feature" });
  }

  // Falling is gravity, not a decision: it is always available. Whether it is
  // *hazardous* is reported separately as an edge/drop measurement.
  push({ action: "fall", ok: true, value: dropAhead, limit: S.drop.fall });

  /* ---- write out (stable objects, no allocation churn) ---------------- */
  out.support.supported = supported;
  out.support.height = centre.height;
  out.support.width = passageWidth;
  out.support.slope = slope;
  out.support.slopeRad = slopeRad;
  out.obstacle.present = obstaclePresent;
  out.obstacle.rise = obstacleRise;
  out.obstacle.distance = obstacleDistance;
  out.obstacle.topSupported = topSupported;
  out.obstacle.topDepth = topDepth;
  out.obstacle.headroomAbove = headroomAbove;
  out.clearance.headroom = headroom;
  out.passage.width = passageWidth;
  out.wall.side = wallSide;
  out.wall.distance = wallDistance;
  out.drop.ahead = dropAhead;
  out.drop.distance = dropDistance;
  out.surface.id = surface.id;
  out.surface.label = surface.label;
  out.surface.physics = surface.physics;
  out.surface.regionId = surface.regionId;
  out.surface.source = surface.source;
  out.feature = feature;
  out.traction = traction;
  out.slip = slip;
  out.trip = trip;
  out.softness = impactSoftness(physics);
  out.decisions.length = 0;
  for (let i = 0; i < ACTION_ORDER.length; i++) {
    for (let j = 0; j < decisions.length; j++) {
      if (decisions[j].action === ACTION_ORDER[i]) {
        out.decisions.push(decisions[j]);
        break;
      }
    }
  }
  out.eligible.length = 0;
  out.rejected.length = 0;
  for (const decision of out.decisions) {
    if (decision.ok) out.eligible.push(decision.action);
    else out.rejected.push(decision);
  }
  return out;
}

/** True when every gate for an action passes. All traversal must be routed here. */
export function canTraverse(assessment: TraversalAssessment, action: TraversalActionId): boolean {
  return assessment.decisions.some((decision) => decision.action === action && decision.ok);
}

/** The rejection reason for an action, or null when it is available. */
export function traversalRejection(
  assessment: TraversalAssessment,
  action: TraversalActionId,
): TraversalDecision | null {
  return assessment.decisions.find((decision) => decision.action === action && !decision.ok) ?? null;
}

/**
 * Gate an environment's traversal request (mantle/climb/ladder/ledge) through
 * the shared eligibility rules. Returns the action to perform, or null.
 */
export function resolveTraversalAction(
  assessment: TraversalAssessment,
  request: { mantle?: boolean; climb?: boolean; ladder?: boolean; grab?: boolean } = {},
): TraversalActionId | null {
  const wants = { mantle: true, climb: true, ladder: true, grab: true, ...request };
  if (wants.ladder && canTraverse(assessment, "ladder")) return "ladder";
  if (wants.grab && canTraverse(assessment, "ledge-grab")) return "ledge-grab";
  if (wants.mantle && canTraverse(assessment, "low-mantle")) return "low-mantle";
  if (wants.mantle && canTraverse(assessment, "high-mantle")) return "high-mantle";
  if (wants.climb && canTraverse(assessment, "climb")) return "climb";
  return null;
}

/** Human-readable report for the debug overlay and verification output. */
export function describeAssessment(
  assessment: TraversalAssessment,
  standard = getTraversalStandard(),
): string[] {
  const lines = [
    `surface ${assessment.surface.id} (${assessment.surface.label}) — traction ${assessment.traction.toFixed(2)}, slip ${assessment.slip.toFixed(2)}, trip ${assessment.trip.toFixed(2)}`,
    `support ${assessment.support.supported ? "yes" : "no"} h=${assessment.support.height.toFixed(2)} passage ${Number.isFinite(assessment.passage.width) ? assessment.passage.width.toFixed(2) : "open"} m slope ${((assessment.support.slopeRad * 180) / Math.PI).toFixed(0)}°`,
    `obstacle ${assessment.obstacle.present ? `${assessment.obstacle.rise.toFixed(2)} m at ${assessment.obstacle.distance.toFixed(2)} m` : "none"} top ${assessment.obstacle.topSupported ? `ok depth ${assessment.obstacle.topDepth.toFixed(2)} m` : "unsupported"}`,
    `headroom ${Number.isFinite(assessment.clearance.headroom) ? `${assessment.clearance.headroom.toFixed(2)} m` : "untracked"} wall ${assessment.wall.side === 0 ? "none" : assessment.wall.side > 0 ? "right" : "left"} drop ${assessment.drop.ahead.toFixed(2)} m`,
    `eligible: ${assessment.eligible.join(", ") || "none"}`,
    `reach ${effectiveReach(INVESTIGATOR_BODY, {}).toFixed(2)} m, step ${standard.step.maxRise.toFixed(2)} m`,
  ];
  for (const decision of assessment.rejected) {
    if (decision.action === "walk") continue;
    lines.push(
      `✗ ${decision.action}${decision.code ? ` (${decision.code})` : ""}${decision.value !== undefined ? ` value ${decision.value.toFixed(2)}` : ""}${decision.limit !== undefined ? ` limit ${decision.limit.toFixed(2)}` : ""}`,
    );
  }
  return lines;
}

/** Physics lookup for callers that only need surface facts. */
export function surfacePhysicsAt(source: TraversalProbeSource, x: number, z: number, feetY: number): SurfacePhysics {
  return surfaceAt(source, x, z, feetY).physics;
}
