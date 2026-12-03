import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Merge inputs must expose identical attribute sets. Authored vegetation
 * libraries routinely mix meshes with and without a second UV set (`uv1`),
 * and `mergeGeometries` rejects the whole batch when one attribute is missing
 * from a single mesh. Grouping by attribute signature keeps every mesh, keeps
 * the authored UV channels intact, and never invents texture coordinates.
 */
export function geometryAttributeSignature(geometry: THREE.BufferGeometry): string {
  const names = Object.keys(geometry.attributes).sort();
  const parts: string[] = [];
  for (let i = 0; i < names.length; i++) {
    const attribute = geometry.attributes[names[i]] as THREE.BufferAttribute | undefined;
    if (!attribute) continue;
    parts.push(`${names[i]}:${attribute.itemSize}:${attribute.normalized ? 1 : 0}`);
  }
  return parts.join("|");
}

export function groupGeometriesByAttributes(
  geometries: THREE.BufferGeometry[],
): THREE.BufferGeometry[][] {
  const groups = new Map<string, THREE.BufferGeometry[]>();
  for (let i = 0; i < geometries.length; i++) {
    const geometry = geometries[i];
    const signature = geometryAttributeSignature(geometry);
    let group = groups.get(signature);
    if (!group) {
      group = [];
      groups.set(signature, group);
    }
    group.push(geometry);
  }
  return Array.from(groups.values());
}

export interface MergedGeometryBatch {
  geometry: THREE.BufferGeometry;
  merged: boolean;
  /** Inputs consumed by the merge; the caller owns their disposal. */
  sources: THREE.BufferGeometry[];
}

/**
 * Merges a batch of geometries into one or more compatible results. A single
 * geometry is passed through; incompatible signatures become separate results,
 * and a failed merge degrades to the individual geometries rather than
 * dropping geometry from the scene.
 */
export function mergeCompatibleGeometries(
  geometries: THREE.BufferGeometry[],
): MergedGeometryBatch[] {
  const results: MergedGeometryBatch[] = [];
  const groups = groupGeometriesByAttributes(geometries);
  for (let g = 0; g < groups.length; g++) {
    const group = groups[g];
    if (group.length === 1) {
      results.push({ geometry: group[0], merged: false, sources: [] });
      continue;
    }
    const merged = mergeGeometries(group, false);
    if (merged) {
      results.push({ geometry: merged, merged: true, sources: group });
      continue;
    }
    for (let i = 0; i < group.length; i++) {
      results.push({ geometry: group[i], merged: false, sources: [] });
    }
  }
  return results;
}
