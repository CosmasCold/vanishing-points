import * as THREE from "three";
import { useEffect, useRef } from "react";

/**
 * ALL KNOWN TEXTURE SLOTS ON THREE.JS MATERIALS
 */
const TEXTURE_SLOTS = [
  "map",
  "alphaMap",
  "normalMap",
  "bumpMap",
  "roughnessMap",
  "metalnessMap",
  "aoMap",
  "lightMap",
  "emissiveMap",
  "displacementMap",
  "clearcoatMap",
  "clearcoatRoughnessMap",
  "clearcoatNormalMap",
  "specularMap",
  "specularIntensityMap",
  "specularColorMap",
  "sheenColorMap",
  "sheenRoughnessMap",
  "transmissionMap",
  "thicknessMap",
  "envMap",
] as const;

/**
 * Safely dispose a Three.js Texture and free GPU VRAM.
 */
export function disposeTexture(texture?: THREE.Texture | null): void {
  if (!texture || !texture.isTexture) return;

  try {
    texture.dispose();

    // Release image reference / HTML elements if attached
    if (texture.image) {
      if (typeof HTMLImageElement !== "undefined" && texture.image instanceof HTMLImageElement) {
        texture.image.src = "";
      }
      if (typeof HTMLCanvasElement !== "undefined" && texture.image instanceof HTMLCanvasElement) {
        texture.image.width = 1;
        texture.image.height = 1;
        const ctx = texture.image.getContext("2d");
        ctx?.clearRect(0, 0, 1, 1);
      }
      texture.image = null;
    }

    if (texture.source) {
      texture.source.data = null;
    }
  } catch (err) {
    console.warn("[StElmo Disposal] Error disposing texture:", err);
  }
}

/**
 * Safely dispose a Three.js BufferGeometry and all associated vertex attributes.
 */
export function disposeGeometry(geometry?: THREE.BufferGeometry | null): void {
  if (!geometry || !geometry.isBufferGeometry) return;

  try {
    // Dispose BVH bounds tree if present
    const anyGeom = geometry as unknown as {
      boundsTree?: { dispose?: () => void };
      disposeBoundsTree?: () => void;
    };
    anyGeom.boundsTree?.dispose?.();
    anyGeom.disposeBoundsTree?.();

    // Dispose all attributes
    if (geometry.attributes) {
      for (const key of Object.keys(geometry.attributes)) {
        const attr = geometry.attributes[key];
        if (attr && typeof (attr as unknown as { dispose?: () => void }).dispose === "function") {
          (attr as unknown as { dispose: () => void }).dispose();
        }
      }
    }

    // Dispose index
    if (geometry.index && typeof (geometry.index as unknown as { dispose?: () => void }).dispose === "function") {
      (geometry.index as unknown as { dispose: () => void }).dispose();
    }

    geometry.dispose();
  } catch (err) {
    console.warn("[StElmo Disposal] Error disposing geometry:", err);
  }
}

export interface MaterialDisposalOptions {
  /**
   * If true, disposes all attached texture maps.
   * Set false when textures are shared with other materials.
   * Default: false. Callers must opt in when they own the textures.
   */
  disposeTextures?: boolean;

  /**
   * If true, recursively disposes custom depth/distance materials attached to
   * the material. These are frequently shared across many meshes, so they are
   * never disposed implicitly.
   */
  disposeCustomMaterials?: boolean;
}

/**
 * Safely dispose a Three.js Material (or Material array) and its associated textures.
 */
export function disposeMaterial(
  material?: THREE.Material | THREE.Material[] | null,
  options: MaterialDisposalOptions = { disposeTextures: false, disposeCustomMaterials: false }
): void {
  if (!material) return;

  const mats = Array.isArray(material) ? material : [material];

  for (const mat of mats) {
    if (!mat || !mat.isMaterial) continue;

    try {
      if (options.disposeTextures) {
        // Scan standard texture slots
        for (const slot of TEXTURE_SLOTS) {
          const tex = (mat as unknown as Record<string, unknown>)[slot] as THREE.Texture | undefined;
          if (tex && tex.isTexture) {
            disposeTexture(tex);
          }
        }

        // Scan custom uniforms for textures
        if ("uniforms" in mat && typeof (mat as unknown as { uniforms: Record<string, { value: unknown }> }).uniforms === "object") {
          const uniforms = (mat as unknown as { uniforms: Record<string, { value: unknown }> }).uniforms;
          if (uniforms) {
            for (const key of Object.keys(uniforms)) {
              const val = uniforms[key]?.value;
              if (val && typeof val === "object" && (val as THREE.Texture).isTexture) {
                disposeTexture(val as THREE.Texture);
              }
            }
          }
        }
      }

      // Custom depth/distance materials are commonly shared caches. Never
      // dispose them unless the caller explicitly proves ownership.
      if (options.disposeCustomMaterials) {
        const anyMat = mat as unknown as {
          customDepthMaterial?: THREE.Material;
          customDistanceMaterial?: THREE.Material;
        };
        if (anyMat.customDepthMaterial) {
          disposeMaterial(anyMat.customDepthMaterial, options);
        }
        if (anyMat.customDistanceMaterial) {
          disposeMaterial(anyMat.customDistanceMaterial, options);
        }
      }

      mat.dispose();
    } catch (err) {
      console.warn("[StElmo Disposal] Error disposing material:", err);
    }
  }
}

export interface ObjectDisposalOptions {
  /**
   * Whether to dispose attached textures when disposing mesh materials.
   * Default: false because material ownership does not imply texture ownership.
   */
  disposeTextures?: boolean;

  /**
   * Whether to dispose custom depth/distance materials attached to meshes.
   * Default: false because these may be shared cache resources.
   */
  disposeCustomMaterials?: boolean;

  /**
   * Whether to remove the object from its parent hierarchy.
   * Default: true
   */
  removeFromParent?: boolean;
}

/**
 * Recursively traverses a Three.js Object3D hierarchy and disposes all geometries,
 * materials, depth materials, and (optionally) textures to eliminate GPU memory leaks.
 */
export function disposeObject(
  root?: THREE.Object3D | null,
  options: ObjectDisposalOptions = {
    disposeTextures: false,
    disposeCustomMaterials: false,
    removeFromParent: true,
  },
): void {
  if (!root) return;

  // Collect first, dispose second. An owned hierarchy can legitimately reuse
  // one geometry/material across several meshes, and disposing during traversal
  // would otherwise process that resource multiple times.
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const customMaterials = new Set<THREE.Material>();

  root.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.InstancedMesh) {
      if (child.geometry) geometries.add(child.geometry);

      const mats = Array.isArray(child.material)
        ? child.material
        : [child.material];
      mats.forEach((material) => {
        if (material?.isMaterial) materials.add(material);
      });

      if (options.disposeCustomMaterials) {
        if (child.customDepthMaterial?.isMaterial) {
          customMaterials.add(child.customDepthMaterial);
        }
        if (child.customDistanceMaterial?.isMaterial) {
          customMaterials.add(child.customDistanceMaterial);
        }
      }
    }

    // Clear metadata only on the explicitly-owned hierarchy.
    if (child.userData) {
      for (const k of Object.keys(child.userData)) {
        delete child.userData[k];
      }
    }
  });

  geometries.forEach((geometry) => disposeGeometry(geometry));
  materials.forEach((material) =>
    disposeMaterial(material, {
      disposeTextures: options.disposeTextures,
      disposeCustomMaterials: false,
    }),
  );

  if (options.disposeCustomMaterials) {
    customMaterials.forEach((material) =>
      disposeMaterial(material, {
        disposeTextures: false,
        disposeCustomMaterials: false,
      }),
    );
  }

  if (options.removeFromParent && root.parent) {
    root.parent.remove(root);
  }
}

/**
 * React hook to register temporary geometries, materials, or textures
 * that must be strictly disposed when the component unmounts.
 */
export function useDisposalRegistry() {
  const registryRef = useRef<{
    geometries: Set<THREE.BufferGeometry>;
    materials: Set<THREE.Material>;
    textures: Set<THREE.Texture>;
    objects: Set<THREE.Object3D>;
  }>({
    geometries: new Set(),
    materials: new Set(),
    textures: new Set(),
    objects: new Set(),
  });

  const registerGeometry = (geom: THREE.BufferGeometry) => {
    registryRef.current.geometries.add(geom);
    return geom;
  };

  const registerMaterial = <T extends THREE.Material>(mat: T): T => {
    registryRef.current.materials.add(mat);
    return mat;
  };

  const registerTexture = <T extends THREE.Texture>(tex: T): T => {
    registryRef.current.textures.add(tex);
    return tex;
  };

  const registerObject = <T extends THREE.Object3D>(obj: T): T => {
    registryRef.current.objects.add(obj);
    return obj;
  };

  useEffect(() => {
    return () => {
      const reg = registryRef.current;
      reg.objects.forEach((obj) =>
        disposeObject(obj, {
          // Object registration owns the hierarchy's geometry/materials, but
          // texture ownership is registered separately via registerTexture().
          // This prevents a cached/shared texture from being destroyed here.
          disposeTextures: false,
          disposeCustomMaterials: false,
          removeFromParent: true,
        }),
      );
      reg.geometries.forEach((geom) => disposeGeometry(geom));
      reg.materials.forEach((mat) =>
        disposeMaterial(mat, {
          disposeTextures: false,
          disposeCustomMaterials: false,
        }),
      );
      reg.textures.forEach((tex) => disposeTexture(tex));

      reg.objects.clear();
      reg.geometries.clear();
      reg.materials.clear();
      reg.textures.clear();
    };
  }, []);

  return {
    registerGeometry,
    registerMaterial,
    registerTexture,
    registerObject,
  };
}


