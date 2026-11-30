import * as THREE from "three";

/** Restore vertex-cache reuse after static GLB merging, without welding seams
 * or rounding any attributes. Triangle order and every attribute bit survive.
 * Only used on non-indexed static prototypes, before instance attributes exist.
 */
export function indexVoronPrototype(source: THREE.BufferGeometry): THREE.BufferGeometry {
  if (source.index) return source;
  const entries = Object.entries(source.attributes);
  if (!entries.length) return source;
  if (Object.keys(source.morphAttributes).length) throw new Error("Voron prototype indexing does not support morph targets");
  for (const [, attribute] of entries) {
    if (!(attribute instanceof THREE.BufferAttribute) || attribute instanceof THREE.InstancedBufferAttribute) {
      throw new Error("Voron prototype indexing requires static, non-interleaved attributes");
    }
  }
  const count = source.getAttribute("position").count;
  const representatives: number[] = [];
  const indices: number[] = [];
  const vertices = new Map<string, number>();
  // Hash raw bytes rather than rounded floats: authored hard edges, UV seams,
  // signed zeros, and normalized attributes must never be silently changed.
  const views = entries.map(([, attribute]) => {
    const attr = attribute as THREE.BufferAttribute;
    return { bytes: new Uint8Array(attr.array.buffer, attr.array.byteOffset, attr.array.byteLength),
      stride: attr.itemSize * attr.array.BYTES_PER_ELEMENT };
  });
  for (let vertex = 0; vertex < count; vertex++) {
    let key = "";
    for (const { bytes, stride } of views) {
      for (let i = vertex * stride; i < (vertex + 1) * stride; i++) key += String.fromCharCode(bytes[i]);
    }
    let index = vertices.get(key);
    if (index === undefined) {
      index = representatives.length;
      vertices.set(key, index);
      representatives.push(vertex);
    }
    indices.push(index);
  }
  // Grass cutout corners can all be unique. In that case an index only adds
  // fetches and GPU memory, with no vertex-shader reuse to pay for them.
  if (representatives.length === count) return source;
  const result = source.clone();
  for (const [name, attribute] of entries) {
    const attr = attribute as THREE.BufferAttribute;
    const values = attr.array.slice(0, representatives.length * attr.itemSize);
    representatives.forEach((vertex, i) => {
      values.set(attr.array.subarray(vertex * attr.itemSize, (vertex + 1) * attr.itemSize), i * attr.itemSize);
    });
    const compact = new THREE.BufferAttribute(values, attr.itemSize, attr.normalized);
    compact.name = attr.name;
    compact.gpuType = attr.gpuType;
    result.setAttribute(name, compact);
  }
  result.setIndex(indices);
  return result;
}
