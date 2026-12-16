import * as THREE from "three";
import { updateCameraWithKeystone } from "./ArchitecturalKeystoneProjection";
import type { FirstPersonCameraOutput } from "@/lib/firstPersonCamera/FirstPersonCameraModel";
import { playerEyeAnchor, type EyeAnchorPoint } from "@/lib/firstPersonCamera/PlayerEyeAnchor";

const _fpOffset = new THREE.Vector3();
const _anchorPos: EyeAnchorPoint = { x: 0, y: 0, z: 0 };
/** Vertical first-person model bob is scaled down when the eye anchor already
 *  follows the animated head, so walk/swim bob is not applied twice. */
const ANCHORED_VERTICAL_OFFSET_SCALE = 0.35;

/**
 * Place the camera from the shared first-person model: eye position plus
 * model-local offsets (rotated by the final camera quaternion, so no
 * yaw-convention assumptions per case), model rotations, and the model
 * FOV delta on the 55-degree first-person base. Used by every environment.
 *
 * When the physical investigator body is rendering in first person, the base
 * eye position comes from the state-aware eye anchor (smoothed head bone +
 * eye-bridge / look-down clearance offset) instead of the logical eye point.
 * Yaw and pitch stay immediate and direct.
 */
export function applyFirstPersonCamera(
  camera: THREE.Camera,
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
  fp: FirstPersonCameraOutput,
  dt: number,
  /** Extra case presentation rotations (e.g. injury/drowning), radians. */
  extra?: { yaw?: number; pitch?: number; roll?: number },
) {
  const anchored = playerEyeAnchor.follow(dt, yaw, pitch + (extra?.pitch ?? 0), _anchorPos);
  if (anchored) {
    camera.position.set(_anchorPos.x, _anchorPos.y, _anchorPos.z);
  } else {
    camera.position.set(x, y, z);
  }
  updateCameraWithKeystone(
    camera as THREE.PerspectiveCamera,
    yaw + fp.yaw + (extra?.yaw ?? 0),
    pitch + fp.pitch + (extra?.pitch ?? 0),
    fp.roll + (extra?.roll ?? 0),
    undefined,
    dt,
  );
  _fpOffset
    .set(
      fp.offsetX,
      fp.offsetY * (anchored ? ANCHORED_VERTICAL_OFFSET_SCALE : 1),
      -fp.offsetZ,
    )
    .applyQuaternion(camera.quaternion);
  camera.position.add(_fpOffset);
  const persp = camera as THREE.PerspectiveCamera;
  const fov = 55 + fp.fovDelta;
  if (Math.abs(persp.fov - fov) > 0.01) {
    persp.fov = fov;
    persp.updateProjectionMatrix();
  }
}
