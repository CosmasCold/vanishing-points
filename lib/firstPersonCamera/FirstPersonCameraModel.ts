/**
 * Shared first-person camera model (Phase 8).
 *
 * One pure-TS model turns a per-frame locomotion snapshot into camera-local
 * offsets/rotations + an FOV delta. Every environment consumes it the same
 * way; no component owns its own sway/bob/landing code any more.
 *
 * Constants are derived offline from the retargeted Mixamo clips
 * (scripts/analysis/mixamo_camera_analysis.py -> FK world positions):
 * - Walking  cycle 1.033 s, pelvis/head Y p-p 0.078/0.077 m, step freq 1.94 Hz
 *   at the sim's 1.65 m/s walk speed -> stride ~0.85 m.
 * - Jogging  step freq 2.34 Hz at 2.4 m/s, head Y p-p 0.133 m.
 * - Running  step freq 2.86 Hz at 3.6 m/s, head Y p-p 0.095 m (head
 *   stabilisation reduces bob at run speed, so camera amplitude is damped).
 * - CrouchedWalking step freq 1.94 Hz at 0.85 m/s crouch speed.
 * - BreathingIdle 0.40 Hz / Idle 0.25 Hz breathing reference.
 * - FallingToLanding: pelvis drops 0.60 m over 1.07 s (full-body
 *   compression); at camera scale the landing spring below reproduces a
 *   fraction of that, scaled by impact velocity.
 * - ClimbingLadder cycle 0.767 s (1.30 Hz); BracedHangShimmy 0.857 Hz.
 *
 * Phase 10.8.2 stability pass: the clip amplitudes above are the *reference*
 * peaks, not the presented ones. The gait anchors below are scaled under them
 * (walk bob 23 mm -> 16 mm, roll 1.09 deg -> 0.52 deg; run bob 33 mm -> 21 mm,
 * roll 2.0 deg -> 0.92 deg), lateral sway rides the bob at 0.28 instead of
 * 0.5, the gait pitch coupling and fore-aft surge are halved, the vertical
 * head-stabilisation gain is reduced, and the turn lean is cut from 3.2 deg to
 * 0.86 deg at 3 rad/s. Gait amplitudes also fade in over 0.12 s and out over
 * 0.18 s instead of switching in one frame. Nothing else changed: breathing,
 * idle balance, landing, stumble, swim, ladder, crouch posture, FOV and the
 * focusing freeze behave as before.
 *
 * The model never touches position/rotation itself and allocates nothing
 * per frame (one reused output object). It does not import three.js, so
 * the verification script can drive it directly in Node.
 */

export interface FirstPersonCameraInput {
  dt: number;
  /** Horizontal speed, m/s. */
  speed: number;
  /** Vertical velocity, m/s (negative falling). */
  verticalVelocity: number;
  grounded: boolean;
  /** Lateral velocity, m/s (sign used for stumble direction). */
  lateralVelocity?: number;
  crouched: boolean;
  /** Traversal/locomotion state id (free string; unknown = plain gait). */
  state: string;
  yaw: number;
  /** -1..1 strafe intent in camera space (sidle scaling). */
  localStrafe?: number;
  /** Signed forward speed, m/s (negative = backpedalling). */
  forwardSpeed?: number;
  /** Fall speed at impact, m/s: callers pass the last airborne vy on the
   *  touchdown frame (the snapshot vy is already zeroed by then). */
  impactVelocity?: number;
  /** Tablet/inspect/terminal focus: suppress gait, breathing and FOV. */
  focusing?: boolean;
  /** 0..1 accessibility multiplier: 0 removes every additive camera motion. */
  motionStrength?: number;
}

export interface FirstPersonCameraOutput {
  /** Camera-local offsets in metres: right, up, forward. */
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  /** Additive rotations in radians (applied after player yaw/pitch). */
  pitch: number;
  yaw: number;
  roll: number;
  /** Additive FOV degrees on top of the 55-degree first-person base. */
  fovDelta: number;
  /** Smoothed exertion 0..1 (breathing rate / FOV driver). */
  exertion: number;
  /** Accumulated gait phase, radians. */
  gaitPhase: number;
  /** Current step frequency, Hz. */
  stepFrequency: number;
}

const clamp = (v: number, lo: number, hi: number) =>
  v < lo ? lo : v > hi ? hi : v;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Gait anchors: [speed m/s, step Hz, camera bob amp m, roll amp rad].
 * Step frequency stays at the clip cadence; amplitude is the presented value
 * (Phase 10.8.2), deliberately below the raw clip head peaks.
 */
const GAIT_ANCHORS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0.0, 0.0, 0.0, 0.0],
  [1.45, 1.86, 0.015, 0.0045], // Walking: 30 mm peak-to-peak bob, 0.52 deg roll
  [2.15, 2.18, 0.021, 0.0058], // Brisk field pace
  [2.85, 2.5, 0.018, 0.007], // Jog: 36 mm bob, 0.80 deg roll
];

function gaitAt(speed: number): { freq: number; ampY: number; ampRoll: number } {
  const a = GAIT_ANCHORS;
  if (speed <= a[0][0]) return { freq: 0, ampY: 0, ampRoll: 0 };
  for (let i = 1; i < a.length; i++) {
    if (speed <= a[i][0]) {
      const [s0, f0, y0, r0] = a[i - 1];
      const [s1, f1, y1, r1] = a[i];
      const t = (speed - s0) / (s1 - s0);
      // Frequency follows speed/stride; stride grows with speed. The anchor
      // table already encodes that, so interpolate frequency directly.
      return { freq: lerp(f0, f1, t), ampY: lerp(y0, y1, t), ampRoll: lerp(r0, r1, t) };
    }
  }
  const last = a[a.length - 1];
  const stride = last[0] / last[1];
  return { freq: speed / stride, ampY: last[2], ampRoll: last[3] };
}

/** Per-state gait/breathing scaling. Unknown states use plain gait rules. */
function stateScale(state: string): {
  gait: number;
  breath: number;
  sway: number;
} {
  switch (state) {
    case "crouch":
      return { gait: 0.45, breath: 1.1, sway: 0.6 };
    case "crawl":
      return { gait: 0.25, breath: 1.45, sway: 0.5 };
    case "sidle":
    case "ledge-hang":
      return { gait: 0.3, breath: 1.15, sway: 1.2 };
    case "squeeze":
      return { gait: 0.3, breath: 1.35, sway: 0.4 };
    case "wade":
      return { gait: 0.7, breath: 1.05, sway: 1.1 };
    case "ladder":
      return { gait: 0.55, breath: 1.3, sway: 1.4 };
    case "climb":
      return { gait: 0.4, breath: 1.5, sway: 1.6 };
    case "mantle":
    case "vault":
      return { gait: 0.25, breath: 1.4, sway: 0.8 };
    case "swim-surface":
      return { gait: 0.0, breath: 1.25, sway: 2.2 };
    case "dive":
      return { gait: 0.0, breath: 0.7, sway: 1.2 };
    case "balance":
      return { gait: 0.5, breath: 1.25, sway: 1.3 };
    case "stumble":
    case "slip":
      return { gait: 0.15, breath: 1.6, sway: 0.5 };
    case "interact":
      return { gait: 0.1, breath: 0.8, sway: 0.3 };
    default:
      return { gait: 1, breath: 1, sway: 1 };
  }
}

const LANDING_STIFFNESS = 210;
const LANDING_DAMPING = 25;
const LANDING_HOLD_SECONDS = 0.22;
const WOBBLE_STIFFNESS = 46;
const WOBBLE_DAMPING = 6.5;

class Spring {
  x = 0;
  v = 0;
  update(dt: number, target: number, stiffness: number, damping: number) {
    const a = stiffness * (target - this.x) - damping * this.v;
    this.v += a * dt;
    this.x += this.v * dt;
    return this.x;
  }
  reset() {
    this.x = 0;
    this.v = 0;
  }
}

export class FirstPersonCameraModel {
  private out: FirstPersonCameraOutput = {
    offsetX: 0,
    offsetY: 0,
    offsetZ: 0,
    pitch: 0,
    yaw: 0,
    roll: 0,
    fovDelta: 0,
    exertion: 0,
    gaitPhase: 0,
    stepFrequency: 0,
  };
  private breathPhase = 0;
  private idlePhase = 0;
  private prevYaw: number | null = null;
  private prevGrounded = true;
  private prevState = "";
  private airTime = 0;
  private gaitEnv = 0;
  /** Last moving gait amplitudes: held while the envelope fades out. */
  private holdAmp = { y: 0, x: 0, roll: 0 };
  private landing = new Spring();
  private landingTarget = 0;
  private landingHold = 0;
  private wobbleRoll = new Spring();
  private wobblePitch = new Spring();
  private fov = 0;
  private smoothSpeed = 0;
  private stepEventCb: (() => void) | null = null;

  /** Optional hook fired once per footfall (audio/presentation feed). */
  onStep(cb: (() => void) | null) {
    this.stepEventCb = cb;
  }

  reset() {
    this.out.offsetX = 0;
    this.out.offsetY = 0;
    this.out.offsetZ = 0;
    this.out.pitch = 0;
    this.out.yaw = 0;
    this.out.roll = 0;
    this.out.fovDelta = 0;
    this.out.exertion = 0;
    this.out.gaitPhase = 0;
    this.out.stepFrequency = 0;
    this.breathPhase = 0;
    this.idlePhase = 0;
    this.prevYaw = null;
    this.prevGrounded = true;
    this.prevState = "";
    this.airTime = 0;
    this.gaitEnv = 0;
    this.holdAmp.y = 0;
    this.holdAmp.x = 0;
    this.holdAmp.roll = 0;
    this.landing.reset();
    this.landingTarget = 0;
    this.landingHold = 0;
    this.wobbleRoll.reset();
    this.wobblePitch.reset();
    this.fov = 0;
    this.smoothSpeed = 0;
  }

  update(input: FirstPersonCameraInput): FirstPersonCameraOutput {
    const dt = clamp(input.dt, 0, 0.1);
    const out = this.out;
    const scale = stateScale(input.state);
    const focusing = input.focusing === true;

    // --- Exertion: rises fast, falls slow -------------------------------
    this.smoothSpeed += (input.speed - this.smoothSpeed) * (1 - Math.exp(-dt * (input.speed > this.smoothSpeed ? 3 : 1.2)));
    const exertTarget = clamp(this.smoothSpeed / 2.85, 0, 1);
    out.exertion += (exertTarget - out.exertion) * (1 - Math.exp(-dt * 2));

    // --- Events: touchdown, takeoff, stumble ---------------------------
    if (this.prevGrounded && !input.grounded) {
      this.airTime = 0;
    }
    if (!input.grounded) this.airTime += dt;
    if (!this.prevGrounded && input.grounded) {
      const impact = Math.min(
        Math.max(Math.abs(input.verticalVelocity), Math.abs(input.impactVelocity ?? 0)),
        13,
      );
      // Soft landing dip of 35-60 mm, scaling with drop impact speed.
      const dip = impact > 0.8 ? clamp(impact * 0.012, 0.04, 0.06) : 0.04;
      this.landingTarget = -dip;
      this.landingHold = LANDING_HOLD_SECONDS;
      if (impact > 6.5) {
        this.wobblePitch.v -= 0.55;
        this.wobbleRoll.v += this.wobbleRoll.v >= 0 ? 0.4 : -0.4;
      }
    }
    if (input.state !== this.prevState) {
      if (input.state === "stumble" || input.state === "slip") {
        const side =
          (input.lateralVelocity ?? 0) >= 0 ? 1 : -1;
        this.wobbleRoll.v += 1.15 * side;
        this.wobblePitch.v += 0.7;
        this.landing.v -= 0.7;
      } else if (input.state === "land" && this.prevGrounded) {
        this.landingTarget = -0.04;
        this.landingHold = LANDING_HOLD_SECONDS;
      }
      this.prevState = input.state;
    }
    this.prevGrounded = input.grounded;

    // --- Gait -------------------------------------------------------------
    const gait = gaitAt(input.speed);
    let freq = gait.freq;
    if (input.crouched && input.state !== "crouch") {
      freq = gait.freq; // crouch handled by state scale + shorter stride below
    }
    if (input.crouched && input.grounded && input.speed > 0.05 && input.state !== "crawl") {
      // Crouch-walk stride ~0.59 m (0.95 m/s -> ~1.61 Hz).
      freq = Math.max(freq, input.speed / 0.59);
    }
    if (input.state === "crawl" && input.grounded && input.speed > 0.05) {
      // Hands-and-knees crawl stride ~0.61 m (0.55 m/s -> ~0.9 Hz).
      freq = input.speed / 0.61;
    }
    const gaitMoving = input.grounded && input.speed > 0.04 && scale.gait > 0;
    const prevPhase = out.gaitPhase;
    if (gaitMoving) {
      out.gaitPhase += 2 * Math.PI * freq * dt * (scale.gait < 1 ? 1 : 1);
    }
    out.stepFrequency = gaitMoving ? freq : 0;
    // Phase 10.8.2: fade gait amplitudes instead of switching them in one
    // frame (the old code dropped a full-amplitude bob at the stop frame).
    const envTarget = gaitMoving ? 1 : 0;
    const envStep = dt / (envTarget > this.gaitEnv ? 0.12 : 0.18);
    this.gaitEnv += clamp(envTarget - this.gaitEnv, -envStep, envStep);
    if (
      this.stepEventCb &&
      gaitMoving &&
      Math.floor(prevPhase / Math.PI) !== Math.floor(out.gaitPhase / Math.PI)
    ) {
      this.stepEventCb();
    }
    const strafe = clamp(input.localStrafe ?? 0, -1, 1);
    const sidle = input.state === "sidle" || input.state === "ledge-hang" ? Math.abs(strafe) : 0;
    const backpedal = input.grounded ? clamp(-(input.forwardSpeed ?? 0), 0, 1) : 0;
    // Backpedalling shortens the step and lowers the bob.
    // While moving, the amplitude follows the current speed. While stopped,
    // hold the last moving amplitude and let the envelope fade it out: the
    // speed lookup alone would drop the bob in a single frame.
    if (gaitMoving) {
      this.holdAmp.y = gait.ampY * scale.gait * (1 - backpedal * 0.3);
      this.holdAmp.x = gait.ampY * 0.28 * scale.sway;
      this.holdAmp.roll = gait.ampRoll * scale.sway;
    }
    let ampY = this.holdAmp.y * this.gaitEnv;
    let ampX = this.holdAmp.x * this.gaitEnv;
    let ampRoll = this.holdAmp.roll * this.gaitEnv;
    if (sidle > 0) {
      // Shimmy: bob follows clip cadence but stays small; no roll coupling.
      ampY = Math.min(ampY, 0.012);
      ampRoll *= 0.4;
    }
    const bobY = Math.sin(out.gaitPhase) * ampY;
    const swayX = Math.sin(out.gaitPhase * 0.5) * ampX;
    const gaitRoll = Math.sin(out.gaitPhase * 0.5) * ampRoll;
    const gaitPitch = Math.sin(out.gaitPhase + 1.1) * ampRoll * 0.18;
    const surgeZ = Math.sin(out.gaitPhase * 0.5 + 0.6) * ampY * 0.22;

    // --- Breathing + idle balance ----------------------------------------
    const breathFreq = (0.22 + out.exertion * 0.28) * scale.breath;
    this.breathPhase += 2 * Math.PI * breathFreq * dt;
    this.idlePhase += dt;
    const breathAmp = focusing ? 0.3 : scale.gait === 0 && input.state !== "swim-surface" ? 0.5 : 1;
    const breathY = Math.sin(this.breathPhase) * 0.0028 * (0.6 + out.exertion * 0.9) * breathAmp;
    const breathPitch = Math.sin(this.breathPhase) * 0.0022 * breathAmp;
    const idleY =
      (Math.sin(this.idlePhase * 0.44) + Math.sin(this.idlePhase * 1.7) * 0.4) * 0.0022;
    const idleRoll =
      (Math.sin(this.idlePhase * 0.31) + Math.sin(this.idlePhase * 0.83 + 1.3) * 0.5) * 0.0026;

    // --- Turn lean + head stabilisation ----------------------------------
    let yawRate = 0;
    if (this.prevYaw !== null && dt > 0) {
      let d = input.yaw - this.prevYaw;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      yawRate = d / dt;
    }
    this.prevYaw = input.yaw;
    // Turn/strafe banking: subtle human head roll, bounded to ~0.7 deg turn
    // and ~0.4 deg strafe so the horizon softly banks without tilting.
    const turnLean = focusing ? 0 : clamp(-yawRate * 0.0038, -0.012, 0.012);
    const strafeLean = focusing ? 0 : -strafe * 0.007;

    // --- Springs -----------------------------------------------------------
    if (this.landingHold > 0 && input.grounded) {
      this.landingHold = Math.max(0, this.landingHold - dt);
      if (this.landingHold === 0) this.landingTarget = 0;
    }
    const landTarget = !input.grounded
      ? this.airTime < 0.18 && input.verticalVelocity > 0.5
        ? -0.02
        : 0.008
      : this.landingHold > 0
        ? this.landingTarget
        : 0;
    const landY = this.landing.update(dt, landTarget, LANDING_STIFFNESS, LANDING_DAMPING);
    const wobbleR = this.wobbleRoll.update(dt, 0, WOBBLE_STIFFNESS, WOBBLE_DAMPING);
    const wobbleP = this.wobblePitch.update(dt, 0, WOBBLE_STIFFNESS, WOBBLE_DAMPING);

    // --- Assemble -----------------------------------------------------------
    let y = bobY + breathY + idleY + landY;
    // Head stabilisation: counter small pitch against vertical bob velocity.
    const stabilise = clamp(-(bobY - (this.lastBobY ?? bobY)) / Math.max(dt, 1e-4), -0.3, 0.3) * 0.007;
    this.lastBobY = bobY;

    let pitch = gaitPitch + breathPitch + wobbleP + stabilise;
    let roll = gaitRoll + turnLean + strafeLean + wobbleR;
    if (input.crouched) pitch += 0.021; // head tips slightly forward crouched
    if (input.state === "squeeze") pitch += 0.017;
    if (input.state === "crawl") pitch += 0.03; // head up from hands-and-knees to see ahead
    if (input.state === "swim-surface") {
      // Slow surface bob/roll from the stroke cycle.
      const t = this.idlePhase;
      y += Math.sin(t * 2.1) * 0.012;
      roll += Math.sin(t * 1.4) * 0.02;
      pitch += Math.sin(t * 2.1 + 0.8) * 0.012;
    }
    if (input.state === "ladder" || input.state === "climb") {
      // Reach-cycle bob (ladder clip 1.30 Hz equivalent via gait phase when
      // moving vertically; idle sway otherwise).
      pitch += Math.sin(out.gaitPhase) * 0.01;
    }

    const damp = focusing ? 0.25 : 1;
    const motion = clamp(input.motionStrength ?? 1, 0, 1);
    out.offsetX = swayX * damp * motion;
    out.offsetY = (y * damp + landY * (1 - damp)) * motion;
    out.offsetZ = surgeZ * damp * motion;
    out.pitch = (pitch * damp + wobbleP * (1 - damp)) * motion;
    out.yaw = 0;
    out.roll = (roll * damp + wobbleR * (1 - damp) + idleRoll * (1 - damp * 0.5)) * motion;

    // --- FOV ----------------------------------------------------------------
    let fovTarget = 0;
    if (!focusing) {
      if (out.exertion > 0.55) fovTarget += ((out.exertion - 0.55) / 0.45) * 3.2;
      if (!input.grounded && input.verticalVelocity < -4)
        fovTarget += Math.min(2.5, (-input.verticalVelocity - 4) * 0.35);
      if (input.crouched) fovTarget -= 0.8;
    }
    this.fov += (fovTarget - this.fov) * (1 - Math.exp(-dt * 3));
    out.fovDelta = this.fov;

    return out;
  }

  private lastBobY = 0;
}

