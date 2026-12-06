import * as THREE from "three";

export interface MaterialBatchEntry {
  geometry: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  material: THREE.Material | THREE.Material[];
  castShadow?: boolean;
  receiveShadow?: boolean;
  source?: THREE.Mesh;
}

type R3FTaggedObject = THREE.Object3D & { __r3f?: { eventCount?: number } };

function isExcludedBatchSubtree(object: THREE.Object3D, isRoot: boolean, movingSet: Set<THREE.Object3D>): boolean {
  if (!isRoot && !object.visible) return true;
  if (movingSet.has(object)) return true;
  const ud = object.userData;
  if (
    ud?.archiveMovingPart ||
    ud?.archiveSkipBatch ||
    ud?.doorLabel !== undefined ||
    ud?.interactable !== undefined ||
    typeof ud?.onInteract === "function"
  ) {
    return true;
  }
  if (!isRoot && (ud?.archiveZoneIndependent || ud?.archiveDepartmentRoom !== undefined)) return true;
  if ((object as R3FTaggedObject).__r3f?.eventCount) return true;
  return false;
}

/** Batch only compatible vertex layouts and the SAME authored material instance.
 * BatchedMesh does not interpret BufferGeometry material groups itself.
 */
export function createMaterialBatches(
  entries: MaterialBatchEntry[],
  name: string,
  batchedSources?: Set<THREE.Mesh>,
) {
  const buckets = new Map<
    string,
    { material: THREE.Material; castShadow: boolean; receiveShadow: boolean; entries: MaterialBatchEntry[] }
  >();
  const ranges = new Map<THREE.BufferGeometry, Map<string, THREE.BufferGeometry>>();
  const _cellPos = new THREE.Vector3();
  for (const entry of entries) {
    const { geometry, material } = entry;
    if (!geometry?.attributes?.position) continue;
    const castShadow = entry.castShadow !== false;
    const receiveShadow = entry.receiveShadow !== false;
    _cellPos.setFromMatrixPosition(entry.matrix);
    const cellX = Math.floor(_cellPos.x / 10);
    const cellY = Math.floor(_cellPos.y / 4.0);
    const cellZ = Math.floor(_cellPos.z / 10);
    const layout = Object.entries(geometry.attributes).sort(([a], [b]) => a.localeCompare(b))
      .map(([key, a]) => `${key}:${a.itemSize}:${a.normalized}:${a.array.constructor.name}`).join("|");
    const totalCount = geometry.index?.count ?? geometry.attributes.position.count;
    const groups = Array.isArray(material) ? geometry.groups : [{ start: 0, count: totalCount, materialIndex: 0 }];
    for (const range of groups) {
      const mat = Array.isArray(material) ? material[range.materialIndex ?? 0] : material;
      if (!mat) continue;
      const start = Math.max(range.start, geometry.drawRange.start);
      const end = Math.min(range.start + range.count, geometry.drawRange.start + geometry.drawRange.count, totalCount);
      if (end <= start) continue;
      const isFullIndexed = !Array.isArray(material) && start === 0 && end === totalCount && Boolean(geometry.index) && Boolean(geometry.attributes.normal);
      let part: THREE.BufferGeometry;
      if (isFullIndexed) {
        part = geometry;
      } else {
        let sourceRanges = ranges.get(geometry);
        if (!sourceRanges) ranges.set(geometry, sourceRanges = new Map());
        const rangeKey = `${start}:${end}`;
        let cachedPart = sourceRanges.get(rangeKey);
        if (!cachedPart) {
          cachedPart = geometry.clone();
          const indices = geometry.index?.array.slice(start, end) ?? Uint32Array.from({ length: end - start }, (_, i) => start + i);
          cachedPart.setIndex(new THREE.BufferAttribute(indices, 1));
          cachedPart.clearGroups();
          cachedPart.setDrawRange(0, Infinity);
          if (!cachedPart.attributes.normal) cachedPart.computeVertexNormals();
          cachedPart.computeBoundingBox();
          cachedPart.computeBoundingSphere();
          sourceRanges.set(rangeKey, cachedPart);
        }
        part = cachedPart;
      }
      const key = `${mat.uuid}:${layout}:${castShadow ? 1 : 0}:${receiveShadow ? 1 : 0}:${cellX}:${cellY}:${cellZ}`;
      let bucket = buckets.get(key);
      if (!bucket) buckets.set(key, bucket = { material: mat, castShadow, receiveShadow, entries: [] });
      bucket.entries.push({ ...entry, geometry: part, material: mat, castShadow, receiveShadow });
    }
  }
  const result = new THREE.Group();
  result.name = name;
  result.userData.archiveBatched = true;
  const matHasMultiBucket = new Set<string>();
  for (const { material, entries: parts } of buckets.values()) {
    if (parts.length >= 2) matHasMultiBucket.add(material.uuid);
  }
  const sourceBucketCount = new Map<THREE.Mesh, number>();
  const sourceBatchedCount = new Map<THREE.Mesh, number>();
  const retainedGeometries = new Set<THREE.BufferGeometry>();
  for (const { entries: parts } of buckets.values()) {
    for (const part of parts) {
      if (part.source) sourceBucketCount.set(part.source, (sourceBucketCount.get(part.source) ?? 0) + 1);
    }
  }
  for (const { material, castShadow, receiveShadow, entries: parts } of buckets.values()) {
    // Do not wrap a single large or unshared mesh in a BatchedMesh: it duplicates
    // vertex/index buffers with zero draw-call reduction. Small singletons whose
    // material already has a BatchedMesh elsewhere are batched to avoid compiling
    // duplicate batched + non-batched shader programs.
    if (parts.length < 2) {
      const verts = parts[0]?.geometry?.attributes?.position?.count ?? 0;
      if (!matHasMultiBucket.has(material.uuid) || verts > 2000) {
        // Batching a lone mesh would duplicate its buffers for no draw-call gain,
        // so keep it as a plain mesh instead of dropping it from the result.
        for (const part of parts) {
          const mesh = new THREE.Mesh(part.geometry, material);
          mesh.matrixAutoUpdate = false;
          mesh.matrix.copy(part.matrix);
          mesh.castShadow = castShadow;
          mesh.receiveShadow = receiveShadow;
          result.add(mesh);
          retainedGeometries.add(part.geometry);
          if (part.source) sourceBatchedCount.set(part.source, (sourceBatchedCount.get(part.source) ?? 0) + 1);
        }
        continue;
      }
    }
    const geometries = [...new Set(parts.map(e => e.geometry))];
    const vertices = geometries.reduce((n, geometry) => n + geometry.attributes.position.count, 0);
    const indices = geometries.reduce((n, geometry) => n + geometry.index!.count, 0);
    if (vertices === 0 || indices === 0) continue;
    const batch = new THREE.BatchedMesh(parts.length, vertices, indices, material);
    batch.name = `${name}:${material.name}`;
    const ids = new Map(geometries.map(geometry => [geometry, batch.addGeometry(geometry)]));
    for (const part of parts) {
      const geometryId = ids.get(part.geometry)!;
      batch.setMatrixAt(batch.addInstance(geometryId), part.matrix);
      if (part.source) sourceBatchedCount.set(part.source, (sourceBatchedCount.get(part.source) ?? 0) + 1);
    }
    batch.castShadow = castShadow;
    batch.receiveShadow = receiveShadow;
    batch.computeBoundingBox();
    batch.computeBoundingSphere();
    batch.optimize();
    batch.updateMatrix();
    batch.matrixAutoUpdate = false;
    result.add(batch);
  }
  result.updateMatrix();
  result.matrixAutoUpdate = false;
  if (batchedSources) {
    for (const [source, count] of sourceBatchedCount.entries()) {
      if (count === sourceBucketCount.get(source)) batchedSources.add(source);
    }
  }
  ranges.forEach(parts => parts.forEach(geometry => {
    if (!retainedGeometries.has(geometry)) geometry.dispose();
  }));
  return result;
}

const DEFAULT_ON_BEFORE_COMPILE = THREE.Material.prototype.onBeforeCompile;
const canonicalMaterialCache = new Map<string, THREE.Material>();

function buildStaticMaterialKey(mat: THREE.Material): string | null {
  if (mat.onBeforeCompile !== DEFAULT_ON_BEFORE_COMPILE) return null;
  if (mat.userData?.archiveDynamicMaterial || mat.userData?.archivePreserveMaterial) return null;
  if (!(mat instanceof THREE.MeshStandardMaterial)) return null;
  const std = mat as THREE.MeshPhysicalMaterial;
  if ((std.transmission ?? 0) > 0) return null;
  const texId = (t: THREE.Texture | null | undefined) => (t ? `${t.source?.uuid ?? t.uuid}:${t.repeat.x},${t.repeat.y}:${t.offset.x},${t.offset.y}:${t.wrapS},${t.wrapT}:${t.colorSpace}` : "");
  return [
    std.type,
    std.name,
    std.color.getHexString(),
    std.emissive.getHexString(),
    std.emissiveIntensity,
    std.roughness,
    std.metalness,
    std.opacity,
    std.transparent ? 1 : 0,
    std.alphaTest,
    std.side,
    std.shadowSide ?? -1,
    std.flatShading ? 1 : 0,
    std.vertexColors ? 1 : 0,
    std.toneMapped ? 1 : 0,
    std.envMapIntensity,
    std.aoMapIntensity,
    std.bumpScale,
    `${std.normalScale.x},${std.normalScale.y}`,
    texId(std.map),
    texId(std.normalMap),
    texId(std.roughnessMap),
    texId(std.metalnessMap),
    texId(std.aoMap),
    texId(std.emissiveMap),
    texId(std.bumpMap),
    texId(std.alphaMap),
    texId(std.envMap),
  ].join("|");
}

function canonicalizeStaticMaterial(material: THREE.Material | THREE.Material[]): THREE.Material | THREE.Material[] {
  const dedupOne = (m: THREE.Material) => {
    const key = buildStaticMaterialKey(m);
    if (!key) return m;
    const existing = canonicalMaterialCache.get(key);
    if (existing) return existing;
    canonicalMaterialCache.set(key, m);
    return m;
  };
  return Array.isArray(material) ? material.map(dedupOne) : dedupOne(material);
}

/** Consolidate a static subtree in its existing local coordinates. Animated
 * objects, transparency, hidden authored parts and their hierarchy stay intact.
 */
export function batchStaticArchiveMeshes(root: THREE.Object3D, name: string, moving: THREE.Object3D[] = []) {
  if (root.userData?.__archiveBatched || root.getObjectByName(name)) {
    root.userData.__archiveBatched = true;
    return root;
  }
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const entries: MaterialBatchEntry[] = [];
  const sources: THREE.Mesh[] = [];
  const movingSet = new Set<THREE.Object3D>(moving);
  const movingAncestors = new Set<THREE.Object3D>();
  moving.forEach(object => {
    for (let parent = object.parent; parent; parent = parent.parent) movingAncestors.add(parent);
  });
  const walk = (object: THREE.Object3D, isRoot: boolean) => {
    if (isExcludedBatchSubtree(object, isRoot, movingSet)) return;
    if (
      object instanceof THREE.Mesh &&
      !(object instanceof THREE.BatchedMesh) &&
      !(object instanceof THREE.InstancedMesh) &&
      !(object as THREE.SkinnedMesh).isSkinnedMesh &&
      !movingAncestors.has(object)
    ) {
      const geom = object.geometry;
      const morphKeys = geom?.morphAttributes ? Object.keys(geom.morphAttributes) : [];
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      if (
        geom?.attributes?.position &&
        morphKeys.length === 0 &&
        materials.every(m => m && !m.transparent && ((m as THREE.MeshPhysicalMaterial).transmission ?? 0) <= 0)
      ) {
        const canonicalMat = canonicalizeStaticMaterial(object.material);
        if (canonicalMat !== object.material) object.material = canonicalMat;
        entries.push({
          geometry: geom,
          material: canonicalMat,
          matrix: inverse.clone().multiply(object.matrixWorld),
          castShadow: object.castShadow,
          receiveShadow: object.receiveShadow,
          source: object,
        });
        sources.push(object);
      }
    }
    for (let i = 0; i < object.children.length; i++) {
      walk(object.children[i], false);
    }
  };
  walk(root, true);
  if (sources.length < 2) return root;
  const batchedSources = new Set<THREE.Mesh>();
  const batches = createMaterialBatches(entries, name, batchedSources);
  if (batchedSources.size === 0) {
    root.userData.__archiveBatched = true;
    return root;
  }
  for (const source of batchedSources) {
    if (source.children.length > 0 && source.parent) {
      const children = [...source.children];
      for (const child of children) source.parent.attach(child);
    }
    source.removeFromParent();
  }
  root.add(batches);
  root.userData.__archiveBatched = true;
  return root;
}
