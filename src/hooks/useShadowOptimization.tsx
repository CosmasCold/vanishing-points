// src/hooks/useShadowOptimization.tsx
/**
 * Reusable shadow‑map optimisation for the Vanishing Points project.
 *
 * The original implementation scattered the following settings across
 * several `<Canvas onCreated>` callbacks:
 *   gl.shadowMap.enabled   = true;
 *   gl.shadowMap.type      = THREE.PCFShadowMap;
 *   gl.shadowMap.autoUpdate = false;
 *   gl.shadowMap.needsUpdate = true;
 *
 * Re‑using those lines caused two problems:
 *   1. Inconsistent configuration between scenes (some missed a line).
 *   2. Re‑enabling `autoUpdate` caused a massive per‑frame cost and
 *      generated `GL_INVALID_OPERATION` errors.
 *
 * This hook centralises the configuration and provides a tiny helper
 * `requestShadowUpdate` for components that modify shadow‑casting
 * objects (e.g., toggling lamps, opening doors).
 */

import * as THREE from "three";

/** Apply the optimisation to a WebGLRenderer instance. */
export function applyShadowOptimization(gl: THREE.WebGLRenderer): void {
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFShadowMap;
  gl.shadowMap.autoUpdate = false; // Manual control → huge performance win
  gl.shadowMap.needsUpdate = true; // Force an initial bake on load
}

/** Call after changing any shadow‑casting object to trigger a re‑bake. */
export function requestShadowUpdate(gl: THREE.WebGLRenderer): void {
  gl.shadowMap.needsUpdate = true;
}

/**
 * Convenience wrapper for React‑Three‑Fiber code that wants to expose a
 * `requestShadowUpdate` function without importing the hook separately.
 */
export const useShadowOptimization = (gl: THREE.WebGLRenderer) => {
  applyShadowOptimization(gl);
  return { requestShadowUpdate: () => requestShadowUpdate(gl) };
};

