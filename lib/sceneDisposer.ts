import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { clearSharedTextureCache } from "./sharedTextureCache";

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

/**
 * Deep scene disposal: recursively traverses the unmounted scene hierarchy and disposes
 * all geometries, materials, texture slots, uniforms, light maps, GLTF caches, render lists,
 * and shadow map render targets.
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
    // 1. Geometries
    if ("geometry" in obj && obj.geometry instanceof THREE.BufferGeometry) {
      if (!disposedGeometries.has(obj.geometry.uuid)) {
        disposedGeometries.add(obj.geometry.uuid);
        try {
          obj.geometry.dispose();
        } catch {}
      }
    }

    // 2. Materials and their Texture slots
    if ("material" in obj && obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((mat) => {
        if (!mat || disposedMaterials.has(mat.uuid)) return;
        disposedMaterials.add(mat.uuid);

        TEXTURE_SLOTS.forEach((slot) => {
          const tex = (mat as Record<string, unknown>)[slot];
          if (tex && typeof tex === "object" && (tex as THREE.Texture).isTexture) {
            const texture = tex as THREE.Texture;
            if (!disposedTextures.has(texture.uuid)) {
              disposedTextures.add(texture.uuid);
              try {
                texture.dispose();
              } catch {}
            }
          }
        });

        // Custom shader material uniforms
        if ("uniforms" in mat && mat.uniforms) {
          const uniforms = (mat as Record<string, unknown>).uniforms as Record<string, { value: unknown }>;
          Object.values(uniforms).forEach((u) => {
            if (u && u.value && typeof u.value === "object" && (u.value as THREE.Texture).isTexture) {
              const texture = u.value as THREE.Texture;
              if (!disposedTextures.has(texture.uuid)) {
                disposedTextures.add(texture.uuid);
                try {
                  texture.dispose();
                } catch {}
              }
            }
          });
        }

        try {
          mat.dispose();
        } catch {}
      });
    }

    // 3. Light textures / cookies
    if (obj instanceof THREE.Light && "map" in obj && obj.map instanceof THREE.Texture) {
      if (!disposedTextures.has(obj.map.uuid)) {
        disposedTextures.add(obj.map.uuid);
        try {
          obj.map.dispose();
        } catch {}
      }
    }
  });

  // 4. Clear GLTF cache for specific paths
  if (glbPathsToClear && glbPathsToClear.length > 0) {
    try {
      useGLTF.clear(glbPathsToClear);
    } catch {}
  }

  // 5. Clear global shared texture cache and THREE.Cache
  clearSharedTextureCache();
  THREE.Cache.clear();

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
