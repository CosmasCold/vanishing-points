"use client";

import * as THREE from "three";
import { getExpeditionSettings } from "../../lib/expedition/settings";
import { getCondition } from "../../lib/expedition/condition";
import { UNIFIED_LOCOMOTION, type LocomotionMode } from "./UnifiedLocomotion";
import {
  getTraversalStandard,
  ledgeGrabDecision,
  type TraversalStandard,
} from "../../lib/physics/traversalStandard";
import {
  createSurfaceSample,
  traversalSurfaces,
  type SurfaceSample,
} from "../../lib/physics/surfaceClassification";
import {
  assessTraversal,
  createTraversalAssessment,
  resolveTraversalAction,
  type TraversalAssessment,
  type TraversalProbeSource,
} from "../../lib/physics/traversalProbe";

/* =========================================================================
   ADVANCED PHYSICAL LOCOMOTION
   Sidling, balancing, edge instability, stumbling, falling and landing.
   One authoritative state machine layered on the shared walking controller.

   Everything here is pure math against collision callbacks supplied by the
   case: no scene traversal, no raycasters, no React state. Vertical and
   horizontal physics are integrated by fixed-size bounded substeps, so the
   behaviour is frame-rate independent.
   ========================================================================= */

export const ADVANCED_LOCOMOTION = {
  /** Lateral probe offsets used to measure the walkable width under the body. */
  WIDTH_PROBES: [0.18, 0.34, 0.52, 0.72] as readonly number[],
  /** Height difference treated as the same walkable level (stairs/thresholds). */
  STEP_TOLERANCE: 0.38,
  /** Longitudinal probe distance (meters) for the ground in front/behind. */
  NEAR_PROBE: 0.35,
  /** Predictive edge probe distance for a walker at rest. */
  EDGE_PROBE_DISTANCE: 0.35,
  /** Predictive edge probe distance at speed, clamped. */
  EDGE_PROBE_MAX: 0.80,
  /** Extra edge probe distance per m/s of approach speed. */
  EDGE_PROBE_PER_SPEED: 0.11,
  /** Predicted drop at or above this is a hazardous edge. */
  EDGE_HAZARD_DROP: 0.6,
  /** A drop larger than this while grounded starts a real fall. */
  FALL_DROP: 0.45,
  /** Support narrower than this (total walkable span) counts as balancing. */
  NARROW_SUPPORT_WIDTH: 0.62,
  /** Wall probe distances used for sidling (body center to wall face). */
  WALL_PROBES: [0.38, 0.48, 0.58] as readonly number[],
  /** Body offset kept from the wall while sidling. */
  SIDLE_OFFSET: 0.30,
  SIDLE_SPEED: 0.65,
  SIDLE_EXIT_SPACE: 0.95,

  BALANCE_SPEED: 0.75,
  BALANCE_CROUCH_SPEED: 0.4,
  BALANCE_MAX_ROLL_RAD: THREE.MathUtils.degToRad(1.5),
  BALANCE_STEP_SCALE: 0.55,

  STUMBLE_MIN_DURATION: 0.35,
  STUMBLE_MAX_DURATION: 0.65,
  STUMBLE_COOLDOWN: 0.9,
  STUMBLE_MAX_TILT_RAD: THREE.MathUtils.degToRad(2.5),
  STUMBLE_MAX_CORRECTION: 0.25,
  STUMBLE_BRAKE: 0.2,

  GRAVITY: 9.81,
  JUMP_VELOCITY: 4.2,
  JUMP_COOLDOWN: 0.25,
  AIR_CONTROL_SCALE: 0,
  MAX_SUBSTEP: 1 / 120,
  /** Below this the player has escaped the world and is restored to safe ground. */
  /** Fallen far below the last safe support: recover rather than fall forever. */
  FALL_ESCAPE_DEPTH: 25,

  LANDING_ORDINARY_SPEED: 1.2,
  LANDING_HEAVY_SPEED: 4.0,
  LANDING_SEVERE_SPEED: 7.5,
  LANDING_DIP_ORDINARY: 0.03,
  LANDING_DIP_HEAVY: 0.045,
  LANDING_DIP_SEVERE: 0.06,
  LANDING_SLOW_ORDINARY: 0.55,
  LANDING_SLOW_HEAVY: 0.3,
  LANDING_SLOW_SEVERE: 0.0,
  LANDING_TIME_ORDINARY: 0.35,
  LANDING_TIME_HEAVY: 0.6,
  LANDING_TIME_SEVERE: 1.2,
} as const;

export type AdvancedLocomotionState =
  | "idle"
  | "walk"
  | "run"
  | "crouch"
  | "crawl"
  | "sidle"
  | "squeeze"
  | "balance"
  | "edge_unstable"
  | "stumble"
  | "jump"
  | "falling"
  | "landing"
  | "ledge_hang";

export type LandingSeverity = "none" | "step" | "ordinary" | "heavy" | "severe";

/**
 * Effective body posture — the single shared resolution every environment
 * uses for eye height, speed mode and clearance. Limits come from
 * `traversalStandard` (clearance + margin); never per-case numbers.
 * - crawling requested and the space admits a crawling body → crawl
 * - a ceiling below crouch clearance (but at/above crawl clearance)
 *   forces a crawl even without the request
 * - crouch requested, or headroom below standing clearance → crouch
 * - otherwise standing. Headroom unknown (Infinity) → requested posture.
 */
export type BodyPosture = "stand" | "crouch" | "crawl";

export function resolvePosture(
  input: { crouched?: boolean; crawling?: boolean; headroom?: number },
  standard: TraversalStandard = getTraversalStandard(),
): BodyPosture {
  const { clearance } = standard;
  const margin = clearance.margin;
  const headroom = input.headroom ?? Infinity;
  if (input.crawling && headroom >= clearance.crawl + margin) return "crawl";
  if (headroom < clearance.crouch + margin && headroom >= clearance.crawl + margin) return "crawl";
  if (input.crouched || headroom < clearance.standing + margin) return "crouch";
  return "stand";
}

/** Ground sample at one XZ point. `solid` means geometry exists and is standable. */
export interface SupportSample {
  height: number;
  solid: boolean;
}

/**
 * Collision callbacks owned by the case's existing collision system. The
 * optional entries are the shared traversal probe contract (surface physics,
 * headroom, handholds and authored features); environments supply what their
 * geometry can answer and the shared standards do the rest.
 */
export interface LocomotionProbe extends TraversalProbeSource {
  /** Highest standable surface under (x,z). */
  sample: (x: number, z: number) => SupportSample;
  /** True when a body with the player's radius would collide at (x,z). Walls. */
  blocked?: (x: number, z: number, feetY?: number) => boolean;
}

/** Physical surface sampler for the shared traversal layer. */
export type SurfaceSampler = (x: number, z: number, feetY: number) => SurfaceSample;

export interface SupportGeometry {
  centerHeight: number;
  centerSupported: boolean;
  /** Total continuous walkable span across the player's lateral axis. */
  width: number;
  leftExtent: number;
  rightExtent: number;
  leftSupported: boolean;
  rightSupported: boolean;
  /** Predicted drop along the current movement direction at probe distance. */
  dropAhead: number;
  dropBehind: number;
  /** Distance from the body center to the first hazardous edge in the move direction. */
  edgeDistance: number;
  /** Rough support slope (rise/run) across the probes. */
  slope: number;
  /** False when a gap larger than a stair step interrupts the support ring. */
  continuous: boolean;
}

const EMPTY_SUPPORT: SupportGeometry = {
  centerHeight: 0,
  centerSupported: false,
  width: 0,
  leftExtent: 0,
  rightExtent: 0,
  leftSupported: false,
  rightSupported: false,
  dropAhead: 0,
  dropBehind: 0,
  edgeDistance: Infinity,
  slope: 0,
  continuous: false,
};

/** Bounded ring/width sampling of the ground under and around the body. */
export function probeGroundSupport(
  probe: LocomotionProbe,
  x: number,
  z: number,
  yaw: number,
  dirX: number,
  dirZ: number,
  referenceHeight: number,
): SupportGeometry {
  const A = ADVANCED_LOCOMOTION;
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  const center = probe.sample(x, z);
  const continuousAt = (s: SupportSample) =>
    s.solid && Math.abs(s.height - referenceHeight) <= A.STEP_TOLERANCE;

  const centerSupported = continuousAt(center);
  let leftExtent = 0;
  let rightExtent = 0;
  let leftSupported = false;
  let rightSupported = false;
  let slope = 0;
  let continuous = true;

  for (let i = 0; i < A.WIDTH_PROBES.length; i++) {
    const off = A.WIDTH_PROBES[i];
    const lx = x - rightX * off;
    const lz = z - rightZ * off;
    const rx = x + rightX * off;
    const rz = z + rightZ * off;
    const wallL = probe.blocked?.(lx, lz) ?? false;
    const wallR = probe.blocked?.(rx, rz) ?? false;
    const l = probe.sample(lx, lz);
    const r = probe.sample(rx, rz);
    if (wallL || continuousAt(l)) {
      leftExtent = off;
      leftSupported = true;
    } else {
      continuous = false;
    }
    if (wallR || continuousAt(r)) {
      rightExtent = off;
      rightSupported = true;
    } else {
      continuous = false;
    }
    if (continuousAt(l)) slope = Math.max(slope, Math.abs(l.height - center.height) / off);
    if (continuousAt(r)) slope = Math.max(slope, Math.abs(r.height - center.height) / off);
  }

  const dirLen = Math.hypot(dirX, dirZ);
  const ux = dirLen > 0.0001 ? dirX / dirLen : 0;
  const uz = dirLen > 0.0001 ? dirZ / dirLen : 1;

  // Longitudinal continuity: an ordinary stair step is not a gap.
  const f = probe.sample(x + ux * A.NEAR_PROBE, z + uz * A.NEAR_PROBE);
  const b = probe.sample(x - ux * A.NEAR_PROBE, z - uz * A.NEAR_PROBE);
  const fOk = f.solid && Math.abs(f.height - center.height) <= A.STEP_TOLERANCE;
  const bOk = b.solid && Math.abs(b.height - center.height) <= A.STEP_TOLERANCE;
  if (!fOk && !bOk) continuous = false;
  if (fOk) slope = Math.max(slope, Math.abs(f.height - center.height) / A.NEAR_PROBE);
  if (bOk) slope = Math.max(slope, Math.abs(b.height - center.height) / A.NEAR_PROBE);

  const dropAhead = fOk ? 0 : f.solid ? Math.max(0, center.height - f.height) : A.EDGE_HAZARD_DROP;
  const dropBehind = bOk ? 0 : b.solid ? Math.max(0, center.height - b.height) : A.EDGE_HAZARD_DROP;

  // Predictive edge distance in the direction of travel (coarse, bounded).
  // A wall ahead is not an edge: blocked probes are skipped.
  let edgeDistance = Infinity;
  const maxD = A.EDGE_PROBE_MAX;
  for (let d = A.EDGE_PROBE_DISTANCE; d <= maxD + 0.0001; d += 0.15) {
    const px = x + ux * d;
    const pz = z + uz * d;
    if (probe.blocked?.(px, pz)) continue;
    const s = probe.sample(px, pz);
    const supported = s.solid && Math.abs(s.height - center.height) <= A.STEP_TOLERANCE;
    const drop = supported ? 0 : s.solid ? center.height - s.height : Infinity;
    if (!supported && drop >= A.EDGE_HAZARD_DROP) {
      edgeDistance = d;
      break;
    }
  }

  return {
    centerHeight: center.height,
    centerSupported,
    width: centerSupported
      ? Math.max(0.2, leftExtent + rightExtent)
      : Math.max(leftExtent, rightExtent),
    leftExtent,
    rightExtent,
    leftSupported,
    rightSupported,
    dropAhead,
    dropBehind,
    edgeDistance,
    slope,
    continuous,
  };
}

export interface AdvancedUpdateInput {
  dt: number;
  x: number;
  z: number;
  feetY: number;
  yaw: number;
  /** Desired world-space horizontal velocity from the shared directional resolver. */
  desiredVelocity: THREE.Vector2;
  /** Current world-space horizontal velocity. */
  velocity: THREE.Vector2;
  /** Raw local movement intent, for stability and edge anticipation. */
  localForward: number;
  localStrafe: number;
  crouched: boolean;
  sprinting: boolean;
  /** Low-clearance crawl posture request; resolved against headroom per frame. */
  crawling?: boolean;
  /** Explicit sidle request (key held). Sidling also auto-engages laterally in a narrow two-wall passage. */
  sidleRequested: boolean;
  /** Contextual traversal request (ledge grab / mantle). */
  traversalRequested?: boolean;
  /** Jump launch request. Honored only when grounded. */
  jumpRequested?: boolean;
  probe: LocomotionProbe;
  /**
   * Physical surface at a point. Supplied by the environment from collider,
   * mesh or terrain-region metadata; absent means the shared authored regions
   * (and finally the neutral default) classify the footing.
   */
  surface?: SurfaceSampler;
  /** 0..1 surface wetness from weather, water or soaked clothing. */
  wetness?: number;
  /** Condition overrides; by default the shared condition system is read. */
  impairment?: number;
  stamina?: number;
  exhausted?: boolean;
  /** 0 disables every additive camera offset; physical behaviour is untouched. */
  motionStrength: number;
  /** Optional hard floor (world boundary guard). */
  escapeFloor?: number;
}

export interface AdvancedUpdateResult {
  state: AdvancedLocomotionState;
  /** Effective body posture this frame (shared `resolvePosture` verdict). */
  posture: BodyPosture;
  grounded: boolean;
  feetY: number;
  verticalVelocity: number;
  /** Horizontal steering authority for this frame (15% while airborne). */
  controlScale: number;
  /** Adjusted desired velocity after state constraints (still goes through the collision/acceleration path). */
  targetVelocity: THREE.Vector2;
  /** Collision-routed corrective displacement for this frame (m). */
  correction: THREE.Vector2;
  /** Additive visual offsets. Already scaled by motionStrength. */
  offsets: { y: number; roll: number; pitch: number; lateral: number; yaw: number };
  /** Multiplier for gait step length; 1 = normal. */
  stepLengthScale: number;
  verticalBobScale: number;
  /** False while airborne, stumbling or landing: no gait, no footsteps. */
  gaitActive: boolean;
  /** Where the player should be restored if the fall escapes the world. */
  recovery: { x: number; z: number; feetY: number } | null;
  /** One-shot collision-safe reposition (ledge grab / mantle). */
  grab: { x: number; y: number; z: number } | null;
  /** Elevation the current/last fall started from. */
  fallStartY: number;
  /** Seconds spent in the current/last fall. */
  fallDuration: number;
  support: SupportGeometry;
  stability: number;
  behindWallSide: -1 | 0 | 1;
  events: {
    stumble: boolean;
    landing: LandingSeverity;
    impactSpeed: number;
    fallStarted: boolean;
    /** The stumble was caused by loss of traction rather than a footing change. */
    slip: boolean;
    /** The stumble was caused by loose debris or an uneven surface. */
    trip: boolean;
    /** 0..1 softness of the landing surface, for the shared impact classifier. */
    softness: number;
  };
  /** Traction actually available this frame (surface class x wetness). */
  traction: number;
  /** Slip and trip exposure 0..1 computed from the physical surface. */
  slip: number;
  trip: number;
  /** Physical surface class under the investigator, for audio and diagnostics. */
  surfaceId: string;
}

const _desired = new THREE.Vector2();
const _right = new THREE.Vector2();
const _correction = new THREE.Vector2();

export class AdvancedLocomotionController {
  public state: AdvancedLocomotionState = "idle";
  public stability = 1;
  public feetY = 0;
  public verticalVelocity = 0;
  public grounded = true;
  public fallStartY = 0;
  public fallDuration = 0;
  public fallDistance = 0;
  public impactSpeed = 0;
  public lastSeverity: LandingSeverity = "none";
  public lastSupport: SupportGeometry = EMPTY_SUPPORT;

  private stumbleTime = 0;
  private stumbleDuration = 0;
  private stumbleSign = 1;
  private stumbleCorrectionLeft = 0;
  private stumbleCooldown = 0;
  private jumpPressed = false;
  private canJump = true;
  private jumpCooldown = 0;
  /** Accumulated instability from sustained hazard exposure (0..1.4). */
  private footingDebt = 0;
  private landingTime = 0;
  private landingDuration = 0;
  private landingDip = 0;
  private landingSpeedScale = 1;
  private lastGrounded = { x: 0, z: 0, feetY: 0 };
  private prevVelocity = new THREE.Vector2();
  private prevWidth = 0;
  private prevHeight = 0;
  private side: -1 | 0 | 1 = 0;
  /** True when the current sidle engaged itself (narrow passage), not by key. */
  private autoSidle = false;
  private wallNormal = new THREE.Vector2();
  private smooth = { y: 0, roll: 0, pitch: 0, lateral: 0, yaw: 0 };
  private targetVelocity = new THREE.Vector2();
  private result: AdvancedUpdateResult = {
    state: "idle",
    posture: "stand",
    grounded: true,
    feetY: 0,
    verticalVelocity: 0,
    controlScale: 1,
    targetVelocity: this.targetVelocity,
    correction: new THREE.Vector2(),
    offsets: { y: 0, roll: 0, pitch: 0, lateral: 0, yaw: 0 },
    stepLengthScale: 1,
    verticalBobScale: 1,
    gaitActive: true,
    recovery: null,
    grab: null,
    fallStartY: 0,
    fallDuration: 0,
    support: EMPTY_SUPPORT,
    stability: 1,
    behindWallSide: 0,
    events: {
      stumble: false,
      landing: "none",
      impactSpeed: 0,
      fallStarted: false,
      slip: false,
      trip: false,
      softness: 0,
    },
    traction: 1,
    slip: 0,
    trip: 0,
    surfaceId: "default",
  };

  /* ---- shared physical traversal state (lib/physics) -------------------- */
  /** Reused surface sample: no per-frame allocation. */
  private surfaceSample: SurfaceSample = createSurfaceSample();
  /** Reused assessment; refreshed at most ten times per second. */
  private assessment: TraversalAssessment = createTraversalAssessment();
  private assessTimer = 0;
  private traction = 1;
  private slip = 0;
  private trip = 0;
  private softness = 0;

  /** Latest shared assessment (surfaces, measurements, eligible actions). */
  public get traversalAssessment(): TraversalAssessment {
    return this.assessment;
  }

  public get standard(): TraversalStandard {
    return getTraversalStandard();
  }

  /**
   * Refresh surface classification and the bounded traversal assessment.
   *
   * Cadence: 10 Hz when the environment describes physical surfaces or features,
   * 20 Hz while a traversal action is held, and none at all for plain worlds that
   * describe nothing — those keep exactly their previous cost.
   */
  private refreshTraversal(input: AdvancedUpdateInput, dt: number) {
    this.assessTimer -= dt;
    const probe = input.probe as TraversalProbeSource;
    const described = Boolean(
      input.surface ||
        probe.surface ||
        probe.headroom ||
        probe.feature ||
        probe.handhold ||
        traversalSurfaces.size > 0,
    );
    if (!described && !input.traversalRequested) return;
    if (this.assessTimer > 0) return;
    this.assessTimer = input.traversalRequested ? 0.05 : 0.1;

    if (input.surface) {
      const sample = input.surface(input.x, input.z, this.feetY);
      if (sample) {
        this.surfaceSample.id = sample.id;
        this.surfaceSample.label = sample.label;
        this.surfaceSample.physics = sample.physics;
        this.surfaceSample.regionId = sample.regionId;
        this.surfaceSample.source = sample.source;
      }
    }
    const condition = getCondition();
    assessTraversal(
      {
        x: input.x,
        z: input.z,
        feetY: this.feetY,
        yaw: input.yaw,
        dirX: input.velocity.x,
        dirZ: input.velocity.y,
        speed: input.velocity.length(),
        crouched: input.crouched,
        sprinting: input.sprinting,
        wetness: input.wetness ?? 0,
        impairment: input.impairment ?? condition.impairment,
        stamina: input.stamina ?? condition.stamina,
        exhausted: input.exhausted ?? condition.exhausted,
        airborne: !this.grounded,
        fallSpeed: this.verticalVelocity,
        fallDistance: this.fallDistance,
        surfaceSample: input.surface ? this.surfaceSample : undefined,
      },
      probe,
      this.assessment,
    );
    this.traction = this.assessment.traction;
    this.slip = this.assessment.slip;
    this.trip = this.assessment.trip;
    this.softness = this.assessment.softness;
  }

  public reset(x = 0, z = 0, feetY = 0, yaw = 0) {
    this.state = "idle";
    this.stability = 1;
    this.feetY = feetY;
    this.verticalVelocity = 0;
    this.grounded = true;
    this.fallStartY = feetY;
    this.fallDuration = 0;
    this.fallDistance = 0;
    this.impactSpeed = 0;
    this.lastSeverity = "none";
    this.stumbleTime = 0;
    this.stumbleDuration = 0;
    this.stumbleCooldown = 0;
    this.stumbleCorrectionLeft = 0;
    this.landingTime = 0;
    this.landingDuration = 0;
    this.landingDip = 0;
    this.landingSpeedScale = 1;
    this.jumpCooldown = 0;
    this.lastGrounded = { x, z, feetY };
    this.prevVelocity.set(0, 0);
    this.prevWidth = 0;
    this.prevHeight = feetY;
    this.side = 0;
    this.ledge.active = false;
    this.intentChange = 0;
    this.lastIntentX = 0;
    this.lastIntentZ = -1;
    this.smooth.y = this.smooth.roll = this.smooth.pitch = 0;
    this.smooth.lateral = this.smooth.yaw = 0;
    this.targetVelocity.set(0, 0);
    this.assessTimer = 0;
    this.footingDebt = 0;
    this.traction = 1;
    this.slip = 0;
    this.trip = 0;
    this.softness = 0;
    void yaw;
  }

  /** Support-quality decay/gain, deterministic and continuous. */
  private updateStability(
    dt: number,
    speed: number,
    lateralSpeed: number,
    width: number,
    slope: number,
    dirChange: number,
  ) {
    const A = ADVANCED_LOCOMOTION;
    const narrow = 1 - THREE.MathUtils.clamp(width / A.NARROW_SUPPORT_WIDTH, 0, 1);
    const lateral = THREE.MathUtils.clamp(lateralSpeed / A.BALANCE_SPEED, 0, 1.5);
    const fast = THREE.MathUtils.clamp((speed - A.BALANCE_SPEED) / A.BALANCE_SPEED, 0, 1.5);
    const decay =
      0.55 * lateral + 0.4 * dirChange + 0.3 * fast + 0.5 * slope + 0.6 * narrow;
    const recovery =
      0.55 * (1 - THREE.MathUtils.clamp(speed / A.BALANCE_SPEED, 0, 1)) * (1 - Math.min(1, lateral));
    this.stability = THREE.MathUtils.clamp(this.stability + (recovery - decay / getExpeditionSettings().balanceForgiveness) * dt, 0, 1);
  }

  private desiredDirX = 0;
  private desiredDirZ = 1;
  /** Decaying momentum of abrupt intent reversals (0..1). */
  private intentChange = 0;
  private lastIntentX = 0;
  private lastIntentZ = -1;
  private edgeSign = 1;
  private ledge = {
    active: false,
    x: 0,
    z: 0,
    y: 0,
    /** Wall normal pointing away from the wall toward the player. */
    nx: 0,
    nz: 0,
  };

  /** Start a stumble for `severity` in 0..1 (1 = worst). */
  private beginStumble(severity: number) {
    const A = ADVANCED_LOCOMOTION;
    if (this.stumbleCooldown > 0 || this.stumbleTime > 0 || !this.grounded) return false;
    const s = THREE.MathUtils.clamp(severity, 0, 1);
    this.stumbleDuration = THREE.MathUtils.lerp(A.STUMBLE_MIN_DURATION, A.STUMBLE_MAX_DURATION, s);
    this.stumbleTime = this.stumbleDuration;
    this.stumbleCorrectionLeft = A.STUMBLE_MAX_CORRECTION * THREE.MathUtils.lerp(0.4, 1, s);
    // Corrective step goes toward the side with more verified support.
    this.stumbleSign = this.lastSupport.rightExtent >= this.lastSupport.leftExtent ? 1 : -1;
    return true;
  }

  private land(impactSpeed: number, groundHeight: number, x: number, z: number) {
    const A = ADVANCED_LOCOMOTION;
    this.feetY = groundHeight;
    this.verticalVelocity = 0;
    this.grounded = true;
    this.impactSpeed = impactSpeed;
    const severity: LandingSeverity =
      impactSpeed >= A.LANDING_SEVERE_SPEED
        ? "severe"
        : impactSpeed >= A.LANDING_HEAVY_SPEED
          ? "heavy"
          : impactSpeed >= A.LANDING_ORDINARY_SPEED
            ? "ordinary"
            : "step";
    this.lastSeverity = severity;
    if (severity !== "step") {
      const heavy = severity === "heavy";
      const severe = severity === "severe";
      this.landingDuration = severe
        ? A.LANDING_TIME_SEVERE
        : heavy
          ? A.LANDING_TIME_HEAVY
          : A.LANDING_TIME_ORDINARY;
      this.landingTime = this.landingDuration;
      this.landingDip = severe
        ? A.LANDING_DIP_SEVERE
        : heavy
          ? A.LANDING_DIP_HEAVY
          : A.LANDING_DIP_ORDINARY;
      this.landingSpeedScale = severe
        ? A.LANDING_SLOW_SEVERE
        : heavy
          ? A.LANDING_SLOW_HEAVY
          : A.LANDING_SLOW_ORDINARY;
      this.state = "landing";
      this.stumbleCorrectionLeft = 0;
    }
    // No immediate re-jump after touchdown (prevents bunny-hopping).
    this.jumpCooldown = A.JUMP_COOLDOWN;
    this.lastGrounded = { x, z, feetY: this.feetY };
  }

  private startFall() {
    this.grounded = false;
    this.verticalVelocity = 0;
    this.fallStartY = this.feetY;
    this.fallDuration = 0;
    this.fallDistance = 0;
    this.state = "falling";
  }

  private findWall(probe: LocomotionProbe, x: number, z: number, yaw: number, feetY: number) {
    const A = ADVANCED_LOCOMOTION;
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const blocked = probe.blocked;
    if (!blocked) return 0 as -1 | 0 | 1;
    for (const side of [1, -1] as const) {
      let hit = true;
      for (const d of A.WALL_PROBES) {
        if (!blocked(x + rightX * side * d, z + rightZ * side * d)) {
          hit = false;
          break;
        }
      }
      if (!hit) continue;
      // Continuity along the wall tangent, so a single post is not a sidle wall.
      const tangentX = -rightZ;
      const tangentZ = rightX;
      let along = 0;
      for (const t of [-0.6, -0.25, 0.25, 0.6]) {
        const px = x + rightX * side * A.WALL_PROBES[0] + tangentX * t;
        const pz = z + rightZ * side * A.WALL_PROBES[0] + tangentZ * t;
        if (blocked(px, pz)) along++;
      }
      if (along >= 3) {
        this.wallNormal.set(-rightX * side, -rightZ * side);
        void feetY;
        return side;
      }
    }
    return 0;
  }

  /**
   * Find a genuinely reachable ledge in the direction of the camera: a wall in
   * front at chest height with walkable ground on top, inside arm's reach and
   * not through geometry.
   */
  private findLedge(
    probe: LocomotionProbe,
    x: number,
    z: number,
    dirX: number,
    dirZ: number,
    feetY: number,
  ): { x: number; z: number; y: number; nx: number; nz: number } | null {
    const len = Math.hypot(dirX, dirZ);
    if (len < 0.001) return null;
    const ux = dirX / len;
    const uz = dirZ / len;
    const physics = this.assessment.surface.physics;
    // A crumbling, icy or sandy edge gives no reliable grip, whatever the ledge
    // geometry says. Traction stands in for edge grip on hard materials.
    const edgeGrip = Math.max(physics.handhold, this.traction * 0.5);
    for (const reach of [0.55, 0.75, 0.95]) {
      const wx = x + ux * reach;
      const wz = z + uz * reach;
      if (!probe.blocked?.(wx, wz)) continue;
      // The walkable top must exist just beyond the wall face.
      for (const beyond of [0.35, 0.6]) {
        const tx = x + ux * (reach + beyond);
        const tz = z + uz * (reach + beyond);
        const top = probe.sample(tx, tz);
        if (!top.solid) continue;
        if (probe.blocked?.(tx, tz)) continue;
        // Shared eligibility: the grab must fit the standard's reach window,
        // the fall state and the physical grip of the edge.
        const verdict = ledgeGrabDecision(
          {
            rise: top.height - feetY,
            depth: beyond,
            fallSpeed: Math.abs(this.verticalVelocity),
            fallDistance: this.fallDistance,
            handhold: edgeGrip,
          },
          { impairment: getCondition().impairment },
        );
        if (!verdict.ok) continue;
        return { x: x + ux * (reach - 0.2), z: z + uz * (reach - 0.2), y: top.height, nx: -ux, nz: -uz };
      }
    }
    return null;
  }

  private updateLedge(input: AdvancedUpdateInput, dt: number): AdvancedUpdateResult {
    const r = this.result;
    const l = this.ledge;
    this.state = "ledge_hang";
    this.grounded = false;
    this.verticalVelocity = 0;
    // Hands settle on the ledge; the body hangs below it.
    this.feetY = THREE.MathUtils.lerp(this.feetY, l.y - 1.5, 1 - Math.exp(-9 * dt));

    // Limited lateral movement along the ledge while support permits.
    const tangentX = -l.nz;
    const tangentZ = l.nx;
    const lateral = THREE.MathUtils.clamp(input.localStrafe, -1, 1);
    if (Math.abs(lateral) > 0.05) {
      const step = lateral * 0.4 * dt;
      const nx = this.ledge.x + tangentX * step;
      const nz = this.ledge.z + tangentZ * step;
      const support = input.probe.sample(nx, nz);
      if (support.solid && Math.abs(support.height - l.y) <= 0.35) {
        this.ledge.x = nx;
        this.ledge.z = nz;
      }
    }

    // Mantle: only onto verified walkable, unblocked ground at the ledge level.
    if (input.traversalRequested) {
      const landingX = l.x - l.nx * 0.55;
      const landingZ = l.z - l.nz * 0.55;
      const ground = input.probe.sample(landingX, landingZ);
      const clear = !input.probe.blocked?.(landingX, landingZ);
      if (ground.solid && clear && Math.abs(ground.height - l.y) <= 0.3) {
        this.ledge.active = false;
        this.feetY = ground.height;
        this.grounded = true;
        this.state = "idle";
        this.lastGrounded = { x: landingX, z: landingZ, feetY: ground.height };
        r.state = "idle";
        r.grounded = true;
        r.feetY = ground.height;
        r.verticalVelocity = 0;
        r.grab = { x: landingX, y: ground.height, z: landingZ };
        r.gaitActive = false;
        r.stepLengthScale = 1;
        r.verticalBobScale = 1;
        r.controlScale = 1;
        r.support = this.lastSupport;
        r.offsets = this.applyOffsets(0, 0, 0, 0, input.motionStrength, dt, false);
        return r;
      }
    }

    // Deliberate release: stepping back or crouching lets go.
    if (input.localForward < -0.25 || input.crouched) {
      this.ledge.active = false;
      this.startFall();
      this.fallDistance = 0;
    }

    r.state = "ledge_hang";
    r.grounded = false;
    r.feetY = this.feetY;
    r.verticalVelocity = 0;
    r.gaitActive = false;
    r.stepLengthScale = 0;
    r.verticalBobScale = 0;
    r.controlScale = 0;
    r.grab = { x: l.x, y: this.feetY, z: l.z };
    r.support = this.lastSupport;
    r.offsets = this.applyOffsets(0, 0, 0.02, 0, input.motionStrength, dt, true, 0.02);
    this.prevVelocity.copy(input.velocity);
    return r;
  }

  public get isHanging() {
    return this.ledge.active;
  }

  public update(input: AdvancedUpdateInput): AdvancedUpdateResult {
    const A = ADVANCED_LOCOMOTION;
    const dt = THREE.MathUtils.clamp(input.dt, 0.0001, 0.05);
    const r = this.result;
    r.events.stumble = false;
    r.events.landing = "none";
    r.events.impactSpeed = 0;
    r.events.fallStarted = false;
    r.recovery = null;
    r.grab = null;
    r.correction.set(0, 0);
    if (this.jumpCooldown > 0) this.jumpCooldown = Math.max(0, this.jumpCooldown - dt);
    r.events.slip = false;
    r.events.trip = false;
    r.events.softness = 0;
    this.targetVelocity.copy(input.desiredVelocity);
    // The caller integrates the authoritative feet elevation (ground following,
    // stair snapping, gravity); the controller only decides about it. Keeping
    // this in sync also stops a one-frame stair step-down from reading as a
    // bottomless gap.
    this.feetY = input.feetY;
    // Shared physical surfaces and the bounded traversal assessment for this
    // frame (surface metadata, headroom, passage, ledge, climb eligibility).
    this.refreshTraversal(input, dt);
    // Effective posture from the shared standard: requested crouch/crawl
    // resolved against measured headroom. Computed before every early
    // return so airborne/ledge frames still carry the true posture. Live
    // headroom is probed only while a low posture is requested (the cases
    // that already paid for that probe); otherwise the 10 Hz assessment's
    // headroom decides forced postures under low ceilings.
    const wantLowPosture = Boolean(input.crawling || input.crouched);
    const headroom =
      wantLowPosture && typeof input.probe.headroom === "function"
        ? input.probe.headroom(input.x, input.z, this.feetY)
        : wantLowPosture
          ? Infinity
          : this.assessment.clearance.headroom;
    const posture = resolvePosture({
      crouched: input.crouched,
      crawling: input.crawling,
      headroom,
    });
    r.posture = posture;
    r.traction = this.traction;
    r.slip = this.slip;
    r.trip = this.trip;
    r.surfaceId = this.assessment.surface.id;

    const speed = input.velocity.length();
    const dirX = speed > 0.0001 ? input.velocity.x / speed : -Math.sin(input.yaw);
    const dirZ = speed > 0.0001 ? input.velocity.y / speed : -Math.cos(input.yaw);
    this.desiredDirX = dirX;
    this.desiredDirZ = dirZ;
    const prevSpeed = this.prevVelocity.length();
    const dirDot =
      prevSpeed > 0.12 && speed > 0.12
        ? (this.prevVelocity.x * input.velocity.x + this.prevVelocity.y * input.velocity.y) /
          (prevSpeed * speed)
        : 1;
    const dirChange = THREE.MathUtils.clamp(1 - dirDot, 0, 2) * 0.5;
    // Abrupt intent reversals are measured on the request, not the momentum:
    // a real direction change takes time to reverse, so the velocity dot stays
    // near 1 even when the player yanks the stick the other way.
    const intentSpeed = Math.hypot(input.desiredVelocity.x, input.desiredVelocity.y);
    if (intentSpeed > 0.2) {
      const ix = input.desiredVelocity.x / intentSpeed;
      const iz = input.desiredVelocity.y / intentSpeed;
      const dot = this.lastIntentX * ix + this.lastIntentZ * iz;
      const change = THREE.MathUtils.clamp(1 - dot, 0, 2) * 0.5;
      this.intentChange = Math.max(change, this.intentChange * Math.exp(-1.4 * dt));
      this.lastIntentX = ix;
      this.lastIntentZ = iz;
    } else {
      this.intentChange *= Math.exp(-1.4 * dt);
    }
    const balanceDirChange = Math.max(dirChange, this.intentChange);
    const rightVel = input.velocity.x * Math.cos(input.yaw) - input.velocity.y * Math.sin(input.yaw);
    r.controlScale = 1;
    r.gaitActive = true;
    r.stepLengthScale = 1;
    r.verticalBobScale = 1;

    // ---- Ledge hang (contextual recovery) ----------------------------------
    if (this.ledge.active) return this.updateLedge(input, dt);
    const S = getTraversalStandard();

    // ---- Jump launch (grounded only) -------------------------------------
    const jumpHeld = !!input.jumpRequested;
    if (!jumpHeld) this.canJump = true;
    if (
      jumpHeld &&
      this.canJump &&
      this.jumpCooldown <= 0 &&
      this.grounded &&
      posture !== "crawl" &&
      this.state !== "squeeze" &&
      this.state !== "stumble" &&
      this.state !== "landing" &&
      this.state !== "ledge_hang"
    ) {
      const overheadBlocked =
        typeof input.probe.blocked === "function" &&
        input.probe.blocked(input.x, input.z, this.feetY + 0.2);
      if (!overheadBlocked) {
        this.verticalVelocity = A.JUMP_VELOCITY;
        this.grounded = false;
        this.fallStartY = this.feetY;
        this.fallDistance = 0;
        this.state = "jump";
        this.canJump = false;
      }
    }

    // ---- Vertical state (FALLING has priority) -----------------------------
    if (!this.grounded) {
      // A ledge can only be caught by a falling body, never by a plummet.
      if (
        input.traversalRequested &&
        this.verticalVelocity > -S.ledge.maxGrabFallSpeed &&
        this.verticalVelocity < 0.5 &&
        this.fallDistance < S.ledge.maxGrabFallDistance
      ) {
        const ledge = this.findLedge(input.probe, input.x, input.z, dirX, dirZ, this.feetY);
        if (ledge) {
          this.ledge.active = true;
          this.ledge.x = ledge.x;
          this.ledge.z = ledge.z;
          this.ledge.y = ledge.y;
          this.ledge.nx = ledge.nx;
          this.ledge.nz = ledge.nz;
          this.verticalVelocity = 0;
          this.fallDistance = 0;
          this.state = "ledge_hang";
          const hang = this.result;
          hang.state = "ledge_hang";
          hang.grounded = false;
          hang.feetY = ledge.y - 1.5;
          hang.verticalVelocity = 0;
          hang.gaitActive = false;
          hang.stepLengthScale = 0;
          hang.verticalBobScale = 0;
          hang.controlScale = 0;
          hang.grab = { x: ledge.x, y: hang.feetY, z: ledge.z };
          hang.support = this.lastSupport;
          hang.offsets = this.applyOffsets(0, 0, 0.02, 0, input.motionStrength, dt, true, 0.02);
          this.prevVelocity.copy(input.velocity);
          return hang;
        }
      }
      const steps = Math.max(1, Math.ceil(dt / A.MAX_SUBSTEP));
      const h = dt / steps;
      const ground = input.probe.sample(input.x, input.z);
      const groundOk = ground.solid;
      let landed = false;
      for (let i = 0; i < steps; i++) {
        this.verticalVelocity -= A.GRAVITY * h;
        const nextY = this.feetY + this.verticalVelocity * h;
        if (groundOk && nextY <= ground.height + 0.02 && ground.height <= this.feetY + 0.05) {
          const impact = Math.abs(this.verticalVelocity);
          this.land(impact, ground.height, input.x, input.z);
          landed = true;
          r.events.landing = this.lastSeverity;
          r.events.impactSpeed = impact;
          // Softness of the surface that was hit, for the shared impact
          // classifier (peat cushions, stone does not).
          r.events.softness = this.softness;
          break;
        }
        this.feetY = nextY;
        this.fallDistance = Math.max(this.fallDistance, this.fallStartY - this.feetY);
      }
      this.fallDuration += dt;
      if (!landed) {
        this.state = this.verticalVelocity > 0.05 ? "jump" : "falling";
        r.state = this.state;
        r.grounded = false;
        r.feetY = this.feetY;
        r.verticalVelocity = this.verticalVelocity;
        r.gaitActive = false;
        r.stepLengthScale = 0;
        r.verticalBobScale = 0;
        // Reduced steering: preserve horizontal momentum, 15% authority.
        r.controlScale = A.AIR_CONTROL_SCALE;
        r.support = this.lastSupport;
        r.stability = this.stability;
        r.behindWallSide = 0;
        r.fallStartY = this.fallStartY;
        r.fallDuration = this.fallDuration;
        r.offsets = this.applyOffsets(0, 0, 0, 0, input.motionStrength, dt, true);
        const escapeFloor = input.escapeFloor ?? -Infinity;
        if (this.feetY < escapeFloor || this.fallDistance > A.FALL_ESCAPE_DEPTH) {
          r.recovery = { ...this.lastGrounded };
        }
        this.prevVelocity.copy(input.velocity);
        return r;
      }
      // Landed this frame: fall through to grounded handling below.
    }

    // ---- Support probing ---------------------------------------------------
    const support = probeGroundSupport(
      input.probe,
      input.x,
      input.z,
      input.yaw,
      dirX,
      dirZ,
      this.feetY,
    );
    this.lastSupport = support;
    r.support = support;

    // Walkable slope enforcement: a surface steeper than the shared standard
    // cannot be climbed or traversed across; only dropping downhill is allowed
    // so steep rock faces never become runnable ramps.
    let slopeBlocked = false;
    if (support.centerSupported && posture !== "crawl") {
      const slopeLimitRad = getTraversalStandard().slope.walkableRad;
      if (Math.atan(support.slope) > slopeLimitRad) {
        const wantLen = Math.hypot(this.targetVelocity.x, this.targetVelocity.y);
        const ux = wantLen > 0.05 ? this.targetVelocity.x / wantLen : dirX;
        const uz = wantLen > 0.05 ? this.targetVelocity.y / wantLen : dirZ;
        const ahead = input.probe.sample(
          input.x + ux * A.NEAR_PROBE,
          input.z + uz * A.NEAR_PROBE,
        );
        if (!ahead.solid || ahead.height >= support.centerHeight - 0.02) {
          slopeBlocked = true;
        }
      }
    }

    // Step-off detection: the ground is meaningfully below the feet.
    if (this.grounded && (!support.centerSupported || this.feetY - support.centerHeight > A.FALL_DROP)) {
      this.startFall();
      this.state = "falling";
      this.verticalVelocity = 0;
      r.events.fallStarted = true;
      r.state = "falling";
      r.grounded = false;
      r.feetY = this.feetY;
      r.verticalVelocity = 0;
      r.gaitActive = false;
      r.verticalBobScale = 0;
      r.stepLengthScale = 0;
      r.controlScale = A.AIR_CONTROL_SCALE;
      r.offsets = this.applyOffsets(0, 0, 0, 0, input.motionStrength, dt, true);
      this.prevVelocity.copy(input.velocity);
      return r;
    }

    // Grounded: follow the ground, but only across ordinary steps.
    if (support.centerSupported && this.feetY - support.centerHeight <= A.FALL_DROP) {
      this.feetY = support.centerHeight;
    }
    this.lastGrounded = { x: input.x, z: input.z, feetY: this.feetY };

    // ---- State selection ---------------------------------------------------
    const crouched = posture !== "stand";
    // Lateral passage width from direct wall probes (both sides). Finite
    // only when genuinely walled in on both sides — the shared squeeze and
    // auto-sidle decisions key off this, never a single wall.
    const selRightX = Math.cos(input.yaw);
    const selRightZ = -Math.sin(input.yaw);
    const wallDistLeft = this.wallDistance(input.probe, input.x, input.z, selRightX, selRightZ, -1);
    const wallDistRight = this.wallDistance(input.probe, input.x, input.z, selRightX, selRightZ, 1);
    const passageWidth = wallDistLeft + wallDistRight;
    const squeezingNow =
      support.centerSupported &&
      Number.isFinite(passageWidth) &&
      passageWidth >= S.passage.squeezeWidth &&
      passageWidth < S.passage.walkWidth &&
      (speed > 0.05 || Math.hypot(input.localForward, input.localStrafe) > 0.05);
    const narrow =
      support.centerSupported && support.width <= A.NARROW_SUPPORT_WIDTH && support.width > 0.05;
    const hazardAhead = support.edgeDistance !== Infinity;
    const hasIntent = Math.hypot(input.localForward, input.localStrafe) > 0.05;
    const movingTowardEdge = hazardAhead && (speed > 0.15 || hasIntent);
    if (hazardAhead) {
      this.edgeSign = support.rightExtent >= support.leftExtent ? -1 : 1;
    }

    if (this.landingTime > 0) this.state = "landing";
    else if (this.stumbleTime > 0) this.state = "stumble";
    else if (this.side !== 0) this.state = "sidle";
    else if (posture === "crawl" && support.centerSupported) this.state = "crawl";
    else if (squeezingNow) this.state = "squeeze";
    else if (movingTowardEdge && hazardAhead) this.state = "edge_unstable";
    else if (narrow) this.state = "balance";
    else if (posture === "crouch") this.state = "crouch";
    else if (input.sprinting && input.localForward > 0.1) this.state = "run";
    else if (speed > 0.05) this.state = "walk";
    else this.state = "idle";

    // ---- Sidling -----------------------------------------------------------
    if (input.sidleRequested && this.side === 0 && support.centerSupported && this.landingTime <= 0) {
      const side = this.findWall(input.probe, input.x, input.z, input.yaw, this.feetY);
      if (side !== 0 && support.width < A.SIDLE_EXIT_SPACE * 2) {
        this.side = side;
        this.autoSidle = false;
        this.state = "sidle";
      }
    } else if (
      this.side === 0 &&
      posture !== "crawl" &&
      !squeezingNow &&
      support.centerSupported &&
      this.landingTime <= 0 &&
      this.stumbleTime <= 0 &&
      Number.isFinite(passageWidth) &&
      passageWidth >= S.passage.walkWidth &&
      passageWidth < 1.2 &&
      (speed > 0.08 || hasIntent)
    ) {
      // Genuine narrow-passage sidling: walled on BOTH sides at sidle width
      // and moving. A single nearby wall (open floor beside it) never
      // engages this — passageWidth is only finite between two walls.
      const side = this.findWall(input.probe, input.x, input.z, input.yaw, this.feetY);
      if (side !== 0 && support.width < A.SIDLE_EXIT_SPACE * 2) {
        this.side = side;
        this.autoSidle = true;
        this.state = "sidle";
      }
    } else if (this.side !== 0) {
      const wallGone = this.findWall(input.probe, input.x, input.z, input.yaw, this.feetY) === 0;
      const spaceOpen = support.width > A.SIDLE_EXIT_SPACE * 2;
      // Pushing clearly away from the wall also leaves sidling naturally.
      const awayFromWall = -this.side * input.localStrafe > 0.6;
      const autoExit = this.autoSidle && !(passageWidth < 1.2);
      if (
        (!input.sidleRequested && !this.autoSidle) ||
        wallGone ||
        spaceOpen ||
        awayFromWall ||
        autoExit ||
        this.landingTime > 0
      ) {
        this.side = 0;
        this.autoSidle = false;
        if (this.state === "sidle") this.state = "walk";
      }
    }

    // ---- Movement constraints ---------------------------------------------
    let speedCap = Infinity;
    if (this.state === "sidle") {
      speedCap = A.SIDLE_SPEED;
      // Constrain to the wall tangent; keep a safe offset from the wall.
      const rightX = Math.cos(input.yaw);
      const rightZ = -Math.sin(input.yaw);
      const tx = -rightZ;
      const tz = rightX;
      const along = this.targetVelocity.x * tx + this.targetVelocity.y * tz;
      this.targetVelocity.set(tx * along, tz * along);
      if (this.targetVelocity.length() > A.SIDLE_SPEED) {
        this.targetVelocity.setLength(A.SIDLE_SPEED);
      }
      const wallSign = this.side === 0 ? 1 : this.side;
      const wallDist = this.wallDistance(input.probe, input.x, input.z, rightX, rightZ, wallSign);
      if (Number.isFinite(wallDist) && Math.abs(wallDist - A.SIDLE_OFFSET) > 0.02) {
        const push = THREE.MathUtils.clamp((A.SIDLE_OFFSET - wallDist) * 2.5, -0.5, 0.5) * dt;
        r.correction.x += -rightX * wallSign * push;
        r.correction.y += -rightZ * wallSign * push;
      }
      r.stepLengthScale = 0.55;
      r.verticalBobScale = 0.35;
    } else if (this.state === "crawl") {
      speedCap = S.velocity.crawl;
      r.stepLengthScale = 0.5;
      r.verticalBobScale = 0.3;
    } else if (this.state === "squeeze") {
      speedCap = S.passage.sidleSpeed;
      r.stepLengthScale = 0.45;
      r.verticalBobScale = 0.4;
      // Gentle centring between the two walls, routed through collision;
      // capped far below walking pace so it only steadies the passage.
      if (Number.isFinite(wallDistLeft) && Number.isFinite(wallDistRight)) {
        const offCentre = THREE.MathUtils.clamp((wallDistRight - wallDistLeft) * 0.5, -0.2, 0.2);
        const push = THREE.MathUtils.clamp(offCentre * 1.5 * dt, -0.004, 0.004);
        r.correction.x += selRightX * push;
        r.correction.y += selRightZ * push;
      }
    } else if (this.state === "balance") {
      speedCap = crouched ? A.BALANCE_CROUCH_SPEED : A.BALANCE_SPEED;
      r.stepLengthScale = A.BALANCE_STEP_SCALE;
      r.verticalBobScale = crouched ? 0.6 : 0.7;
      this.updateStability(dt, speed, Math.abs(rightVel), support.width, support.slope, balanceDirChange);
      if (this.stability < 0.32 && speed > 0.15 && this.beginStumble(1 - this.stability)) {
        r.events.stumble = true;
        this.state = "stumble";
      }
    } else if (this.state === "edge_unstable") {
      // Anticipatory braking only: the player can still walk off deliberately.
      const approach = THREE.MathUtils.clamp(speed / UNIFIED_LOCOMOTION.RUN_FORWARD_SPEED, 0, 1);
      speedCap = THREE.MathUtils.lerp(1.15, 0.75, approach);
      r.stepLengthScale = 0.72;
      this.stability = THREE.MathUtils.clamp(this.stability - 0.25 * dt, 0, 1);
      if (dirChange > 0.25) this.stability = THREE.MathUtils.clamp(this.stability - 0.2, 0, 1);
      // Sustained instability near an edge can still cost the player their footing.
      if (this.stability < 0.3 && speed > 0.4 && this.beginStumble(0.75)) {
        r.events.stumble = true;
        this.state = "stumble";
      }
    } else {
      this.stability = THREE.MathUtils.clamp(this.stability + 0.6 * dt, 0, 1);
    }

    if (this.state === "landing") {
      speedCap = Math.min(speedCap, this.landingSpeedScale > 0 ? UNIFIED_LOCOMOTION.WALK_FORWARD_SPEED * this.landingSpeedScale : 0);
      r.gaitActive = false;
      r.verticalBobScale = 0;
      this.landingTime = Math.max(0, this.landingTime - dt);
      if (this.landingTime === 0) {
        this.state = posture === "crawl" ? "crawl" : posture === "crouch" ? "crouch" : "idle";
        r.events.landing = this.lastSeverity;
      }
    }

    if (this.state === "stumble") {
      speedCap = A.STUMBLE_BRAKE * Math.max(1, speed);
      const t = this.stumbleDuration > 0 ? 1 - this.stumbleTime / this.stumbleDuration : 1;
      const env = Math.sin(Math.PI * THREE.MathUtils.clamp(t, 0, 1));
      // Corrective movement toward verified support, routed through collision.
      const perFrame = Math.min(
        this.stumbleCorrectionLeft,
        (A.STUMBLE_MAX_CORRECTION / Math.max(0.001, this.stumbleDuration)) * dt,
      );
      if (perFrame > 0 && this.grounded) {
        const rightX = Math.cos(input.yaw);
        const rightZ = -Math.sin(input.yaw);
        r.correction.x += rightX * this.stumbleSign * perFrame * env;
        r.correction.y += rightZ * this.stumbleSign * perFrame * env;
        this.stumbleCorrectionLeft -= perFrame;
      }
      r.gaitActive = false;
      r.verticalBobScale = 0;
      this.stumbleTime = Math.max(0, this.stumbleTime - dt);
      if (this.stumbleTime === 0) {
        this.stumbleCooldown = A.STUMBLE_COOLDOWN;
        this.stability = Math.max(this.stability, 0.45);
      }
      void t;
    }
    if (this.stumbleCooldown > 0) this.stumbleCooldown = Math.max(0, this.stumbleCooldown - dt);

    // ---- Stumble triggers from support loss / abrupt footing change ---------
    if (
      this.state !== "stumble" &&
      this.state !== "landing" &&
      this.grounded &&
      this.stumbleCooldown === 0
    ) {
      const abruptNarrowing = this.prevWidth >= 0.9 && support.width < 0.35 && speed > 1.2;
      // Walking pace must absorb an ordinary step-down in stride; only an
      // unusually deep, high-speed footing change costs the player balance.
      const abruptFooting =
        this.prevHeight - support.centerHeight > 0.3 &&
        this.prevHeight - support.centerHeight < A.FALL_DROP &&
        speed > 2.4;
      if ((abruptNarrowing || abruptFooting) && this.beginStumble(abruptNarrowing ? 0.55 : 0.4)) {
        r.events.stumble = true;
        this.state = "stumble";
      }
    }

    // ---- Surface hazards: slipping on traction loss, tripping on real debris
    // A clean, dry, unobstructed floor can never reach this branch: the risk
    // values are zero there. Only a genuine physical hazard can cost footing.
    // Sustained exposure builds an instability debt: a few careful steps across
    // rubble are fine, running across it is not, and no amount of clean parquet
    // ever reaches the threshold. Cautious (crouched) movement reduces exposure
    // below the build floor, so hazards stay negotiable when taken slowly.
    const exposure = Math.max(this.slip, this.trip);
    if (this.grounded && exposure > 0.3) {
      const speedRatio = Math.min(1, speed / S.velocity.run);
      this.footingDebt = Math.min(1.4, this.footingDebt + exposure * (0.3 + speedRatio * 0.7) * dt * 1.4);
    } else {
      this.footingDebt = Math.max(0, this.footingDebt - dt * 0.6);
    }
    if (
      this.footingDebt >= 1 &&
      this.state !== "stumble" &&
      this.state !== "landing" &&
      this.grounded &&
      this.stumbleCooldown === 0
    ) {
      if (this.beginStumble(Math.min(1, 0.3 + exposure * 0.7))) {
        this.footingDebt = 0;
        r.events.stumble = true;
        r.events.slip = this.slip >= this.trip;
        r.events.trip = this.trip > this.slip;
        this.state = "stumble";
      }
    }
    this.prevWidth = support.width;
    this.prevHeight = support.centerHeight;

    // Traction cap: a slippery surface limits how fast the body may be *driven*
    // over it. An ordinary walk stays available everywhere — the cap only
    // brakes running and sprinting, and never below the cautious pace. That is
    // what lets a careful investigator cross ice and wet stone instead of being
    // punished for trying at all.
    if (this.slip > 0.35) {
      const tractionCap = Math.max(S.velocity.cautious, S.velocity.run * (1.05 - this.slip * 0.6));
      speedCap = Math.min(speedCap, tractionCap);
    }

    if (slopeBlocked) speedCap = 0;

    // Speed cap applied to the resolved target (direction preserved).
    const targetLen = this.targetVelocity.length();
    if (Number.isFinite(speedCap) && targetLen > speedCap) {
      this.targetVelocity.setLength(Math.max(0, speedCap));
    }

    // ---- Additive camera / held-object offsets -----------------------------
    const lateralSpeed = Math.abs(rightVel);
    let offsetY = 0;
    let offsetRoll = 0;
    let offsetPitch = 0;
    let offsetLateral = 0;
    let offsetYaw = 0;

    if (this.state === "landing" && this.landingDuration > 0) {
      const t = 1 - this.landingTime / this.landingDuration;
      const dip = Math.sin(Math.PI * Math.min(1, t * 1.35)) * this.landingDip;
      offsetY = -dip;
      offsetPitch = THREE.MathUtils.degToRad(0.35) * Math.sin(Math.PI * Math.min(1, t * 1.2));
    } else if (this.state === "stumble") {
      const t = 1 - this.stumbleTime / Math.max(0.001, this.stumbleDuration);
      const env = Math.sin(Math.PI * THREE.MathUtils.clamp(t, 0, 1));
      offsetY = -0.055 * env;
      offsetRoll = this.stumbleSign * A.STUMBLE_MAX_TILT_RAD * env;
      offsetPitch = THREE.MathUtils.degToRad(0.5) * env;
      offsetLateral = this.stumbleSign * 0.03 * env;
    } else if (this.state === "balance") {
      // Lean into the actual lateral motion, bounded to 1.5 degrees total.
      const leanDir = Math.abs(rightVel) > 0.02 ? Math.sign(rightVel) : 0;
      const lean = THREE.MathUtils.clamp(
        -rightVel * 0.9,
        -A.BALANCE_MAX_ROLL_RAD,
        A.BALANCE_MAX_ROLL_RAD,
      );
      offsetRoll = lean * (0.6 + 0.4 * (1 - this.stability));
      offsetLateral = THREE.MathUtils.clamp(-rightVel * 0.01, -0.012, 0.012) * leanDir;
    } else if (this.state === "edge_unstable") {
      offsetRoll = this.edgeSign * THREE.MathUtils.degToRad(0.45);
      offsetY = -0.012;
      offsetLateral = this.edgeSign * 0.01;
    } else if (this.state === "crawl") {
      offsetPitch = THREE.MathUtils.degToRad(0.3);
      offsetY = -0.008;
    } else if (this.state === "squeeze") {
      offsetRoll = THREE.MathUtils.degToRad(0.3);
      offsetY = -0.006;
    } else if (this.state === "sidle") {
      offsetRoll = -this.side * THREE.MathUtils.degToRad(0.7);
      offsetLateral = -this.side * 0.015;
      offsetYaw = this.side * THREE.MathUtils.degToRad(1.2);
    }

    r.offsets = this.applyOffsets(
      offsetY,
      offsetRoll,
      offsetPitch,
      offsetLateral,
      input.motionStrength,
      dt,
      false,
      offsetYaw,
    );

    r.state = this.state;
    r.grounded = this.grounded;
    r.feetY = this.feetY;
    r.verticalVelocity = this.verticalVelocity;
    r.targetVelocity.copy(this.targetVelocity);
    r.gaitActive = r.gaitActive && this.grounded && this.state !== "landing" && this.state !== "stumble";
    r.stability = this.stability;
    r.behindWallSide = this.side;
    r.fallStartY = this.fallStartY;
    r.fallDuration = this.fallDuration;
    r.traction = this.traction;
    r.slip = this.slip;
    r.trip = this.trip;
    r.surfaceId = this.assessment.surface.id;
    this.prevVelocity.copy(input.velocity);
    return r;
  }

  private wallDistance(
    probe: LocomotionProbe,
    x: number,
    z: number,
    rightX: number,
    rightZ: number,
    side: -1 | 1,
  ) {
    if (!probe.blocked) return Infinity;
    for (let d = 0.2; d <= 1.0; d += 0.05) {
      if (probe.blocked(x + rightX * side * d, z + rightZ * side * d)) return d;
    }
    return Infinity;
  }

  /** Smooth the additive offsets and apply the accessibility strength. */
  private applyOffsets(
    y: number,
    roll: number,
    pitch: number,
    lateral: number,
    motionStrength: number,
    dt: number,
    airborne: boolean,
    yaw = 0,
  ) {
    const rate = airborne ? 6 : 14;
    const k = 1 - Math.exp(-rate * dt);
    this.smooth.y += (y - this.smooth.y) * k;
    this.smooth.roll += (roll - this.smooth.roll) * k;
    this.smooth.pitch += (pitch - this.smooth.pitch) * k;
    this.smooth.lateral += (lateral - this.smooth.lateral) * k;
    this.smooth.yaw += (yaw - this.smooth.yaw) * k;
    const m = THREE.MathUtils.clamp(motionStrength, 0, 1);
    return {
      y: this.smooth.y * m,
      roll: this.smooth.roll * m,
      pitch: this.smooth.pitch * m,
      lateral: this.smooth.lateral * m,
      yaw: this.smooth.yaw * m,
    };
  }

  /** Air control factor used by the shared acceleration integrator. */
  public static airControlScale() {
    return ADVANCED_LOCOMOTION.AIR_CONTROL_SCALE;
  }

  public static modeForState(state: AdvancedLocomotionState): LocomotionMode {
    return state === "crawl"
      ? "crawl"
      : state === "crouch" || state === "balance"
        ? "walk"
        : state === "run"
          ? "run"
          : "walk";
  }
}
