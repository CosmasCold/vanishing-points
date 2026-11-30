import * as THREE from "three";

/** Aged-finish response for Archive joinery.
 *
 * The realism pass sharpened every specular lobe it touched (roughness x0.40,
 * clearcoat x1.75, envMapIntensity x1.65), which made varnished wood read as
 * fresh wet lacquer. These targets describe old, well-maintained institutional
 * wood instead: a thin, partly oxidised film over visible grain, with the sheen
 * strongest on hand-finished horizontal surfaces and weakest on broad vertical
 * panel fields.
 *
 * Only response parameters are set. Maps, authored colours, normal maps and ARM
 * maps are never touched, and the targets are ranges with per-material seeding
 * so no two elements share one uniform glossy recipe.
 */
export type ArchiveWoodRole = "panel" | "trim" | "desk" | "floor";

export interface ArchiveWoodTargets {
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  envMapIntensity: number;
  specularIntensity: number;
}

const TARGETS: Record<ArchiveWoodRole, ArchiveWoodTargets> = {
  // Broad vertical fields: drier, older film, barely any coherent reflection.
  panel: { roughness: 0.6, clearcoat: 0.08, clearcoatRoughness: 0.48, envMapIntensity: 0.65, specularIntensity: 0.5 },
  // Mouldings, rails, stiles and door joinery: hand-touched, slightly polished.
  trim: { roughness: 0.55, clearcoat: 0.13, clearcoatRoughness: 0.42, envMapIntensity: 0.75, specularIntensity: 0.6 },
  // Desk tops and hand-finished furniture: the most polished category.
  desk: { roughness: 0.46, clearcoat: 0.16, clearcoatRoughness: 0.34, envMapIntensity: 0.9, specularIntensity: 0.7 },
  // Floors: coherent sheen down traffic paths without mirror streaks.
  floor: { roughness: 0.42, clearcoat: 0.18, clearcoatRoughness: 0.3, envMapIntensity: 0.85, specularIntensity: 0.75 },
};

function stableHash(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 1000) / 1000;
}

const clamp = THREE.MathUtils.clamp;

/** Seeded response targets: +/-2.5% roughness, +/-1.5% clearcoat, +/-0.06 IBL. */
export function archiveWoodTargets(role: ArchiveWoodRole, seed = ""): ArchiveWoodTargets {
  const base = TARGETS[role];
  const jitter = stableHash(`${role}:${seed}`) - 0.5;
  return {
    roughness: clamp(base.roughness + jitter * 0.05, 0.34, 0.7),
    clearcoat: clamp(base.clearcoat + jitter * 0.03, 0.05, 0.24),
    clearcoatRoughness: clamp(base.clearcoatRoughness - jitter * 0.04, 0.24, 0.56),
    envMapIntensity: clamp(base.envMapIntensity + jitter * 0.12, 0.55, 1.0),
    specularIntensity: base.specularIntensity,
  };
}

/** Classifies a material from its name, map path and any explicit role hint. */
export function detectArchiveWoodRole(material: THREE.Material): ArchiveWoodRole | null {
  const hinted = material.userData?.archiveWoodRole as ArchiveWoodRole | undefined;
  if (hinted) return hinted;
  const map = (material as THREE.MeshStandardMaterial).map;
  const mapSource = (map?.image as { src?: string } | undefined)?.src ?? "";
  const identity = `${material.name} ${material.userData?.archiveWoodRoleLabel ?? ""} ${mapSource}`.toLowerCase();
  if (!/wood|wooden|panel|wainscot|veneer|oak|walnut|mahogany|joinery|floor|parquet|table|desk|bureau|trim|mould|mold|cornice|rail|stile|frame|door|plinth|carv|bead/.test(identity)) {
    return null;
  }
  if (/floor|floorboard|parquet/.test(identity)) return "floor";
  if (/desk|table|bureau|bookshelf|bookcase|shelf|shelving/.test(identity)) return "desk";
  if (/trim|mould|mold|cornice|rail|stile|frame|door|plinth|carv|bead|balustrade|newel/.test(identity)) return "trim";
  return "panel";
}

/** Applies the aged targets in place, leaving every texture binding intact.
 * A material may carry `userData.archiveWoodResponse` to pin a drier or
 * glossier response than its role (used by the Carrel 7-B leaf). */
export function applyArchiveWoodFinish(
  material: THREE.Material,
  role: ArchiveWoodRole,
  seed = material.name,
): ArchiveWoodTargets {
  const override = material.userData?.archiveWoodResponse as Partial<ArchiveWoodTargets> | undefined;
  const targets = override ? { ...archiveWoodTargets(role, seed), ...override } : archiveWoodTargets(role, seed);
  const physical = material as THREE.MeshPhysicalMaterial;
  if ("metalness" in physical) physical.metalness = 0;
  if ("roughness" in physical) physical.roughness = targets.roughness;
  if ("envMapIntensity" in physical) physical.envMapIntensity = targets.envMapIntensity;
  if (physical.isMeshPhysicalMaterial) {
    physical.clearcoat = targets.clearcoat;
    physical.clearcoatRoughness = targets.clearcoatRoughness;
    physical.specularIntensity = targets.specularIntensity;
  }
  material.userData.archiveAgedWood = role;
  return targets;
}
