import * as THREE from "three";

export const ARCHIVE_INTERACTION_REACH = 3.5;
const CENTER = new THREE.Vector2();

/** Same interaction reach and hit ordering, with bounds rejection before triangles. */
export class ArchiveInteractionRaycast {
  private raycaster = new THREE.Raycaster(undefined, undefined, 0, ARCHIVE_INTERACTION_REACH);
  private hits: THREE.Intersection[] = [];

  intersect(camera: THREE.Camera, roots: THREE.Object3D[]): THREE.Intersection[] {
    this.hits.length = 0;
    this.raycaster.setFromCamera(CENTER, camera);
    return this.raycaster.intersectObjects(roots, true, this.hits);
  }
}
