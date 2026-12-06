import type * as THREE from "three";

// Runtime receiver variants must never become authoring templates. Object3D
// clones share material references, including cached trees revisited on return.
// Keep provenance outside serializable userData and across installer lifetimes.
const sources = new WeakMap<THREE.Material, THREE.Material>();
export function archiveMaterialSource(material: THREE.Material): THREE.Material {
  let source = material;
  while (sources.has(source)) source = sources.get(source)!;
  return source;
}
export function registerArchiveMaterialSource(variant: THREE.Material, source: THREE.Material) {
  sources.set(variant, archiveMaterialSource(source));
}
