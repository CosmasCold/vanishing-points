import * as THREE from "three";

/**
 * Centralized, shared tuning parameters for the handheld flashlight motion
 * across all Vanishing Points cases and the Archive.
 *
 * OPTICS ARE NOT CONFIGURED HERE. Intensity, beam angle, falloff, colour,
 * shadow resolution and bias live with the SpotLight in `FlashlightRig` /
 * `ArchivePocketFlashlight`.
 */
export interface FlashlightMotionTuning {
  /** Master motion multiplier (default 1.0) */
  intensityMultiplier: number;
  /** Idle breathing angular sway amplitude in degrees (0.4–0.8° recommended) */
  idleBreathAmpDeg: number;
  /** Idle breathing frequency in Hz (~0.23 Hz ≈ 4.3s cycle, 3–5s range) */
  breathFrequency: number;
  /** Idle irregular hand drift amplitude in degrees (0.2–0.4° recommended) */
  idleHandDriftDeg: number;
  /** Idle hand positional movement in meters (0.01–0.02 m = 1–2 cm) */
  idlePosAmp: number;
  /** Walking angular sway amplitude in degrees (1.0–1.8° recommended) */
  walkSwayAmpDeg: number;
  /** Walking vertical hand motion in meters (0.02–0.04 m = 2–4 cm) */
  walkVerticalAmp: number;
  /** Running angular sway amplitude in degrees (2.0–3.5° recommended) */
  runSwayAmpDeg: number;
  /** Running vertical hand motion in meters (0.04–0.07 m = 4–7 cm) */
  runVerticalAmp: number;
  /** Turn-lag inertia strength multiplier (default 1.0) */
  turnLagStrength: number;
  /** Second-order spring damping ratio ζ (0.65–0.95; <1 gives subtle overshoot) */
  springDamping: number;
  /** Residual inertia settling time when stopping, in seconds (0.4–0.8s) */
  settlingTime: number;
  /** Hard ceiling on composed angular displacement in degrees */
  maxAngularDeg: number;
  /** Master multiplier for positional sway amplitude (default 1.0) */
  positionalSwayAmp: number;
}

export const DEFAULT_FLASHLIGHT_MOTION_TUNING: FlashlightMotionTuning = {
  intensityMultiplier: 1.0,
  idleBreathAmpDeg: 0.62,
  breathFrequency: 0.23,
  idleHandDriftDeg: 0.32,
  idlePosAmp: 0.015,
  walkSwayAmpDeg: 1.45,
  walkVerticalAmp: 0.032,
  runSwayAmpDeg: 2.80,
  runVerticalAmp: 0.056,
  turnLagStrength: 1.0,
  springDamping: 0.76,
  settlingTime: 0.58,
  maxAngularDeg: 4.5,
  positionalSwayAmp: 1.0,
};

const sharedTuning: FlashlightMotionTuning = { ...DEFAULT_FLASHLIGHT_MOTION_TUNING };

export function getFlashlightMotionTuning(): FlashlightMotionTuning {
  return sharedTuning;
}

export function setFlashlightMotionTuning(patch: Partial<FlashlightMotionTuning>): FlashlightMotionTuning {
  Object.assign(sharedTuning, patch);
  return sharedTuning;
}

export function resetFlashlightMotionTuning(): FlashlightMotionTuning {
  Object.assign(sharedTuning, DEFAULT_FLASHLIGHT_MOTION_TUNING);
  return sharedTuning;
}

if (typeof window !== "undefined" && process.env.NODE_ENV === "development") {
  (window as unknown as {
    __flashlightMotionTuning?: {
      get: typeof getFlashlightMotionTuning;
      set: typeof setFlashlightMotionTuning;
      reset: typeof resetFlashlightMotionTuning;
    };
  }).__flashlightMotionTuning = {
    get: getFlashlightMotionTuning,
    set: setFlashlightMotionTuning,
    reset: resetFlashlightMotionTuning,
  };
}

/**
 * Per-environment profile multipliers / defaults.
 * Both Archive and exterior cases inherit the same physical handheld model;
 * the Archive uses slightly tighter interior clearances while keeping the
 * full breathing, drift, gait, and inertia mechanics clearly visible.
 */
export interface FlashlightMotionConfig {
  intensityMultiplier?: number;
  walkFrequency?: number;
  crouchScale?: number;
  targetLagFactor?: number;
  /** Optional profile scale applied on top of shared tuning (default 1.0) */
  profileScale?: number;
}

export const ARCHIVE_MOTION_PROFILE: FlashlightMotionConfig = {
  intensityMultiplier: 1.0,
  walkFrequency: 6.0,
  crouchScale: 0.5,
  targetLagFactor: 0.65,
  profileScale: 0.85,
};

export const EXTERIOR_MOTION_PROFILE: FlashlightMotionConfig = {
  intensityMultiplier: 1.0,
  walkFrequency: 6.2,
  crouchScale: 0.5,
  targetLagFactor: 1.0,
  profileScale: 1.0,
};

export interface FlashlightMotionUpdateInputs {
  delta: number;
  speed: number;
  isMoving?: boolean;
  isSprinting?: boolean;
  isCrouched?: boolean;
  isSwimming?: boolean;
  underwaterBlend?: number;
  /** Monotonic footfall index from `locomotionState.stepCount`. */
  stepCount?: number;
  /** Seconds between the last two real footfalls (`locomotionState.lastStepInterval`). */
  stepInterval?: number;
  /**
   * Continuous gait phase in radians from the shared locomotion solver
   * (`locomotionState.gaitPhase`). Keeping the hand on the same phase as the
   * camera guarantees the torch dips on the step the body actually takes.
   */
  stepPhase?: number;
  /** Master switch. When false the rig settles smoothly to rest. */
  enabled?: boolean;
}

/**
 * Small intentional lag of the carried torch behind the torso gait (~29 ms at
 * walking cadence). The hand follows the shoulder rather than leading it.
 */
export const FLASHLIGHT_GAIT_PHASE_OFFSET = 0.18;

const MAX_POSITION_OFFSET = 0.085; // 8.5 cm hard safety cap
const SPRING_SUBSTEP = 1 / 120;

/** Deterministic integer hash -> [0,1). No allocation, no trig. */
function hash1(n: number): number {
  let h = Math.imul(n | 0, 0x27d4eb2d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** Smooth cubic-interpolated value noise, aperiodic and free of frame jitter. */
function noise1(x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const a = hash1(i);
  const b = hash1(i + 1);
  return a + (b - a) * u;
}

/** Zero-allocation 2nd-order damped spring state for a single scalar channel. */
class SpringChannel {
  public value = 0;
  public velocity = 0;

  public step(target: number, omega: number, zeta: number, dt: number): void {
    // Sub-step so stability and overshoot are identical at 30, 60, and 144 fps.
    let remaining = dt;
    const k = omega * omega;
    const c = 2 * zeta * omega;
    while (remaining > 1e-6) {
      const h = remaining > SPRING_SUBSTEP ? SPRING_SUBSTEP : remaining;
      const accel = k * (target - this.value) - c * this.velocity;
      this.velocity += accel * h;
      this.value += this.velocity * h;
      remaining -= h;
    }
  }

  public reset(): void {
    this.value = 0;
    this.velocity = 0;
  }
}

/**
 * Shared second-order turning inertia controller.
 *
 * Computes camera-local angular delta each frame and drives a spring-damper
 * so fast pans cause the held flashlight to lag behind, catch up smoothly,
 * exhibit subtle controlled overshoot (when `springDamping < 1`), and settle.
 *
 * Allocation-free and frame-rate independent.
 */
export class FlashlightTurnInertia {
  private prevCamQuat = new THREE.Quaternion();
  private deltaQuat = new THREE.Quaternion();
  private lagEuler = new THREE.Euler(0, 0, 0, "YXZ");
  private ready = false;

  private pitchLag = new SpringChannel();
  private yawLag = new SpringChannel();
  private rollLag = new SpringChannel();

  public readonly offsetQuat = new THREE.Quaternion();

  public update(cameraQuat: THREE.Quaternion, delta: number, tuning: FlashlightMotionTuning = sharedTuning): THREE.Quaternion {
    const dt = Math.min(delta, 0.05);
    if (!this.ready || dt <= 0) {
      this.prevCamQuat.copy(cameraQuat);
      this.ready = true;
      this.offsetQuat.identity();
      return this.offsetQuat;
    }

    // Local camera delta: prev^-1 * curr
    this.deltaQuat.copy(this.prevCamQuat).invert().multiply(cameraQuat);
    this.prevCamQuat.copy(cameraQuat);

    this.lagEuler.setFromQuaternion(this.deltaQuat, "YXZ");

    const strength = THREE.MathUtils.clamp(tuning.turnLagStrength, 0, 2.5);
    const maxRad = THREE.MathUtils.degToRad(Math.max(1.0, tuning.maxAngularDeg));
    const zeta = THREE.MathUtils.clamp(tuning.springDamping, 0.45, 1.4);
    const omega = 13.5;

    // Camera turned by +delta -> hand lags behind by -delta * gain
    const injectScale = 0.55 * strength;
    this.pitchLag.value = THREE.MathUtils.clamp(this.pitchLag.value - this.lagEuler.x * injectScale, -maxRad, maxRad);
    this.yawLag.value = THREE.MathUtils.clamp(this.yawLag.value - this.lagEuler.y * injectScale, -maxRad, maxRad);
    this.rollLag.value = THREE.MathUtils.clamp(this.rollLag.value - this.lagEuler.y * injectScale * 0.38, -maxRad, maxRad);

    this.pitchLag.step(0, omega, zeta, dt);
    this.yawLag.step(0, omega, zeta, dt);
    this.rollLag.step(0, omega * 0.9, zeta, dt);

    this.lagEuler.set(
      THREE.MathUtils.clamp(this.pitchLag.value, -maxRad, maxRad),
      THREE.MathUtils.clamp(this.yawLag.value, -maxRad, maxRad),
      THREE.MathUtils.clamp(this.rollLag.value, -maxRad, maxRad),
      "YXZ",
    );
    this.offsetQuat.setFromEuler(this.lagEuler);
    return this.offsetQuat;
  }

  public reset(): void {
    this.ready = false;
    this.pitchLag.reset();
    this.yawLag.reset();
    this.rollLag.reset();
    this.offsetQuat.identity();
  }
}

/**
 * Shared handheld flashlight motion solver.
 *
 * Combines independent physical layers:
 * 1. Idle respiratory cycle (~3–5s) with organic breath-to-breath variation.
 * 2. Extended-arm instability (multi-octave smooth noise wander & wrist corrections).
 * 3. Footstep-synchronized walking/running gait with per-stride variation.
 * 4. Smooth acceleration ramp-up and residual-inertia deceleration settling (0.4–0.8s).
 * 5. Second-order spring-damped arm mass response.
 *
 * Deterministic and allocation-free. Never modifies the player camera.
 */
export class FlashlightMotionSolver {
  private profile: Required<FlashlightMotionConfig>;
  private time = 0;
  private gaitPhase = 0;
  private gaitInterval = 0;
  private lastStepCount = -1;
  private smoothSpeed = 0;
  private gaitEnvelope = 0;
  private runBlend = 0;
  private enableBlend = 1;

  // Second-order spring channels for physical arm mass on start/stop/gait
  private posXSpring = new SpringChannel();
  private posYSpring = new SpringChannel();
  private posZSpring = new SpringChannel();
  private pitchSpring = new SpringChannel();
  private yawSpring = new SpringChannel();
  private rollSpring = new SpringChannel();

  /** Read-only view of the hand's gait phase, for diagnostics/tests. */
  public get phaseRadians(): number {
    return this.gaitPhase;
  }

  public readonly positionOffset = new THREE.Vector3();
  public readonly targetOffset = new THREE.Vector3();
  public readonly rotationOffset = new THREE.Euler(0, 0, 0, "YXZ");
  public readonly rotationOffsetQuat = new THREE.Quaternion();

  constructor(profile: FlashlightMotionConfig = EXTERIOR_MOTION_PROFILE) {
    this.profile = {
      intensityMultiplier: profile.intensityMultiplier ?? 1.0,
      walkFrequency: profile.walkFrequency ?? 6.2,
      crouchScale: profile.crouchScale ?? 0.5,
      targetLagFactor: profile.targetLagFactor ?? 1.0,
      profileScale: profile.profileScale ?? 1.0,
    };
  }

  public update(inputs: FlashlightMotionUpdateInputs): void {
    const frameDelta = Math.min(inputs.delta, 0.05);
    if (frameDelta <= 0) return;

    const tuning = sharedTuning;
    const prof = this.profile;

    const wantsMotion = inputs.enabled !== false;
    this.enableBlend = THREE.MathUtils.damp(this.enableBlend, wantsMotion ? 1 : 0, 9, frameDelta);
    if (!wantsMotion && this.enableBlend < 0.003) {
      this.enableBlend = 0;
      this.positionOffset.set(0, 0, 0);
      this.targetOffset.set(0, 0, 0);
      this.rotationOffset.set(0, 0, 0);
      this.rotationOffsetQuat.identity();
      return;
    }

    this.time += frameDelta;

    // Smooth speed tracking for acceleration & deceleration
    this.smoothSpeed = THREE.MathUtils.lerp(
      this.smoothSpeed,
      inputs.speed,
      1 - Math.exp(-10 * frameDelta),
    );

    const isCrouched = inputs.isCrouched ?? false;
    const isSprinting = inputs.isSprinting ?? this.smoothSpeed > 2.4;
    const crouchFactor = isCrouched ? prof.crouchScale : 1.0;

    // Smoothly blend walk <-> run based on actual speed & sprint state
    const targetRunBlend = isSprinting
      ? THREE.MathUtils.clamp((this.smoothSpeed - 1.5) / 1.6, 0.35, 1.0)
      : THREE.MathUtils.clamp((this.smoothSpeed - 1.8) / 1.4, 0.0, 1.0);
    this.runBlend = THREE.MathUtils.damp(this.runBlend, targetRunBlend, 7.5, frameDelta);

    // Gait envelope: ramps up with movement speed, settles over `tuning.settlingTime` (0.4–0.8s)
    const targetMoveWeight = THREE.MathUtils.clamp(this.smoothSpeed / 0.85, 0, 1);
    const settling = THREE.MathUtils.clamp(tuning.settlingTime, 0.2, 1.5);
    const envelopeRate = targetMoveWeight > this.gaitEnvelope ? 8.0 : 3.0 / settling;
    this.gaitEnvelope = THREE.MathUtils.damp(this.gaitEnvelope, targetMoveWeight, envelopeRate, frameDelta);
    if (targetMoveWeight === 0 && this.gaitEnvelope < 0.002) {
      this.gaitEnvelope = 0;
    }

    const moveWeight = this.gaitEnvelope;
    const underwaterBlend = inputs.underwaterBlend ?? (inputs.isSwimming ? 1.0 : 0.0);
    const landWeight = 1.0 - THREE.MathUtils.clamp(underwaterBlend, 0, 1);

    // =======================================================================
    // 1. IDLE — visible breathing (~3–5s) + extended-arm instability
    // =======================================================================
    const breathOmega = tuning.breathFrequency * Math.PI * 2;
    // Slight organic period & depth variation between consecutive breaths
    const breathPhaseJitter = (noise1(this.time * 0.055 + 3.1) - 0.5) * 0.45;
    const breathPhase = this.time * breathOmega + breathPhaseJitter;
    const breathDepth = 0.78 + 0.22 * (noise1(this.time * 0.041 + 12.3) - 0.5) * 2.0;

    // Asymmetric respiratory wave: gentle inhale lift, softer exhale settle
    const breathLift = (Math.sin(breathPhase) * 0.85 + Math.sin(breathPhase * 2.0 - 0.45) * 0.15) * breathDepth;
    const breathLat = Math.cos(breathPhase * 0.92 + 0.4) * 0.68 * breathDepth;
    const breathSurge = Math.sin(breathPhase * 0.96 - 0.3) * 0.45 * breathDepth;

    // Multi-octave smooth procedural noise for extended-arm instability
    const wanderYaw = (noise1(this.time * 0.21 + 4.7) - 0.5) * 1.25
      + (noise1(this.time * 0.43 + 19.2) - 0.5) * 0.65
      + (noise1(this.time * 0.78 + 41.8) - 0.5) * 0.28;
    const wanderPitch = (noise1(this.time * 0.18 + 21.3) - 0.5) * 1.15
      + (noise1(this.time * 0.39 + 58.9) - 0.5) * 0.55
      + (noise1(this.time * 0.72 + 73.4) - 0.5) * 0.24;
    const wanderRoll = (noise1(this.time * 0.16 + 91.7) - 0.5) * 1.15
      + (noise1(this.time * 0.35 + 7.1) - 0.5) * 0.48;

    // Occasional gentle re-aiming correction
    const correctionWave = Math.tanh((noise1(this.time * 0.28 + 33.3) - 0.5) * 2.6) * 0.42;

    const breathRad = THREE.MathUtils.degToRad(tuning.idleBreathAmpDeg);
    const driftRad = THREE.MathUtils.degToRad(tuning.idleHandDriftDeg);
    const idlePosScale = tuning.idlePosAmp * tuning.positionalSwayAmp;

    const idlePitch = breathLift * breathRad + (wanderPitch + correctionWave * 0.6) * driftRad;
    const idleYaw = breathLat * breathRad * 0.65 + (wanderYaw + correctionWave) * driftRad;
    const idleRoll = breathLat * breathRad * 0.55 + wanderRoll * driftRad * 0.85;

    const idlePosX = (breathLat * 0.65 + wanderYaw * 0.75) * idlePosScale;
    const idlePosY = (breathLift * 0.85 + wanderPitch * 0.55) * idlePosScale;
    const idlePosZ = (breathSurge * 0.6 + wanderPitch * 0.25) * idlePosScale;

    // =======================================================================
    // 2. WALKING & RUNNING — footstep-synchronized gait with stride variation
    // =======================================================================
    if (inputs.stepCount !== undefined && inputs.stepCount !== this.lastStepCount) {
      this.lastStepCount = inputs.stepCount;
      const interval = inputs.stepInterval ?? 0;
      if (interval > 0.16 && interval < 2.2) {
        this.gaitInterval = this.gaitInterval > 0
          ? THREE.MathUtils.lerp(this.gaitInterval, interval, 0.45)
          : interval;
        const snapped = Math.round(this.gaitPhase / Math.PI) * Math.PI;
        if (Math.abs(this.gaitPhase - snapped) < 0.35) {
          this.gaitPhase = snapped;
        }
      }
    }

    const usingRealStride = this.gaitInterval > 0.16;
    if (moveWeight > 0.002) {
      // Advance phase even during residual deceleration so the arm finishes its stride
      const baseRate = usingRealStride
        ? Math.PI / this.gaitInterval
        : prof.walkFrequency * (1.0 + 0.38 * this.runBlend);
      const rate = baseRate * (0.45 + 0.55 * moveWeight);
      this.gaitPhase = (this.gaitPhase + frameDelta * rate) % (Math.PI * 2);

      // Lock onto the shared camera gait phase, keeping only the small hand lag.
      if (inputs.stepPhase !== undefined) {
        const target = inputs.stepPhase + FLASHLIGHT_GAIT_PHASE_OFFSET;
        let error = target - this.gaitPhase;
        while (error > Math.PI) error -= Math.PI * 2;
        while (error < -Math.PI) error += Math.PI * 2;
        this.gaitPhase = (this.gaitPhase + error * (1 - Math.exp(-12 * frameDelta))) % (Math.PI * 2);
      }
    }
    const gp = this.gaitPhase;

    // Non-repetitive stride variation (stronger while running so it never looks mechanical)
    const strideIrregularity = 1.0 + (noise1(this.time * 1.15 + gp * 0.32) - 0.5) * (0.18 + 0.26 * this.runBlend);
    const gaitAngRad = THREE.MathUtils.degToRad(
      THREE.MathUtils.lerp(tuning.walkSwayAmpDeg, tuning.runSwayAmpDeg, this.runBlend),
    ) * crouchFactor * strideIrregularity;
    const gaitVertM = THREE.MathUtils.lerp(tuning.walkVerticalAmp, tuning.runVerticalAmp, this.runBlend)
      * crouchFactor * strideIrregularity * tuning.positionalSwayAmp;
    const gaitLatM = gaitVertM * (0.76 + 0.12 * this.runBlend);

    // Smooth human gait wave: dip on footfall, rise on push-off, alternating lateral sway
    const stepDip = Math.cos(gp * 2.0) * 0.5 - 0.5; // -1 at footfall, 0 at apex
    const stepPitchWave = Math.sin(gp * 2.0 - 0.35);
    const stepLateralWave = Math.sin(gp + 0.28);
    const stepYawWave = Math.sin(gp + 0.42) + 0.25 * Math.sin(gp * 2.0 + 0.7);
    const stepRollWave = Math.cos(gp + 0.2);

    const gaitPosX = stepLateralWave * gaitLatM;
    const gaitPosY = stepDip * gaitVertM;
    const gaitPosZ = Math.cos(gp * 2.0 + 0.4) * gaitVertM * 0.32;

    const gaitPitch = (stepPitchWave * 0.78 + stepDip * 0.22) * gaitAngRad;
    const gaitYaw = stepYawWave * gaitAngRad * (0.68 + 0.22 * this.runBlend);
    const gaitRoll = stepRollWave * gaitAngRad * (0.48 + 0.18 * this.runBlend);

    // =======================================================================
    // 3. UNDERWATER — buoyant drift replaces the gait
    // =======================================================================
    const waterDriftX = Math.sin(this.time * 0.8) * 0.015;
    const waterDriftY = Math.cos(this.time * 0.65) * 0.018;
    const waterDriftZ = Math.sin(this.time * 0.5) * 0.008;

    // =======================================================================
    // 4. LAYERED COMPOSITION + SPRING-DAMPED PHYSICAL ARM RESPONSE
    // =======================================================================
    // Breathing & hand instability ALWAYS continue underneath locomotion!
    const rawPosX = idlePosX + gaitPosX * moveWeight;
    const rawPosY = idlePosY + gaitPosY * moveWeight;
    const rawPosZ = idlePosZ + gaitPosZ * moveWeight;

    const rawPitch = (idlePitch + gaitPitch * moveWeight) * landWeight;
    const rawYaw = (idleYaw + gaitYaw * moveWeight) * landWeight;
    const rawRoll = (idleRoll + gaitRoll * moveWeight) * landWeight;

    const scale = this.enableBlend * tuning.intensityMultiplier * prof.intensityMultiplier * prof.profileScale;
    const zeta = THREE.MathUtils.clamp(tuning.springDamping, 0.45, 1.4);
    const armOmega = 24.0;

    this.posXSpring.step(THREE.MathUtils.lerp(waterDriftX, rawPosX, landWeight) * scale, armOmega, zeta, frameDelta);
    this.posYSpring.step(THREE.MathUtils.lerp(waterDriftY, rawPosY, landWeight) * scale, armOmega, zeta, frameDelta);
    this.posZSpring.step(THREE.MathUtils.lerp(waterDriftZ, rawPosZ, landWeight) * scale, armOmega, zeta, frameDelta);

    this.pitchSpring.step(rawPitch * scale, armOmega, zeta, frameDelta);
    this.yawSpring.step(rawYaw * scale, armOmega, zeta, frameDelta);
    this.rollSpring.step(rawRoll * scale, armOmega, zeta, frameDelta);

    const posClamp = (v: number) => THREE.MathUtils.clamp(v, -MAX_POSITION_OFFSET, MAX_POSITION_OFFSET);
    this.positionOffset.set(
      posClamp(this.posXSpring.value),
      posClamp(this.posYSpring.value),
      posClamp(this.posZSpring.value),
    );

    const maxAngRad = THREE.MathUtils.degToRad(Math.max(1.0, tuning.maxAngularDeg));
    const angClamp = (v: number) => THREE.MathUtils.clamp(v, -maxAngRad, maxAngRad);

    this.rotationOffset.set(
      angClamp(this.pitchSpring.value),
      angClamp(this.yawSpring.value),
      angClamp(this.rollSpring.value),
    );
    this.rotationOffsetQuat.setFromEuler(this.rotationOffset);

    // Subtle complementary target offset (main angular sweep comes from rotationOffsetQuat)
    const targetEcho = prof.targetLagFactor * 0.35;
    this.targetOffset.set(
      posClamp(this.posXSpring.value * 2.2) * targetEcho,
      posClamp(this.posYSpring.value * 2.2) * targetEcho,
      0,
    );
  }

  public reset(): void {
    this.time = 0;
    this.gaitPhase = 0;
    this.gaitInterval = 0;
    this.lastStepCount = -1;
    this.smoothSpeed = 0;
    this.gaitEnvelope = 0;
    this.runBlend = 0;
    this.enableBlend = 1;
    this.posXSpring.reset();
    this.posYSpring.reset();
    this.posZSpring.reset();
    this.pitchSpring.reset();
    this.yawSpring.reset();
    this.rollSpring.reset();
    this.positionOffset.set(0, 0, 0);
    this.targetOffset.set(0, 0, 0);
    this.rotationOffset.set(0, 0, 0);
    this.rotationOffsetQuat.identity();
  }
}
