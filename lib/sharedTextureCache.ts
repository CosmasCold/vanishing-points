import * as THREE from "three";

const textureMap = new Map<string, THREE.Texture>();
let sharedLoader: THREE.TextureLoader | null = null;

function getLoader(): THREE.TextureLoader {
  if (!sharedLoader) {
    sharedLoader = new THREE.TextureLoader();
  }
  return sharedLoader;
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
 * Returns a shared texture instance from cache, or loads it once.
 * Avoids duplicate WebGLTexture allocations across components.
 */
export function getSharedTexture(
  url: string,
  options?: SharedTextureOptions
): THREE.Texture {
  let texture = textureMap.get(url);
  if (!texture) {
    const loader = getLoader();
    texture = loader.load(url, (loadedTex) => {
      if (options?.maxDimension) {
        capTextureResolution(loadedTex, options.maxDimension);
      }
    });

    texture.generateMipmaps = options?.generateMipmaps ?? true;
    texture.minFilter = options?.minFilter ?? THREE.LinearMipmapLinearFilter;
    if (options?.magFilter) texture.magFilter = options.magFilter;
    if (options?.colorSpace) texture.colorSpace = options.colorSpace;
    if (options?.wrapS) texture.wrapS = options.wrapS;
    if (options?.wrapT) texture.wrapT = options.wrapT;
    if (options?.repeat) texture.repeat.set(options.repeat[0], options.repeat[1]);
    if (options?.anisotropy) texture.anisotropy = Math.min(options.anisotropy, 8);

    textureMap.set(url, texture);
  } else {
    // If already loaded and maxDimension requested
    if (options?.maxDimension && texture.image) {
      capTextureResolution(texture, options.maxDimension);
    }
  }

  return texture;
}

/**
 * Disposes all shared textures and frees GPU memory.
 */
export function clearSharedTextureCache(): void {
  textureMap.forEach((tex) => {
    try {
      tex.dispose();
    } catch {}
  });
  textureMap.clear();
}
