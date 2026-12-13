/**
 * AssetManager — the framework's lease point for shared assets.
 *
 * This does not replace the existing caches. `lib/sharedTextureCache.ts` owns
 * shared texture/geometry/material reference counts and `deepDisposeScene`
 * owns safe disposal; `engineLifecycle` owns environment asset leases. The
 * AssetManager wraps those owners behind one small interface so streaming
 * sections can declare and release exactly what they retain, and so the
 * framework can report memory diagnostics without a second cache.
 *
 * Rules:
 * - A section retains assets under its own owner id (`section:<id>`).
 * - Releasing is idempotent. A second release never decrements a count that
 *   belongs to another owner (that protection lives in sharedTextureCache).
 * - While an environment transition is in flight, releases defer (handled by
 *   sharedTextureCache); streaming unload already avoids transition windows
 *   because sections only unload inside their own mounted Canvas.
 */

import * as THREE from "three";
import {
  getSharedTextureRefCount,
  releaseSharedGeometry,
  releaseSharedMaterial,
  releaseSharedTexture,
  retainSharedGeometry,
  retainSharedMaterial,
  retainSharedTexture,
} from "@/lib/sharedTextureCache";

export interface AssetLease {
  /** Retain a shared texture (by key or instance) for `ownerId`. */
  retainTexture(target: THREE.Texture | string, ownerId?: string): void;
  releaseTexture(target: THREE.Texture | string, ownerId?: string): boolean;
  retainGeometry(key: string, geometry: THREE.BufferGeometry, ownerId?: string): THREE.BufferGeometry;
  releaseGeometry(target: THREE.BufferGeometry | string, ownerId?: string): boolean;
  retainMaterial(key: string, material: THREE.Material, ownerId?: string): THREE.Material;
  releaseMaterial(target: THREE.Material | string, ownerId?: string): boolean;
  textureRefCount(target: THREE.Texture | string): number;
}

export function sharedTextureCacheLease(): AssetLease {
  return {
    retainTexture: (target, ownerId) => retainSharedTexture(target, ownerId),
    releaseTexture: (target, ownerId) => releaseSharedTexture(target, ownerId),
    retainGeometry: (key, geometry, ownerId) => retainSharedGeometry(key, geometry, ownerId),
    releaseGeometry: (target, ownerId) => releaseSharedGeometry(target, ownerId),
    retainMaterial: (key, material, ownerId) => retainSharedMaterial(key, material, ownerId),
    releaseMaterial: (target, ownerId) => releaseSharedMaterial(target, ownerId),
    textureRefCount: (target) => getSharedTextureRefCount(target),
  };
}

/**
 * Estimates GPU memory for a Three.js object graph. This is an estimate, not
 * a ReadPixels measurement: it sums geometry attributes (with index) and
 * texture image sizes at their current resolution, de-duplicated by
 * geometry/texture identity. Use `gl.info` for uploaded totals.
 */
export interface MemoryEstimate {
  bytes: number;
  geometries: number;
  textures: number;
  materials: number;
  meshes: number;
}

export function estimateObjectMemory(root: THREE.Object3D): MemoryEstimate {
  const geometries = new Set<THREE.BufferGeometry>();
  const textures = new Set<THREE.Texture>();
  const materials = new Set<THREE.Material>();
  let meshes = 0;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      meshes += 1;
      if (mesh.geometry) geometries.add(mesh.geometry);
      const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      for (const material of mats) {
        materials.add(material);
        collectTextures(material, textures);
      }
    }
  });
  let bytes = 0;
  for (const geometry of geometries) bytes += geometryBytes(geometry);
  for (const texture of textures) bytes += textureBytes(texture);
  return { bytes, geometries: geometries.size, textures: textures.size, materials: materials.size, meshes };
}

const TEXTURE_SLOTS: Array<keyof THREE.Material> = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "aoMap",
  "bumpMap",
  "displacementMap",
  "emissiveMap",
  "alphaMap",
  "lightMap",
  "clearcoatMap",
  "transmissionMap",
] as unknown as Array<keyof THREE.Material>;

function collectTextures(material: THREE.Material, out: Set<THREE.Texture>): void {
  const record = material as unknown as Record<string, unknown>;
  for (const slot of TEXTURE_SLOTS) {
    const value = record[slot];
    if (value && (value as THREE.Texture).isTexture) out.add(value as THREE.Texture);
  }
  const uniforms = record["uniforms"] as Record<string, { value: unknown }> | undefined;
  if (uniforms) {
    for (const uniform of Object.values(uniforms)) {
      const value = uniform?.value;
      if (value && (value as THREE.Texture).isTexture) out.add(value as THREE.Texture);
    }
  }
}

function geometryBytes(geometry: THREE.BufferGeometry): number {
  let bytes = 0;
  // BufferGeometry exposes attributes via its `attributes` record in three r186.
  const record = geometry.attributes as unknown as Record<string, THREE.BufferAttribute | undefined>;
  for (const attribute of Object.values(record)) {
    if (attribute) bytes += attribute.array.byteLength;
  }
  if (geometry.index) bytes += geometry.index.array.byteLength;
  return bytes;
}

function textureBytes(texture: THREE.Texture): number {
  const image = texture.image as
    | (HTMLImageElement & HTMLCanvasElement & { width?: number; height?: number })
    | null
    | undefined;
  if (!image) return 0;
  const width = image.width ?? image.naturalWidth ?? 0;
  const height = image.height ?? image.naturalHeight ?? 0;
  if (!width || !height) return 0;
  // Half-float / packed formats vary; RGBA8 with mipmaps is a stable estimate.
  const mipFactor = texture.generateMipmaps ? 4 / 3 : 1;
  return Math.round(width * height * 4 * mipFactor);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KiB", "MiB", "GiB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}
