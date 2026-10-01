import * as THREE from "three";

function mergeBufferGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  for (const g of geometries) {
    const nonIndexed = g.index ? g.toNonIndexed() : g;
    totalVerts += nonIndexed.attributes.position.count;
  }

  const posArr = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const g of geometries) {
    const nonIndexed = g.index ? g.toNonIndexed() : g;
    const p = nonIndexed.attributes.position.array as Float32Array;
    posArr.set(p, offset);
    offset += p.length;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
  merged.computeVertexNormals();
  return merged;
}

let cachedBoulderProxyGeom: THREE.BufferGeometry | null = null;
let cachedMossyProxyGeom: THREE.BufferGeometry | null = null;
let cachedSpruceProxyGeom: THREE.BufferGeometry | null = null;
let cachedLargeSpruceProxyGeom: THREE.BufferGeometry | null = null;
let cachedMapleProxyGeom: THREE.BufferGeometry | null = null;
let cachedShadowProxyMaterial: THREE.MeshBasicMaterial | null = null;

export function getRockProxyGeometry(kind: "boulder" | "mossy"): THREE.BufferGeometry {
  if (kind === "boulder" && cachedBoulderProxyGeom) return cachedBoulderProxyGeom;
  if (kind === "mossy" && cachedMossyProxyGeom) return cachedMossyProxyGeom;

  const geom = new THREE.IcosahedronGeometry(0.5, 2);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = Math.sin(x * 5.3 + z * 4.1) * Math.cos(y * 6.2 + x * 2.7) * 0.08;
    const n2 = Math.sin(y * 3.7 + z * 5.8) * 0.04;
    const factor = 1.0 + n + n2;
    if (kind === "boulder") pos.setXYZ(i, x * 0.95 * factor, y * 0.65 * factor, z * 1.05 * factor);
    else pos.setXYZ(i, x * 0.98 * factor, y * 0.95 * factor, z * 1.02 * factor);
  }
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  const box = geom.boundingBox!;
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  geom.translate(-center.x, -box.min.y, -center.z);
  geom.scale(1 / maxDim, 1 / maxDim, 1 / maxDim);
  geom.computeVertexNormals(); geom.computeBoundingBox(); geom.computeBoundingSphere();
  if (kind === "boulder") cachedBoulderProxyGeom = geom; else cachedMossyProxyGeom = geom;
  return geom;
}

export function getSpruceProxyGeometry(isLarge = false): THREE.BufferGeometry {
  if (!isLarge && cachedSpruceProxyGeom) return cachedSpruceProxyGeom;
  if (isLarge && cachedLargeSpruceProxyGeom) return cachedLargeSpruceProxyGeom;
  const radiusRatio = isLarge ? 0.17 : 0.24;
  const geometries: THREE.BufferGeometry[] = [];
  const trunkR = radiusRatio * 0.14, trunkH = 0.40;
  const trunkGeom = new THREE.CylinderGeometry(trunkR * 0.7, trunkR, trunkH, 8);
  trunkGeom.translate(0, trunkH / 2, 0); geometries.push(trunkGeom);
  const c1H = 0.44, c1R = radiusRatio;
  const c1Geom = new THREE.ConeGeometry(c1R, c1H, 10); c1Geom.translate(0, 0.16 + c1H / 2, 0); geometries.push(c1Geom);
  const c2H = 0.44, c2R = radiusRatio * 0.76;
  const c2Geom = new THREE.ConeGeometry(c2R, c2H, 10); c2Geom.translate(0, 0.40 + c2H / 2, 0); geometries.push(c2Geom);
  const c3H = 0.38, c3R = radiusRatio * 0.50;
  const c3Geom = new THREE.ConeGeometry(c3R, c3H, 8); c3Geom.translate(0, 0.65 + c3H / 2, 0); geometries.push(c3Geom);
  const merged = mergeBufferGeometries(geometries);
  merged.computeBoundingBox(); const size = merged.boundingBox!.getSize(new THREE.Vector3());
  merged.translate(0, -merged.boundingBox!.min.y, 0); merged.scale(1, 1 / size.y, 1);
  merged.computeVertexNormals(); merged.computeBoundingBox(); merged.computeBoundingSphere();
  if (isLarge) cachedLargeSpruceProxyGeom = merged; else cachedSpruceProxyGeom = merged;
  return merged;
}

export function getMapleProxyGeometry(): THREE.BufferGeometry {
  if (cachedMapleProxyGeom) return cachedMapleProxyGeom;
  const radiusRatio = 0.42; const geometries: THREE.BufferGeometry[] = [];
  const trunkR = radiusRatio * 0.10, trunkH = 0.55;
  const trunkGeom = new THREE.CylinderGeometry(trunkR * 0.6, trunkR, trunkH, 8);
  trunkGeom.translate(0, trunkH / 2, 0); geometries.push(trunkGeom);
  const crown1 = new THREE.IcosahedronGeometry(radiusRatio * 0.85, 1); crown1.scale(1, 0.85, 1); crown1.translate(0, 0.62, 0); geometries.push(crown1);
  const crown2 = new THREE.IcosahedronGeometry(radiusRatio * 0.62, 1); crown2.scale(0.9, 0.85, 0.9); crown2.translate(0, 0.78, 0); geometries.push(crown2);
  const merged = mergeBufferGeometries(geometries);
  merged.computeBoundingBox(); const size = merged.boundingBox!.getSize(new THREE.Vector3());
  merged.translate(0, -merged.boundingBox!.min.y, 0); merged.scale(1, 1 / size.y, 1);
  merged.computeVertexNormals(); merged.computeBoundingBox(); merged.computeBoundingSphere();
  cachedMapleProxyGeom = merged; return merged;
}

export function getShadowProxyMaterial(): THREE.MeshBasicMaterial {
  if (!cachedShadowProxyMaterial) {
    cachedShadowProxyMaterial = new THREE.MeshBasicMaterial({
      color: 0x000000,
      colorWrite: false,
      depthWrite: false,
    });
  }
  return cachedShadowProxyMaterial;
}
