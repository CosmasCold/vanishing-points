import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import {
  releaseSharedTexture,
  releaseSharedGeometry,
  releaseSharedMaterial,
} from "./sharedTextureCache";
import {
  isEnvironmentAssetLeased,
  isEnvironmentTransitionInFlight,
} from "./engine/engineLifecycle";

const TEXTURE_SLOTS = [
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
  "clearcoatRoughnessMap",
  "clearcoatNormalMap",
  "transmissionMap",
  "thicknessMap",
  "specularIntensityMap",
  "specularColorMap",
  "envMap",
] as const;

export const SHARED_GLTF_PATHS = new Set<string>([
  "/objects/case01/victorian_street_lamp.glb",
]);

const deferredGltfClears = new Set<string>();

export function flushDeferredGltfClears(): number {
  if (isEnvironmentTransitionInFlight() || deferredGltfClears.size === 0) return 0;
  let cleared = 0;
  for (const path of Array.from(deferredGltfClears)) {
    deferredGltfClears.delete(path);
    if (SHARED_GLTF_PATHS.has(path) || isEnvironmentAssetLeased(path)) continue;
    try {
      useGLTF.clear(path);
      cleared += 1;
    } catch {}
  }
  return cleared;
}

function declaredAssetPath(obj: THREE.Object3D): string | null {
  const userData = obj.userData;
  if (!userData) return null;
  if (typeof userData.assetPath === "string") return userData.assetPath;
  if (typeof userData.sharedAssetPath === "string") return userData.sharedAssetPath;
  return null;
}

/**
 * Objects whose GPU resources are owned by the GLTF loader cache rather than by
 * the unmounted scene. Their geometry is shared with every future mount of the
 * same asset, so disposing it here would either double free or break the cache.
 */
function isCachedGltfObject(obj: THREE.Object3D): boolean {
  const assetPath = declaredAssetPath(obj);
  if (!assetPath) return false;
  return SHARED_GLTF_PATHS.has(assetPath) || isEnvironmentAssetLeased(assetPath);
}

export function isSharedObject(obj: THREE.Object3D): boolean {
  if (obj.userData?.isSharedAsset) return true;
  const path = declaredAssetPath(obj);
  if (path && (SHARED_GLTF_PATHS.has(path) || isEnvironmentAssetLeased(path))) {
    return true;
  }

  let current: THREE.Object3D | null = obj.parent;
  while (current) {
    if (current.userData?.isSharedAsset) return true;
    const parentPath = declaredAssetPath(current);
    if (
      parentPath &&
      (SHARED_GLTF_PATHS.has(parentPath) || isEnvironmentAssetLeased(parentPath))
    ) {
      return true;
    }
    current = current.parent;
  }
  return false;
}

/**
 * Safely disposes a texture respecting reference counts.
 * Only calls texture.dispose() if it is not shared, or if its reference count
 * drops to 0.
 */
export function safeDisposeTexture(
  texture: THREE.Texture,
  disposedTextures?: Set<string>,
  ownerId?: string,
): void {
  if (!texture || !texture.isTexture) return;

  if (disposedTextures) {
    if (disposedTextures.has(texture.uuid)) return;
    disposedTextures.add(texture.uuid);
  }

  if (texture.userData?.isSharedTexture || texture.userData?.sharedTextureKey) {
    releaseSharedTexture(texture, ownerId);
    return;
  }

  try {
    texture.dispose();
  } catch (err) {
    console.warn("[SceneDisposer] Error disposing texture:", err);
  }
}

/**
 * Safely disposes a geometry respecting reference counts.
 */
export function safeDisposeGeometry(
  geometry: THREE.BufferGeometry,
  disposedGeometries?: Set<string>,
  ownerId?: string,
): void {
  if (!geometry) return;

  if (disposedGeometries) {
    if (disposedGeometries.has(geometry.uuid)) return;
    disposedGeometries.add(geometry.uuid);
  }

  if (geometry.userData?.isSharedAsset || geometry.userData?.sharedAssetKey) {
    releaseSharedGeometry(geometry, ownerId);
    return;
  }

  try {
    geometry.dispose();
  } catch (err) {
    console.warn("[SceneDisposer] Error disposing geometry:", err);
  }
}

/**
 * Safely disposes a material respecting reference counts.
 */
export function safeDisposeMaterial(
  material: THREE.Material,
  disposedMaterials?: Set<string>,
  disposedTextures?: Set<string>,
  ownerId?: string,
): void {
  if (!material) return;

  if (disposedMaterials) {
    if (disposedMaterials.has(material.uuid)) return;
    disposedMaterials.add(material.uuid);
  }

  if (material.userData?.isSharedAsset || material.userData?.sharedAssetKey) {
    releaseSharedMaterial(material, ownerId);
    return;
  }

  // Dispose texture slots
  TEXTURE_SLOTS.forEach((slot) => {
    const tex = (material as unknown as Record<string, unknown>)[slot];
    if (tex && typeof tex === "object" && (tex as THREE.Texture).isTexture) {
      safeDisposeTexture(tex as THREE.Texture, disposedTextures, ownerId);
    }
  });

  // Custom shader material uniforms
  if ("uniforms" in material && material.uniforms) {
    const uniforms = (material as unknown as Record<string, unknown>)
      .uniforms as Record<string, { value: unknown }>;
    Object.values(uniforms).forEach((uniform) => {
      if (
        uniform &&
        uniform.value &&
        typeof uniform.value === "object" &&
        (uniform.value as THREE.Texture).isTexture
      ) {
        safeDisposeTexture(uniform.value as THREE.Texture, disposedTextures, ownerId);
      }
    });
  }

  try {
    material.dispose();
  } catch (err) {
    console.warn("[SceneDisposer] Error disposing material:", err);
  }
}

/**
 * Deep scene disposal: recursively traverses the unmounted scene hierarchy and
 * disposes geometries, materials, texture slots, uniforms, light maps and
 * render-target attachments strictly respecting reference counts.
 *
 * The GLTF loader cache is only cleared for assets that no mounted environment
 * still leases, and never in the middle of a transition: the incoming
 * environment may share those exact buffers.
 */
export function deepDisposeScene(
  scene: THREE.Object3D,
  gl?: THREE.WebGLRenderer | null,
  glbPathsToClear?: string[],
  ownerId?: string,
): void {
  const disposedGeometries = new Set<string>();
  const disposedMaterials = new Set<string>();
  const disposedTextures = new Set<string>();

  scene.traverse((obj) => {
    // Skip persistent shared root hierarchies and cached GLTF assets.
    if (isSharedObject(obj) || isCachedGltfObject(obj)) return;

    // 1. Geometries
    if ("geometry" in obj && (obj as THREE.Mesh).geometry instanceof THREE.BufferGeometry) {
      safeDisposeGeometry((obj as THREE.Mesh).geometry, disposedGeometries, ownerId);
    }

    // 2. Materials and their Texture slots
    if ("material" in obj && (obj as THREE.Mesh).material) {
      const meshMaterial = (obj as THREE.Mesh).material as
        | THREE.Material
        | THREE.Material[];
      const materials: THREE.Material[] = Array.isArray(meshMaterial)
        ? meshMaterial
        : [meshMaterial];
      materials.forEach((material: THREE.Material) => {
        if (material) {
          safeDisposeMaterial(material, disposedMaterials, disposedTextures, ownerId);
        }
      });
    }

    // 3. Light textures / cookies
    if (
      obj instanceof THREE.Light &&
      "map" in obj &&
      (obj as unknown as { map?: THREE.Texture }).map?.isTexture
    ) {
      safeDisposeTexture(
        (obj as unknown as { map: THREE.Texture }).map,
        disposedTextures,
        ownerId,
      );
    }

    // 4. Custom render targets on objects (e.g. probes, cameras)
    if (
      "renderTarget" in obj &&
      (obj as unknown as { renderTarget?: THREE.WebGLRenderTarget }).renderTarget
        ?.dispose
    ) {
      try {
        (obj as unknown as { renderTarget: THREE.WebGLRenderTarget }).renderTarget.dispose();
      } catch {}
    }
  });

  // 5. Clear GLTF caches only for paths no mounted environment still needs.
  //    During an active transition, defer the clear until the incoming scene
  //    finishes fading in so shared buffers are not torn out mid-handoff.
  if (glbPathsToClear && glbPathsToClear.length > 0) {
    if (isEnvironmentTransitionInFlight()) {
      glbPathsToClear.forEach((path) => {
        if (SHARED_GLTF_PATHS.has(path) || isEnvironmentAssetLeased(path)) return;
        deferredGltfClears.add(path);
      });
    } else {
      glbPathsToClear.forEach((path) => {
        if (SHARED_GLTF_PATHS.has(path)) return;
        if (isEnvironmentAssetLeased(path)) return;
        try {
          useGLTF.clear(path);
        } catch {}
      });
    }
  }

  // 6. Clear WebGL renderer state, render targets, shadow maps
  if (gl) {
    try {
      gl.setRenderTarget(null);
      gl.renderLists?.dispose?.();

      if (gl.shadowMap) {
        gl.shadowMap.needsUpdate = true;
      }
    } catch {}
  }
}
