import * as THREE from "three";

// More than the longest projected shadow of the near trees under Voron's
// moonlight, including the shader's wind displacement.
export const SHADOW_VIEW_MARGIN_METERS = 48;

export function clusterMayCastShadowIntoView(
  frustum: THREE.Frustum,
  sphere: THREE.Sphere,
  margin = SHADOW_VIEW_MARGIN_METERS,
): boolean {
  for (const plane of frustum.planes) {
    if (plane.distanceToPoint(sphere.center) < -sphere.radius - margin) return false;
  }
  return true;
}
