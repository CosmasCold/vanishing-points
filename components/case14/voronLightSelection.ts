import * as THREE from "three";

export const SMALL_LIGHT_BUDGET = 12;
export const LARGE_LIGHT_BUDGET = 36;

export interface LightCandidate {
  /** World-space centre of the light. */
  position: THREE.Vector3;
  /** Attenuation cutoff; the light contributes exactly zero beyond this. */
  distance: number;
  /** True for lights that sit below the site's ground surface. */
  underground: boolean;
}

export interface LightBudgetDecision {
  /** Indices of the lights that should be visible. */
  active: number[];
  /** How many lights genuinely reach the camera frustum. */
  needed: number;
  /** The pinned light count actually shown. */
  budget: number;
}

/**
 * Pick visible point lights without changing the image.
 *
 * A point light only contributes inside its `distance` radius (three's
 * distance attenuation reaches zero at the cutoff), so a light whose sphere
 * misses the camera frustum cannot affect any rendered fragment. Those are the
 * only lights removed. The visible count is then pinned to one of two fixed
 * budgets by padding with the nearest remaining out-of-view lights, which keeps
 * the renderer on a single shader variant per budget instead of compiling on
 * every camera turn.
 */
export function selectLightBudget(
  candidates: readonly LightCandidate[],
  frustum: THREE.Frustum,
  cameraPosition: THREE.Vector3,
  options: {
    playerUnderground: boolean;
    forcedBudget?: number | null;
  },
): LightBudgetDecision {
  const sphere = new THREE.Sphere();
  const available: number[] = [];
  const needed: number[] = [];
  const distanceToCamera: number[] = [];

  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    if (candidate.underground && !options.playerUnderground) continue;
    available.push(i);
    distanceToCamera[i] = candidate.position.distanceTo(cameraPosition);
    sphere.center.copy(candidate.position);
    sphere.radius = Math.max(0.5, candidate.distance);
    if (frustum.intersectsSphere(sphere)) needed.push(i);
  }

  const budget = options.forcedBudget ?? (needed.length <= SMALL_LIGHT_BUDGET
    ? SMALL_LIGHT_BUDGET
    : needed.length > LARGE_LIGHT_BUDGET ? needed.length : LARGE_LIGHT_BUDGET);

  const active = needed.slice(0, budget);
  if (active.length < budget) {
    const chosen = new Set(active);
    const padding = available
      .filter((index) => !chosen.has(index))
      .sort((a, b) => distanceToCamera[a] - distanceToCamera[b])
      .slice(0, budget - active.length);
    active.push(...padding);
  }

  return { active, needed: needed.length, budget };
}
