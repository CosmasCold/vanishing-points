import * as THREE from "three";

/**
 * Shared Texture and Resource Cache with Strict Reference Counting.
 * 
 * Prevents VRAM exhaustion and leaks on constrained 4GB GPUs (RTX 4050)
 * when switching environments via useGameStore.
 */

const textureMap = new Map<string, THREE.Texture>();
const refCounts = new Map<string, number>();

const geometryMap = new Map<string, THREE.BufferGeometry>();
const geometryRefCounts = new Map<string, number>();

const materialMap = new Map<string, THREE.Material>();
const materialRefCounts = new Map<string, number>();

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
const decodedImageCache = new Map<string, Promise<HTMLImageElement | HTMLCanvasElement>>();

function buildDecodedImageKey(url: string, maxDimension?: number): string {
  return maxDimension ? `${url}|maxDim=${maxDimension}` : url;
}

function capImageToCanvas(
  img: HTMLImageElement,
  maxDim: number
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
  maxDimension?: number
): Promise<HTMLImageElement | HTMLCanvasElement> {
  const key = buildDecodedImageKey(url, maxDimension);
  const cached = decodedImageCache.get(key);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement | HTMLCanvasElement>((resolve, reject) => {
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
      }
    );
  });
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
export function capTextureResolution(texture: THREE.Texture, maxDim: number = 1024): void {
  try {
    const img = texture.image as (HTMLImageElement & HTMLVideoElement & HTMLCanvasElement) | null | undefined;
    if (!img) {
      if (typeof window !== "undefined" && (texture as unknown as { source?: { data?: HTMLImageElement } }).source?.data) {
        const srcData = (texture as unknown as { source?: { data?: HTMLImageElement } }).source?.data;
        if (srcData && typeof srcData.addEventListener === "function") {
          srcData.addEventListener("load", () => capTextureResolution(texture, maxDim), { once: true });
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
 */
export function retainSharedTexture(target: THREE.Texture | string): void {
  const key = typeof target === "string" ? target : (target.userData?.sharedTextureKey as string | undefined);
  if (!key) return;
  refCounts.set(key, (refCounts.get(key) ?? 0) + 1);
}

export function buildTextureCacheKey(url: string, options?: SharedTextureOptions): string {
  if (!options) return url;
  const parts: string[] = [url];
  if (options.colorSpace !== undefined) parts.push(`cs=${options.colorSpace || "none"}`);
  if (options.wrapS !== undefined) parts.push(`ws=${options.wrapS}`);
  if (options.wrapT !== undefined) parts.push(`wt=${options.wrapT}`);
  if (options.repeat) parts.push(`rep=${options.repeat[0]},${options.repeat[1]}`);
  if (options.anisotropy !== undefined) parts.push(`aniso=${options.anisotropy}`);
  if (options.generateMipmaps !== undefined) parts.push(`mip=${options.generateMipmaps}`);
  if (options.minFilter !== undefined) parts.push(`min=${options.minFilter}`);
  if (options.magFilter !== undefined) parts.push(`mag=${options.magFilter}`);
  if (options.maxDimension !== undefined) parts.push(`maxDim=${options.maxDimension}`);
  return parts.join("&");
}

/**
 * Returns a shared texture instance from cache, or loads it once.
 * Avoids duplicate WebGLTexture allocations across components.
 * Increments the reference count for the caller.
 */
export function getSharedTexture(
  url: string,
  options?: SharedTextureOptions
): THREE.Texture {
  const cacheKey = buildTextureCacheKey(url, options);
  refCounts.set(cacheKey, (refCounts.get(cacheKey) ?? 0) + 1);

  const cached = textureMap.get(cacheKey);
  if (cached) {
    if (!cached.userData) cached.userData = {};
    cached.userData.isSharedTexture = true;
    cached.userData.sharedTextureKey = cacheKey;
    return cached;
  }

  const texture = new THREE.Texture();
  texture.generateMipmaps = options?.generateMipmaps ?? true;
  texture.minFilter = options?.minFilter ?? THREE.LinearMipmapLinearFilter;
  if (options?.magFilter) texture.magFilter = options.magFilter;
  if (options?.colorSpace) texture.colorSpace = options.colorSpace;
  if (options?.wrapS) texture.wrapS = options.wrapS;
  if (options?.wrapT) texture.wrapT = options.wrapT;
  if (options?.repeat) texture.repeat.set(options.repeat[0], options.repeat[1]);
  if (options?.anisotropy) texture.anisotropy = Math.min(options.anisotropy, 16);

  texture.userData = texture.userData || {};
  texture.userData.isSharedTexture = true;
  texture.userData.sharedTextureKey = cacheKey;
  texture.userData.sharedImageKey = buildDecodedImageKey(url, options?.maxDimension);

  textureMap.set(cacheKey, texture);

  // Reuse one decoded image (or capped canvas) across all textures that
  // share url+maxDimension. Each THREE.Texture instance, and therefore its
  // GPU upload and sampler state, remains independent.
  loadDecodedImage(url, options?.maxDimension)
    .then((image) => {
      if (textureMap.get(cacheKey) !== texture) return;
      texture.image = image;
      texture.needsUpdate = true;
    })
    .catch((err) => {
      console.warn("[SharedTextureCache] Failed to load texture:", url, err);
    });

  return texture;
}

/**
 * Decrements the reference count of a shared texture.
 * When the reference count drops exactly to 0, invokes .dispose() and evicts the texture.
 */
export function releaseSharedTexture(target: THREE.Texture | string): boolean {
  const key = typeof target === "string" ? target : (target.userData?.sharedTextureKey as string | undefined);
  if (!key) return false;

  const currentCount = refCounts.get(key) ?? 1;
  const newCount = currentCount - 1;

  if (newCount <= 0) {
    refCounts.delete(key);
    const texture = textureMap.get(key) || (typeof target !== "string" ? target : null);
    if (texture) {
      try {
        texture.dispose();
      } catch (err) {
        console.warn("[SharedTextureCache] Error disposing texture:", err);
      }
      textureMap.delete(key);
    }
    return true; // Disposed
  } else {
    refCounts.set(key, newCount);
    return false; // Still referenced
  }
}

/**
 * Returns the current active reference count for a shared texture.
 */
export function getSharedTextureRefCount(target: THREE.Texture | string): number {
  const key = typeof target === "string" ? target : (target.userData?.sharedTextureKey as string | undefined);
  if (!key) return 0;
  return refCounts.get(key) ?? 0;
}

// ---------------------------------------------------------------------------
// Shared Geometry Reference Counting
// ---------------------------------------------------------------------------

export function retainSharedGeometry(key: string, geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.userData = geometry.userData || {};
  geometry.userData.isSharedAsset = true;
  geometry.userData.sharedAssetKey = key;
  geometryMap.set(key, geometry);
  geometryRefCounts.set(key, (geometryRefCounts.get(key) ?? 0) + 1);
  return geometry;
}

export function releaseSharedGeometry(target: THREE.BufferGeometry | string): boolean {
  const key = typeof target === "string" ? target : (target.userData?.sharedAssetKey as string | undefined);
  if (!key) return false;

  const currentCount = geometryRefCounts.get(key) ?? 1;
  const newCount = currentCount - 1;

  if (newCount <= 0) {
    geometryRefCounts.delete(key);
    const geom = geometryMap.get(key) || (typeof target !== "string" ? target : null);
    if (geom) {
      try {
        geom.dispose();
      } catch {}
      geometryMap.delete(key);
    }
    return true;
  } else {
    geometryRefCounts.set(key, newCount);
    return false;
  }
}

// ---------------------------------------------------------------------------
// Shared Material Reference Counting
// ---------------------------------------------------------------------------

export function retainSharedMaterial(key: string, material: THREE.Material): THREE.Material {
  material.userData = material.userData || {};
  material.userData.isSharedAsset = true;
  material.userData.sharedAssetKey = key;
  materialMap.set(key, material);
  materialRefCounts.set(key, (materialRefCounts.get(key) ?? 0) + 1);
  return material;
}

export function releaseSharedMaterial(target: THREE.Material | string): boolean {
  const key = typeof target === "string" ? target : (target.userData?.sharedAssetKey as string | undefined);
  if (!key) return false;

  const currentCount = materialRefCounts.get(key) ?? 1;
  const newCount = currentCount - 1;

  if (newCount <= 0) {
    materialRefCounts.delete(key);
    const mat = materialMap.get(key) || (typeof target !== "string" ? target : null);
    if (mat) {
      try {
        mat.dispose();
      } catch {}
      materialMap.delete(key);
    }
    return true;
  } else {
    materialRefCounts.set(key, newCount);
    return false;
  }
}

/**
 * Disposes all shared textures and frees GPU memory.
 * Pass force=true to forcibly purge all textures regardless of active reference count.
 */
export function clearSharedTextureCache(force = false): void {
  if (force) {
    textureMap.forEach((tex) => {
      try {
        tex.dispose();
      } catch {}
    });
    textureMap.clear();
    refCounts.clear();
    decodedImageCache.clear();

    geometryMap.forEach((geom) => {
      try {
        geom.dispose();
      } catch {}
    });
    geometryMap.clear();
    geometryRefCounts.clear();

    materialMap.forEach((mat) => {
      try {
        mat.dispose();
      } catch {}
    });
    materialMap.clear();
    materialRefCounts.clear();
    return;
  }

  // Only dispose textures with 0 active references
  const toDelete: string[] = [];
  textureMap.forEach((tex, key) => {
    const refs = refCounts.get(key) ?? 0;
    if (refs <= 0) {
      try {
        tex.dispose();
      } catch {}
      toDelete.push(key);
    }
  });
  toDelete.forEach((key) => textureMap.delete(key));
}
