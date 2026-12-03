import * as THREE from "three";
import {
  compileScenePrograms,
  compileShadowPrograms,
  prepareProgramBindings,
  uploadSceneTextures,
} from "@/lib/engine/sceneWarmup";

/**
 * St Elmo adapter over the shared warmup core. St Elmo only contributes its
 * render-target handle; upload, compilation, binding and cancellation rules are
 * shared with every other environment.
 */

let activeStElmoRenderTarget: THREE.WebGLRenderTarget | null = null;

export function setStElmoRenderTarget(
  target: THREE.WebGLRenderTarget | null,
): void {
  activeStElmoRenderTarget = target;
}

export function getStElmoRenderTarget(): THREE.WebGLRenderTarget | null {
  return activeStElmoRenderTarget;
}

export async function initializeStElmoTextures(
  renderer: THREE.WebGLRenderer,
  textures: Iterable<THREE.Texture>,
  isCancelled: () => boolean,
) {
  return uploadSceneTextures(renderer, textures, isCancelled);
}

export async function prepareStElmoProgramBindings(
  renderer: THREE.WebGLRenderer,
  isCancelled: () => boolean,
) {
  return prepareProgramBindings(renderer, isCancelled);
}

export async function compileStElmoPrograms(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  target: THREE.WebGLRenderTarget | null,
  shadows = renderer.shadowMap.enabled,
  environment = scene.environment,
  isCancelled: () => boolean = () => false,
  rootToCompile?: THREE.Object3D,
) {
  return compileScenePrograms(renderer, scene, camera, {
    target,
    shadows,
    environment,
    isCancelled,
    root: rootToCompile,
  });
}

export async function compileStElmoShadowPrograms(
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
