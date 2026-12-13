import * as THREE from "three";

export interface MaterialBatchEntry {
  geometry: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  material: THREE.Material | THREE.Material[];
}

/** Batch only compatible vertex layouts and the SAME authored material instance.
 * BatchedMesh does not interpret BufferGeometry material groups itself.
 */
export function createMaterialBatches(entries: MaterialBatchEntry[], name: string) {
  const buckets = new Map<string, { material: THREE.Material; entries: MaterialBatchEntry[] }>();
  const ranges = new Map<THREE.BufferGeometry, Map<string, THREE.BufferGeometry>>();
  for (const entry of entries) {
    const { geometry, material } = entry;
    const layout = Object.entries(geometry.attributes).sort(([a], [b]) => a.localeCompare(b))
      .map(([key, a]) => `${key}:${a.itemSize}:${a.normalized}:${a.array.constructor.name}`).join("|");
    const groups = Array.isArray(material) ? geometry.groups : [{ start: 0, count: geometry.index?.count ?? geometry.attributes.position.count, materialIndex: 0 }];
    for (const range of groups) {
      const mat = Array.isArray(material) ? material[range.materialIndex ?? 0] : material;
      if (!mat) continue;
      const start = Math.max(range.start, geometry.drawRange.start);
      const end = Math.min(range.start + range.count, geometry.drawRange.start + geometry.drawRange.count, geometry.index?.count ?? geometry.attributes.position.count);
      if (end <= start) continue;
      let sourceRanges = ranges.get(geometry);
      if (!sourceRanges) ranges.set(geometry, sourceRanges = new Map());
      const rangeKey = `${start}:${end}`;
      let part = sourceRanges.get(rangeKey);
      if (!part) {
        part = geometry.clone();
        const indices = geometry.index?.array.slice(start, end) ?? Uint32Array.from({ length: end - start }, (_, i) => start + i);
        part.setIndex(new THREE.BufferAttribute(indices, 1));
        part.clearGroups();
        part.setDrawRange(0, Infinity);
        if (!part.attributes.normal) part.computeVertexNormals();
        part.computeBoundingBox();
        part.computeBoundingSphere();
        sourceRanges.set(rangeKey, part);
      }
      const key = `${mat.uuid}:${layout}`;
      let bucket = buckets.get(key);
      if (!bucket) buckets.set(key, bucket = { material: mat, entries: [] });
      bucket.entries.push({ ...entry, geometry: part, material: mat });
    }
  }
  const result = new THREE.Group();
  result.name = name;
  for (const { material, entries: parts } of buckets.values()) {
    const geometries = [...new Set(parts.map(e => e.geometry))];
    const vertices = geometries.reduce((n, geometry) => n + geometry.attributes.position.count, 0);
    const indices = geometries.reduce((n, geometry) => n + geometry.index!.count, 0);
    const batch = new THREE.BatchedMesh(parts.length, vertices, indices, material);
    batch.name = `${name}:${material.name}`;
    const ids = new Map(geometries.map(geometry => [geometry, batch.addGeometry(geometry)]));
    for (const part of parts) {
      const geometryId = ids.get(part.geometry)!;
      batch.setMatrixAt(batch.addInstance(geometryId), part.matrix);
    }
    batch.castShadow = true;
    batch.receiveShadow = true;
    batch.computeBoundingBox();
    batch.computeBoundingSphere();
    batch.optimize();
    result.add(batch);
  }
  ranges.forEach(parts => parts.forEach(geometry => geometry.dispose()));
  return result;
}

/** Consolidate a static subtree in its existing local coordinates. Animated
 * objects, transparency, hidden authored parts and their hierarchy stay intact.
 */
export function batchStaticArchiveMeshes(root: THREE.Group, name: string, moving: THREE.Object3D[] = []) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const entries: MaterialBatchEntry[] = [];
  const sources: THREE.Mesh[] = [];
  const movingAncestors = new Set<THREE.Object3D>();
  moving.forEach(object => {
    for (let parent = object.parent; parent; parent = parent.parent) movingAncestors.add(parent);
  });
  root.traverseVisible(object => {
    if (!(object instanceof THREE.Mesh) || object instanceof THREE.BatchedMesh || object instanceof THREE.InstancedMesh) return;
    if (movingAncestors.has(object)) return;
    for (let parent: THREE.Object3D | null = object; parent; parent = parent.parent) {
      if (moving.includes(parent)) return;
    }
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    if (materials.some(m => m.transparent || (m as THREE.MeshPhysicalMaterial).transmission > 0)) return;
    entries.push({ geometry: object.geometry, material: object.material, matrix: inverse.clone().multiply(object.matrixWorld) });
    sources.push(object);
  });
  if (sources.length < 2) return root;
  const batches = createMaterialBatches(entries, name);
  for (const source of sources) source.removeFromParent();
  root.add(batches);
  return root;
}
