import * as THREE from 'three';
import { PORTAL_CARREL_TO_REPO } from '../../../lib/archive/spatialHierarchy';
import { observeSubtreeTopology } from '../../../lib/engine/trackedTransforms';

/** Conservative doorway cone at the authored divider. Uncertain bounds and
 * meshes crossing the divider pass; ordinary interior visibility starts there. */
export function createRepositoryPortalDrawGate(camera: THREE.Camera, occupiedRoom: () => string | null, relaxed: () => boolean = () => false) {
  const eye = new THREE.Vector3();
  const center = new THREE.Vector3();
  const corners = Array.from({ length: 4 }, () => new THREE.Vector3());
  const planes = Array.from({ length: 4 }, () => new THREE.Plane());
  const bounds = new THREE.Box3();
  const positive = new THREE.Vector3();
  const lastMatrix = new THREE.Matrix4();
  let valid = false;
  let initialized = false;

  return (...args: unknown[]): boolean => {
    // Relaxed floor residency renders the whole occupied storey; only the
    // ordinary camera frustum decides what is drawn.
    if (relaxed()) return true;
    if (args[0] !== camera || occupiedRoom() !== 'carrel-zone') return true;
    const object = args[4] as THREE.Mesh | undefined;
    if (!object?.isMesh || (object as THREE.SkinnedMesh).isSkinnedMesh || (object as THREE.BatchedMesh).isBatchedMesh || object.geometry.morphAttributes.position?.length) return true;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    if (materials.some(material => Boolean((material as THREE.MeshStandardMaterial).displacementMap))) return true;
    let root: THREE.Object3D | null = object;
    while (root && root.name !== 'archive-repository-zone-root') root = root.parent;
    if (!root) return true;

    if (!initialized || !lastMatrix.equals(camera.matrixWorld)) {
      initialized = true;
      lastMatrix.copy(camera.matrixWorld);
      eye.setFromMatrixPosition(camera.matrixWorld);
      const p = PORTAL_CARREL_TO_REPO;
      valid = eye.z < p.min.z - 0.01;
      if (valid) {
        corners[0].set(p.min.x, p.min.y, p.min.z);
        corners[1].set(p.max.x, p.min.y, p.min.z);
        corners[2].set(p.max.x, p.max.y, p.min.z);
        corners[3].set(p.min.x, p.max.y, p.min.z);
        center.set((p.min.x + p.max.x) / 2, (p.min.y + p.max.y) / 2, p.min.z);
        for (let i = 0; i < 4; i++) {
          planes[i].setFromCoplanarPoints(eye, corners[i], corners[(i + 1) % 4]);
          if (planes[i].distanceToPoint(center) < 0) planes[i].negate();
        }
      }
    }
    if (!valid) return true;
    const instanced = object as THREE.InstancedMesh;
    if (instanced.isInstancedMesh) {
      if (!instanced.boundingBox) instanced.computeBoundingBox();
      if (!instanced.boundingBox) return true;
      bounds.copy(instanced.boundingBox);
    } else {
      if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
      if (!object.geometry.boundingBox) return true;
      bounds.copy(object.geometry.boundingBox);
    }
    bounds.applyMatrix4(object.matrixWorld);
    // Never clip anything intersecting the doorway plane, including the wall.
    if (bounds.isEmpty() || !Number.isFinite(bounds.min.lengthSq() + bounds.max.lengthSq()) || bounds.min.z <= PORTAL_CARREL_TO_REPO.max.z) return true;
    return planes.every(plane => {
      positive.set(plane.normal.x >= 0 ? bounds.max.x : bounds.min.x,
        plane.normal.y >= 0 ? bounds.max.y : bounds.min.y,
        plane.normal.z >= 0 ? bounds.max.z : bounds.min.z);
      return plane.distanceToPoint(positive) >= -1e-5;
    });
  };
}

/** Clip each successive aperture against the *same* surviving sightline.
 * Independent camera-frustum tests cannot establish visibility around a wall. */
export function isArchivePortalPathVisible(camera: THREE.Camera, portals: readonly THREE.Box3[]): boolean {
  const eye = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
  const frustum = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
  let planes = frustum.planes;
  for (const portal of portals) {
    const size = portal.getSize(new THREE.Vector3());
    // Test the divider plane, not the near face of a padded proximity box.
    // Every legitimate ray through the doorway crosses this rectangle.
    const center = portal.getCenter(new THREE.Vector3());
    let polygon = size.x < size.z ? [
      new THREE.Vector3(center.x, portal.min.y, portal.min.z),
      new THREE.Vector3(center.x, portal.max.y, portal.min.z),
      new THREE.Vector3(center.x, portal.max.y, portal.max.z),
      new THREE.Vector3(center.x, portal.min.y, portal.max.z),
    ] : [
      new THREE.Vector3(portal.min.x, portal.min.y, center.z),
      new THREE.Vector3(portal.max.x, portal.min.y, center.z),
      new THREE.Vector3(portal.max.x, portal.max.y, center.z),
      new THREE.Vector3(portal.min.x, portal.max.y, center.z),
    ];
    // At a threshold the cone is degenerate. Fail open and let the next
    // aperture / ordinary camera frustum make the conservative decision.
    if (Math.abs(size.x < size.z ? eye.x - polygon[0].x : eye.z - polygon[0].z) < 0.02) continue;
    for (const plane of planes) {
      const clipped: THREE.Vector3[] = [];
      for (let i = 0; i < polygon.length; i++) {
        const a = polygon[i], b = polygon[(i + 1) % polygon.length];
        const da = plane.distanceToPoint(a), db = plane.distanceToPoint(b);
        if (da >= -1e-5) clipped.push(a);
        if ((da < -1e-5) !== (db < -1e-5)) clipped.push(a.clone().lerp(b, da / (da - db)));
      }
      polygon = clipped;
      if (polygon.length === 0) return false;
    }
    const midpoint = polygon.reduce((sum, p) => sum.add(p), new THREE.Vector3()).multiplyScalar(1 / polygon.length);
    const next: THREE.Plane[] = [];
    for (let i = 0; i < polygon.length; i++) {
      const plane = new THREE.Plane().setFromCoplanarPoints(eye, polygon[i], polygon[(i + 1) % polygon.length]);
      if (plane.normal.lengthSq() < 0.5) continue;
      if (plane.distanceToPoint(midpoint) < 0) plane.negate();
      next.push(plane);
    }
    planes = [...planes, ...next];
  }
  return true;
}

/** Installs per-mesh frustum tests, before Three.js builds its render list. */
export function installRepositoryPortalCulling(
  scene: THREE.Scene,
  camera: THREE.Camera,
  occupiedRoom: () => string | null,
  relaxed: () => boolean = () => false,
) {
  type FrustumMesh = THREE.Mesh & { intersectsFrustum: (frustum: THREE.Frustum) => boolean };
  const gate = createRepositoryPortalDrawGate(camera, occupiedRoom, relaxed);
  const viewProjection = new THREE.Matrix4();
  const lastView = new THREE.Matrix4();
  const lastProjection = new THREE.Matrix4();
  let haveFrustum = false;
  const mainFrustum = new THREE.Frustum();
  const originals = new Map<FrustumMesh, FrustumMesh['intersectsFrustum']>();
  const refresh = () => {
    scene.traverse(object => {
      const mesh = object as FrustumMesh;
      if (!mesh.isMesh || originals.has(mesh)) return;
      const original = mesh.intersectsFrustum;
      originals.set(mesh, original);
      mesh.intersectsFrustum = function(frustum: THREE.Frustum) {
        if (!original.call(this, frustum)) return false;
        if (relaxed()) return true;
        const fixtureHidden = Boolean(this.userData.archiveNativeLightAncestorHidden);
        if (!fixtureHidden && occupiedRoom() !== 'carrel-zone') return true;
        if (!haveFrustum || !lastView.equals(camera.matrixWorldInverse) || !lastProjection.equals(camera.projectionMatrix)) {
          lastView.copy(camera.matrixWorldInverse); lastProjection.copy(camera.projectionMatrix);
          viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
          mainFrustum.setFromProjectionMatrix(viewProjection, camera.coordinateSystem, camera.reversedDepth);
          haveFrustum = true;
        }
        for (let i = 0; i < 6; i++) {
          const a = frustum.planes[i], b = mainFrustum.planes[i];
          if (Math.abs(a.constant - b.constant) > 1e-5 || a.normal.distanceToSquared(b.normal) > 1e-10) return true;
        }
        return !fixtureHidden && gate(camera, null, null, null, this);
      };
    });
  };
  refresh();
  const disposeObserver = observeSubtreeTopology(scene, refresh, subtree => {
    subtree.traverse(object => {
      const mesh = object as FrustumMesh;
      const original = originals.get(mesh);
      if (original) { mesh.intersectsFrustum = original; originals.delete(mesh); }
    });
  });
  return () => {
    disposeObserver();
    for (const [mesh, original] of originals) mesh.intersectsFrustum = original;
    originals.clear();
  };
}
