"use client";

import * as THREE from "three";
import { getCondition } from "../../lib/expedition/condition";
import { getExpeditionSettings } from "../../lib/expedition/settings";

/* =========================================================================
   UNIFIED LOCOMOTION & BIOMECHANICAL PARAMETERS
   Shared standard across Vanishing Points first-person environments.
   All speeds are meters/second. Acceleration/deceleration are m/s^2.
   One world unit equals one meter.
   ========================================================================= */

export const UNIFIED_LOCOMOTION = {
  // Eye heights (meters above ground/floor), calibrated to a 1.80 m adult male
  EYE_HEIGHT_STANDING: 1.70,
  EYE_HEIGHT_CROUCHING: 1.08,
  EYE_HEIGHT_CRAWLING: 0.50,
  EYE_HEIGHT_SIDLING: 1.66,
  HEAD_OFFSET: 0.10, // Top of skull clearance above eye level

  // Directional speeds (m/s)
  WALK_FORWARD_SPEED: 1.45,
  WALK_BACKWARD_SPEED: 0.94, // ~0.65x forward
  WALK_STRAFE_SPEED: 1.16, // ~0.80x forward
  RUN_FORWARD_SPEED: 2.85,
  RUN_DIAGONAL_SPEED: 2.42,
  CROUCH_FORWARD_SPEED: 0.95,
  CROUCH_BACKWARD_SPEED: 0.62,
  CROUCH_STRAFE_SPEED: 0.76,
  SIDLE_SPEED: 0.65,
  // Deliberate hands-and-knees crawl; speeds mirror traversalStandard.velocity.crawl.
  CRAWL_FORWARD_SPEED: 0.55,
  CRAWL_BACKWARD_SPEED: 0.36,
  CRAWL_STRAFE_SPEED: 0.44,

  // Backward-compatible aliases used by existing cameras
  WALK_SPEED: 1.45,
  RUN_SPEED: 2.85,
  CROUCH_SPEED: 0.95,
  CRAWL_SPEED: 0.55,

  // Acceleration & deceleration (m/s^2)
  WALK_ACCELERATION: 7.0,
  WALK_DECELERATION: 10.0,
  RUN_ACCELERATION: 6.5,
  RUN_DECELERATION: 9.5,
  CROUCH_ACCELERATION: 6.0,
  CROUCH_DECELERATION: 9.5,
  CRAWL_ACCELERATION: 4.5,
  CRAWL_DECELERATION: 8.0,
  REVERSAL_ACCELERATION: 10.0,

  // Generic aliases (walk defaults) for legacy consumers
  ACCELERATION: 7.0,
  DECELERATION: 10.0,

  // Mouse look sensitivity & pitch limits
  MOUSE_SENSITIVITY: 0.0022,
  MIN_PITCH_RAD: THREE.MathUtils.degToRad(-78),
  MAX_PITCH_RAD: THREE.MathUtils.degToRad(80),

  // Gait: nominal distance per full gait cycle (2 steps). Phase is driven by
  // actual horizontal displacement after collision resolution.
  STRIDE_LENGTH_METERS: 1.56, // 2 * 0.78m walking step

  // Nominal gait parameters (forward motion). Max starting values.
  GAIT: {
    WALK: {
      STEP_FREQUENCY_HZ: 1.86,
      STEP_LENGTH: 0.78,
      VERTICAL_AMPLITUDE: 0.010,
      LATERAL_AMPLITUDE: 0.005,
      MAX_ROLL_RAD: THREE.MathUtils.degToRad(0.25),
      MAX_PITCH_RAD: THREE.MathUtils.degToRad(0.08),
    },
    RUN: {
      STEP_FREQUENCY_HZ: 2.5,
      STEP_LENGTH: 1.14,
      VERTICAL_AMPLITUDE: 0.020,
      LATERAL_AMPLITUDE: 0.010,
      MAX_ROLL_RAD: THREE.MathUtils.degToRad(0.45),
      MAX_PITCH_RAD: THREE.MathUtils.degToRad(0.16),
    },
    CROUCH: {
      STEP_FREQUENCY_HZ: 1.61,
      STEP_LENGTH: 0.59,
      VERTICAL_AMPLITUDE: 0.005,
      LATERAL_AMPLITUDE: 0.004,
      MAX_ROLL_RAD: THREE.MathUtils.degToRad(0.12),
      MAX_PITCH_RAD: THREE.MathUtils.degToRad(0.05),
    },
    CRAWL: {
      STEP_FREQUENCY_HZ: 0.9,
      STEP_LENGTH: 0.61,
      VERTICAL_AMPLITUDE: 0.004,
      LATERAL_AMPLITUDE: 0.003,
      MAX_ROLL_RAD: THREE.MathUtils.degToRad(0.1),
      MAX_PITCH_RAD: THREE.MathUtils.degToRad(0.04),
    },
  },

  // Legacy amplitude names kept for any direct consumers
  BOB_VERTICAL: 0.010,
  BOB_LATERAL: 0.005,
  BOB_FORWARD: 0.001,
  SWAY_PITCH: THREE.MathUtils.degToRad(0.08),
  SWAY_ROLL: THREE.MathUtils.degToRad(0.25),
  SWAY_YAW: THREE.MathUtils.degToRad(0.025),

  // Dynamic envelope rates (attack / decay for head bob intensity)
  BOB_ATTACK_RATE: 12.0,
  BOB_DECAY_RATE: 8.0,

  // Eye height lerp rate during crouch transitions
  CROUCH_LERP_RATE: 10.0,
  // Damped stance transition settle times: standing <-> crouch 260 ms,
  // transitions involving crawl 380 ms.
  STAND_TO_CROUCH_SECONDS: 0.26,
  CROUCH_TO_CRAWL_SECONDS: 0.38,

  // Angular inertia & cervical neck pivot
  YAW_DAMPING: 12.0,
  HEAD_BANK_ROLL_SCALE: 0.0035,
  MAX_HEAD_BANK_ROLL: 0.0105,
  NECK_PIVOT_X: 0.0,
  NECK_PIVOT_Y: -0.08,
  NECK_PIVOT_Z: 0.06,

  // Stage 6: physical investigator presence
  BREATH_PRIMARY_HZ: 0.22,
  BREATH_SECONDARY_HZ: 0.11,
  BREATH_BOB_METERS: 0.0015,
  BREATH_PITCH_RAD: 0.0,
  BREATH_LATERAL_METERS: 0.0008,
  BREATH_IDLE_SPEED_WINDOW: 0.45,
  INERTIA_MAX_TILT_RAD: 0.006,
  INERTIA_TRACK_GAIN: 0.0022,

  // Motion comfort
  LOCOMOTION_CAMERA_MOTION_DEFAULT: 1.0,

  // Any single-frame horizontal travel above this is treated as a teleport or a
  // collision depenetration pop and is excluded from gait/footstep distance.
  MAX_GAIT_FRAME_DISPLACEMENT: 1.0,
};

export type LocomotionMode = "walk" | "run" | "crouch" | "crawl";

/** Settle time for a stance eye-height change (seconds). */
export function stanceEyeTransitionSeconds(from: number, to: number): number {
  const low = Math.min(from, to);
  return low < UNIFIED_LOCOMOTION.EYE_HEIGHT_CROUCHING - 0.05
    ? UNIFIED_LOCOMOTION.CROUCH_TO_CRAWL_SECONDS
    : UNIFIED_LOCOMOTION.STAND_TO_CROUCH_SECONDS;
}

/**
 * Critically damped eye-height spring. Stance changes ease with physical
 * weight instead of snapping or ramping linearly, while never overshooting.
 */
export class DampedEyeHeight {
  private value: number;
  private velocity = 0;
  private target: number;
  private duration: number;

  constructor(initial = UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING) {
    this.value = initial;
    this.target = initial;
    this.duration = UNIFIED_LOCOMOTION.STAND_TO_CROUCH_SECONDS;
  }

  get current(): number {
    return this.value;
  }

  reset(value: number): void {
    this.value = value;
    this.target = value;
    this.velocity = 0;
  }

  update(target: number, dt: number): number {
    if (!Number.isFinite(target)) return this.value;
    if (Math.abs(target - this.target) > 0.0005) {
      this.duration = stanceEyeTransitionSeconds(this.value, target);
      this.target = target;
    }
    if (!Number.isFinite(dt) || dt <= 0) return this.value;
    if (Math.abs(this.target - this.value) < 0.00005 && Math.abs(this.velocity) < 0.0005) {
      this.value = this.target;
      this.velocity = 0;
      return this.value;
    }
    const step = Math.min(dt, 0.05);
    const omega = 4.2 / Math.max(0.05, this.duration);
    const f = 1 + 2 * step * omega;
    const oo = omega * omega;
    const hoo = step * oo;
    const hhoo = step * hoo;
    const inv = 1 / (f + hhoo);
    const next = (this.value * f + this.velocity * step + this.target * hhoo) * inv;
    this.velocity = (this.velocity + (this.target - this.value) * hoo) * inv;
    this.value = next;
    return this.value;
  }
}

export interface BiomechanicalOffsets {
  worldOffsetX: number;
  worldOffsetY: number;
  worldOffsetZ: number;
  swayPitch: number;
  swayRoll: number;
  swayYaw: number;
  neckWorldX: number;
  neckWorldY: number;
  neckWorldZ: number;
  headBankRoll: number;
}

export type LocomotionFoot = "left" | "right";

export interface LocomotionStepEvent {
  /** Monotonic stride index across the whole session. */
  index: number;
  /** Gait phase in radians where the footfall trough occurred. */
  phase: number;
  foot: LocomotionFoot;
  /** Horizontal speed in m/s at the moment of the footfall. */
  speed: number;
  crouching: boolean;
  /** Seconds since the previous footfall (0 for the first one). */
  interval: number;
  /** "scrape" is a stumble/drag event; surface audio answers it more quietly. */
  kind?: "step" | "scrape";
}

export type LocomotionGaitState =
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

export interface LocomotionTelemetry {
  stepCount: number;
  stepPhase: number;
  /** Continuous gait phase in radians (0..2PI), advanced by real travel distance. */
  gaitPhase: number;
  isMoving: boolean;
  currentSpeed: number;
  isCrouching: boolean;
  lastStepInterval: number;
  /** 0..1. 0 disables additive bob/sway/locomotion rotational camera movement. */
  cameraMotionStrength: number;
  /** Authoritative advanced locomotion state (written by the shared controller). */
  state: LocomotionGaitState;
  /** 0..1 balance stability, 1 = fully stable. */
  stability: number;
  grounded: boolean;
  verticalSpeed: number;
}

/** Live locomotion state shared by cameras, audio and HUD systems. */
export const locomotionState: LocomotionTelemetry = {
  stepCount: 0,
  stepPhase: 0,
  gaitPhase: 0,
  isMoving: false,
  currentSpeed: 0,
  isCrouching: false,
  lastStepInterval: 0,
  cameraMotionStrength: UNIFIED_LOCOMOTION.LOCOMOTION_CAMERA_MOTION_DEFAULT,
  state: "idle",
  stability: 1,
  grounded: true,
  verticalSpeed: 0,
};

const stepSubscribers = new Set<(event: LocomotionStepEvent) => void>();

/**
 * Subscribe to footfall events fired exactly on the head-bob trough so any
 * procedural audio stays synchronized with the visible gait.
 */
export function subscribeLocomotionSteps(
  listener: (event: LocomotionStepEvent) => void,
): () => void {
  stepSubscribers.add(listener);
  return () => {
    stepSubscribers.delete(listener);
  };
}

/**
 * Zero the shared movement state. Used when a case suspends movement (survey,
 * dossier, menu, teleport) so no stored input or residual gait survives it.
 */
export function clearLocomotionState() {
  locomotionState.isMoving = false;
  locomotionState.currentSpeed = 0;
  locomotionState.gaitPhase = 0;
  locomotionState.lastStepInterval = 0;
  locomotionState.state = "idle";
  locomotionState.stability = 1;
  locomotionState.grounded = true;
  locomotionState.verticalSpeed = 0;
}

/** A stumble scrape, keeping the surface-specific audio path and its buffers. */
export function emitLocomotionScrape(speed = 0.4, crouching = false) {
  const event: LocomotionStepEvent = {
    index: locomotionState.stepCount,
    phase: locomotionState.stepPhase,
    foot: locomotionState.stepCount % 2 === 0 ? "left" : "right",
    speed,
    crouching,
    interval: 0,
    kind: "scrape",
  };
  stepSubscribers.forEach((listener) => {
    try {
      listener(event);
    } catch {
      // A misbehaving audio listener must never interrupt locomotion.
    }
  });
}

/**
 * Install the shared "movement was interrupted" handlers: browser focus loss,
 * tab hide, and pointer-lock loss. Each case supplies its own key map, velocity
 * vector and solver so the reset works for both Vector2 and Vector3 controllers.
 */
export function installLocomotionAbortHandlers(options: {
  clearInput: () => void;
  velocity?: THREE.Vector2 | THREE.Vector3;
  solver?: BiomechanicalLocomotionSolver;
  yaw?: () => number;
  onAbort?: () => void;
}): () => void {
  const abort = () => {
    options.clearInput();
    if (options.velocity instanceof THREE.Vector2) {
      options.velocity.set(0, 0);
    } else if (options.velocity) {
      options.velocity.set(0, 0, 0);
    }
    options.solver?.reset(options.yaw?.() ?? 0);
    clearLocomotionState();
    options.onAbort?.();
  };
  const onVisibility = () => {
    if (document.hidden) abort();
  };
  const onPointerLock = () => {
    if (document.pointerLockElement === null) abort();
  };
  window.addEventListener("blur", abort);
  document.addEventListener("visibilitychange", onVisibility);
  document.addEventListener("pointerlockchange", onPointerLock);
  return () => {
    window.removeEventListener("blur", abort);
    document.removeEventListener("visibilitychange", onVisibility);
    document.removeEventListener("pointerlockchange", onPointerLock);
  };
}

export interface LocomotionInput {
  forward: number; // -1..1 (W positive, S negative)
  strafe: number; // -1..1 (D positive, A negative)
  sprint: boolean;
  crouch: boolean;
  /** Low-clearance crawl posture request; outranks crouch and run. */
  crawl?: boolean;
}

export interface LocomotionVelocityState {
  velocity: THREE.Vector2; // x = strafe/world-x-local, y = forward/world-z-local in local space? No: use world-x/z
}

export interface ResolvedLocomotionTarget {
  targetVelocity: THREE.Vector2; // world-space horizontal target velocity (x,z)
  mode: LocomotionMode;
  speedCap: number;
  isMovingBackward: boolean;
  isPureLateral: boolean;
  localForward: number; // -1..1 normalized local intent
  localStrafe: number; // -1..1 normalized local intent
}

/**
 * Optional per-case magnitude overrides. Cases with intentional, tuned
 * traversal paces (outdoor terrain, wading) keep their own base magnitude while
 * still inheriting the shared directional proportions, normalization and
 * sprint/crouch rules.
 */
export interface LocomotionSpeedOverrides {
  /** Replaces WALK_FORWARD_SPEED (and rescales walk backward/strafe proportionally). */
  forwardSpeed?: number;
  /** Replaces RUN_FORWARD_SPEED. */
  runForwardSpeed?: number;
  /** Replaces CROUCH_FORWARD_SPEED (and rescales crouch backward/strafe proportionally). */
  crouchForwardSpeed?: number;
  /** Replaces CRAWL_FORWARD_SPEED (and rescales crawl backward/strafe proportionally). */
  crawlForwardSpeed?: number;
}

const _fwd = new THREE.Vector2();
const _right = new THREE.Vector2();

/**
 * Compute target horizontal velocity in world space from input and camera yaw.
 * Movement is relative to camera yaw only (not pitch).
 */
export function resolveLocomotionTarget(
  input: LocomotionInput,
  yaw: number,
  out?: ResolvedLocomotionTarget,
  overrides?: LocomotionSpeedOverrides,
): ResolvedLocomotionTarget {
  // Opposing keys already cancel at the source (forward = W - S), so this only
  // clamps the resulting axis values.
  let forward = THREE.MathUtils.clamp(input.forward, -1, 1);
  let strafe = THREE.MathUtils.clamp(input.strafe, -1, 1);

  const len = Math.hypot(forward, strafe);
  if (len > 1) {
    forward /= len;
    strafe /= len;
  }

  const hasInput = Math.abs(forward) > 0.0001 || Math.abs(strafe) > 0.0001;
  const isMovingBackward = forward < -0.0001;
  const isPureLateral = Math.abs(forward) <= 0.0001 && Math.abs(strafe) > 0.0001;
  const condition = getCondition();
  const wantsRun =
    input.sprint && condition.canRun && forward > 0.0001 && !input.crouch && !input.crawl;
  const mode: LocomotionMode = input.crawl
    ? "crawl"
    : input.crouch
      ? "crouch"
      : wantsRun
        ? "run"
        : "walk";

  // Shared directional proportions. Overrides rescale the forward magnitude and
  // keep backward/strafe in the same intentional ratios.
  const walkForwardBase = overrides?.forwardSpeed ?? UNIFIED_LOCOMOTION.WALK_FORWARD_SPEED;
  const walkRatios = walkForwardBase / UNIFIED_LOCOMOTION.WALK_FORWARD_SPEED;
  const crouchForwardBase =
    overrides?.crouchForwardSpeed ?? UNIFIED_LOCOMOTION.CROUCH_FORWARD_SPEED;
  const crouchRatios = crouchForwardBase / UNIFIED_LOCOMOTION.CROUCH_FORWARD_SPEED;
  const crawlForwardBase =
    overrides?.crawlForwardSpeed ?? UNIFIED_LOCOMOTION.CRAWL_FORWARD_SPEED;
  const crawlRatios = crawlForwardBase / UNIFIED_LOCOMOTION.CRAWL_FORWARD_SPEED;
  const runForwardBase = overrides?.runForwardSpeed ?? UNIFIED_LOCOMOTION.RUN_FORWARD_SPEED;
  const runDiagonalBase =
    runForwardBase * (UNIFIED_LOCOMOTION.RUN_DIAGONAL_SPEED / UNIFIED_LOCOMOTION.RUN_FORWARD_SPEED);

  let forwardSpeed = 0;
  let backwardSpeed = 0;
  let strafeSpeed = 0;
  let diagonalSpeed = 0;

  if (mode === "crawl") {
    forwardSpeed = crawlForwardBase;
    backwardSpeed = UNIFIED_LOCOMOTION.CRAWL_BACKWARD_SPEED * crawlRatios;
    strafeSpeed = UNIFIED_LOCOMOTION.CRAWL_STRAFE_SPEED * crawlRatios;
    diagonalSpeed = (forwardSpeed + strafeSpeed) * 0.5;
  } else if (mode === "crouch") {
    forwardSpeed = crouchForwardBase;
    backwardSpeed = UNIFIED_LOCOMOTION.CROUCH_BACKWARD_SPEED * crouchRatios;
    strafeSpeed = UNIFIED_LOCOMOTION.CROUCH_STRAFE_SPEED * crouchRatios;
    diagonalSpeed = (forwardSpeed + strafeSpeed) * 0.5;
  } else if (mode === "run") {
    forwardSpeed = runForwardBase;
    backwardSpeed = UNIFIED_LOCOMOTION.WALK_BACKWARD_SPEED * walkRatios; // cannot sprint backward
    strafeSpeed = UNIFIED_LOCOMOTION.WALK_STRAFE_SPEED * walkRatios; // cannot sprint pure lateral
    diagonalSpeed = runDiagonalBase;
  } else {
    forwardSpeed = walkForwardBase;
    backwardSpeed = UNIFIED_LOCOMOTION.WALK_BACKWARD_SPEED * walkRatios;
    strafeSpeed = UNIFIED_LOCOMOTION.WALK_STRAFE_SPEED * walkRatios;
    diagonalSpeed = (forwardSpeed + strafeSpeed) * 0.5;
  }

  // Build local target velocity. The travelled magnitude is chosen from the
  // input direction so each direction class hits its documented speed exactly
  // (walk 1.65 fwd / 1.15 back / 1.00 side, run 3.60 fwd / 3.05 diagonal, ...).
  // Diagonal magnitudes are never higher than the forward magnitude, so no
  // diagonal speed boost is possible.
  let localX = 0;
  let localZ = 0;
  if (hasInput) {
    const absF = Math.abs(forward);
    const absS = Math.abs(strafe);
    const lateralFraction = absS / Math.max(0.0001, absF + absS);
    const forwardClassSpeed = forward >= 0 ? forwardSpeed : backwardSpeed;
    // Pure forward -> forward speed; pure lateral -> strafe speed; a 45-degree
    // input -> the explicit diagonal speed (run) or the mean of the two (walk/crouch).
    const magnitude =
      forward >= 0
        ? lateralFraction <= 0.5
          ? THREE.MathUtils.lerp(forwardClassSpeed, diagonalSpeed, lateralFraction * 2)
          : THREE.MathUtils.lerp(diagonalSpeed, strafeSpeed, (lateralFraction - 0.5) * 2)
        : THREE.MathUtils.lerp(backwardSpeed, strafeSpeed, lateralFraction);
    const dirLen = Math.hypot(forward, strafe);
    const scale = magnitude * (len > 0.0001 ? dirLen : 0);
    localX = dirLen > 0.0001 ? (strafe / dirLen) * scale : 0;
    localZ = dirLen > 0.0001 ? (forward / dirLen) * scale : 0;
  }

  // Convert local (strafe=X, forward=+Z in local intent) to world.
  // In this codebase, forward input moves along -sin(yaw), -cos(yaw) in XZ (matching existing cameras).
  _fwd.set(-Math.sin(yaw), -Math.cos(yaw));
  _right.set(Math.cos(yaw), -Math.sin(yaw));
  localX *= condition.speedScale;
  localZ *= condition.speedScale;

  const target = out?.targetVelocity ?? new THREE.Vector2();
  target.set(
    _right.x * localX + _fwd.x * localZ,
    _right.y * localX + _fwd.y * localZ,
  );

  const speedCap = Math.hypot(localX, localZ);
  const result: ResolvedLocomotionTarget = out ?? {
    targetVelocity: target,
    mode,
    speedCap,
    isMovingBackward,
    isPureLateral,
    localForward: forward,
    localStrafe: strafe,
  };
  result.targetVelocity = target;
  result.mode = mode;
  result.speedCap = speedCap;
  result.isMovingBackward = isMovingBackward;
  result.isPureLateral = isPureLateral;
  result.localForward = forward;
  result.localStrafe = strafe;
  return result;
}

/**
 * Advance horizontal velocity toward target using acceleration/deceleration in m/s^2.
 * Implements the spec's velocity-difference/max-change rule.
 */
export function advanceLocomotionVelocity(
  current: THREE.Vector2,
  target: THREE.Vector2,
  mode: LocomotionMode,
  dt: number,
  out?: THREE.Vector2,
  accelerationScale = 1,
): THREE.Vector2 {
  const res = out ?? current;
  const dx = target.x - current.x;
  const dz = target.y - current.y;
  const diffLen = Math.hypot(dx, dz);
  if (diffLen <= 0.000001) {
    res.copy(target);
    return res;
  }

  const currentSpeed = current.length();
  const targetSpeed = target.length();
  const hasTarget = targetSpeed > 0.0001;
  const hasCurrent = currentSpeed > 0.0001;

  let accel: number = UNIFIED_LOCOMOTION.WALK_ACCELERATION;
  if (mode === "run") accel = UNIFIED_LOCOMOTION.RUN_ACCELERATION;
  if (mode === "crouch") accel = UNIFIED_LOCOMOTION.CROUCH_ACCELERATION;
  if (mode === "crawl") accel = UNIFIED_LOCOMOTION.CRAWL_ACCELERATION;

  let rate: number = accel;
  if (!hasTarget) {
    rate =
      mode === "run"
        ? UNIFIED_LOCOMOTION.RUN_DECELERATION
        : mode === "crouch"
          ? UNIFIED_LOCOMOTION.CROUCH_DECELERATION
          : mode === "crawl"
            ? UNIFIED_LOCOMOTION.CRAWL_DECELERATION
            : UNIFIED_LOCOMOTION.WALK_DECELERATION;
  } else if (hasCurrent) {
    // Reversal: target opposes current direction significantly.
    const dot = (current.x * target.x + current.y * target.y) / (currentSpeed * targetSpeed);
    if (dot < -0.2) {
      rate = UNIFIED_LOCOMOTION.REVERSAL_ACCELERATION;
    } else if (targetSpeed < currentSpeed - 0.05) {
      rate =
        mode === "run"
          ? UNIFIED_LOCOMOTION.RUN_DECELERATION
          : mode === "crouch"
            ? UNIFIED_LOCOMOTION.CROUCH_DECELERATION
            : mode === "crawl"
              ? UNIFIED_LOCOMOTION.CRAWL_DECELERATION
              : UNIFIED_LOCOMOTION.WALK_DECELERATION;
    }
  }

  const maxChange = rate * accelerationScale * dt;
  if (diffLen <= maxChange) {
    res.copy(target);
  } else {
    res.set(current.x + (dx / diffLen) * maxChange, current.y + (dz / diffLen) * maxChange);
  }

  // Stop residual movement completely below threshold when no input.
  if (!hasTarget && res.lengthSq() < 0.0004) {
    res.set(0, 0);
  }
  return res;
}

/** Yaw-only forward/right vectors in XZ world space, matching project convention. */
export function getYawBasis(yaw: number, outForward?: THREE.Vector2, outRight?: THREE.Vector2) {
  const f = outForward ?? new THREE.Vector2();
  const r = outRight ?? new THREE.Vector2();
  f.set(-Math.sin(yaw), -Math.cos(yaw));
  r.set(Math.cos(yaw), -Math.sin(yaw));
  return { forward: f, right: r };
}

/**
 * Speed the current locomotion mode and direction settle at. Used to fade the
 * gait amplitude by how much of the intended speed the player actually has, so
 * a sideways or backward walk at full speed still reaches its documented
 * directional amplitude instead of being scaled down by a forward reference.
 */
export function directionalReferenceSpeed(
  mode: LocomotionMode,
  normLocalX: number,
  normLocalZ: number,
): number {
  const L = UNIFIED_LOCOMOTION;
  const lateral = Math.abs(normLocalX);
  if (mode === "run") {
    if (normLocalZ < 0) return L.WALK_BACKWARD_SPEED;
    return lateral <= 0.5
      ? THREE.MathUtils.lerp(L.RUN_FORWARD_SPEED, L.RUN_DIAGONAL_SPEED, lateral * 2)
      : THREE.MathUtils.lerp(L.RUN_DIAGONAL_SPEED, L.WALK_STRAFE_SPEED, (lateral - 0.5) * 2);
  }
  if (mode === "crawl") {
    if (normLocalZ < 0) return L.CRAWL_BACKWARD_SPEED;
    return lateral <= 0.5
      ? THREE.MathUtils.lerp(
          L.CRAWL_FORWARD_SPEED,
          (L.CRAWL_FORWARD_SPEED + L.CRAWL_STRAFE_SPEED) * 0.5,
          lateral * 2,
        )
      : THREE.MathUtils.lerp(
          (L.CRAWL_FORWARD_SPEED + L.CRAWL_STRAFE_SPEED) * 0.5,
          L.CRAWL_STRAFE_SPEED,
          (lateral - 0.5) * 2,
        );
  }
  if (mode === "crouch") {
    if (normLocalZ < 0) return L.CROUCH_BACKWARD_SPEED;
    return lateral <= 0.5
      ? THREE.MathUtils.lerp(
          L.CROUCH_FORWARD_SPEED,
          (L.CROUCH_FORWARD_SPEED + L.CROUCH_STRAFE_SPEED) * 0.5,
          lateral * 2,
        )
      : THREE.MathUtils.lerp(
          (L.CROUCH_FORWARD_SPEED + L.CROUCH_STRAFE_SPEED) * 0.5,
          L.CROUCH_STRAFE_SPEED,
          (lateral - 0.5) * 2,
        );
  }
  if (normLocalZ < 0) return L.WALK_BACKWARD_SPEED;
  return lateral <= 0.5
    ? THREE.MathUtils.lerp(
        L.WALK_FORWARD_SPEED,
        (L.WALK_FORWARD_SPEED + L.WALK_STRAFE_SPEED) * 0.5,
        lateral * 2,
      )
    : THREE.MathUtils.lerp(
        (L.WALK_FORWARD_SPEED + L.WALK_STRAFE_SPEED) * 0.5,
        L.WALK_STRAFE_SPEED,
        (lateral - 0.5) * 2,
      );
}

export class BiomechanicalLocomotionSolver {
  private walkPhase = 0;
  private idleTime = 0;
  private bobIntensity = 0;
  private lastYaw = 0;
  private yawVelocity = 0;
  private headBankRoll = 0;
  private breathTime = 0;
  private lastSpeed = 0;
  private inertiaPitch = 0;
  private previousPhase = 0;
  private lastStepTime = 0;
  private stopBlend = 0; // 0..1, 1 = fully stopped
  private lastOffsets: BiomechanicalOffsets = {
    worldOffsetX: 0, worldOffsetY: 0, worldOffsetZ: 0,
    swayPitch: 0, swayRoll: 0, swayYaw: 0,
    neckWorldX: 0, neckWorldY: 0, neckWorldZ: 0, headBankRoll: 0,
  };

  // smoothed gait params for blending
  private smoothedStepLength: number = UNIFIED_LOCOMOTION.GAIT.WALK.STEP_LENGTH;
  private smoothedVertical: number = UNIFIED_LOCOMOTION.GAIT.WALK.VERTICAL_AMPLITUDE;
  private smoothedLateral: number = UNIFIED_LOCOMOTION.GAIT.WALK.LATERAL_AMPLITUDE;
  private smoothedRoll: number = UNIFIED_LOCOMOTION.GAIT.WALK.MAX_ROLL_RAD;
  private smoothedPitch: number = UNIFIED_LOCOMOTION.GAIT.WALK.MAX_PITCH_RAD;
  private smoothedLateralLean = 0;

  constructor(initialYaw: number = 0) {
    this.lastYaw = initialYaw;
  }

  public reset(yaw: number = 0) {
    this.walkPhase = 0;
    locomotionState.gaitPhase = 0;
    locomotionState.isMoving = false;
    locomotionState.currentSpeed = 0;
    locomotionState.lastStepInterval = 0;
    this.idleTime = 0;
    this.bobIntensity = 0;
    this.lastYaw = yaw;
    this.yawVelocity = 0;
    this.headBankRoll = 0;
    this.breathTime = 0;
    this.lastSpeed = 0;
    this.inertiaPitch = 0;
    this.previousPhase = 0;
    this.lastStepTime = 0;
    this.stopBlend = 1;
    this.smoothedLateralLean = 0;
    this.lastOffsets.worldOffsetX = 0;
    this.lastOffsets.worldOffsetY = 0;
    this.lastOffsets.worldOffsetZ = 0;
    this.lastOffsets.swayPitch = 0;
    this.lastOffsets.swayRoll = 0;
    this.lastOffsets.swayYaw = 0;
    this.lastOffsets.neckWorldX = 0;
    this.lastOffsets.neckWorldY = 0;
    this.lastOffsets.neckWorldZ = 0;
    this.lastOffsets.headBankRoll = 0;
  }

  private emitStepCrossings(isCrouched: boolean, speed: number) {
    const next = this.walkPhase;
    const previous = this.previousPhase;
    const crossed = (target: number) =>
      previous <= next
        ? previous < target && next >= target
        : previous < target || next >= target;

    for (const target of [Math.PI * 0.5, Math.PI * 1.5]) {
      if (!crossed(target)) continue;
      const index = locomotionState.stepCount + 1;
      const interval =
        this.lastStepTime > 0
          ? Math.max(0.0001, this.idleTime - this.lastStepTime)
          : 0;
      this.lastStepTime = this.idleTime;
      locomotionState.stepCount = index;
      locomotionState.stepPhase = target;
      locomotionState.lastStepInterval = interval;

      const event: LocomotionStepEvent = {
        index,
        phase: target,
        foot: index % 2 === 0 ? "right" : "left",
        speed,
        crouching: isCrouched,
        interval,
        kind: "step",
      };
      stepSubscribers.forEach((listener) => {
        try {
          listener(event);
        } catch {
          // A misbehaving audio listener must never interrupt locomotion.
        }
      });
    }
  }

  /**
   * Update biomechanical locomotion state.
   * actualDisplacement must be the real horizontal distance traveled after
   * collision resolution in this frame. Zero when blocked/stationary.
   *
   * localMoveDirX/localMoveDirZ are optional local-space movement direction
   * components (strafe=X, forward=Z) for directional gait feel. If omitted,
   * isMovingBackward is used as fallback.
   */
  public update(
    actualDisplacement: number,
    currentSpeed: number,
    currentYaw: number,
    currentPitch: number,
    isCrouched: boolean,
    frameDelta: number,
    verticalBobScale: number = 1.0,
    additionalLateralSway: number = 0.0,
    additionalRollSway: number = 0.0,
    verticalVelocity: number = 0.0,
    isMovingBackward: boolean = false,
    localMoveDirX: number = 0,
    localMoveDirZ: number = isMovingBackward ? -1 : 1,
    isSprinting: boolean = false,
    motionStrength: number = 1.0,
    stepLengthScale: number = 1.0,
  ): BiomechanicalOffsets {
    this.idleTime += frameDelta;
    this.breathTime += frameDelta;
    const isMoving = actualDisplacement > 0.0001 && currentSpeed > 0.05;
    locomotionState.isMoving = isMoving;
    locomotionState.currentSpeed = currentSpeed;
    locomotionState.isCrouching = isCrouched;

    const mode: LocomotionMode = isCrouched ? "crouch" : isSprinting ? "run" : "walk";
    const walkGait = UNIFIED_LOCOMOTION.GAIT.WALK;
    const runGait = UNIFIED_LOCOMOTION.GAIT.RUN;
    // Sprint input requests acceleration; running gait follows actual speed,
    // avoiding a long running stride while the body is still walking slowly.
    const runBlend = mode === "run"
      ? THREE.MathUtils.smoothstep(currentSpeed, UNIFIED_LOCOMOTION.WALK_FORWARD_SPEED, UNIFIED_LOCOMOTION.RUN_FORWARD_SPEED * 0.82)
      : 0;
    const gait = mode === "crouch" ? UNIFIED_LOCOMOTION.GAIT.CROUCH : {
      STEP_LENGTH: THREE.MathUtils.lerp(walkGait.STEP_LENGTH, runGait.STEP_LENGTH, runBlend),
      VERTICAL_AMPLITUDE: THREE.MathUtils.lerp(walkGait.VERTICAL_AMPLITUDE, runGait.VERTICAL_AMPLITUDE, runBlend),
      LATERAL_AMPLITUDE: THREE.MathUtils.lerp(walkGait.LATERAL_AMPLITUDE, runGait.LATERAL_AMPLITUDE, runBlend),
      MAX_ROLL_RAD: THREE.MathUtils.lerp(walkGait.MAX_ROLL_RAD, runGait.MAX_ROLL_RAD, runBlend),
      MAX_PITCH_RAD: THREE.MathUtils.lerp(walkGait.MAX_PITCH_RAD, runGait.MAX_PITCH_RAD, runBlend),
    };

    const localLen = Math.hypot(localMoveDirX, localMoveDirZ);
    const normLocalX = localLen > 0.0001 ? localMoveDirX / localLen : 0;
    const normLocalZ = localLen > 0.0001 ? localMoveDirZ / localLen : (isMovingBackward ? -1 : 1);
    const forwardness = normLocalZ; // 1 forward, -1 backward, 0 pure lateral
    const sidewaysness = Math.abs(normLocalX);

    // Directional gait adjustments per spec
    let dirVerticalScale = 1.0;
    let dirStepLengthScale = 1.0;
    let dirLateralLeanTarget = 0;
    if (sidewaysness > 0.001 && Math.abs(forwardness) < 0.35) {
      // Pure sideways: the directional lean replaces most of the gait roll so
      // total roll stays inside the 0.35 deg comfort limit.
      dirVerticalScale = 0.6;
      dirLateralLeanTarget = THREE.MathUtils.clamp(normLocalX, -1, 1) * THREE.MathUtils.degToRad(0.25);
    } else if (forwardness < -0.35) {
      // Backward
      dirVerticalScale = 0.8;
      dirStepLengthScale = 0.75; // shorter, controlled steps
    } else if (forwardness > 0.35 && sidewaysness > 0.35) {
      // Diagonal - blend
      const diag = sidewaysness;
      dirVerticalScale = THREE.MathUtils.lerp(1.0, 0.75, diag * 0.5);
    }

    const targetStepLength: number =
      gait.STEP_LENGTH * dirStepLengthScale * Math.max(0.2, stepLengthScale);
    const targetVertical: number = gait.VERTICAL_AMPLITUDE * dirVerticalScale * verticalBobScale;
    const targetLateral: number = gait.LATERAL_AMPLITUDE;
    const targetRoll: number = gait.MAX_ROLL_RAD;
    const targetPitch: number = gait.MAX_PITCH_RAD;

    const paramBlend = 1 - Math.exp(-8.0 * frameDelta);
    this.smoothedStepLength = THREE.MathUtils.lerp(this.smoothedStepLength, targetStepLength, paramBlend);
    this.smoothedVertical = THREE.MathUtils.lerp(this.smoothedVertical, targetVertical, paramBlend);
    this.smoothedLateral = THREE.MathUtils.lerp(this.smoothedLateral, targetLateral, paramBlend);
    this.smoothedRoll = THREE.MathUtils.lerp(this.smoothedRoll, targetRoll, paramBlend);
    this.smoothedPitch = THREE.MathUtils.lerp(this.smoothedPitch, targetPitch, paramBlend);
    this.smoothedLateralLean = THREE.MathUtils.lerp(this.smoothedLateralLean, dirLateralLeanTarget, 1 - Math.exp(-10 * frameDelta));

    // Intensity: fade with how much of this mode+direction's intended speed the
    // player actually has, so strafing/backing gait keeps its documented amplitude.
    const refSpeed = directionalReferenceSpeed(mode, normLocalX, normLocalZ);
    const speedFactor = THREE.MathUtils.clamp(currentSpeed / Math.max(0.01, refSpeed), 0, 1.4);
    const targetIntensity = isMoving ? THREE.MathUtils.clamp(speedFactor, 0, 1.15) : 0.0;

    const envelopeRate = isMoving ? UNIFIED_LOCOMOTION.BOB_ATTACK_RATE : UNIFIED_LOCOMOTION.BOB_DECAY_RATE;
    this.bobIntensity = THREE.MathUtils.lerp(
      this.bobIntensity,
      targetIntensity,
      1 - Math.exp(-envelopeRate * frameDelta),
    );
    if (!isMoving && this.bobIntensity < 0.0002) {
      this.bobIntensity = 0;
    }

    // Advance gait phase by actual distance traveled. Never advance when
    // stationary/blocked, and never when a single frame carries a teleport or
    // depenetration jump rather than a real step.
    if (
      isMoving &&
      actualDisplacement > 0.0001 &&
      actualDisplacement <= UNIFIED_LOCOMOTION.MAX_GAIT_FRAME_DISPLACEMENT
    ) {
      const stepLength = Math.max(0.2, this.smoothedStepLength);
      // One full gait cycle = 2 steps = 2*stepLength distance
      const cycleLength = stepLength * 2.0;
      this.walkPhase += (actualDisplacement / cycleLength) * (2 * Math.PI);
      this.walkPhase %= (2 * Math.PI);
      this.emitStepCrossings(isCrouched, currentSpeed);
      this.stopBlend = 0;
      locomotionState.gaitPhase = this.walkPhase;
    } else {
      // When stopped, blend offsets back to zero over 0.15-0.2s
      this.stopBlend = Math.min(1, this.stopBlend + frameDelta / 0.18);
    }
    this.previousPhase = this.walkPhase;

    const intensity = this.bobIntensity * THREE.MathUtils.clamp(motionStrength, 0, 1);
    let localOffsetX = 0;
    let localOffsetY = 0;
    let localOffsetZ = 0;
    let swayPitch = 0;
    let swayRoll = 0;
    let swayYaw = 0;

    if (intensity > 0.0001) {
      const phase = this.walkPhase;
      // Vertical: once per step (2x per cycle) - sin(2*phase)
      localOffsetY = Math.sin(2 * Math.PI * (phase / (Math.PI * 2)) * 2) * this.smoothedVertical * intensity;
      // Lateral: alternates left/right, full cycle every 2 steps = once per 2pi cycle
      localOffsetX = Math.sin(phase) * this.smoothedLateral * intensity + additionalLateralSway * intensity;
      localOffsetZ = Math.sin(phase * 2) * UNIFIED_LOCOMOTION.BOB_FORWARD * intensity;

      swayPitch += Math.sin(phase * 2) * this.smoothedPitch * intensity;
      const lateralRollScale = 1 - 0.6 * sidewaysness;
      swayRoll +=
        Math.cos(phase) * this.smoothedRoll * lateralRollScale * intensity +
        additionalRollSway * intensity;
      swayYaw += Math.sin(phase) * UNIFIED_LOCOMOTION.SWAY_YAW * intensity;

      // Postural lean based on vertical slope (stairs/hills)
      if (Math.abs(verticalVelocity) > 0.05) {
        swayPitch -= verticalVelocity * 0.03 * intensity;
        localOffsetY += Math.abs(verticalVelocity) * 0.008 * intensity;
      }
    }

    // Directional lean for sideways movement (small, stable horizon)
    swayRoll += this.smoothedLateralLean * intensity;

    // Torso inertia on acceleration / braking
    const speedAcceleration = (currentSpeed - this.lastSpeed) / Math.max(0.0001, frameDelta);
    this.lastSpeed = currentSpeed;
    const targetInertiaPitch = THREE.MathUtils.clamp(
      -speedAcceleration * UNIFIED_LOCOMOTION.INERTIA_TRACK_GAIN,
      -UNIFIED_LOCOMOTION.INERTIA_MAX_TILT_RAD,
      UNIFIED_LOCOMOTION.INERTIA_MAX_TILT_RAD,
    );
    this.inertiaPitch = THREE.MathUtils.damp(this.inertiaPitch, targetInertiaPitch, 7.5, frameDelta);
    swayPitch += this.inertiaPitch;

    // Transform local translational offsets into world space by player yaw
    const worldOffsetX = Math.cos(currentYaw) * localOffsetX - Math.sin(currentYaw) * localOffsetZ;
    const worldOffsetY = localOffsetY;
    const worldOffsetZ = -Math.sin(currentYaw) * localOffsetX - Math.cos(currentYaw) * localOffsetZ;

    // Angular yaw velocity & head banking counter-roll
    let deltaYaw = currentYaw - this.lastYaw;
    while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    this.lastYaw = currentYaw;

    const instYawVel = deltaYaw / Math.max(0.0001, frameDelta);
    this.yawVelocity = THREE.MathUtils.damp(this.yawVelocity, instYawVel, UNIFIED_LOCOMOTION.YAW_DAMPING, frameDelta);
    const targetBankRoll = THREE.MathUtils.clamp(
      -this.yawVelocity * UNIFIED_LOCOMOTION.HEAD_BANK_ROLL_SCALE,
      -UNIFIED_LOCOMOTION.MAX_HEAD_BANK_ROLL,
      UNIFIED_LOCOMOTION.MAX_HEAD_BANK_ROLL,
    );
    this.headBankRoll = THREE.MathUtils.damp(this.headBankRoll, targetBankRoll, 10.0, frameDelta);

    // Cervical neck-pivot kinematics
    const cosPitch = Math.cos(currentPitch);
    const sinPitch = Math.sin(currentPitch);
    const neckLocalY = -0.08 * (1.0 - cosPitch) + 0.06 * sinPitch;
    const neckLocalZ = 0.08 * sinPitch - 0.06 * (1.0 - cosPitch);
    const neckWorldX = -Math.sin(currentYaw) * neckLocalZ;
    const neckWorldY = neckLocalY;
    const neckWorldZ = -Math.cos(currentYaw) * neckLocalZ;

    let result: BiomechanicalOffsets = {
      worldOffsetX,
      worldOffsetY,
      worldOffsetZ,
      swayPitch,
      swayRoll,
      swayYaw,
      neckWorldX,
      neckWorldY,
      neckWorldZ,
      headBankRoll: this.headBankRoll,
    };

    // When stopped, blend all offsets back to zero over ~0.15-0.2s
    if (!isMoving && this.stopBlend > 0) {
      const t = THREE.MathUtils.smoothstep(this.stopBlend, 0, 1);
      const fade = 1 - t;
      result = {
        worldOffsetX: this.lastOffsets.worldOffsetX * fade,
        worldOffsetY: this.lastOffsets.worldOffsetY * fade,
        worldOffsetZ: this.lastOffsets.worldOffsetZ * fade,
        swayPitch: this.lastOffsets.swayPitch * fade,
        swayRoll: this.lastOffsets.swayRoll * fade,
        swayYaw: this.lastOffsets.swayYaw * fade,
        neckWorldX: this.lastOffsets.neckWorldX * fade,
        neckWorldY: this.lastOffsets.neckWorldY * fade,
        neckWorldZ: this.lastOffsets.neckWorldZ * fade,
        headBankRoll: this.lastOffsets.headBankRoll * fade,
      };
      if (this.stopBlend >= 1) {
        result.worldOffsetX = result.worldOffsetY = result.worldOffsetZ = 0;
        result.swayPitch = result.swayRoll = result.swayYaw = 0;
        result.neckWorldX = result.neckWorldY = result.neckWorldZ = 0;
        result.headBankRoll = 0;
      }
    } else if (isMoving) {
      this.lastOffsets = { ...result };
    } else {
      // not moving but stopBlend == 0 (just stopped) - capture and start fade
      this.lastOffsets = { ...result };
      this.stopBlend = 0.0001;
    }

    // Settled breathing is positional and very small; it fades in after gait
    // settles, without rolling the horizon or changing the investigator's pose.
    if (!isMoving && this.stopBlend > 0 && locomotionState.grounded) {
      const idle = THREE.MathUtils.smoothstep(this.stopBlend, 0, 1) * (isCrouched ? 0.6 : 1);
      const lateral = Math.sin(this.breathTime * Math.PI * 2 * UNIFIED_LOCOMOTION.BREATH_SECONDARY_HZ) * UNIFIED_LOCOMOTION.BREATH_LATERAL_METERS * idle;
      result.worldOffsetX += Math.cos(currentYaw) * lateral;
      result.worldOffsetZ -= Math.sin(currentYaw) * lateral;
      result.worldOffsetY += Math.sin(this.breathTime * Math.PI * 2 * UNIFIED_LOCOMOTION.BREATH_PRIMARY_HZ) * UNIFIED_LOCOMOTION.BREATH_BOB_METERS * idle;
    }

    // Apply global motion strength (0 disables additive locomotion camera motion).
    const ms = THREE.MathUtils.clamp(motionStrength, 0, 1);
    if (ms < 0.999) {
      result.worldOffsetX *= ms;
      result.worldOffsetY *= ms;
      result.worldOffsetZ *= ms;
      result.swayPitch *= ms;
      result.swayRoll *= ms;
      result.swayYaw *= ms;
      result.neckWorldX *= ms;
      result.neckWorldY *= ms;
      result.neckWorldZ *= ms;
      result.headBankRoll *= ms;
    }

    // Vestibular stabilisation keeps ordinary walking/turning horizons level.
    // Position, stride, yaw and pitch still carry the gait; explicit injury and
    // traversal reactions remain additive after this ordinary-motion stage.
    result.swayRoll = 0;
    result.headBankRoll = 0;
    // One injury gait for every camera. This changes alternate steps rather
    // than adding a constant lean, and obeys both comfort controls.
    const injuryMotion = getExpeditionSettings().injuryCameraEffects
      ? getCondition().gaitAsymmetry * ms * this.bobIntensity : 0;
    result.worldOffsetY -= Math.max(0, Math.sin(this.walkPhase)) * injuryMotion * 0.012;
    result.swayRoll += Math.sin(this.walkPhase) * injuryMotion * 0.009;
    result.swayPitch += Math.max(0, Math.sin(this.walkPhase)) * injuryMotion * 0.004;
    return result;
  }

  public getWalkPhase(): number {
    return this.walkPhase;
  }

  public getBobIntensity(): number {
    return this.bobIntensity;
  }
}
