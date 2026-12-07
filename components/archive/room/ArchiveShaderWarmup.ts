import * as THREE from "three";
import {
  compileScenePrograms,
  compileShadowPrograms,
  getShadowDepthMaterial,
  getShadowDistanceMaterial,
  getShaderReadinessSummary,
  prepareProgramBindings,
  publishShaderReadiness,
  uploadSceneTextures,
  type ShaderReadinessEntry,
  type ShaderReadinessState,
} from "@/lib/engine/sceneWarmup";

/**
 * Archive adapter over the shared warmup core.
 *
 * The implementation (texture upload, program compilation, shadow depth passes,
 * binding reflection, cancellation and renderer state preservation) lives in
 * `lib/engine/sceneWarmup.ts`. Only the Archive's render target bookkeeping is
 * environment-specific.
 */

export type { ShaderReadinessEntry, ShaderReadinessState };
export { getShaderReadinessSummary, publishShaderReadiness };

let activeArchiveRenderTarget: THREE.WebGLRenderTarget | null = null;

export function setArchiveRenderTarget(
  target: THREE.WebGLRenderTarget | null,
): void {
  activeArchiveRenderTarget = target;
}

export function getArchiveRenderTarget(): THREE.WebGLRenderTarget | null {
  if (activeArchiveRenderTarget) return activeArchiveRenderTarget;
  if (typeof window === "undefined") return null;
  return (
    (
      window as unknown as {
        __archiveEffectComposer?: { inputBuffer: THREE.WebGLRenderTarget };
      }
    ).__archiveEffectComposer?.inputBuffer ?? null
  );
}

export const getArchiveShadowDepthMaterial = getShadowDepthMaterial;
export const getArchiveShadowDistanceMaterial = getShadowDistanceMaterial;

export async function initializeArchiveTextures(
  renderer: THREE.WebGLRenderer,
  textures: Iterable<THREE.Texture>,
  isCancelled: () => boolean,
) {
  return uploadSceneTextures(renderer, textures, isCancelled);
}

export async function prepareArchiveProgramBindings(
  renderer: THREE.WebGLRenderer,
  isCancelled: () => boolean,
  sliceBudgetMs = 8,
) {
  return prepareProgramBindings(renderer, isCancelled, {
    sliceBudgetMs,
    skipQueryFlag: "archive-no-binding-scan",
  });
}

export async function compileArchivePrograms(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  target: THREE.WebGLRenderTarget | null,
  shadows = renderer.shadowMap.enabled,
  environment = scene.environment,
  isCancelled: () => boolean = () => false,
  rootToCompile?: THREE.Object3D,
  sliceBudgetMs = 12,
  readinessRegistry?: Map<string, ShaderReadinessEntry>,
  maxInFlight?: number,
  batchSize?: number,
) {
  return compileScenePrograms(renderer, scene, camera, {
    target,
    shadows,
    environment,
    isCancelled,
    root: rootToCompile,
    sliceBudgetMs,
    registry: readinessRegistry,
    maxInFlight,
    batchSize,
  });
}

export async function compileArchiveShadowPrograms(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  isCancelled: () => boolean = () => false,
  rootToCompile?: THREE.Object3D,
  _sliceBudgetMs = 12,
  sharedDepthRegistry?: Set<string>,
  sharedDistRegistry?: Set<string>,
): Promise<void> {
  await compileShadowPrograms(renderer, scene, {
    isCancelled,
    root: rootToCompile,
    depthKeys: sharedDepthRegistry,
    distKeys: sharedDistRegistry,
  });
}
