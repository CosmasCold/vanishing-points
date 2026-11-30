"use client";

import * as THREE from "three";

type WarmProgram = {
  program?: WebGLProgram;
  isReady(): boolean;
  getUniforms(): unknown;
  getAttributes(): unknown;
};

const preparedBindings = new WeakSet<object>();

let activeBorovskoRenderTarget: THREE.WebGLRenderTarget | null = null;

export function setBorovskoRenderTarget(target: THREE.WebGLRenderTarget | null) {
  activeBorovskoRenderTarget = target;
}

export function getBorovskoRenderTarget(): THREE.WebGLRenderTarget | null {
  return activeBorovskoRenderTarget;
}

async function yieldBorovskoInitialization() {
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
export async function initializeBorovskoTextures(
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
      await yieldBorovskoInitialization();
      sliceStart = performance.now();
      sliceCount = 0;
    }
  }

  return { count };
}

/**
 * Prepares WebGL program uniform and attribute bindings in bounded slices.
 * In Three.js, getUniforms() and getAttributes() are lazy and occur on
 * first draw call, causing a large frame-1 CPU stall if unreflected.
 */
export async function prepareBorovskoProgramBindings(
  renderer: THREE.WebGLRenderer,
  isCancelled: () => boolean
) {
  const programs = [...(renderer.info?.programs ?? [])] as unknown as WarmProgram[];
  let count = 0;

  for (const program of programs) {
    if (isCancelled()) break;
    if (!program || typeof program.isReady !== "function" || !program.isReady()) continue;
    if (preparedBindings.has(program)) continue;

    try {
      if (typeof program.getUniforms === "function") program.getUniforms();
      if (typeof program.getAttributes === "function") program.getAttributes();
      preparedBindings.add(program);
      count++;
    } catch {
      // Ignore reflection errors during warmup
    }
  }

  return { count, totalPrograms: programs.length };
}

/**
 * Compiles all main-camera material variants upfront through renderer.compileAsync().
 */
export async function compileBorovskoPrograms(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  target: THREE.WebGLRenderTarget | null,
  isCancelled: () => boolean,
  onProgress?: (compiled: number, total: number) => void
) {
  const currentTarget = renderer.getRenderTarget();
  if (target) {
    renderer.setRenderTarget(target);
  }

  // Gather candidate meshes across the scene
  const meshes: THREE.Mesh[] = [];
  scene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && (obj as THREE.Mesh).material) {
      meshes.push(obj as THREE.Mesh);
    }
  });

  const total = meshes.length;
  let compiled = 0;

  // Process in small batches using compileAsync
  const BATCH_SIZE = 8;
  for (let i = 0; i < total; i += BATCH_SIZE) {
    if (isCancelled()) break;
    const batch = meshes.slice(i, i + BATCH_SIZE);

    const tempGroup = new THREE.Group();
    batch.forEach((m) => {
      // Compile against mesh material
      tempGroup.add(m.clone());
    });

    try {
      await renderer.compileAsync(tempGroup, camera, scene);
    } catch {
      // Fallback: synchronous compile if async rejected
      try {
        renderer.compile(tempGroup, camera, scene);
      } catch {}
    }

    compiled += batch.length;
    onProgress?.(compiled, total);
    await yieldBorovskoInitialization();
  }

  renderer.setRenderTarget(currentTarget);
  return { compiled, total };
}

/**
 * Pre-compiles shadow depth shader variants for active shadow-casting lights.
 */
export async function compileBorovskoShadowPrograms(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  isCancelled: () => boolean
) {
  const shadowLights: Array<THREE.Light & { shadow?: THREE.LightShadow }> = [];
  scene.traverse((obj) => {
    const light = obj as THREE.Light & { shadow?: THREE.LightShadow };
    if (light.isLight && light.castShadow) {
      shadowLights.push(light);
    }
  });

  let warmedLights = 0;
  for (const light of shadowLights) {
    if (isCancelled()) break;
    if (!light.shadow?.camera) continue;

    try {
      // Force compile against shadow camera
      await renderer.compileAsync(scene, light.shadow.camera);
      warmedLights++;
    } catch {
      try {
        renderer.compile(scene, light.shadow.camera);
        warmedLights++;
      } catch {}
    }
    await yieldBorovskoInitialization();
  }

  return { warmedLights };
}
