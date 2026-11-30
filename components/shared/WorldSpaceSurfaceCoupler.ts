"use client";

import * as THREE from "three";
import { applyPhysicalMaterialFinish } from "./PhysicalMaterialFinish";

export interface WorldSpaceSurfaceCouplerOptions {
  macroScale1?: number;
  macroScale2?: number;
  macroAlbedoVar?: number;
  macroRoughnessVar?: number;
  groundSkirtHeight?: number;
  groundSkirtColor?: THREE.Color | string;
  groundSkirtRoughness?: number;
  upwardDepositColor?: THREE.Color | string;
  upwardDepositRoughness?: number;
  groundBounceColor?: THREE.Color | string;
  enableGrazingOcclusion?: boolean | number;
  /** 0..1 shelter-drying strength (down-facing / overhang surfaces stay drier). */
  shelterMask?: number;
}

const couplerVertexShader = `
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
`;

const couplerVertexPatch = `
vec4 coupledPosition = vec4(transformed, 1.0);
#ifdef USE_BATCHING
  coupledPosition = batchingMatrix * coupledPosition;
#endif
#ifdef USE_INSTANCING
  coupledPosition = instanceMatrix * coupledPosition;
#endif
vWorldPos = (modelMatrix * coupledPosition).xyz;
// defaultnormal_vertex already applies the instance/batch and normal matrices.
vWorldNormal = inverseTransformDirection(transformedNormal, viewMatrix);
`;

const couplerFragmentShader = `
uniform float uTime;
uniform float uMacroScale1;
uniform float uMacroScale2;
uniform float uMacroAlbedoVar;
uniform float uMacroRoughnessVar;
uniform float uGroundSkirtHeight;
uniform vec3 uGroundSkirtColor;
uniform float uGroundSkirtRoughness;
uniform vec3 uUpwardDepositColor;
uniform float uUpwardDepositRoughness;
uniform vec3 uGroundBounceColor;
uniform float uEnableGrazingOcclusion;
uniform float uShelterMask;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;

float hash3D(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3D(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  
  float n000 = hash3D(i + vec3(0.0,0.0,0.0));
  float n100 = hash3D(i + vec3(1.0,0.0,0.0));
  float n010 = hash3D(i + vec3(0.0,1.0,0.0));
  float n110 = hash3D(i + vec3(1.0,1.0,0.0));
  float n001 = hash3D(i + vec3(0.0,0.0,1.0));
  float n101 = hash3D(i + vec3(1.0,0.0,1.0));
  float n011 = hash3D(i + vec3(0.0,1.0,1.0));
  float n111 = hash3D(i + vec3(1.0,1.0,1.0));
  
  float n00 = mix(n000, n100, f.x);
  float n01 = mix(n010, n110, f.x);
  float n10 = mix(n001, n101, f.x);
  float n11 = mix(n011, n111, f.x);
  
  float n0 = mix(n00, n01, f.y);
  float n1 = mix(n10, n11, f.y);
  
  return mix(n0, n1, f.z);
}
`;

const couplerFragmentPatch = `
#ifdef USE_MAP
  vec3 baseColor = diffuseColor.rgb;
#else
  vec3 baseColor = diffuseColor.rgb;
#endif

// World-space macro variation
float macroNoise1 = noise3D(vWorldPos * uMacroScale1);
float macroNoise2 = noise3D(vWorldPos * uMacroScale2);
float macroVar = mix(macroNoise1, macroNoise2, 0.5) * 2.0 - 1.0;
baseColor *= (max(1.0 + macroVar * uMacroAlbedoVar, 0.78));

// Ground skirt / contact bleed
// Single monotonic mask driven by absolute world height (never fract()): the
// lower band of every surface darkens toward the floor contact colour.
float skirtMask = 1.0 - smoothstep(0.0, uGroundSkirtHeight, max(vWorldPos.y, 0.0));
baseColor = mix(baseColor, uGroundSkirtColor, skirtMask * 0.4);

// Shelter drying: down-facing and deep-overhang faces stay drier/rougher than
// sky-exposed surfaces. smoothstep args are ordered (a < b) by construction.
float shelterExposure = clamp(smoothstep(-0.15, 0.35, vWorldNormal.y) * uShelterMask, 0.0, 1.0);
baseColor *= mix(1.03, 0.97, shelterExposure);

// Upward normal deposit
float upwardMask = smoothstep(0.3, 0.8, vWorldNormal.y) * (macroNoise1 * 0.5 + 0.5);
baseColor = mix(baseColor, uUpwardDepositColor, upwardMask * 0.25);

// World-Normal Upward Alkali Dust Accumulation (St. Elmo / Bodie dry exterior parity)
float upwardDust = smoothstep(0.0, 0.25, vWorldNormal.y);
baseColor = mix(baseColor, uUpwardDepositColor, upwardDust * 0.18);
roughnessFactor = mix(roughnessFactor, uUpwardDepositRoughness, upwardDust * 0.35);
diffuseColor.rgb = baseColor;

// Roughness modulation
#ifdef ROUGHNESSMAP
  float roughness = roughnessFactor;
#else
  float roughness = roughnessFactor;
#endif
roughness *= (1.0 + macroVar * uMacroRoughnessVar);
roughness = mix(roughness, uGroundSkirtRoughness, skirtMask * 0.3);
roughness = mix(roughness, uUpwardDepositRoughness, upwardMask * 0.2);
roughness = mix(min(roughness + 0.07, 1.0), roughness * 0.97, shelterExposure);
roughnessFactor = clamp(roughness, 0.04, 1.0);
`;

const couplerFragmentSpecularPatch = `

// 1. Safe Micro-Crevice Relief (strictly bounded [0.84, 1.0] — only affects sharp normal-map cracks/mortar)
float metalnessFactorOn = metalnessFactor;
float normDelta = clamp(1.0 - dot(nonPerturbedNormal, normal), 0.0, 1.0);
float creviceRelief = clamp(1.0 - smoothstep(0.08, 0.45, normDelta) * 0.16, 0.84, 1.0);
reflectedLight.directDiffuse *= creviceRelief;

// 2. Safe Oren-Nayar / Asperity Backscatter (strictly bounded [1.0, 1.16])
float roughWeight = roughnessFactor * roughnessFactor * (1.0 - metalnessFactorOn);
float viewAlign = clamp(dot(normal, geometryViewDir), 0.0, 1.0);
float retroScatter = 1.0 + clamp(viewAlign * roughWeight * 0.14, 0.0, 0.16);
reflectedLight.directDiffuse *= retroScatter;

// Oren-Nayar rough diffuse & asperity retroreflection
float roughSqOn = roughnessFactor * roughnessFactor;
float nvOn = clamp(dot(normal, geometryViewDir), 0.0, 1.0);
float retroPeak = pow(nvOn, 1.5) * roughSqOn;
float grazingVelvet = pow(1.0 - nvOn, 3.0) * roughSqOn;
reflectedLight.directDiffuse *= (1.0 + retroPeak * 0.18 + grazingVelvet * 0.22 * (1.0 - metalnessFactorOn));

#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
  float nv = nvOn;
  // Geometric horizon occlusion: reject normal-map reflections below the
  // underlying surface. Three's aomap_fragment applies authored specular AO
  // afterward; do not apply it twice or attenuate every reflection by 0.45.
  vec3 coupledReflection = reflect(-geometryViewDir, normal);
  float horizon = clamp(1.0 + dot(coupledReflection, nonPerturbedNormal), 0.0, 1.0);
  if (uEnableGrazingOcclusion > 0.5) {
    reflectedLight.indirectSpecular *= horizon * horizon;
  }
  
  // Dual-lobe micro-specular sheen for damp/weathered materials
  float fresnelTerm = pow(1.0 - nv, 4.0);
  float dampWeight = (1.0 - smoothstep(0.0, 0.45, fract(vWorldPos.y))) * 0.3;
  dampWeight += smoothstep(0.3, 0.8, vWorldNormal.y) * 0.2;
  float microLobe = fresnelTerm * (1.0 - roughnessFactor) * clamp(dampWeight, 0.0, 0.4);
  reflectedLight.indirectSpecular += microLobe * vec3(0.95, 0.98, 1.0) * 0.15;
#endif

// Ground bounce tint for downward facing
float downBounce = 1.0 - smoothstep(0.2, 0.6, vWorldNormal.y);
if (downBounce > 0.01) {
  reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, reflectedLight.indirectDiffuse * uGroundBounceColor, clamp(downBounce * 0.25, 0.0, 0.22));
}
`;

export function applyWorldSpaceSurfaceCoupler(material: THREE.Material, options: WorldSpaceSurfaceCouplerOptions = {}) {
  if (!material || (material as any).userData?.skipSurfaceCoupler) return;
  
  if (!material) return;
  if ((material as any).userData?.skipSurfaceCoupler) return;
  if (!material.onBeforeCompile) return;
  
  const mat = material as THREE.MeshStandardMaterial;
  if (!mat.isMeshStandardMaterial) return;
  if (mat.transparent) return;
  if (!mat.onBeforeCompile) return;
  
  const originalOnBeforeCompile = mat.onBeforeCompile;
  
  const opts = {
    macroScale1: options.macroScale1 ?? 0.08,
    macroScale2: options.macroScale2 ?? 0.35,
    macroAlbedoVar: options.macroAlbedoVar ?? 0.06,
    macroRoughnessVar: options.macroRoughnessVar ?? 0.05,
    groundSkirtHeight: options.groundSkirtHeight ?? 0.45,
    groundSkirtColor: new THREE.Color(options.groundSkirtColor ?? "#2a241c"),
    groundSkirtRoughness: options.groundSkirtRoughness ?? 0.88,
    upwardDepositColor: new THREE.Color(options.upwardDepositColor ?? "#6b5d4a"),
    upwardDepositRoughness: options.upwardDepositRoughness ?? 0.86,
    groundBounceColor: new THREE.Color(options.groundBounceColor ?? "#1c1813"),
    enableGrazingOcclusion: options.enableGrazingOcclusion ?? 1.0,
    shelterMask: options.shelterMask ?? 1.0,
  };
  
  mat.onBeforeCompile = (shader, renderer) => {
    if (originalOnBeforeCompile) {
      originalOnBeforeCompile(shader, renderer);
    }
    
    shader.uniforms.uTime = { value: 0 };
    shader.uniforms.uMacroScale1 = { value: opts.macroScale1 };
    shader.uniforms.uMacroScale2 = { value: opts.macroScale2 };
    shader.uniforms.uMacroAlbedoVar = { value: opts.macroAlbedoVar };
    shader.uniforms.uMacroRoughnessVar = { value: opts.macroRoughnessVar };
    shader.uniforms.uGroundSkirtHeight = { value: opts.groundSkirtHeight };
    shader.uniforms.uGroundSkirtColor = { value: opts.groundSkirtColor };
    shader.uniforms.uGroundSkirtRoughness = { value: opts.groundSkirtRoughness };
    shader.uniforms.uUpwardDepositColor = { value: opts.upwardDepositColor };
    shader.uniforms.uUpwardDepositRoughness = { value: opts.upwardDepositRoughness };
    shader.uniforms.uGroundBounceColor = { value: opts.groundBounceColor };
    shader.uniforms.uEnableGrazingOcclusion = { value: opts.enableGrazingOcclusion };
    shader.uniforms.uShelterMask = { value: opts.shelterMask };
    
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      '#include <common>\n' + couplerVertexShader
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      '#include <worldpos_vertex>\n' + couplerVertexPatch
    );
    
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      '#include <common>\n' + couplerFragmentShader
    );
    

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      '#include <lights_fragment_end>\n' + couplerFragmentSpecularPatch
    );
    
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_physical_fragment>',
      couplerFragmentPatch + '\n#include <lights_physical_fragment>'
    );
    
    (mat as any).__couplerUniforms = shader.uniforms;
  };
  
  mat.needsUpdate = true;
  applyPhysicalMaterialFinish(mat);
}

export function updateWorldSpaceSurfaceCoupler(material: THREE.Material, time: number) {
  const uniforms = (material as any).__couplerUniforms;
  if (uniforms && uniforms.uTime) {
    uniforms.uTime.value = time;
  }
}
