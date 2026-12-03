import * as THREE from "three";
import {
  compileScenePrograms,
  compileShadowPrograms,
  prepareProgramBindings,
  uploadSceneTextures,
} from "@/lib/engine/sceneWarmup";

/**
 * Borovsko adapter over the shared warmup core. Borovsko only contributes its
 * render-target handle; upload, compilation, binding and cancellation rules are
 * shared with every other environment.
 */

let activeBorovskoRenderTarget: THREE.WebGLRenderTarget | null = null;

export function setBorovskoRenderTarget(
  target: THREE.WebGLRenderTarget | null,
): void {
  activeBorovskoRenderTarget = target;
}

export function getBorovskoRenderTarget(): THREE.WebGLRenderTarget | null {
  return activeBorovskoRenderTarget;
}

export async function initializeBorovskoTextures(
  renderer: THREE.WebGLRenderer,
  textures: Iterable<THREE.Texture>,
  isCancelled: () => boolean,
) {
  return uploadSceneTextures(renderer, textures, isCancelled);
}

export async function prepareBorovskoProgramBindings(
  renderer: THREE.WebGLRenderer,
  isCancelled: () => boolean,
) {
  return prepareProgramBindings(renderer, isCancelled);
}

export async function compileBorovskoPrograms(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  target: THREE.WebGLRenderTarget | null,
  shadows = renderer.shadowMap.enabled,
  environment = scene.environment,
  isCancelled: () => boolean = () => false,
  rootToCompile?: THREE.Object3D,
  onProgress?: (compiled: number, total: number) => void,
) {
  const metrics = await compileScenePrograms(renderer, scene, camera, {
    target,
    shadows,
    environment,
    isCancelled,
    root: rootToCompile,
  });
  onProgress?.(metrics.objects, Math.max(metrics.objects, 1));
  return metrics;
}

export async function compileBorovskoShadowPrograms(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  isCancelled: () => boolean = () => false,
  rootToCompile?: THREE.Object3D,
): Promise<void> {
  if (!renderer.shadowMap.enabled) return;
  await compileShadowPrograms(renderer, scene, {
    isCancelled,
    root: rootToCompile,
  });
}
