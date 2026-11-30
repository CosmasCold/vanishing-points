import * as THREE from "three";
import { applyArchiveWoodFinish, detectArchiveWoodRole } from "./ArchiveWoodFinish";

/** Preserve live authored inputs and texture maps.
 *
 * Wood takes the shared aged-finish response (dry shellac over visible grain).
 * Everything else keeps exactly the authored specular balance: this function
 * used to sharpen roughness (x0.40) and boost clearcoat (x1.75) and IBL
 * (x1.65) on every material in the scene, which is what made the Archive look
 * uniformly varnished and wet. */
export function syncArchiveSurfaceResponse(target: THREE.Material, source: THREE.Material) {
  const authored = source as THREE.MeshPhysicalMaterial;
  const local = target as THREE.MeshPhysicalMaterial;
  local.color?.copy(authored.color);
  local.emissive?.copy(authored.emissive);
  for (const property of ['opacity', 'emissiveIntensity', 'roughness', 'metalness', 'clearcoat', 'clearcoatRoughness', 'transmission', 'ior', 'envMapIntensity'] as const) {
    if (property in authored) local[property] = authored[property];
  }
  // Textile pile and glazing retain their authored lobe; neither is joinery.
  if (source.userData.archiveTextile || source.userData.archiveGlass) return;
  const role = detectArchiveWoodRole(authored) ?? detectArchiveWoodRole(local);
  if (role) {
    applyArchiveWoodFinish(local, role, authored.name || local.name);
    return;
  }
  // Non-wood: authored roughness, clearcoat and IBL are already copied above.
}
