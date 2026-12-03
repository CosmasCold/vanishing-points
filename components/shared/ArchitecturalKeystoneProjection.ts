import * as THREE from "three";
import { CINEMATIC_DEFAULTS, cinematicFeatureEnabled, cinematicValue, type CinematicSettings } from "@/lib/cinematics/cinematicSettings";

const CAMERA_AXES = ["x", "y", "z"] as const;

/**
 * An intentional traversal reaction (stumble, crouch, breath) never rolls the
 * horizon past ~12°. Unbounded roll tilts the architectural projection plane
 * and reads as distortion rather than as a physical reaction.
 */
export const MAX_ARCHITECTURAL_ROLL = THREE.MathUtils.degToRad(12);

/** Wraps and bounds roll to the architectural horizon budget. */
export function normalizeArchitecturalRoll(roll: number): number {
  if (!Number.isFinite(roll)) return 0;
  const wrapped =
    THREE.MathUtils.euclideanModulo(roll + Math.PI, Math.PI * 2) - Math.PI;
  return THREE.MathUtils.clamp(
    wrapped,
    -MAX_ARCHITECTURAL_ROLL,
    MAX_ARCHITECTURAL_ROLL,
  );
}

/**
 * NDC of the optical (projection) centre of the camera's active view. This is
 * (0, 0) for a full-canvas render, and accounts for a sub-view offset so
 * raycasts, flashlights and depth effects converge on the same optical centre
 * the player sees.
 */
export function getOpticalCenterNdc(
  camera: THREE.PerspectiveCamera | THREE.OrthographicCamera,
  out: THREE.Vector2 = new THREE.Vector2(),
): THREE.Vector2 {
  const view = camera.view;
  if (!view || view.width <= 0 || view.height <= 0 || view.fullWidth <= 0 || view.fullHeight <= 0) {
    return out.set(0, 0);
  }
  const x = ((view.offsetX + view.width / 2) / view.fullWidth) * 2 - 1;
  const y = ((view.offsetY + view.height / 2) / view.fullHeight) * 2 - 1;
  return out.set(x, y);
}

export interface CameraProjectionCheck {
  valid: boolean;
  roll: number;
  reason?: string;
}

/**
 * Verifies that the shared camera still describes an orthonormal, finite
 * projection with a bounded horizon roll. Used by environment diagnostics to
 * catch roll accumulation or architectural distortion without altering view.
 */
export function verifyCameraProjection(
  camera: THREE.PerspectiveCamera,
): CameraProjectionCheck {
  const forward = camera.getWorldDirection(new THREE.Vector3());
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  const finite =
    camera.projectionMatrix.elements.every(Number.isFinite) &&
    camera.matrixWorld.elements.every(Number.isFinite) &&
    Number.isFinite(forward.x) &&
    Number.isFinite(forward.y) &&
    Number.isFinite(forward.z) &&
    Number.isFinite(right.x) &&
    Number.isFinite(right.y) &&
    Number.isFinite(right.z);
  const roll = Math.asin(THREE.MathUtils.clamp(right.y, -1, 1));

  if (!finite) {
    return { valid: false, roll, reason: "non-finite projection or world matrix" };
  }
  if (Math.abs(forward.length() - 1) > 1e-3) {
    return { valid: false, roll, reason: "view direction is not unit length" };
  }
  if (Math.abs(right.length() - 1) > 1e-3) {
    return { valid: false, roll, reason: "right axis is not unit length" };
  }
  if (Math.abs(roll) > MAX_ARCHITECTURAL_ROLL + 1e-3) {
    return { valid: false, roll, reason: "horizon roll exceeds the architectural budget" };
  }
  return { valid: true, roll };
}
const lensSprings = new WeakMap<THREE.Camera, { angles: number[]; velocities: number[]; position: THREE.Vector3; orientation: THREE.Quaternion; velocity: THREE.Vector3; offset: THREE.Vector3 }>();

function weightedAngles(camera: THREE.Camera, yaw: number, pitch: number, roll: number, delta: number, settings: CinematicSettings) {
  let state = lensSprings.get(camera);
  if (!state || delta > 0.25 || state.position.distanceToSquared(camera.position) > 4 || 1 - Math.abs(state.orientation.dot(camera.quaternion)) > 0.000001) {
    state = { angles: [yaw, pitch, roll], velocities: [0, 0, 0], position: camera.position.clone(), orientation: camera.quaternion.clone(), velocity: new THREE.Vector3(), offset: new THREE.Vector3() };
    lensSprings.set(camera, state);
  }
  const dt = THREE.MathUtils.clamp(delta, 0, 0.05);
  for (let i = 0; i < 3; i++) {
    const target = i === 0 ? yaw : i === 1 ? pitch : roll;
    const error = THREE.MathUtils.euclideanModulo(state.angles[i] - target + Math.PI, Math.PI * 2) - Math.PI;
    const omega = Math.max(1, cinematicValue(settings, "rotationalResponse"));
    const decay = Math.exp(-omega * dt);
    const impulse = state.velocities[i] + omega * error;
    state.angles[i] = target + (error + impulse * dt) * decay;
    state.velocities[i] = (state.velocities[i] - omega * impulse * dt) * decay;
  }
  if (dt > 0) {
    const gain = 1 - Math.exp(-Math.max(1, cinematicValue(settings, "positionalResponse")) * dt);
    const intensity = cinematicFeatureEnabled("inertia") ? Math.min(cinematicValue(settings, "inertiaPosition"), 0.002) : 0;
    for (const axis of CAMERA_AXES) {
      const rawVelocity = (camera.position[axis] - state.position[axis]) / dt;
      const filteredVelocity = THREE.MathUtils.damp(state.velocity[axis], rawVelocity, 14, dt);
      const acceleration = (filteredVelocity - state.velocity[axis]) / dt;
      const target = THREE.MathUtils.clamp(-acceleration * intensity, -0.0015, 0.0015);
      state.offset[axis] += (target - state.offset[axis]) * gain;
      state.velocity[axis] = filteredVelocity;
    }
    state.position.copy(camera.position);
    camera.position.add(state.offset);
  }
  return state;
}

export interface KeystoneDecomposition { sensorPitch: number; shiftPitch: number; }

/** Compatibility helper: conventional perspective never decomposes pitch. */
export function decomposePitchForKeystone(totalPitch: number): KeystoneDecomposition { return { sensorPitch: totalPitch, shiftPitch: 0 }; }
/** Compatibility no-op; Three.js owns the symmetric projection matrix. */
export function applyKeystoneProjection(_camera: THREE.PerspectiveCamera, _shiftPitch = 0): void {}
/** Compatibility no-op; updateProjectionMatrix remains native. */
export function attachKeystoneProjection(_camera: THREE.PerspectiveCamera): void {}

/** Apply ordinary YXZ FPS orientation with bounded positional head movement. */
export function updateCameraWithKeystone(camera: THREE.PerspectiveCamera, yaw: number, totalPitch: number, roll = 0, _maxShiftAngleRad?: number, delta?: number, physicalPitchOffset = 0): KeystoneDecomposition {
  const settings = (camera.userData.cinematicSettings as CinematicSettings | undefined) ?? CINEMATIC_DEFAULTS;
  const spring = delta === undefined ? undefined : weightedAngles(camera, yaw, totalPitch, roll, delta, settings);
  if (spring) {
    const amount = cinematicFeatureEnabled("inertia") ? Math.min(cinematicValue(settings, "inertiaRotation"), 0.25) : 0;
    yaw += THREE.MathUtils.clamp(THREE.MathUtils.euclideanModulo(spring.angles[0] - yaw + Math.PI, Math.PI * 2) - Math.PI, -0.006, 0.006) * amount;
    totalPitch += THREE.MathUtils.clamp(spring.angles[1] - totalPitch, -0.006, 0.006) * amount;
    roll += THREE.MathUtils.clamp(spring.angles[2] - roll, -0.003, 0.003) * amount;
  } else lensSprings.delete(camera);
  const sensorPitch = totalPitch + physicalPitchOffset;
  // Ordinary locomotion must never accumulate unwanted roll or tilt the
  // architectural projection plane; intentional traversal reactions are kept
  // but bounded.
  const safeYaw = Number.isFinite(yaw) ? yaw : 0;
  const safePitch = Number.isFinite(sensorPitch) ? sensorPitch : 0;
  const safeRoll = normalizeArchitecturalRoll(roll);
  camera.rotation.order = "YXZ";
  camera.rotation.y = safeYaw;
  camera.rotation.x = safePitch;
  camera.rotation.z = safeRoll;
  spring?.orientation.copy(camera.quaternion);
  camera.updateMatrixWorld(true);
  return { sensorPitch, shiftPitch: 0 };
}

/** View direction through the actual camera centre ray. */
export function getCameraViewDirection(camera: THREE.Camera, target: THREE.Vector3): THREE.Vector3 { return camera.getWorldDirection(target); }
