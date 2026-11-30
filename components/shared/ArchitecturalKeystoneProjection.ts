import * as THREE from "three";
import { CINEMATIC_DEFAULTS, cinematicFeatureEnabled, cinematicValue, type CinematicSettings } from "@/lib/cinematics/cinematicSettings";
const CAMERA_AXES = ["x", "y", "z"] as const;

// Per-camera velocity state is weakly held so scene changes cannot retain rigs.
const lensSprings = new WeakMap<THREE.Camera, {
  angles: number[]; velocities: number[];
  position: THREE.Vector3; orientation: THREE.Quaternion;
  velocity: THREE.Vector3; offset: THREE.Vector3;
}>();

function weightedAngles(camera: THREE.Camera, yaw: number, pitch: number, roll: number, delta: number, settings: CinematicSettings) {
  let state = lensSprings.get(camera);
  if (!state || delta > 0.25 || state.position.distanceToSquared(camera.position) > 4 ||
      1 - Math.abs(state.orientation.dot(camera.quaternion)) > 0.000001) {
    state = { angles: [yaw, pitch, roll], velocities: [0, 0, 0],
      position: camera.position.clone(), orientation: camera.quaternion.clone(), velocity: new THREE.Vector3(), offset: new THREE.Vector3() };
    lensSprings.set(camera, state);
  }
  const dt = THREE.MathUtils.clamp(delta, 0, 0.05);
  for (let i = 0; i < 3; i++) {
    const target = i === 0 ? yaw : i === 1 ? pitch : roll;
    const error = THREE.MathUtils.euclideanModulo(state.angles[i] - target + Math.PI, Math.PI * 2) - Math.PI;
    // Exact critically damped spring solution: retain angular velocity between frames.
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
      // Low-pass filter velocity to eliminate discrete RAF frame delta variance
      // from blowing up into second-derivative acceleration noise and camera micro-jitter.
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

/**
 * Architectural Keystone Projection & Two-Point Perspective Correction Utility.
 *
 * In standard 3D perspective projection, pitching a camera up or down tilts the camera sensor
 * away from the world vertical axis (0, 1, 0), introducing a 3rd vanishing point and causing
 * vertical lines (walls, columns, doors, bookshelves) to converge (vertical keystone distortion).
 *
 * In architectural photography, this distortion is corrected using a tilt-shift lens (lens rise/fall),
 * keeping the camera sensor strictly level (sensor pitch = 0) while shifting the optical center
 * vertically across the film/sensor plane.
 *
 * In WebGL / Three.js, this vertical lens shift corresponds directly to modifying the projection matrix's
 * vertical off-center term: `projectionMatrix.elements[9]` (row 1, column 2 in column-major order):
 *   elements[9] = elements[5] * tan(shiftPitch)
 * where elements[5] = cot(fov / 2) = 1 / tan(fov / 2).
 *
 * This utility:
 * 1. Decomposes logical pitch into a lens shift component (`shiftPitch`) and an excess physical tilt
 *    component (`sensorPitch`), ensuring 100% parallel verticals for typical viewing angles (up to ~24°)
 *    while smoothly transitioning to sensor pitch at extreme angles to prevent planar projection stretching.
 * 2. Injects the vertical shift directly into `camera.projectionMatrix.elements[9]`.
 * 3. Keeps `camera.projectionMatrixInverse` in exact synchronization so raycasting (`raycaster.setFromCamera`),
 *    screen-space reflections, shadow reconstructions, and screen-to-world unprojections remain 100% accurate.
 * 4. Intercepts `camera.updateProjectionMatrix()` so that dynamic FOV adaptations (e.g. focus breathing,
 *    crouch compression, window resize) seamlessly preserve and recompute the keystone correction.
 */

export interface KeystoneDecomposition {
  sensorPitch: number;
  shiftPitch: number;
}

/**
 * Decomposes a total pitch angle into shiftPitch (for projectionMatrix lens shift)
 * and sensorPitch (for physical camera rotation.x).
 *
 * For natural first-person perspective projection without oblique screen-edge shearing,
 * standard perspective requires maxShiftAngleRad = 0 so that 100% of pitch is applied
 * directly to physical camera orientation (rotation.x), keeping the optical axis centered
 * on the screen and preventing corner stretching and geometric deformation.
 */
export function decomposePitchForKeystone(
  totalPitch: number,
  maxShiftAngleRad: number = 0,
  blendRangeRad: number = 0,
): KeystoneDecomposition {
  if (maxShiftAngleRad <= 0) {
    return {
      sensorPitch: totalPitch,
      shiftPitch: 0,
    };
  }

  const absPitch = Math.abs(totalPitch);
  const sign = Math.sign(totalPitch) || 1;

  // Within the architectural threshold, 100% of the pitch is routed via lens shift.
  // The camera sensor remains strictly vertical (sensorPitch = 0), keeping world vertical lines 100% parallel.
  if (absPitch <= maxShiftAngleRad) {
    return {
      sensorPitch: 0,
      shiftPitch: totalPitch,
    };
  }

  // Beyond maxShiftAngleRad, smoothly blend excess pitch into physical sensor tilt
  // to avoid extreme planar projection stretching at steep pitch angles (e.g. looking straight up/down).
  const excess = absPitch - maxShiftAngleRad;
  const blendT = Math.min(1.0, excess / blendRangeRad);
  const smoothT = blendT * blendT * (3 - 2 * blendT); // Smooth cubic S-curve

  const shiftMag = maxShiftAngleRad + (1.0 - smoothT) * (excess * 0.15);
  const shiftPitch = sign * shiftMag;
  const sensorPitch = totalPitch - shiftPitch;

  return { sensorPitch, shiftPitch };
}

/**
 * Applies vertical lens shift to a perspective camera's projection matrix.
 */
export function applyKeystoneProjection(
  camera: THREE.PerspectiveCamera,
  shiftPitch: number,
): void {
  // elements[5] is 1 / tan(fov / 2)
  const cotHalfFov = camera.projectionMatrix.elements[5];
  const yShift = shiftPitch !== 0 ? cotHalfFov * Math.tan(shiftPitch) : 0;

  camera.projectionMatrix.elements[9] = yShift;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

/**
 * Intercepts `camera.updateProjectionMatrix()` on the camera instance to ensure that
 * whenever FOV changes or window resize recalculates the base projection, the vertical
 * keystone shift is automatically re-applied.
 */
export function attachKeystoneProjection(camera: THREE.PerspectiveCamera): void {
  const camAny = camera as unknown as { __keystoneAttached?: boolean };
  if (camAny.__keystoneAttached) return;
  camAny.__keystoneAttached = true;

  const originalUpdate = camera.updateProjectionMatrix.bind(camera);
  camera.updateProjectionMatrix = () => {
    originalUpdate();
    const shift = (camera.userData?.__keystoneShiftPitch as number) || 0;
    if (shift !== 0) {
      applyKeystoneProjection(camera, shift);
    }
  };
}

/**
 * Comprehensive camera orientation & keystone correction update function.
 * Sets the camera's world orientation and updates the projection matrix with keystone correction.
 *
 * @param camera - Target PerspectiveCamera
 * @param yaw - Target yaw (rotation around Y in radians)
 * @param totalPitch - Total desired pitch angle in radians (used for keystone lens shift decomposition)
 * @param roll - Target roll (rotation around Z in radians)
 * @param maxShiftAngleRad - Maximum angular lens shift (default 24°)
 * @param delta - Frame delta time in seconds
 * @param physicalPitchOffset - Additional physical sensor pitch offset (e.g. breathing, head bob/sway) applied directly to sensor rotation without shifting keystone projection
 * @returns Decomposed sensorPitch and shiftPitch
 */
export function updateCameraWithKeystone(
  camera: THREE.PerspectiveCamera,
  yaw: number,
  totalPitch: number,
  roll: number = 0,
  maxShiftAngleRad?: number,
  delta?: number,
  physicalPitchOffset: number = 0,
): KeystoneDecomposition {
  attachKeystoneProjection(camera);
  const settings = (camera.userData.cinematicSettings as CinematicSettings | undefined) ?? CINEMATIC_DEFAULTS;
  const spring = delta === undefined ? undefined : weightedAngles(camera, yaw, totalPitch, roll, delta, settings);
  if (spring) {
    // Immediate aim plus a bounded additive settling term: never delay a large
    // input or modify the authoritative locomotion/collision coordinates.
    const amount = cinematicFeatureEnabled("inertia") ? Math.min(cinematicValue(settings, "inertiaRotation"), 0.25) : 0;
    yaw += THREE.MathUtils.clamp(THREE.MathUtils.euclideanModulo(spring.angles[0] - yaw + Math.PI, Math.PI * 2) - Math.PI, -0.006, 0.006) * amount;
    totalPitch += THREE.MathUtils.clamp(spring.angles[1] - totalPitch, -0.006, 0.006) * amount;
    roll += THREE.MathUtils.clamp(spring.angles[2] - roll, -0.003, 0.003) * amount;
  } else {
    // Explicit pose changes (teleports, debug tools) must remain instantaneous.
    lensSprings.delete(camera);
  }
  const { sensorPitch, shiftPitch } = decomposePitchForKeystone(totalPitch, maxShiftAngleRad ?? 0);

  camera.rotation.order = "YXZ";
  camera.rotation.y = yaw;
  camera.rotation.x = sensorPitch + physicalPitchOffset;
  camera.rotation.z = roll;
  spring?.orientation.copy(camera.quaternion);

  if (!camera.userData) camera.userData = {};
  camera.userData.__keystoneShiftPitch = shiftPitch;

  applyKeystoneProjection(camera, shiftPitch);
  camera.updateMatrixWorld(true);

  return { sensorPitch, shiftPitch };
}
