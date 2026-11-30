"use client";

import * as THREE from "three";

type WarmProgram = {
  program?: WebGLProgram;
  isReady(): boolean;
  getUniforms(): unknown;
  getAttributes(): unknown;
};

const preparedBindings = new WeakSet<object>();

let activeStElmoRenderTarget: THREE.WebGLRenderTarget | null = null;

export function setStElmoRenderTarget(target: THREE.WebGLRenderTarget | null) {
  activeStElmoRenderTarget = target;
}

export function getStElmoRenderTarget(): THREE.WebGLRenderTarget | null {
  return activeStElmoRenderTarget;
}

async function yieldStElmoInitialization() {
  const scheduler = (globalThis as unknown as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  if (scheduler?.yield) {
    await scheduler.yield();
  } else {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
}

/**
 * Pre-uploads textures to GPU VRAM in cooperative time-budgeted slices.
 */
export async function initializeStElmoTextures(
  renderer: THREE.WebGLRenderer,
  textures: Iterable<THREE.Texture>,
  isCancelled: () => boolean
) {
  let count = 0;
  let sliceCount = 0;
  let sliceStart = performance.now();
  const seen = new Set<THREE.Texture>();

  for (const texture of textures) {
    if (isCancelled()) break;
    if (!texture || !texture.image || texture.isRenderTargetTexture) continue;
    if (seen.has(texture)) continue;
    seen.add(texture);

    try {
      renderer.initTexture(texture);
      count++;
      sliceCount++;
    } catch {
      // Non-fatal if texture is still loading
    }

    if (sliceCount >= 6 || performance.now() - sliceStart >= 8) {
      await yieldStElmoInitialization();
      sliceStart = performance.now();
      sliceCount = 0;
    }
  }

  return { count };
}

/**
 * Prepares WebGL program uniform and attribute bindings in bounded slices.
 * In Three.js r186, getUniforms() and getAttributes() are lazy and occur on
 * first draw call, causing a large frame-1 CPU stall if unreflected.
 */
export async function prepareStElmoProgramBindings(
  renderer: THREE.WebGLRenderer,
  isCancelled: () => boolean
) {
  const programs = [...(renderer.info?.programs ?? [])] as unknown as WarmProgram[];
  let count = 0;
  let sliceStart = performance.now();

  for (const program of programs) {
    if (isCancelled()) break;
    if (!program.program || preparedBindings.has(program)) continue;

    let waitAttempts = 0;
    while (program.program && !program.isReady() && waitAttempts < 40) {
      waitAttempts++;
      await new Promise<void>((resolve) => setTimeout(resolve, 10));
      if (isCancelled()) return { count };
    }

    if (!program.program) continue;

    try {
      program.getUniforms();
      program.getAttributes();
      preparedBindings.add(program);
      count++;
    } catch {}

    if (performance.now() - sliceStart >= 8) {
      await yieldStElmoInitialization();
      sliceStart = performance.now();
    }
  }

  return { count };
}

/**
 * Compiles shaders for all renderable objects in bounded slices using the real scene lighting & environment.
 */
export async function compileStElmoPrograms(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  target: THREE.WebGLRenderTarget | null,
  shadows = renderer.shadowMap.enabled,
  environment = scene.environment,
  isCancelled: () => boolean = () => false,
  rootToCompile?: THREE.Object3D
): Promise<void> {
  const root = rootToCompile ?? scene;
  if (!root || typeof root.traverse !== "function") return;

  const objects: THREE.Object3D[] = [];
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh || (object as THREE.Points).isPoints) {
      objects.push(object);
    }
  });

  const subset = new THREE.Group();
  let current: THREE.Object3D;
  subset.traverse = (callback) => callback(current);

  const submissions: Promise<unknown>[] = [];
  let sliceStart = performance.now();

  for (let i = 0; i < objects.length; i++) {
    if (isCancelled()) return;
    current = objects[i];
    subset.children[0] = current;

    const previousTarget = renderer.getRenderTarget();
    const previousShadows = renderer.shadowMap.enabled;
    const previousEnvironment = scene.environment;
    const previousFrustumCulled = current.frustumCulled;

    let pending: Promise<unknown>;
    try {
      current.frustumCulled = false;
      renderer.setRenderTarget(target);
      renderer.shadowMap.enabled = shadows;
      scene.environment = environment;

      if (typeof renderer.compile === "function") {
        renderer.compile(subset, camera, scene);
        pending = Promise.resolve();
      } else {
        pending = (renderer as any).compileAsync(subset, camera, scene);
      }
    } finally {
      subset.children.length = 0;
      current.frustumCulled = previousFrustumCulled;
      renderer.setRenderTarget(previousTarget);
      renderer.shadowMap.enabled = previousShadows;
      scene.environment = previousEnvironment;
    }

    submissions.push(pending.catch(() => {}));

    if (performance.now() - sliceStart >= 8 || i % 16 === 15) {
      await yieldStElmoInitialization();
      sliceStart = performance.now();
    }
  }

  await Promise.all(submissions);
}

/**
 * Pre-compiles depth materials and flashlight shadow map passes.
 */
export async function compileStElmoShadowPrograms(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  isCancelled: () => boolean = () => false,
  rootToCompile?: THREE.Object3D
): Promise<void> {
  if (isCancelled() || !renderer.shadowMap.enabled) return;

  const root = rootToCompile ?? scene;
  const shadowLights: THREE.Light[] = [];

  scene.traverse((obj) => {
    if (obj instanceof THREE.Light && obj.castShadow && (obj as any).shadow?.camera) {
      shadowLights.push(obj);
    }
  });

  for (const light of shadowLights) {
    if (isCancelled()) break;
    const shadowCamera = (light as any).shadow?.camera as THREE.Camera | undefined;
    if (!shadowCamera) continue;

    try {
      if (typeof renderer.compile === "function") {
        renderer.compile(root, shadowCamera, scene);
      } else if (typeof (renderer as any).compileAsync === "function") {
        await (renderer as any).compileAsync(root, shadowCamera, scene);
      }
    } catch {}

    await yieldStElmoInitialization();
  }
}
