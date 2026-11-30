import * as THREE from "three";

/** Split only oversized static surfaces whose combined shadow footprint exceeds
 * the sampler budget. Interpolate every original vertex attribute; keep the
 * exact triangle planes, UV field, material groups and world transform. */
export function partitionArchiveShadowGeometry(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4, multipleMaterials: boolean) {
  const attributes = Object.entries(geometry.attributes);
  const positions = geometry.getAttribute('position');
  const indices = geometry.index;
  const buckets = new Map<string, Map<number, number[][]>>();
  const world = new THREE.Vector3();
  type Vertex = number[][];
  const vertex = (index: number): Vertex => attributes.map(([, attribute]) =>
    Array.from({ length: attribute.itemSize }, (_, component) => attribute.getComponent(index, component)));
  const positionIndex = attributes.findIndex(([name]) => name === 'position');
  const point = (v: Vertex) => new THREE.Vector3().fromArray(v[positionIndex]);
  const emit = (a: Vertex, b: Vertex, c: Vertex, material: number, depth = 0) => {
    const pa = point(a), pb = point(b), pc = point(c);
    const wa = pa.clone().applyMatrix4(matrix), wb = pb.clone().applyMatrix4(matrix), wc = pc.clone().applyMatrix4(matrix);
    const lengths = [wa.distanceToSquared(wb), wb.distanceToSquared(wc), wc.distanceToSquared(wa)];
    const longest = Math.max(...lengths);
    if (longest > 1.25 ** 2 && depth < 16) {
      const edge = lengths.indexOf(longest);
      const vertices = [a, b, c];
      const first = vertices[edge], second = vertices[(edge + 1) % 3], opposite = vertices[(edge + 2) % 3];
      const middle = first.map((value, i) => value.map((component, j) => (component + second[i][j]) * 0.5));
      emit(first, middle, opposite, material, depth + 1);
      emit(middle, second, opposite, material, depth + 1);
      return;
    }
    world.copy(pa).add(pb).add(pc).multiplyScalar(1 / 3).applyMatrix4(matrix);
    const key = `${Math.floor(world.x / 3)},${Math.floor(world.y / 3)},${Math.floor(world.z / 3)}`;
    let bucket = buckets.get(key);
    if (!bucket) buckets.set(key, bucket = new Map());
    let values = bucket.get(material);
    if (!values) bucket.set(material, values = attributes.map(() => []));
    for (const v of [a, b, c]) v.forEach((attribute, i) => values![i].push(...attribute));
  };
  const count = indices?.count ?? positions.count;
  const groups = multipleMaterials ? geometry.groups : [{ start: 0, count, materialIndex: 0 }];
  for (const group of groups) {
    const start = Math.max(group.start, geometry.drawRange.start);
    const end = Math.min(count, group.start + group.count, geometry.drawRange.start + geometry.drawRange.count);
    for (let i = start; i + 2 < end; i += 3) {
      emit(vertex(indices?.getX(i) ?? i), vertex(indices?.getX(i + 1) ?? i + 1), vertex(indices?.getX(i + 2) ?? i + 2), group.materialIndex ?? 0);
    }
  }
  return [...buckets.values()].map(bucket => {
    const result = new THREE.BufferGeometry();
    const values = attributes.map(() => [] as number[]);
    let start = 0;
    for (const [material, part] of bucket) {
      const count = part[positionIndex].length / 3;
      result.addGroup(start, count, material); start += count;
      part.forEach((attribute, i) => { for (const value of attribute) values[i].push(value); });
    }
    attributes.forEach(([name, attribute], i) => result.setAttribute(name, new THREE.Float32BufferAttribute(values[i], attribute.itemSize)));
    result.computeBoundingBox(); result.computeBoundingSphere();
    return result;
  });
}
