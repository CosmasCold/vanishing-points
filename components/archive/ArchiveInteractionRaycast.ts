import * as THREE from "three";
import { getOpticalCenterNdc } from "@/components/shared/ArchitecturalKeystoneProjection";

export const ARCHIVE_INTERACTION_REACH = 3.5;
const CENTER = new THREE.Vector2();

/**
 * Same interaction reach and hit ordering, with bounds rejection before
 * triangles. Targeting uses the projection's optical centre so interaction,
 * flashlight and depth effects converge on the same point when the camera view
 * is offset.
 */
export class ArchiveInteractionRaycast {
  private raycaster = new THREE.Raycaster(
    undefined,
    undefined,
    0,
    ARCHIVE_INTERACTION_REACH,
  );
  private hits: THREE.Intersection[] = [];

  intersect(camera: THREE.Camera, roots: THREE.Object3D[]): THREE.Intersection[] {
    this.hits.length = 0;
    getOpticalCenterNdc(camera as THREE.PerspectiveCamera, CENTER);
    this.raycaster.setFromCamera(CENTER, camera);
    return this.raycaster.intersectObjects(roots, true, this.hits);
  }
}
