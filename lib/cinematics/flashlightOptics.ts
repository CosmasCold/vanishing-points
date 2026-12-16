import * as THREE from "three";

// The existing model's front lens is at negative Z; its barrel extends +Z.
export const FLASHLIGHT_LENS_LOCAL = new THREE.Vector3(0, 0, -0.052);
// The barrel extends behind the eye; only its front can enter the lower periphery.
// This avoids presenting an unsupported, floating object in front of the player.
export const FLASHLIGHT_GRIP_OFFSET = new THREE.Vector3(0.14, -0.15, -0.08);

/** Shared carry/lower travel in camera space, independent of frame rate. */
export function flashlightCarryDrop(value: number, on: boolean, delta: number) {
  return THREE.MathUtils.damp(value, on ? 0 : 1, 12, Math.min(delta, .05));
}

export function flashlightToggleKey(event: Pick<KeyboardEvent, 'code'|'repeat'|'ctrlKey'|'metaKey'|'altKey'>,
  ready: boolean, typing: boolean, modal: boolean, codes: readonly string[] = ['KeyF']) {
  return ready && !typing && !modal && codes.includes(event.code) && !event.repeat &&
    !event.ctrlKey && !event.metaKey && !event.altKey;
}
/** Match the approved 60-degree framing without changing any camera. */
export function flashlightGripFraming(fov: number) {
  return Math.tan(THREE.MathUtils.degToRad(fov) * 0.5) / Math.tan(THREE.MathUtils.degToRad(60) * 0.5);
}
const orientation = new THREE.Matrix4();
const up = new THREE.Vector3(0, 1, 0);
const viewRay = new THREE.Vector3();
const viewCorrection = new THREE.Quaternion();
const forward = new THREE.Vector3(0, 0, -1);

/** The central viewing ray includes lens shift, unlike camera.rotation alone. */
export function flashlightViewOrientation(camera: THREE.Camera, result: THREE.Quaternion) {
  camera.getWorldQuaternion(result);
  viewRay.set(0, 0, .5).applyMatrix4(camera.projectionMatrixInverse).normalize();
  viewCorrection.setFromUnitVectors(forward, viewRay);
  return result.multiply(viewCorrection);
}

/** One physical pose for the model, optical emitter and scattering cone. */
export function solveFlashlightOptics(grip: THREE.Vector3, target: THREE.Vector3, rotation: THREE.Quaternion, lens: THREE.Vector3) {
  orientation.lookAt(grip, target, up); // Camera convention: negative Z faces target.
  rotation.setFromRotationMatrix(orientation);
  lens.copy(FLASHLIGHT_LENS_LOCAL).applyQuaternion(rotation).add(grip);
}

export const HAND_FLASHLIGHT_MOUNT_KEY = "investigatorHandFlashlightMount";

export interface InvestigatorHandFlashlightMount {
  active: boolean;
  carried: boolean;
  tucked: boolean;
  tuckAmount: number;
  worldPosition: THREE.Vector3;
  lensWorldPosition: THREE.Vector3;
  targetWorldPosition: THREE.Vector3;
  worldQuaternion: THREE.Quaternion;
  sync?: (delta: number) => void;
  setEmitterOutput?: (level: number, enabled: boolean) => void;
}
