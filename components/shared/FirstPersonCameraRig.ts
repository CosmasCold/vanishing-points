import * as THREE from "three";
import { updateCameraWithKeystone } from "./ArchitecturalKeystoneProjection";
import type { FirstPersonCameraOutput } from "@/lib/firstPersonCamera/FirstPersonCameraModel";

const _fpOffset = new THREE.Vector3();

/**
 * Place the camera from the shared first-person model: eye position plus
 * model-local offsets (rotated by the final camera quaternion, so no
 * yaw-convention assumptions per case), model rotations, and the model
 * FOV delta on the 58-degree first-person base. Used by every environment.
 *
 * The camera is mounted directly in camera space at the logical eye point;
 * there is no dependency on a character head bone or socket. Yaw and pitch
 * stay immediate and direct.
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
  camera.position.set(x, y, z);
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
      fp.offsetY,
      -fp.offsetZ,
    )
    .applyQuaternion(camera.quaternion);
  camera.position.add(_fpOffset);
  const persp = camera as THREE.PerspectiveCamera;
  const fov = Math.min(64, 58 + fp.fovDelta);
  if (Math.abs(persp.fov - fov) > 0.01) {
    persp.fov = fov;
    persp.updateProjectionMatrix();
  }
}
