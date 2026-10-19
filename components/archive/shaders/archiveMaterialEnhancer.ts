"use client";

import * as THREE from "three";

/**
 * Enhances Archive paper, cardstock, leather, and wood materials with:
 * 1. Half-Lambert wrap lighting & subtle paper translucency (light bleed when illuminated).
 * 2. Distance-attenuated micro-normal detail for paper fibers and wood pores.
 * 
 * Safe design:
 * - Pure procedural GLSL (0 texture units consumed, zero risk of MAX_TEXTURE_IMAGE_UNITS overflow)
 * - Fades micro-detail smoothly with camera distance to avoid moiré or aliasing
 * - Preserves existing textures, UVs, normal maps, roughness, and metalness
 */
export const archivePaperDraftUniforms = {
  uDraftIntensity: { value: 0.0 },
  uTime: { value: 0.0 },
};

export function applyArchivalPaperShader(material: THREE.Material): void {
  if (!(material instanceof THREE.MeshStandardMaterial)) return;
  if (material.userData.stElmoArchivalPaperApplied) return;
  material.userData.stElmoArchivalPaperApplied = true;

  const previousCompile = material.onBeforeCompile;
  const previousCacheKey = material.customProgramCacheKey;

  material.customProgramCacheKey = () => {
    const prev = previousCacheKey ? previousCacheKey.call(material) : "";
    return `${prev}|archive-paper-translucency-microdetail-v2`;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (previousCompile) previousCompile.call(material, shader, renderer);

    shader.uniforms.uDraftIntensity = archivePaperDraftUniforms.uDraftIntensity;
    shader.uniforms.uTime = archivePaperDraftUniforms.uTime;

    // 1. Export world position for camera-distance attenuation and inject reactive air draft
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
uniform float uDraftIntensity;
uniform float uTime;
varying vec3 vArchivePaperWorldPos;
varying vec3 vArchivePaperWorldNormal;
`
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
#ifdef USE_UV
if (uDraftIntensity > 0.0001) {
  // Corner distance from center of page
  vec2 cornerOffset = abs(vUv - vec2(0.5));
  float cornerDist = clamp(length(cornerOffset) * 1.414 - 0.35, 0.0, 1.0);
  float flutter = sin(uTime * 12.0 + position.x * 28.0 + position.z * 28.0) * cos(uTime * 7.5);
  // Displace outer paper corners by up to 1.5mm along normal
  transformed += normal * (cornerDist * cornerDist * 0.0015 * uDraftIntensity * (0.65 + 0.35 * flutter));
}
#endif
`
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      `#include <worldpos_vertex>
vArchivePaperWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vArchivePaperWorldNormal = normalize(mat3(modelMatrix) * normal);
`
    );

    // 2. Fragment shader: procedural micro-fiber detail & subtle translucency
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vArchivePaperWorldPos;
varying vec3 vArchivePaperWorldNormal;

// High-performance procedural micro-fiber grain
float archivePaperFiberNoise(vec2 p) {
  return sin(p.x * 620.0 + sin(p.y * 310.0)) * cos(p.y * 580.0 + cos(p.x * 290.0));
}
`
    );

    // Distance-attenuated micro-surface normal perturbation
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
float camDistToPaper = length(cameraPosition - vArchivePaperWorldPos);
float microDetailWeight = smoothstep(1.10, 0.45, camDistToPaper) * 0.038;

if (microDetailWeight > 0.001) {
  vec2 microCoord = vArchivePaperWorldPos.xz + vArchivePaperWorldPos.xy * 0.5;
  float grain1 = archivePaperFiberNoise(microCoord);
  float grain2 = archivePaperFiberNoise(microCoord + vec2(0.35, 0.72));
  vec3 microPerturb = vec3(grain1, grain2, 0.0) * microDetailWeight;
  normal = normalize(normal + mat3(viewMatrix) * microPerturb);
}
`
    );

    // Subtle paper light-bleed / wrap lighting:
    // Softens shadows and lets warm amber light gently wrap through the cardstock edges
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `#include <opaque_fragment>
float wrapLight = max(0.0, dot(-normal, geometryViewDir));
vec3 paperLightBleed = diffuseColor.rgb * vec3(0.18, 0.15, 0.10) * pow(wrapLight, 2.5) * 0.42;
gl_FragColor.rgb += paperLightBleed;
`
    );
  };

  material.needsUpdate = true;
}

