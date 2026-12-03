import * as THREE from "three";
import { isEnvironmentTransitionInFlight } from "./engine/engineLifecycle";

/**
 * Shared Texture and Resource Cache with Strict Reference Counting.
 *
 * Prevents VRAM exhaustion and leaks on constrained 4GB GPUs (RTX 4050)
 * when switching environments via useGameStore.
 *
 * Ownership rules:
 * - Every retained texture has one owner per reference count entry.
 * - A release without a known owner never disposes anything: the asset belongs
 *   to someone else (a sibling material, an in-flight environment, a transition).
 * - During an environment transition both environments are alive, so a count
 *   reaching zero is deferred until the transition ends instead of freeing a
 *   texture the incoming environment may still be using.
 */

const textureMap = new Map<string, THREE.Texture>();
const refCounts = new Map<string, number>();

const geometryMap = new Map<string, THREE.BufferGeometry>();
const geometryRefCounts = new Map<string, number>();

const materialMap = new Map<string, THREE.Material>();
const materialRefCounts = new Map<string, number>();

/** Keys whose last owner released while a transition was in flight. */
const deferredTextureReleases = new Set<string>();
const failedSources = new Set<string>();
const textureOwners = new Map<string, Set<string>>();
const geometryOwners = new Map<string, Set<string>>();
const materialOwners = new Map<string, Set<string>>();

function addOwner(map: Map<string, Set<string>>, key: string, ownerId?: string): boolean {
  if (!ownerId) return true;
  let owners = map.get(key);
  if (!owners) {
    owners = new Set<string>();
    map.set(key, owners);
  }
  if (owners.has(ownerId)) return false;
  owners.add(ownerId);
  return true;
}

function removeOwner(map: Map<string, Set<string>>, key: string, ownerId?: string): boolean {
  if (!ownerId) return true;
  const owners = map.get(key);
  if (!owners || !owners.has(ownerId)) return false;
  owners.delete(ownerId);
  if (owners.size === 0) map.delete(key);
  return true;
}

let sharedLoader: THREE.TextureLoader | null = null;

function getLoader(): THREE.TextureLoader {
  if (!sharedLoader) {
    sharedLoader = new THREE.TextureLoader();
  }
  return sharedLoader;
}

// Deduplicate decoded image data across texture instances that share a URL but
// differ in sampler/UV state (repeat, wrap, anisotropy). Each THREE.Texture is
// still independent — so per-instance GPU upload and dispose remain correct —
// but the same decoded HTMLImageElement (or capped canvas) is reused instead of
// issuing a separate loader.load() per cache key. Keyed by url|maxDimension
// because capTextureResolution replaces texture.image with a canvas.
const decodedImageCache = new Map<
  string,
  Promise<HTMLImageElement | HTMLCanvasElement>
>();
// three r186 renamed Source to TextureSource; the old name is deprecated and
// logs on every construction, so prefer the current export when present.
const TextureSource =
  (THREE as unknown as { TextureSource?: typeof THREE.Source }).TextureSource ??
  THREE.Source;
const sharedSourceMap = new Map<string, THREE.Source<TexImageSource | null>>();
const sourceRefCounts = new Map<string, number>();
const sourceWaitingTextures = new Map<string, Set<THREE.Texture>>();

function buildDecodedImageKey(url: string, maxDimension?: number): string {
  return maxDimension ? `${url}|maxDim=${maxDimension}` : url;
}

function capImageToCanvas(
  img: HTMLImageElement,
  maxDim: number,
): HTMLImageElement | HTMLCanvasElement {
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (w <= maxDim && h <= maxDim) return img;
  if (w === 0 || h === 0 || typeof document === "undefined") return img;
  const aspect = w / h;
  let targetW = maxDim;
  let targetH = maxDim;
  if (aspect > 1) targetH = Math.max(1, Math.round(maxDim / aspect));
  else targetW = Math.max(1, Math.round(maxDim * aspect));
  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return img;
  ctx.drawImage(img, 0, 0, targetW, targetH);
  return canvas;
}

function loadDecodedImage(
  url: string,
  maxDimension?: number,
): Promise<HTMLImageElement | HTMLCanvasElement> {
  const key = buildDecodedImageKey(url, maxDimension);
  const cached = decodedImageCache.get(key);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement | HTMLCanvasElement>(
    (resolve, reject) => {
      const loader = getLoader();
      loader.load(
        url,
        (tex) => {
          const img = tex.image as HTMLImageElement;
          try {
            resolve(maxDimension ? capImageToCanvas(img, maxDimension) : img);
          } catch {
            resolve(img);
          }
        },
        undefined,
        (err) => {
          decodedImageCache.delete(key);
          reject(err);
        },
      );
    },
  );
  decodedImageCache.set(key, promise);
  return promise;
}

export interface SharedTextureOptions {
  colorSpace?: THREE.ColorSpace;
  wrapS?: THREE.Wrapping;
  wrapT?: THREE.Wrapping;
  repeat?: [number, number];
  anisotropy?: number;
  generateMipmaps?: boolean;
  minFilter?: THREE.MinificationTextureFilter;
  magFilter?: THREE.MagnificationTextureFilter;
  maxDimension?: number;
}

/**
 * Downscales an oversized texture in-memory to prevent excess VRAM consumption.
 * Small/medium props are capped at 1024x1024 or 512x512.
 */
export function capTextureResolution(
  texture: THREE.Texture,
  maxDim: number = 1024,
): void {
  try {
    const img = texture.image as
      | (HTMLImageElement & HTMLVideoElement & HTMLCanvasElement)
      | null
      | undefined;
    if (!img) {
      if (
        typeof window !== "undefined" &&
        (texture as unknown as { source?: { data?: HTMLImageElement } }).source
          ?.data
      ) {
        const srcData = (
          texture as unknown as { source?: { data?: HTMLImageElement } }
        ).source?.data;
        if (srcData && typeof srcData.addEventListener === "function") {
          srcData.addEventListener(
            "load",
            () => capTextureResolution(texture, maxDim),
            { once: true },
          );
        }
      }
      return;
    }

    const w = (img.width as number | undefined) || img.videoWidth || 0;
    const h = (img.height as number | undefined) || img.videoHeight || 0;
    if (w <= maxDim && h <= maxDim) return;
    if (w === 0 || h === 0) return;

    const aspect = w / h;
    let targetW = maxDim;
    let targetH = maxDim;
    if (aspect > 1) {
      targetH = Math.max(1, Math.round(maxDim / aspect));
    } else {
      targetW = Math.max(1, Math.round(maxDim * aspect));
    }

    if (typeof document !== "undefined") {
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img as unknown as CanvasImageSource, 0, 0, targetW, targetH);
        texture.image = canvas;
        texture.generateMipmaps = true;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.needsUpdate = true;
      }
    }
  } catch (err) {
    console.warn("[SharedTextureCache] Non-fatal downscale warning:", err);
  }
}

/**
 * Increments the reference count of a shared texture by its key or instance.
 * Retaining a texture that is not cached yet registers its key so that a later
 * release can decrement the correct owner instead of disposing an unknown key.
 */
export function retainSharedTexture(target: THREE.Texture | string, ownerId?: string): void {
  const key =
    typeof target === "string"
      ? target
      : (target.userData?.sharedTextureKey as string | undefined);
  if (!key) return;
  if (!addOwner(textureOwners, key, ownerId)) return;
  if (!refCounts.has(key)) deferredTextureReleases.delete(key);
  refCounts.set(key, (refCounts.get(key) ?? 0) + 1);
}

export function buildTextureCacheKey(
  url: string,
  options?: SharedTextureOptions,
): string {
  if (!options) return url;
  const parts: string[] = [url];
  if (options.colorSpace !== undefined)
    parts.push(`cs=${options.colorSpace || "none"}`);
  if (options.wrapS !== undefined) parts.push(`ws=${options.wrapS}`);
  if (options.wrapT !== undefined) parts.push(`wt=${options.wrapT}`);
  if (options.repeat)
    parts.push(`rep=${options.repeat[0]},${options.repeat[1]}`);
  if (options.anisotropy !== undefined) parts.push(`aniso=${options.anisotropy}`);
  if (options.generateMipmaps !== undefined)
    parts.push(`mip=${options.generateMipmaps}`);
  if (options.minFilter !== undefined) parts.push(`min=${options.minFilter}`);
  if (options.magFilter !== undefined) parts.push(`mag=${options.magFilter}`);
  if (options.maxDimension !== undefined)
    parts.push(`maxDim=${options.maxDimension}`);
  return parts.join("&");
}

/**
 * Returns a shared texture instance from cache, or loads it once.
 * Avoids duplicate WebGLTexture allocations across components.
 * Increments the reference count for the caller.
 */
function startSourceLoad(
  sourceKey: string,
  url: string,
  maxDimension?: number,
): void {
  const imageKey = buildDecodedImageKey(url, maxDimension);
  loadDecodedImage(url, maxDimension)
    .then((image) => {
      failedSources.delete(sourceKey);
      const activeSource = sharedSourceMap.get(sourceKey);
      if (activeSource) {
        activeSource.data = image;
        activeSource.needsUpdate = true;
      }
      const pending = sourceWaitingTextures.get(sourceKey);
      if (pending) {
        for (const waiting of pending) waiting.needsUpdate = true;
        sourceWaitingTextures.delete(sourceKey);
      }
    })
    .catch((err) => {
      decodedImageCache.delete(imageKey);
      sourceWaitingTextures.delete(sourceKey);
      failedSources.add(sourceKey);
      console.warn(
        "[SharedTextureCache] Failed to load texture:",
        url,
        err,
      );
    });
}

export function getSharedTexture(
  url: string,
  options?: SharedTextureOptions,
  ownerId?: string,
): THREE.Texture {
  const cacheKey = buildTextureCacheKey(url, options);
  if (addOwner(textureOwners, cacheKey, ownerId) || !refCounts.has(cacheKey)) {
    refCounts.set(cacheKey, (refCounts.get(cacheKey) ?? 0) + 1);
  }
  deferredTextureReleases.delete(cacheKey);

  const cached = textureMap.get(cacheKey);
  if (cached) {
    if (!cached.userData) cached.userData = {};
    cached.userData.isSharedTexture = true;
    cached.userData.sharedTextureKey = cacheKey;
    const cachedSourceKey = cached.userData.sharedSourceKey as string | undefined;
    if (
      cachedSourceKey &&
      !(cached.source as unknown as { data?: unknown })?.data &&
      (failedSources.has(cachedSourceKey) || !sourceWaitingTextures.has(cachedSourceKey))
    ) {
      failedSources.delete(cachedSourceKey);
      let waiters = sourceWaitingTextures.get(cachedSourceKey);
      const shouldFetch = !waiters;
      if (!waiters) {
        waiters = new Set();
        sourceWaitingTextures.set(cachedSourceKey, waiters);
      }
      waiters.add(cached);
      if (shouldFetch) {
        startSourceLoad(cachedSourceKey, url, options?.maxDimension);
      }
    }
    return cached;
  }

  const imageKey = buildDecodedImageKey(url, options?.maxDimension);
  const sourceKey = `${imageKey}|cs=${options?.colorSpace ?? ""}|mip=${options?.generateMipmaps ?? true}`;
  let sharedSource = sharedSourceMap.get(sourceKey);
  if (!sharedSource) {
    sharedSource = new TextureSource(null as unknown as TexImageSource);
    sharedSourceMap.set(sourceKey, sharedSource);
  }
  sourceRefCounts.set(sourceKey, (sourceRefCounts.get(sourceKey) ?? 0) + 1);

  const texture = new THREE.Texture();
  texture.source = sharedSource as unknown as THREE.Texture["source"];
  texture.generateMipmaps = options?.generateMipmaps ?? true;
  texture.minFilter = options?.minFilter ?? THREE.LinearMipmapLinearFilter;
  if (options?.magFilter) texture.magFilter = options.magFilter;
  if (options?.colorSpace) texture.colorSpace = options.colorSpace;
  if (options?.wrapS) texture.wrapS = options.wrapS;
  if (options?.wrapT) texture.wrapT = options.wrapT;
  if (options?.repeat) texture.repeat.set(options.repeat[0], options.repeat[1]);
  if (options?.anisotropy)
    texture.anisotropy = Math.min(options.anisotropy, 16);

  texture.userData = texture.userData || {};
  texture.userData.isSharedTexture = true;
  texture.userData.sharedTextureKey = cacheKey;
  texture.userData.sharedImageKey = imageKey;
  texture.userData.sharedSourceKey = sourceKey;

  textureMap.set(cacheKey, texture);

  if (sharedSource.data) {
    texture.needsUpdate = true;
  } else {
    let waiters = sourceWaitingTextures.get(sourceKey);
    const shouldFetch = !waiters;
    if (!waiters) {
      waiters = new Set();
      sourceWaitingTextures.set(sourceKey, waiters);
    }
    waiters.add(texture);
    if (shouldFetch) {
      startSourceLoad(sourceKey, url, options?.maxDimension);
    }
  }

  return texture;
}

/**
 * Loads a texture through the shared cache and resolves once the image has been
 * decoded and assigned. Boot preparation uses this so a later material asking
 * for the same URL reuses the entry instead of decoding it again.
 */
export async function preloadSharedTexture(
  url: string,
  options?: SharedTextureOptions,
): Promise<THREE.Texture> {
  const texture = getSharedTexture(url, options);
  const imageKey = buildDecodedImageKey(url, options?.maxDimension);
  const pendingImage = decodedImageCache.get(imageKey);
  if (pendingImage) {
    try {
      await pendingImage;
    } catch {
      // The texture stays cached so a later retry can succeed.
    }
  }
  return texture;
}

function disposeSharedTextureEntry(key: string): void {
  const texture = textureMap.get(key);
  textureMap.delete(key);
  refCounts.delete(key);
  deferredTextureReleases.delete(key);
  if (!texture) return;

  const sourceKey = texture.userData?.sharedSourceKey as string | undefined;
  const imageKey = texture.userData?.sharedImageKey as string | undefined;
  if (sourceKey) {
    sourceWaitingTextures.get(sourceKey)?.delete(texture);
    const nextSourceCount = (sourceRefCounts.get(sourceKey) ?? 1) - 1;
    if (nextSourceCount <= 0) {
      sourceRefCounts.delete(sourceKey);
      sharedSourceMap.delete(sourceKey);
      sourceWaitingTextures.delete(sourceKey);
      if (imageKey) decodedImageCache.delete(imageKey);
    } else {
      sourceRefCounts.set(sourceKey, nextSourceCount);
    }
  }

  try {
    texture.dispose();
  } catch (err) {
    console.warn("[SharedTextureCache] Error disposing texture:", err);
  }
}

/**
 * Decrements the reference count of a shared texture.
 *
 * A release without a known key or owner is ignored: the caller does not own the
 * texture (it is shared with a sibling material or another environment), so it
 * must never be disposed from someone else's release.
 */
export function releaseSharedTexture(target: THREE.Texture | string, ownerId?: string): boolean {
  const key =
    typeof target === "string"
      ? target
      : (target.userData?.sharedTextureKey as string | undefined);
  if (!key) return false;

  if (!refCounts.has(key)) {
    // Unknown owner: never dispose an asset this caller does not own.
    return false;
  }

  if (ownerId && !removeOwner(textureOwners, key, ownerId)) {
    // Caller did not acquire an ownership lease on this texture.
    return false;
  }

  const newCount = (refCounts.get(key) ?? 0) - 1;

  if (newCount <= 0) {
    if (isEnvironmentTransitionInFlight()) {
      // Both environments are alive: keep the texture until the transition ends.
      refCounts.set(key, 0);
      deferredTextureReleases.add(key);
      return false;
    }
    disposeSharedTextureEntry(key);
    return true; // Disposed
  }

  refCounts.set(key, newCount);
  return false; // Still referenced
}

/**
 * Completes texture releases that were deferred while an environment transition
 * was in flight. Safe to call at any time: it is a no-op mid-transition.
 */
export function flushDeferredSharedTextureReleases(): void {
  if (isEnvironmentTransitionInFlight() || deferredTextureReleases.size === 0)
    return;
  for (const key of Array.from(deferredTextureReleases)) {
    if ((refCounts.get(key) ?? 0) > 0) {
      deferredTextureReleases.delete(key);
      continue;
    }
    disposeSharedTextureEntry(key);
  }
}

/**
 * Returns the current active reference count for a shared texture.
 */
export function getSharedTextureRefCount(target: THREE.Texture | string): number {
  const key =
    typeof target === "string"
      ? target
      : (target.userData?.sharedTextureKey as string | undefined);
  if (!key) return 0;
  return refCounts.get(key) ?? 0;
}

// ---------------------------------------------------------------------------
// Shared Geometry Reference Counting
// ---------------------------------------------------------------------------

export function retainSharedGeometry(
  key: string,
  geometry: THREE.BufferGeometry,
  ownerId?: string,
): THREE.BufferGeometry {
  geometry.userData = geometry.userData || {};
  geometry.userData.isSharedAsset = true;
  geometry.userData.sharedAssetKey = key;
  geometryMap.set(key, geometry);
  if (addOwner(geometryOwners, key, ownerId) || !geometryRefCounts.has(key)) {
    geometryRefCounts.set(key, (geometryRefCounts.get(key) ?? 0) + 1);
  }
  return geometry;
}

export function releaseSharedGeometry(
  target: THREE.BufferGeometry | string,
  ownerId?: string,
): boolean {
  const key =
    typeof target === "string"
      ? target
      : (target.userData?.sharedAssetKey as string | undefined);
  if (!key || !geometryRefCounts.has(key)) return false;
  if (ownerId && !removeOwner(geometryOwners, key, ownerId)) return false;

  const newCount = (geometryRefCounts.get(key) ?? 0) - 1;

  if (newCount <= 0) {
    geometryRefCounts.delete(key);
    geometryOwners.delete(key);
    const geometry = geometryMap.get(key) ?? (typeof target !== "string" ? target : null);
    if (geometry) {
      try {
        geometry.dispose();
      } catch {}
      geometryMap.delete(key);
    }
    return true;
  }

  geometryRefCounts.set(key, newCount);
  return false;
}

// ---------------------------------------------------------------------------
// Shared Material Reference Counting
// ---------------------------------------------------------------------------

export function retainSharedMaterial(
  key: string,
  material: THREE.Material,
  ownerId?: string,
): THREE.Material {
  material.userData = material.userData || {};
  material.userData.isSharedAsset = true;
  material.userData.sharedAssetKey = key;
  materialMap.set(key, material);
  if (addOwner(materialOwners, key, ownerId) || !materialRefCounts.has(key)) {
    materialRefCounts.set(key, (materialRefCounts.get(key) ?? 0) + 1);
  }
  return material;
}

export function releaseSharedMaterial(
  target: THREE.Material | string,
  ownerId?: string,
): boolean {
  const key =
    typeof target === "string"
      ? target
      : (target.userData?.sharedAssetKey as string | undefined);
  if (!key || !materialRefCounts.has(key)) return false;
  if (ownerId && !removeOwner(materialOwners, key, ownerId)) return false;

  const newCount = (materialRefCounts.get(key) ?? 0) - 1;

  if (newCount <= 0) {
    materialRefCounts.delete(key);
    materialOwners.delete(key);
    const material = materialMap.get(key) ?? (typeof target !== "string" ? target : null);
    if (material) {
      try {
        material.dispose();
      } catch {}
      materialMap.delete(key);
    }
    return true;
  }

  materialRefCounts.set(key, newCount);
  return false;
}

/**
 * Disposes shared assets that no mounted environment retains.
 * Pass force=true to forcibly purge everything (only for full teardown).
 */
export function clearSharedTextureCache(force = false): void {
  if (force) {
    for (const key of Array.from(textureMap.keys())) disposeSharedTextureEntry(key);
    deferredTextureReleases.clear();

    geometryMap.forEach((geometry) => {
      try {
        geometry.dispose();
      } catch {}
    });
    geometryMap.clear();
    geometryRefCounts.clear();

    materialMap.forEach((material) => {
      try {
        material.dispose();
      } catch {}
    });
    materialMap.clear();
    materialRefCounts.clear();
    return;
  }

  // Only dispose textures with 0 active references.
  for (const [key, texture] of Array.from(textureMap.entries())) {
    const refs = refCounts.get(key) ?? 0;
    if (refs <= 0) disposeSharedTextureEntry(key);
    else void texture;
  }
}
