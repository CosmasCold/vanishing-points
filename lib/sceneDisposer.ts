import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import {
  releaseSharedTexture,
  releaseSharedGeometry,
  releaseSharedMaterial,
} from "./sharedTextureCache";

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

export function isSharedObject(obj: THREE.Object3D): boolean {
  if (obj.userData?.isSharedAsset) return true;
  if (typeof obj.userData?.assetPath === "string" && SHARED_GLTF_PATHS.has(obj.userData.assetPath)) return true;
  if (typeof obj.userData?.sharedAssetPath === "string" && SHARED_GLTF_PATHS.has(obj.userData.sharedAssetPath)) return true;

  let curr: THREE.Object3D | null = obj.parent;
  while (curr) {
    if (curr.userData?.isSharedAsset) return true;
    if (typeof curr.userData?.assetPath === "string" && SHARED_GLTF_PATHS.has(curr.userData.assetPath)) return true;
    if (typeof curr.userData?.sharedAssetPath === "string" && SHARED_GLTF_PATHS.has(curr.userData.sharedAssetPath)) return true;
    curr = curr.parent;
  }
  return false;
}

/**
 * Safely disposes a texture respecting reference counts.
 * Only calls texture.dispose() if it is not shared, or if its reference count drops to 0.
 */
export function safeDisposeTexture(
  texture: THREE.Texture,
  disposedTextures?: Set<string>
): void {
  if (!texture || !texture.isTexture) return;

  if (texture.userData?.isSharedTexture || texture.userData?.sharedTextureKey) {
    releaseSharedTexture(texture);
    return;
  }

  if (disposedTextures) {
    if (disposedTextures.has(texture.uuid)) return;
    disposedTextures.add(texture.uuid);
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
  disposedGeometries?: Set<string>
): void {
  if (!geometry) return;

  if (geometry.userData?.isSharedAsset || geometry.userData?.sharedAssetKey) {
    releaseSharedGeometry(geometry);
    return;
  }

  if (disposedGeometries) {
    if (disposedGeometries.has(geometry.uuid)) return;
    disposedGeometries.add(geometry.uuid);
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
  disposedTextures?: Set<string>
): void {
  if (!material) return;

  if (material.userData?.isSharedAsset || material.userData?.sharedAssetKey) {
    releaseSharedMaterial(material);
    return;
  }

  if (disposedMaterials) {
    if (disposedMaterials.has(material.uuid)) return;
    disposedMaterials.add(material.uuid);
  }

  // Dispose texture slots
  TEXTURE_SLOTS.forEach((slot) => {
    const tex = (material as unknown as Record<string, unknown>)[slot];
    if (tex && typeof tex === "object" && (tex as THREE.Texture).isTexture) {
      safeDisposeTexture(tex as THREE.Texture, disposedTextures);
    }
  });

  // Custom shader material uniforms
  if ("uniforms" in material && material.uniforms) {
    const uniforms = (material as unknown as Record<string, unknown>).uniforms as Record<string, { value: unknown }>;
    Object.values(uniforms).forEach((u) => {
      if (u && u.value && typeof u.value === "object" && (u.value as THREE.Texture).isTexture) {
        safeDisposeTexture(u.value as THREE.Texture, disposedTextures);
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
 * Deep scene disposal: recursively traverses the unmounted scene hierarchy and disposes
 * all geometries, materials, texture slots, uniforms, light maps, GLTF caches, render lists,
 * and shadow map render targets strictly respecting reference counts.
 */
export function deepDisposeScene(
  scene: THREE.Object3D,
  gl?: THREE.WebGLRenderer | null,
  glbPathsToClear?: string[]
): void {
  const disposedGeometries = new Set<string>();
  const disposedMaterials = new Set<string>();
  const disposedTextures = new Set<string>();

  scene.traverse((obj) => {
    // Skip persistent shared root hierarchies
    if (isSharedObject(obj)) return;

    // 1. Geometries
    if ("geometry" in obj && (obj as THREE.Mesh).geometry instanceof THREE.BufferGeometry) {
      safeDisposeGeometry((obj as THREE.Mesh).geometry, disposedGeometries);
    }

    // 2. Materials and their Texture slots
    if ("material" in obj && (obj as THREE.Mesh).material) {
      const meshMat = (obj as THREE.Mesh).material as THREE.Material | THREE.Material[];
      const mats: THREE.Material[] = Array.isArray(meshMat) ? meshMat : [meshMat];
      mats.forEach((mat: THREE.Material) => {
        if (mat) {
          safeDisposeMaterial(mat, disposedMaterials, disposedTextures);
        }
      });
    }

    // 3. Light textures / cookies
    if (obj instanceof THREE.Light && "map" in obj && (obj as any).map instanceof THREE.Texture) {
      safeDisposeTexture((obj as any).map, disposedTextures);
    }

    // 4. Custom Render Targets on objects (e.g. probes, cameras)
    if ("renderTarget" in obj && (obj as any).renderTarget?.dispose) {
      try {
        (obj as any).renderTarget.dispose();
      } catch {}
    }
  });

  // 5. Clear GLTF cache for specific paths individually (excluding shared assets)
  if (glbPathsToClear && glbPathsToClear.length > 0) {
    glbPathsToClear.forEach((path) => {
      if (SHARED_GLTF_PATHS.has(path)) return;
      try {
        useGLTF.clear(path);
      } catch {}
    });
  }

  // 6. Clear WebGL Renderer state, render targets, shadow maps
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
