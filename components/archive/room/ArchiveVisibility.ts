import * as THREE from "three";

export function setArchiveGeometryVisible(
  group: THREE.Group,
  visible: boolean,
  state: { visible: boolean; meshes: Map<THREE.Mesh, boolean> },
  includeCasters: boolean = false,
) {
  group.visible = true;
  if (state.visible === visible) return false;
  if (!visible) group.traverse(object => {
    // Camera invisibility is not shadow invisibility. Leave casters (and
    // potential caster ancestors) to Three's per-view/per-light frusta unless includeCasters is requested.
    if (object instanceof THREE.Mesh && (includeCasters || !object.castShadow) && object.children.length === 0) {
      state.meshes.set(object, object.visible); object.visible = false;
    }
  });
  else { state.meshes.forEach((wasVisible, mesh) => { mesh.visible = wasVisible; }); state.meshes.clear(); }
  state.visible = visible;
  return true;
}

export function getArchiveVisibilityBounds(group: THREE.Group) {
  group.updateWorldMatrix(true, true);
  const bounds = new THREE.Box3().setFromObject(group);
  const center = new THREE.Vector3();
  group.traverse(object => {
    const light = object as THREE.PointLight;
    if (!light.isLight) return;
    // Include every point a practical can illuminate, including geometry
    // outside its room. Unbounded lights cannot be conservatively culled.
    if (!(light.distance > 0)) {
      bounds.min.setScalar(-Infinity); bounds.max.setScalar(Infinity);
      return;
    }
    light.getWorldPosition(center);
    bounds.union(new THREE.Box3().setFromCenterAndSize(center, new THREE.Vector3().setScalar(light.distance * 2)));
  });
  return bounds;
}

export function isArchiveBoundsVisible(bounds: THREE.Box3, camera: THREE.Camera, frustum: THREE.Frustum) {
  if (bounds.isEmpty() || !Number.isFinite(bounds.min.x)) return true;
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  return frustum.intersectsBox(bounds);
}

/** A group may be skipped only when its entire world bounds are beyond the
 * camera's far plane. Frustum's world-space planes also handle wide/off-axis
 * projections, unlike distance to an arbitrary prop anchor or camera X.
 * Individual meshes retain Three's usual per-view/shadow frustum culling.
 */
export function isArchiveBoundsWithinDepth(bounds: THREE.Box3, camera: THREE.Camera, frustum: THREE.Frustum) {
  if (bounds.isEmpty()) return true; // Suspended assets have not mounted yet.
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  // Plane 0..3 are side planes; 4/5 are far/near. Do not hide shadow casters
  // merely because they lie beside the main camera's view.
  for (const plane of [frustum.planes[4]]) {
    const vertex = new THREE.Vector3(
      plane.normal.x > 0 ? bounds.max.x : bounds.min.x,
      plane.normal.y > 0 ? bounds.max.y : bounds.min.y,
      plane.normal.z > 0 ? bounds.max.z : bounds.min.z,
    );
    if (plane.distanceToPoint(vertex) < -0.25) return false;
  }
  return true;
}
