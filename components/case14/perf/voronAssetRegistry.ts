import * as THREE from "three";

export interface AdmissionWarning {
  severity: "info" | "warn";
  code:
    | "HIGH_TRIANGLE_COUNT"
    | "MATERIAL_PROLIFERATION"
    | "DUPLICATE_TEXTURE"
    | "LARGE_DECODED_TEXTURE"
    | "MISSING_BOUNDS"
    | "REPEATED_NON_INSTANCED"
    | "SHADER_VARIANT_SPIKE"
    | "IMPROPER_OWNERSHIP"
    | "EXPENSIVE_SHADOW_CASTER";
  asset: string;
  detail: string;
}

export interface SceneAssetAuditSummary {
  meshCount: number;
  instancedMeshCount: number;
  uniqueGeometries: number;
  uniqueMaterials: number;
  uniqueTextures: number;
  duplicateTextureSources: number;
  /** Distinct GPU buffer resources, including per-instance attributes. */
  uniqueBufferArrays: number;
  estimatedGeometryBytes: number;
  estimatedTextureBytes: number;
  estimatedTotalGpuMB: number;
  /** Explicitly noted: browser WebGL cannot report true driver VRAM; this is an estimate. */
  estimationNote: string;
  warnings: AdmissionWarning[];
}

export const VORON_ADMISSION_THRESHOLDS = {
  maxSingleMeshTriangles: 120_000,
  maxUniqueMaterials: 64,
  maxTextureDimension: 2048,
  maxDecodedTextureMB: 16,
  maxShaderPrograms: 85,
  maxRepeatedSameGeomNonInstanced: 16,
  maxShadowCasterTriangles: 80_000,
} as const;

function estimateTextureBytes(tex: THREE.Texture): number {
  const img = tex.image as { width?: number; height?: number } | undefined;
  const w = img?.width ?? 0;
  const h = img?.height ?? 0;
  if (!w || !h) return 0;
  // Uncompressed RGBA8 + ~33% mipmap chain
  return Math.round(w * h * 4 * 1.33);
}

/**
 * Three caches vertex buffers by BufferAttribute identity (or an interleaved
 * attribute's data identity). Chunk geometry wrappers share those objects,
 * while each chunk's instance matrix and wind attributes allocate separately.
 */
type BufferSource = THREE.BufferAttribute | THREE.InterleavedBuffer;
function addBufferAttribute(
  attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined,
  into: Set<BufferSource>,
): void {
  if (!attr) return;
  into.add(attr instanceof THREE.InterleavedBufferAttribute ? attr.data : attr);
}

function collectGeometryBuffers(geo: THREE.BufferGeometry, into: Set<BufferSource>): void {
  for (const attr of Object.values(geo.attributes)) addBufferAttribute(attr, into);
  addBufferAttribute(geo.index ?? undefined, into);
  for (const attributes of Object.values(geo.morphAttributes)) {
    for (const attr of attributes) addBufferAttribute(attr, into);
  }
}

function countGeometryTriangles(geo: THREE.BufferGeometry): number {
  if (geo.index) return Math.floor(geo.index.count / 3);
  const pos = geo.attributes.position;
  return pos ? Math.floor(pos.count / 3) : 0;
}

/**
 * Evaluates a live Three.js scene against Voron-2's Asset Admission Policy.
 * Warns on potential bottlenecks without rejecting or mutating any assets.
 */
export function auditVoronSceneAssets(
  scene: THREE.Scene,
  gl: THREE.WebGLRenderer,
): SceneAssetAuditSummary {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const textureImageKeys = new Map<string, number>();
  const nonInstancedGeoCounts = new Map<THREE.BufferGeometry, number>();
  const bufferArrays = new Set<BufferSource>();
  const warnings: AdmissionWarning[] = [];

  let meshCount = 0;
  let instancedMeshCount = 0;

  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshCount++;

    const isInstanced = (obj as THREE.InstancedMesh).isInstancedMesh;
    if (isInstanced) instancedMeshCount++;

    if (mesh.geometry) {
      geometries.add(mesh.geometry);
      collectGeometryBuffers(mesh.geometry, bufferArrays);
      if (isInstanced) {
        const instanced = mesh as THREE.InstancedMesh;
        addBufferAttribute(instanced.instanceMatrix, bufferArrays);
        addBufferAttribute(instanced.instanceColor ?? undefined, bufferArrays);
      }
      if (!isInstanced) {
        nonInstancedGeoCounts.set(mesh.geometry, (nonInstancedGeoCounts.get(mesh.geometry) ?? 0) + 1);
      }
      if (!mesh.geometry.boundingSphere) {
        warnings.push({
          severity: "warn",
          code: "MISSING_BOUNDS",
          asset: mesh.name || mesh.geometry.name || "unnamed-mesh",
          detail: "Geometry missing boundingSphere; frustum culling may be inaccurate.",
        });
      }
      const tris = countGeometryTriangles(mesh.geometry);
      const effectiveTris = isInstanced
        ? tris * (obj as THREE.InstancedMesh).count
        : tris;
      if (tris > VORON_ADMISSION_THRESHOLDS.maxSingleMeshTriangles) {
        warnings.push({
          severity: "warn",
          code: "HIGH_TRIANGLE_COUNT",
          asset: mesh.name || "unnamed-mesh",
          detail: `Single geometry has ${tris.toLocaleString()} triangles (threshold ${VORON_ADMISSION_THRESHOLDS.maxSingleMeshTriangles.toLocaleString()}).`,
        });
      }
      if (mesh.castShadow && effectiveTris > VORON_ADMISSION_THRESHOLDS.maxShadowCasterTriangles) {
        warnings.push({
          severity: "warn",
          code: "EXPENSIVE_SHADOW_CASTER",
          asset: mesh.name || "unnamed-shadow-caster",
          detail: `Shadow-casting mesh submits ${effectiveTris.toLocaleString()} effective triangles to shadow pass.`,
        });
      }
    }

    const matList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of matList) {
      if (!mat) continue;
      materials.add(mat);
      const std = mat as THREE.MeshStandardMaterial;
      const maps = [std.map, std.normalMap, std.roughnessMap, std.metalnessMap, std.aoMap, std.alphaMap];
      for (const tex of maps) {
        if (!tex) continue;
        textures.add(tex);
        const img = tex.image as { src?: string; width?: number; height?: number } | undefined;
        const imgKey = img?.src || (img?.width && img?.height ? `canvas:${img.width}x${img.height}:${tex.uuid}` : "");
        if (img?.src) {
          textureImageKeys.set(imgKey, (textureImageKeys.get(imgKey) ?? 0) + 1);
        }
      }
    }
  });

  for (const [geo, count] of nonInstancedGeoCounts.entries()) {
    if (count >= VORON_ADMISSION_THRESHOLDS.maxRepeatedSameGeomNonInstanced) {
      warnings.push({
        severity: "warn",
        code: "REPEATED_NON_INSTANCED",
        asset: geo.name || "shared-geometry",
        detail: `Geometry repeated ${count} times without InstancedMesh.`,
      });
    }
  }

  let estimatedGeometryBytes = 0;
  for (const source of bufferArrays) estimatedGeometryBytes += source.array.byteLength;

  let estimatedTextureBytes = 0;
  for (const tex of textures) {
    const bytes = estimateTextureBytes(tex);
    estimatedTextureBytes += bytes;
    const mb = bytes / (1024 * 1024);
    if (mb > VORON_ADMISSION_THRESHOLDS.maxDecodedTextureMB) {
      warnings.push({
        severity: "warn",
        code: "LARGE_DECODED_TEXTURE",
        asset: tex.name || (tex.image as { src?: string })?.src || "texture",
        detail: `Estimated decoded RGBA+mips size ${mb.toFixed(1)} MB exceeds ${VORON_ADMISSION_THRESHOLDS.maxDecodedTextureMB} MB policy.`,
      });
    }
  }

  let duplicateTextureSources = 0;
  for (const [src, count] of textureImageKeys.entries()) {
    if (count > 1) {
      duplicateTextureSources++;
      warnings.push({
        severity: "info",
        code: "DUPLICATE_TEXTURE",
        asset: src.split("/").pop() || src,
        detail: `Image source referenced by ${count} texture objects.`,
      });
    }
  }

  if (materials.size > VORON_ADMISSION_THRESHOLDS.maxUniqueMaterials) {
    warnings.push({
      severity: "warn",
      code: "MATERIAL_PROLIFERATION",
      asset: "scene-materials",
      detail: `${materials.size} unique materials exceeds ${VORON_ADMISSION_THRESHOLDS.maxUniqueMaterials} target.`,
    });
  }

  const programs = gl.info.programs?.length ?? 0;
  if (programs > VORON_ADMISSION_THRESHOLDS.maxShaderPrograms) {
    warnings.push({
      severity: "warn",
      code: "SHADER_VARIANT_SPIKE",
      asset: "webgl-programs",
      detail: `${programs} compiled shader programs exceeds ${VORON_ADMISSION_THRESHOLDS.maxShaderPrograms} target.`,
    });
  }

  return {
    meshCount,
    instancedMeshCount,
    uniqueGeometries: geometries.size,
    uniqueMaterials: materials.size,
    uniqueTextures: textures.size,
    duplicateTextureSources,
    uniqueBufferArrays: bufferArrays.size,
    estimatedGeometryBytes,
    estimatedTextureBytes,
    estimatedTotalGpuMB: +((estimatedGeometryBytes + estimatedTextureBytes) / (1024 * 1024)).toFixed(2),
    estimationNote:
      "Estimated decoded asset size: unique vertex, index, morph and instance buffers counted once per Three.js buffer resource, plus RGBA8 textures with a mipmap allowance. Geometry wrappers share attribute resources. This omits render targets and driver overhead; browser WebGL does not expose actual driver VRAM.",
    warnings,
  };
}
