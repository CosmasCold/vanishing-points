import * as THREE from "three";

/**
 * Shared lens-focus signal.
 *
 * The camera rig publishes a world-space distance from an optimized, low
 * frequency centre-screen raycast. Post-processing consumes the same value so
 * the depth-of-field pass does not need a React re-render every frame.
 */
export interface OpticalFocusState {
  /** Damped focus distance in world units. */
  distance: number;
  /** Latest raycast target in world units. */
  target: number;
  /** True when the last ray hit geometry rather than a distant vista. */
  hit: boolean;
  /** Damping rate (higher = snappier lens pull). */
  responsiveness: number;
  /** Distance used for open vistas. */
  vistaDistance: number;
}

export const opticalFocusState: OpticalFocusState = {
  distance: 6,
  target: 6,
  hit: false,
  responsiveness: 4.2,
  vistaDistance: 26,
};

export function publishOpticalFocus(distance: number, hit: boolean): void {
  const next = Number.isFinite(distance) ? distance : opticalFocusState.vistaDistance;
  opticalFocusState.target = THREE.MathUtils.clamp(next, 0.35, 90);
  opticalFocusState.hit = hit;
}

export function resetOpticalFocus(distance = 6): void {
  opticalFocusState.distance = distance;
  opticalFocusState.target = distance;
  opticalFocusState.hit = false;
}

/** Critically damped focus pull; call once per frame. */
export function stepOpticalFocus(delta: number): number {
  const dt = Math.min(Math.max(delta, 0), 0.05);
  opticalFocusState.distance = THREE.MathUtils.damp(
    opticalFocusState.distance,
    opticalFocusState.target,
    opticalFocusState.responsiveness,
    dt,
  );
  return opticalFocusState.distance;
}
