/**
 * State-aware first-person eye anchor for the investigator body.
 *
 * The physical body (`PlayerCharacterBody`) publishes the animated `head` bone
 * world position each frame. The first-person camera controller then anchors
 * the camera at the smoothed head position plus an eye-bridge forward offset
 * (~0.09-0.11 m) and a pitch-down forward clearance offset. Mouse look
 * yaw/pitch is never routed through this module: it stays immediate, while
 * only the skeletal position follow is critically damped.
 *
 * `PLAYER_HEAD_LAYER` is the render layer that holds head-only meshes (skull /
 * face skin, hair, beard, glasses, eyes, brows, lashes) in first person. The
 * main view camera (layer 0) does not draw it, so there is zero near-plane
 * head/collar clipping. Shadow maps and reflection passes enable this layer so
 * full body shadows and mirror/water reflections stay intact.
 *
 * Pure TypeScript (no three.js), so verification scripts can drive it in Node.
 */

/** Three.js layer holding head-only meshes in first person. */
export const PLAYER_HEAD_LAYER = 2;

export type EyeAnchorPose =
  | "stand"
  | "walk"
  | "crouch"
  | "crawl"
  | "swim"
  | "climb"
  | "sit";

export interface EyeAnchorProfile {
  /** Forward eye-bridge offset from the head bone pivot, metres. */
  eyeBridge: number;
  /** Upward offset from the head bone pivot to the eye line, metres. */
  eyeUp: number;
  /** Extra forward clearance added at full look-down pitch, metres. */
  lookDownClearance: number;
  /** Critically damped vertical follow rate, rad/s (softens head bob). */
  verticalOmega: number;
  /** Critically damped horizontal follow rate, rad/s (keeps stride tracking tight). */
  horizontalOmega: number;
}

export const EYE_ANCHOR_PROFILES: Readonly<Record<EyeAnchorPose, EyeAnchorProfile>> = {
  // Look-down clearance pushes the eye point well ahead of the collar opening
  // so the closed jacket front, shirt placket, trousers and boots frame cleanly.
  // eyeUp is measured from the animated head-bone pivot: idle/walk clips sit
  // the pivot ~7-9 cm below the anatomical eye line, so stand/walk use a
  // larger offset to land the camera at the true 1.68 m standing eye height
  // (matching the logical EYE_HEIGHT_STANDING used when no body is anchored)
  // instead of the too-low pivot+0.045 that made rooms feel oversized.
  stand: { eyeBridge: 0.1, eyeUp: 0.07, lookDownClearance: 0.16, verticalOmega: 11, horizontalOmega: 42 },
  // Walk clip keeps the head back over the shoulders: extra look-down
  // clearance moves the eye point out over the jacket front.
  walk: { eyeBridge: 0.1, eyeUp: 0.07, lookDownClearance: 0.3, verticalOmega: 11, horizontalOmega: 42 },
  // Crouch hunches the head well ahead of the knees, so only a short offset
  // is added to keep knees, jacket hem and flashlight in the lower frame.
  crouch: { eyeBridge: 0.02, eyeUp: 0.045, lookDownClearance: -0.12, verticalOmega: 12, horizontalOmega: 42 },
  // Braced low near the head so reaching forearms, hands and the ground
  // path fill the lower view without collar or shoulder obstruction.
  crawl: { eyeBridge: -0.02, eyeUp: 0.04, lookDownClearance: 0.0, verticalOmega: 15, horizontalOmega: 42 },
  // Eye-bridge level ahead of the shoulders so strokes sweep through the
  // lower/side view.
  swim: { eyeBridge: 0.115, eyeUp: 0.045, lookDownClearance: 0.05, verticalOmega: 12, horizontalOmega: 42 },
  // Slightly shorter forward offset gives wall/rung clearance so reaching
  // hands above and boots below stay readable.
  climb: { eyeBridge: 0.08, eyeUp: 0.04, lookDownClearance: 0.04, verticalOmega: 12, horizontalOmega: 42 },
  // Seated eye-bridge height keeps thighs, knees and lap/hands in the lower frame.
  sit: { eyeBridge: 0.1, eyeUp: 0.045, lookDownClearance: 0.05, verticalOmega: 12, horizontalOmega: 42 },
};

/**
 * Logical eye heights above the supporting floor (metres) per pose. The
 * anchored camera never dips below `floorY + floorEye` for these poses: run
 * / crawl clips hunch the animated head pivot well below the eye line, and
 * without this floor clamp the smoothing would silently drag the camera
 * down to ~1.60 m while running (and back into the collar opening while
 * crawling). Swim / climb / sit keep the pure head-bone follow because the
 * water surface, ladder rung or seat is not the traversal floor.
 */
export const FLOOR_EYE_HEIGHTS: Partial<Record<EyeAnchorPose, number>> = {
  stand: 1.70,
  walk: 1.70,
  crouch: 1.08,
  crawl: 0.50,
};

/** Map a traversal state id + posture onto one of the camera framing profiles. */
export function resolveEyeAnchorPose(
  traversalState: string,
  crouched: boolean,
  seated = false,
): EyeAnchorPose {
  if (seated || traversalState === "sit" || traversalState === "seated") return "sit";
  switch (traversalState) {
    case "crawl":
      return "crawl";
    case "crouch":
    case "squeeze":
      return "crouch";
    case "swim-surface":
    case "swim-dive":
    case "swim":
    case "dive":
      return "swim";
    case "climb":
    case "ladder":
    case "ledge-hang":
      return "climb";
    case "walk":
    case "run":
      return "walk";
    default:
      return crouched ? "crouch" : "stand";
  }
}

/** Exact critically damped spring step (no overshoot, keeps real velocity). */
export function criticallyDampedStep(
  current: number,
  target: number,
  velocityRef: { v: number },
  omega: number,
  dt: number,
): number {
  const f = 1 + 2 * dt * omega;
  const oo = omega * omega;
  const hoo = dt * oo;
  const hhoo = dt * hoo;
  const detInv = 1 / (f + hhoo);
  const nextValue = (current * f + velocityRef.v * dt + target * hhoo) * detInv;
  velocityRef.v = (velocityRef.v + (target - current) * hoo) * detInv;
  return nextValue;
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export interface EyeAnchorPoint {
  x: number;
  y: number;
  z: number;
}

class PlayerEyeAnchorStore {
  private active = false;
  private pose: EyeAnchorPose = "stand";
  private targetX = 0;
  private targetY = 0;
  private targetZ = 0;
  private targetFloorY = 0;
  private hasFloorY = false;
  private x = 0;
  private y = 0;
  private z = 0;
  private floorY = 0;
  private vf = { v: 0 };
  private vx = { v: 0 };
  private vy = { v: 0 };
  private vz = { v: 0 };
  private initialized = false;

  /**
   * Publish the current animated head bone world position (called by the
   * body). `floorY` is the supporting-floor height under the feet; when
   * supplied it floors the anchored eye at the pose's logical eye height.
   */
  publish(x: number, y: number, z: number, pose: EyeAnchorPose, floorY?: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      this.deactivate();
      return;
    }
    this.targetX = x;
    this.targetY = y;
    this.targetZ = z;
    const floorIsFinite = floorY !== undefined && Number.isFinite(floorY);
    if (floorIsFinite) {
      this.targetFloorY = floorY;
      this.hasFloorY = true;
    }
    if (!this.active || !this.initialized) {
      this.x = x;
      this.y = y;
      this.z = z;
      this.vx.v = 0;
      this.vy.v = 0;
      this.vz.v = 0;
      if (floorIsFinite) {
        this.floorY = floorY;
        this.vf.v = 0;
      } else {
        this.hasFloorY = false;
      }
      this.initialized = true;
    }
    this.pose = pose;
    this.active = true;
  }

  deactivate(): void {
    this.active = false;
    this.initialized = false;
    this.hasFloorY = false;
  }

  isActive(): boolean {
    return this.active;
  }

  getPose(): EyeAnchorPose {
    return this.pose;
  }

  /** Debug snapshot (dev tooling only). */
  debugState(): { active: boolean; pose: EyeAnchorPose; head: EyeAnchorPoint } {
    return {
      active: this.active,
      pose: this.pose,
      head: { x: this.x, y: this.y, z: this.z },
    };
  }

  /**
   * Advance the smoothed skeletal head follow and write the anchored eye world
   * position into `out`. Returns false when no first-person body is publishing
   * (callers then fall back to their logical eye position).
   */
  follow(dt: number, yaw: number, pitch: number, out: EyeAnchorPoint): boolean {
    if (!this.active) return false;
    const profile = EYE_ANCHOR_PROFILES[this.pose];
    const step = Math.max(0, Math.min(dt, 0.1));
    if (step > 0) {
      this.x = criticallyDampedStep(this.x, this.targetX, this.vx, profile.horizontalOmega, step);
      this.y = criticallyDampedStep(this.y, this.targetY, this.vy, profile.verticalOmega, step);
      this.z = criticallyDampedStep(this.z, this.targetZ, this.vz, profile.horizontalOmega, step);
      if (this.hasFloorY) {
        this.floorY = criticallyDampedStep(this.floorY, this.targetFloorY, this.vf, profile.verticalOmega, step);
      }
    }
    // Steep look-down pushes the eye point forward of the collar opening so
    // the closed jacket front, shirt placket and boots fill the lower view.
    const down = smoothstep(0.45, 1.35, -pitch);
    const forward = profile.eyeBridge + profile.lookDownClearance * down;
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    out.x = this.x + fwdX * forward;
    out.y = this.y + profile.eyeUp;
    const floorEye = FLOOR_EYE_HEIGHTS[this.pose];
    if (this.hasFloorY && floorEye !== undefined) {
      out.y = Math.max(out.y, this.floorY + floorEye);
    }
    out.z = this.z + fwdZ * forward;
    return true;
  }
}

export const playerEyeAnchor = new PlayerEyeAnchorStore();
