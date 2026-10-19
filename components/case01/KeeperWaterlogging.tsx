
"use client";

import { useEffect, useRef, useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

export interface DripLeakPoint {
  id: string;
  floorPos: [number, number, number];
  ceilingY: number;
  interval: number;
  radius: number;
}

export const KEEPER_CEILING_LEAKS: DripLeakPoint[] = [
  { id: "parlor-leak", floorPos: [-2.85, 0.60, 2.45], ceilingY: 3.65, interval: 2.35, radius: 1.65 },
  { id: "kitchen-leak", floorPos: [-3.20, 0.60, -4.50], ceilingY: 3.65, interval: 3.10, radius: 1.85 },
  { id: "foyer-leak", floorPos: [1.25, 0.60, -0.45], ceilingY: 3.65, interval: 1.95, radius: 1.40 },
];

export const CELLAR_CEILING_LEAKS: DripLeakPoint[] = [
  { id: "cellar-leak-1", floorPos: [-1.20, -1.80, -3.50], ceilingY: 0.55, interval: 2.10, radius: 2.10 },
  { id: "cellar-leak-2", floorPos: [1.80, -1.80, -5.20], ceilingY: 0.55, interval: 3.45, radius: 1.75 },
];

export const sharedKeeperUniforms = {
  uTime: { value: 0 },
  uCameraPos: { value: new THREE.Vector3() },
  uFlashlightPos: { value: new THREE.Vector3() },
  uFlashlightDir: { value: new THREE.Vector3(0, 0, -1) },
  uFlashlightColor: { value: new THREE.Vector3(1.0, 0.88, 0.68) },
  uFlashlightIntensity: { value: 1.0 },
  uFlashlightAngle: { value: THREE.MathUtils.degToRad(34) },
  uDripPos1: { value: new THREE.Vector3(-2.85, 0.60, 2.45) },
  uDripPos2: { value: new THREE.Vector3(-3.20, 0.60, -4.50) },
  uDripPos3: { value: new THREE.Vector3(1.25, 0.60, -0.45) },
  uDripTiming1: { value: 2.35 },
  uDripTiming2: { value: 3.10 },
  uDripTiming3: { value: 1.95 },
  uFloorElevation: { value: 0.60 },
};

const GLSL_COMMON_NOISE = /* glsl */ `
float kwHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float kwNoise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = kwHash21(i);
  float b = kwHash21(i + vec2(1.0, 0.0));
  float c = kwHash21(i + vec2(0.0, 1.0));
  float d = kwHash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float kwFbm2D(vec2 p) {
  float v = 0.0;
  v += 0.500 * kwNoise2D(p);
  v += 0.250 * kwNoise2D(p * 2.02 + vec2(1.7, 3.2));
  v += 0.125 * kwNoise2D(p * 4.05 + vec2(5.1, 7.8));
  v += 0.0625 * kwNoise2D(p * 8.11 + vec2(9.3, 11.4));
  return v / 0.9375;
}
`;

const GLSL_DRIP_RIPPLES = /* glsl */ `
vec2 kwComputeAllDripRipples(vec2 p, float time) {
  vec2 ripple = vec2(0.0);

  vec2 d1 = p - uDripPos1.xz;
  float dist1 = length(d1);
  if (dist1 < 3.2 && dist1 > 0.005) {
    float wave1 = sin(dist1 * 24.0 - time * 6.5) * exp(-dist1 * 1.2);
    ripple += (d1 / dist1) * wave1 * 0.075;
  }

  vec2 d2 = p - uDripPos2.xz;
  float dist2 = length(d2);
  if (dist2 < 3.2 && dist2 > 0.005) {
    float wave2 = sin(dist2 * 24.0 - time * 6.5) * exp(-dist2 * 1.2);
    ripple += (d2 / dist2) * wave2 * 0.075;
  }

  vec2 d3 = p - uDripPos3.xz;
  float dist3 = length(d3);
  if (dist3 < 3.0 && dist3 > 0.005) {
    float wave3 = sin(dist3 * 24.0 - time * 6.5) * exp(-dist3 * 1.2);
    ripple += (d3 / dist3) * wave3 * 0.075;
  }

  return ripple;
}
`;

export function applyFloorWaterloggingShader(
  material: THREE.Material,
  options: {
    floorElevation?: number;
    isCellar?: boolean;
    isConcrete?: boolean;
    leaks?: DripLeakPoint[];
  } = {}
): void {
  // Interior floors are damp and filthy, but must never become pools of
  // mirror-like standing water. Keep this pass material-level and restrained.
  if (!(material instanceof THREE.MeshStandardMaterial) && !(material instanceof THREE.MeshPhysicalMaterial)) return;
  if (material.userData.keeperWaterloggingApplied) return;
  material.userData.keeperWaterloggingApplied = true;

  material.metalness = 0;
  material.roughness = Math.max(material.roughness, options.isConcrete ? 0.48 : 0.38);
  if (material instanceof THREE.MeshPhysicalMaterial) {
    material.clearcoat = 1.0;
    material.clearcoatRoughness = 0.08;
    material.reflectivity = 0.65;
    material.ior = 1.333;
  }

  const originalCacheKey = material.customProgramCacheKey;
  const key = options.isCellar ? 'keeper-floor-physical-puddles-cellar-v2' : 'keeper-floor-physical-puddles-v2';
  material.customProgramCacheKey = () => `${originalCacheKey ? originalCacheKey.call(material) : ''}|${key}`;
  const originalOnBeforeCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    originalOnBeforeCompile.call(material, shader, renderer);
    if (shader.vertexShader.includes('KEEPER_DAMP_FLOOR_VARYING')) return;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>\nvarying vec3 vKeeperDampFloorWorld;\nvarying vec3 vKeeperDampFloorNormal;`
    ).replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>\nvKeeperDampFloorWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvKeeperDampFloorNormal = normalize(mat3(modelMatrix) * normal);`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
varying vec3 vKeeperDampFloorWorld;
varying vec3 vKeeperDampFloorNormal;
float keeperDampHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float keeperDampNoise(vec2 p) { vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(keeperDampHash(i),keeperDampHash(i+vec2(1.0,0.0)),f.x),mix(keeperDampHash(i+vec2(0.0,1.0)),keeperDampHash(i+vec2(1.0,1.0)),f.x),f.y); }
float keeperDampFbm(vec2 p) { return 0.65*keeperDampNoise(p)+0.35*keeperDampNoise(p*2.15+vec2(7.1,3.4)); }
`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
if (vKeeperDampFloorNormal.y > 0.55) {
  vec2 p = vKeeperDampFloorWorld.xz;
  float broad = keeperDampFbm(p * 0.45 + vec2(12.4, 5.7));
  float damp = smoothstep(0.35, 0.75, broad);

  // Leak locations: Parlor living area, Kitchen, Foyer
  vec2 l1 = vec2(-2.85, 2.45);
  vec2 l2 = vec2(-3.20, -4.50);
  vec2 l3 = vec2(1.25, -0.45);

  float d1 = length(p - l1) / 1.45;
  float d2 = length(p - l2) / 1.65;
  float d3 = length(p - l3) / 1.25;
  float puddleDist = min(min(d1, d2), d3);
  float puddleNoise = (keeperDampNoise(p * 1.85 + vec2(7.3, 11.2)) - 0.5) * 0.35;
  float puddleMask = smoothstep(0.72, 0.38, puddleDist + puddleNoise);
  float dampRing = smoothstep(1.25, 0.65, puddleDist + puddleNoise);

  // Darken underlying waterlogged wood/stone under puddles & perimeter ring
  diffuseColor.rgb *= mix(1.0, 0.45, puddleMask);
  diffuseColor.rgb *= mix(1.0, 0.72, dampRing * (1.0 - puddleMask));
  diffuseColor.rgb *= (1.0 - damp * 0.12);
}`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
if (vKeeperDampFloorNormal.y > 0.55) {
  vec2 p = vKeeperDampFloorWorld.xz;
  vec2 l1 = vec2(-2.85, 2.45);
  vec2 l2 = vec2(-3.20, -4.50);
  vec2 l3 = vec2(1.25, -0.45);
  float d1 = length(p - l1) / 1.45;
  float d2 = length(p - l2) / 1.65;
  float d3 = length(p - l3) / 1.25;
  float puddleDist = min(min(d1, d2), d3);
  float puddleNoise = (keeperDampNoise(p * 1.85 + vec2(7.3, 11.2)) - 0.5) * 0.35;
  float puddleMask = smoothstep(0.72, 0.38, puddleDist + puddleNoise);
  float dampRing = smoothstep(1.25, 0.65, puddleDist + puddleNoise);

  // Mirror specular reflection in puddles (0.02), wet sheen in ring (0.24)
  roughnessFactor = mix(roughnessFactor, 0.02, puddleMask);
  roughnessFactor = mix(roughnessFactor, 0.24, dampRing * (1.0 - puddleMask));
}`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
if (vKeeperDampFloorNormal.y > 0.55) {
  vec2 p = vKeeperDampFloorWorld.xz;
  vec2 l1 = vec2(-2.85, 2.45);
  vec2 l2 = vec2(-3.20, -4.50);
  vec2 l3 = vec2(1.25, -0.45);
  float d1 = length(p - l1) / 1.45;
  float d2 = length(p - l2) / 1.65;
  float d3 = length(p - l3) / 1.25;
  float puddleDist = min(min(d1, d2), d3);
  float puddleNoise = (keeperDampNoise(p * 1.85 + vec2(7.3, 11.2)) - 0.5) * 0.35;
  float puddleMask = smoothstep(0.72, 0.38, puddleDist + puddleNoise);

  // Surface normal strictly upward in puddles for mirror Fresnel glint
  vec3 flatUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  normal = normalize(mix(normal, flatUp, puddleMask * 0.98));
}`
    );
  };
  material.needsUpdate = true;
}

export function applyRugWaterloggingShader(
  material: THREE.Material,
  options: {
    floorElevation?: number;
  } = {}
): void {
  if (!material || !("roughness" in material)) return;
  const stdMat = material as THREE.MeshStandardMaterial;

  if (stdMat.userData.keeperRugWaterloggingApplied) return;
  stdMat.userData.keeperRugWaterloggingApplied = true;

  const originalCacheKey = stdMat.customProgramCacheKey;
  stdMat.customProgramCacheKey = () => {
    const prev = originalCacheKey ? originalCacheKey.call(stdMat) : "";
    return `${prev}|keeper-rug-waterlog-v6`;
  };

  const originalOnBeforeCompile = stdMat.onBeforeCompile;
  stdMat.onBeforeCompile = (shader, renderer) => {
    if (originalOnBeforeCompile) originalOnBeforeCompile.call(stdMat, shader, renderer);

    shader.uniforms.uTime = sharedKeeperUniforms.uTime;
    shader.uniforms.uCameraPos = sharedKeeperUniforms.uCameraPos;
    shader.uniforms.uFlashlightPos = sharedKeeperUniforms.uFlashlightPos;
    shader.uniforms.uFlashlightDir = sharedKeeperUniforms.uFlashlightDir;
    shader.uniforms.uFlashlightColor = sharedKeeperUniforms.uFlashlightColor;
    shader.uniforms.uFlashlightAngle = sharedKeeperUniforms.uFlashlightAngle;
    shader.uniforms.uDripPos1 = sharedKeeperUniforms.uDripPos1;
    shader.uniforms.uDripPos2 = sharedKeeperUniforms.uDripPos2;
    shader.uniforms.uDripPos3 = sharedKeeperUniforms.uDripPos3;
    shader.uniforms.uFloorElevation = { value: options.floorElevation ?? 0.60 };

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vKwRugWorldPos;
`
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      `#include <worldpos_vertex>
vec4 kwRugWorldPos = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  kwRugWorldPos = instanceMatrix * kwRugWorldPos;
#endif
kwRugWorldPos = modelMatrix * kwRugWorldPos;
vKwRugWorldPos = kwRugWorldPos.xyz;
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vKwRugWorldPos;
uniform float uTime;
uniform vec3 uCameraPos;
uniform vec3 uFlashlightPos;
uniform vec3 uFlashlightDir;
uniform vec3 uFlashlightColor;
uniform float uFlashlightAngle;
uniform vec3 uDripPos1;
uniform vec3 uDripPos2;
uniform vec3 uDripPos3;

${GLSL_COMMON_NOISE}
${GLSL_DRIP_RIPPLES}

float kwComputeRugWetField(vec2 p) {
  vec2 warp = vec2(
    kwFbm2D(p * 0.85 + vec2(15.2, 33.1)),
    kwFbm2D(p * 0.85 + vec2(42.7, 18.9))
  ) * 0.60;
  vec2 pw = p + warp;

  float fbm = kwFbm2D(pw * 0.72 + vec2(17.4, 29.1));
  float d1 = length(p - uDripPos1.xz) / 2.0;
  float leakProx = 1.0 - smoothstep(0.2, 1.2, d1);
  return clamp(fbm * 0.75 + leakProx * 0.35, 0.0, 1.0);
}
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
{
  vec2 p = vKwRugWorldPos.xz;
  float field = kwComputeRugWetField(p);
  float isWet = smoothstep(0.30, 0.55, field);
  float isSubmerged = smoothstep(0.55, 0.72, field);

  float soakFactor = mix(1.0, 0.58, isWet);
  soakFactor = mix(soakFactor, 0.42, isSubmerged);
  diffuseColor.rgb *= soakFactor;
}
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
{
  vec2 p = vKwRugWorldPos.xz;
  float field = kwComputeRugWetField(p);
  float isWet = smoothstep(0.30, 0.55, field);
  float isSubmerged = smoothstep(0.55, 0.72, field);

  roughnessFactor = 0.95;
  roughnessFactor = mix(roughnessFactor, 0.35, isWet);
  roughnessFactor = mix(roughnessFactor, 0.03, isSubmerged);
}
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
{
  vec2 p = vKwRugWorldPos.xz;
  float field = kwComputeRugWetField(p);
  float isSubmerged = smoothstep(0.55, 0.72, field);

  vec2 ripple = kwComputeAllDripRipples(p, uTime);
  vec3 worldWaterNormal = normalize(vec3(-ripple.x, 1.0, -ripple.y));
  vec3 flatWaterViewNormal = normalize((viewMatrix * vec4(worldWaterNormal, 0.0)).xyz);
  normal = normalize(mix(normal, flatWaterViewNormal, isSubmerged));
}
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_fragment_end>",
      `#include <lights_fragment_end>
{
  vec2 p = vKwRugWorldPos.xz;
  float field = kwComputeRugWetField(p);
  float isWet = smoothstep(0.30, 0.55, field);
  float isSubmerged = smoothstep(0.55, 0.72, field);

  if (field > 0.30) {
    vec3 toLight = uFlashlightPos - vKwRugWorldPos;
    float lightDist = length(toLight);
    vec3 L = normalize(toLight);
    vec3 V = normalize(uCameraPos - vKwRugWorldPos);
    vec3 H = normalize(L + V);

    vec2 ripple = kwComputeAllDripRipples(p, uTime);
    vec3 N_water = normalize(vec3(-ripple.x, 1.0, -ripple.y));
    float NdotH = max(0.0, dot(N_water, H));
    float specSharp = pow(NdotH, 128.0) * 4.0;
    float specSoft = pow(NdotH, 20.0) * 1.2;
    float waterSpecular = specSharp + specSoft;

    float NdotV = max(0.0, dot(N_water, V));
    float fresnel = 0.02 + 0.98 * pow(clamp(1.0 - NdotV, 0.0, 1.0), 5.0);
    float fabricSheen = pow(max(0.0, dot(vec3(0.0, 1.0, 0.0), H)), 18.0) * 0.30;

    float atten = 1.0 / (1.0 + lightDist * 0.08 + lightDist * lightDist * 0.035);
    vec3 waterMirror = uFlashlightColor * waterSpecular * fresnel * isSubmerged * atten * 2.5;
    vec3 fabricSlick = uFlashlightColor * fabricSheen * isWet * (1.0 - isSubmerged) * atten;

    vec3 specularShine = waterMirror + fabricSlick;

    #if defined( RE_IndirectSpecular )
      reflectedLight.directSpecular += specularShine;
    #else
      gl_FragColor.rgb += specularShine;
    #endif
  }
}
`
    );
  };

  stdMat.needsUpdate = true;
}

export function applyWallOrganicDecayShader(
  material: THREE.Material,
  options: {
    floorElevation?: number;
    isWoodTimber?: boolean;
    isPlaster?: boolean;
    isStone?: boolean;
  } = {}
): void {
  if (!material || !("roughness" in material)) return;
  const stdMat = material as THREE.MeshStandardMaterial;

  if (stdMat.userData.keeperWallDecayApplied) return;
  stdMat.userData.keeperWallDecayApplied = true;

  const originalCacheKey = stdMat.customProgramCacheKey;
  const keySuffix = `keeper-wall-decay-v6${options.isStone ? "-stone" : ""}${options.isWoodTimber ? "-wood" : ""}${options.isPlaster ? "-plaster" : ""}`;
  stdMat.customProgramCacheKey = () => {
    const prev = originalCacheKey ? originalCacheKey.call(stdMat) : "";
    return `${prev}|${keySuffix}`;
  };

  const originalOnBeforeCompile = stdMat.onBeforeCompile;
  stdMat.onBeforeCompile = (shader, renderer) => {
    if (originalOnBeforeCompile) originalOnBeforeCompile.call(stdMat, shader, renderer);

    shader.uniforms.uTime = sharedKeeperUniforms.uTime;
    shader.uniforms.uFloorElevation = { value: options.floorElevation ?? 0.60 };
    shader.uniforms.uCameraPos = sharedKeeperUniforms.uCameraPos;
    shader.uniforms.uFlashlightPos = sharedKeeperUniforms.uFlashlightPos;
    shader.uniforms.uFlashlightDir = sharedKeeperUniforms.uFlashlightDir;
    shader.uniforms.uFlashlightColor = sharedKeeperUniforms.uFlashlightColor;
    shader.uniforms.uFlashlightAngle = sharedKeeperUniforms.uFlashlightAngle;

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vKwWallWorldPos;
varying vec3 vKwWallWorldNormal;
`
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      `#include <worldpos_vertex>
vec4 kwWallPos = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  kwWallPos = instanceMatrix * kwWallPos;
#endif
kwWallPos = modelMatrix * kwWallPos;
vKwWallWorldPos = kwWallPos.xyz;
vKwWallWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vKwWallWorldPos;
varying vec3 vKwWallWorldNormal;
uniform float uTime;
uniform float uFloorElevation;
uniform vec3 uCameraPos;
uniform vec3 uFlashlightPos;
uniform vec3 uFlashlightDir;
uniform vec3 uFlashlightColor;
uniform float uFlashlightAngle;

${GLSL_COMMON_NOISE}
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
{
  vec3 wPos = vKwWallWorldPos;
  float heightAboveFloor = max(0.0, wPos.y - uFloorElevation);
  float wallHoriz = abs(vKwWallWorldNormal.x) > 0.5 ? wPos.z : wPos.x;

  if (abs(vKwWallWorldNormal.y) < 0.85) {
    float tideFbm = kwFbm2D(vec2(wallHoriz * 1.8, 8.4)) * 0.40 +
                    kwNoise2D(vec2(wallHoriz * 5.2, 19.1)) * 0.18;
    float wickingHeight = 0.65 + tideFbm;
    float dampGradient = 1.0 - smoothstep(0.0, wickingHeight, heightAboveFloor);

    // Natural damp darkening
    vec3 dampSoak = vec3(0.28, 0.24, 0.18);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * dampSoak, dampGradient * 0.85);

    float meander = kwNoise2D(vec2(heightAboveFloor * 1.35, wallHoriz * 0.72)) * 0.32;
    float streamField = kwFbm2D(vec2((wallHoriz + meander) * 1.65, heightAboveFloor * 0.32 + kwNoise2D(vec2(wallHoriz * 0.38, 14.2)) * 1.6));
    float isLeakCluster = smoothstep(0.44, 0.72, kwNoise2D(vec2(wallHoriz * 0.65, 31.4)));
    float waterStream = smoothstep(0.70, 0.91, streamField) * smoothstep(0.28, 0.76, isLeakCluster);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.38, 0.31, 0.25), waterStream * 0.54);

    // Dark mold in corner baseboards (no white noise)
    float moldFbm = kwFbm2D(vec2(wallHoriz * 3.2, heightAboveFloor * 2.0 + 23.5));
    float cornerDarkness = (1.0 - smoothstep(0.0, 0.65, heightAboveFloor)) * 0.85 + waterStream * 0.50;
    float blackMoldMask = smoothstep(0.42, 0.72, moldFbm * (cornerDarkness + 0.35));
    vec3 blackMoldColor = vec3(0.03, 0.03, 0.025);
    diffuseColor.rgb = mix(diffuseColor.rgb, blackMoldColor, blackMoldMask * 0.58);

    ${options.isStone ? `
      float chimneyLeak = smoothstep(0.15, 0.75, kwFbm2D(vec2(wallHoriz * 2.6, heightAboveFloor * 0.75 + 5.1)));
      float wetBrickMask = clamp(waterStream * 1.10 + chimneyLeak * 0.80 + dampGradient * 0.60, 0.0, 1.0);
      // Wet porous brick absorbs water and deepens into rich red-brown clay (NEVER WHITE)
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.45, 0.38, 0.34), wetBrickMask);
    ` : ''}
  } else {
    ${options.isStone ? `
      diffuseColor.rgb *= vec3(0.40, 0.35, 0.30);
    ` : ''}
  }
}
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
{
  vec3 wPos = vKwWallWorldPos;
  float heightAboveFloor = max(0.0, wPos.y - uFloorElevation);
  float wallHoriz = abs(vKwWallWorldNormal.x) > 0.5 ? wPos.z : wPos.x;

  if (abs(vKwWallWorldNormal.y) < 0.85) {
    roughnessFactor = clamp(roughnessFactor, 0.88, 0.95);

    float meander = kwNoise2D(vec2(heightAboveFloor * 1.35, wallHoriz * 0.72)) * 0.32;
    float streamField = kwFbm2D(vec2((wallHoriz + meander) * 1.65, heightAboveFloor * 0.32 + kwNoise2D(vec2(wallHoriz * 0.38, 14.2)) * 1.6));
    float isLeakCluster = smoothstep(0.44, 0.72, kwNoise2D(vec2(wallHoriz * 0.65, 31.4)));
    float waterStream = smoothstep(0.70, 0.91, streamField) * smoothstep(0.28, 0.76, isLeakCluster);

    float tideFbm = kwFbm2D(vec2(wallHoriz * 1.8, 8.4)) * 0.40 +
                    kwNoise2D(vec2(wallHoriz * 5.2, 19.1)) * 0.18;
    float wickingHeight = 0.65 + tideFbm;
    float dampGradient = 1.0 - smoothstep(0.0, wickingHeight, heightAboveFloor);
    roughnessFactor = mix(roughnessFactor, 0.38, dampGradient * 0.92);
    roughnessFactor = mix(roughnessFactor, 0.24, waterStream * 0.58);

    // Narrow liquid meniscus at baseboard seam: grounds walls with realistic surface tension
    float meniscus = 1.0 - smoothstep(0.0, 0.038, heightAboveFloor);
    roughnessFactor = mix(roughnessFactor, 0.12, meniscus * 0.95);

    ${options.isStone ? `
      float chimneyLeak = smoothstep(0.15, 0.75, kwFbm2D(vec2(wallHoriz * 2.6, heightAboveFloor * 0.75 + 5.1)));
      float wetBrickMask = clamp(waterStream * 1.10 + chimneyLeak * 0.80 + dampGradient * 0.60, 0.0, 1.0);
      roughnessFactor = mix(0.88, 0.28, wetBrickMask);
    ` : ''}
  } else {
    ${options.isStone ? `
      roughnessFactor = 0.28;
    ` : ''}
  }
}
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_fragment_end>",
      `#include <lights_fragment_end>
{
  vec3 wPos = vKwWallWorldPos;
  float heightAboveFloor = max(0.0, wPos.y - uFloorElevation);
  float wallHoriz = abs(vKwWallWorldNormal.x) > 0.5 ? wPos.z : wPos.x;

  vec3 toLight = uFlashlightPos - wPos;
  float lightDist = length(toLight);
  vec3 L = normalize(toLight);
  vec3 V = normalize(uCameraPos - wPos);
  vec3 H = normalize(L + V);

  float atten = 1.0 / (1.0 + lightDist * 0.10 + lightDist * lightDist * 0.04);
  float NdotH = max(0.0, dot(vKwWallWorldNormal, H));

  // Meniscus liquid edge specular glint right at the floor-to-wall intersection
  float meniscus = 1.0 - smoothstep(0.0, 0.038, heightAboveFloor);
  if (meniscus > 0.01) {
    vec3 curvedNormal = normalize(mix(vKwWallWorldNormal, vec3(0.0, 1.0, 0.0), meniscus * 0.45));
    float meniscusNdotH = max(0.0, dot(curvedNormal, H));
    float meniscusGlint = pow(meniscusNdotH, 48.0) * meniscus * atten * 0.55;
    #if defined( RE_IndirectSpecular )
      reflectedLight.directSpecular += uFlashlightColor * meniscusGlint;
    #else
      gl_FragColor.rgb += uFlashlightColor * meniscusGlint;
    #endif
  }

  ${options.isStone ? `
    float chimneyLeak = smoothstep(0.15, 0.75, kwFbm2D(vec2(wallHoriz * 2.6, heightAboveFloor * 0.75 + 5.1)));
    float streamField = kwFbm2D(vec2(wallHoriz * 3.8, heightAboveFloor * 0.45 + 14.2));
    float waterStream = smoothstep(0.66, 0.88, streamField);
    float wetBrickMask = clamp(waterStream * 1.10 + chimneyLeak * 0.80, 0.0, 1.0);

    float wetGlint = pow(NdotH, 36.0) * 1.6;
    vec3 stoneSpecular = uFlashlightColor * wetGlint * wetBrickMask * atten * 0.45;

    #if defined( RE_IndirectSpecular )
      reflectedLight.directSpecular += stoneSpecular;
    #else
      gl_FragColor.rgb += stoneSpecular;
    #endif
  ` : ''}
}
`
    );
  };

  stdMat.needsUpdate = true;
}

export function applyCeilingWaterloggingShader(material: THREE.Material): void {
  if (!material || !("roughness" in material)) return;
  const stdMat = material as THREE.MeshStandardMaterial;

  if (stdMat.userData.keeperCeilingWaterlogApplied) return;
  stdMat.userData.keeperCeilingWaterlogApplied = true;

  const originalCacheKey = stdMat.customProgramCacheKey;
  stdMat.customProgramCacheKey = () => {
    const prev = originalCacheKey ? originalCacheKey.call(stdMat) : "";
    return `${prev}|keeper-ceiling-waterlog-v3`;
  };

  const originalOnBeforeCompile = stdMat.onBeforeCompile;
  stdMat.onBeforeCompile = (shader, renderer) => {
    if (originalOnBeforeCompile) originalOnBeforeCompile.call(stdMat, shader, renderer);

    shader.uniforms.uDripPos1 = sharedKeeperUniforms.uDripPos1;
    shader.uniforms.uDripPos2 = sharedKeeperUniforms.uDripPos2;
    shader.uniforms.uDripPos3 = sharedKeeperUniforms.uDripPos3;

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vKwCeilingWorldPos;
`
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      `#include <worldpos_vertex>
vec4 kwCeilingPos = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  kwCeilingPos = instanceMatrix * kwCeilingPos;
#endif
kwCeilingPos = modelMatrix * kwCeilingPos;
vKwCeilingWorldPos = kwCeilingPos.xyz;
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vKwCeilingWorldPos;
uniform vec3 uDripPos1;
uniform vec3 uDripPos2;
uniform vec3 uDripPos3;
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
{
  vec3 wPos = vKwCeilingWorldPos;
  float d1 = length(wPos.xz - uDripPos1.xz);
  float d2 = length(wPos.xz - uDripPos2.xz);
  float d3 = length(wPos.xz - uDripPos3.xz);
  float leakDist = min(min(d1, d2), d3);

  if (leakDist < 2.6) {
    float ringFreq = sin(leakDist * 16.0) * 0.5 + 0.5;
    float stainMask = (1.0 - smoothstep(0.15, 2.5, leakDist)) * (0.65 + 0.35 * ringFreq);
    vec3 stainColor = vec3(0.50, 0.42, 0.30);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * stainColor, stainMask * 0.75);
  }
}
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
{
  vec3 wPos = vKwCeilingWorldPos;
  float d1 = length(wPos.xz - uDripPos1.xz);
  float d2 = length(wPos.xz - uDripPos2.xz);
  float d3 = length(wPos.xz - uDripPos3.xz);
  float leakDist = min(min(d1, d2), d3);

  if (leakDist < 2.6) {
    float stainMask = 1.0 - smoothstep(0.15, 2.5, leakDist);
    roughnessFactor = mix(roughnessFactor, 0.65, stainMask * 0.45);
  }
}
`
    );
  };

  stdMat.needsUpdate = true;
}

export function applySofaMoistureShader(
  material: THREE.Material,
  options: { floorElevation?: number } = {}
): void {
  applyFurnitureMoistureShader(material, options);
}

export function applyWindowRainShader(material: THREE.Material): void {
  if (!material) return;
  const mat = material as THREE.MeshPhysicalMaterial;

  if (mat.userData.keeperWindowRainApplied) return;
  mat.userData.keeperWindowRainApplied = true;

  mat.transmission = 0.15;
  mat.roughness = 0.72;
  mat.ior = 1.48;
  mat.color = new THREE.Color("#3d3b32");
  mat.clearcoat = 0.0;
  mat.clearcoatRoughness = 0.7;
  mat.depthWrite = true;

  const originalCacheKey = mat.customProgramCacheKey;
  mat.customProgramCacheKey = () => {
    const prev = originalCacheKey ? originalCacheKey.call(mat) : "";
    return `${prev}|keeper-window-rain-v6`;
  };

  const originalOnBeforeCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (originalOnBeforeCompile) originalOnBeforeCompile.call(mat, shader, renderer);

    shader.uniforms.uTime = sharedKeeperUniforms.uTime;
    shader.uniforms.uCameraPos = sharedKeeperUniforms.uCameraPos;
    shader.uniforms.uFlashlightPos = sharedKeeperUniforms.uFlashlightPos;
    shader.uniforms.uFlashlightDir = sharedKeeperUniforms.uFlashlightDir;
    shader.uniforms.uFlashlightColor = sharedKeeperUniforms.uFlashlightColor;
    shader.uniforms.uFlashlightAngle = sharedKeeperUniforms.uFlashlightAngle;

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vKwGlassWorldPos;
varying vec3 vKwGlassWorldNormal;
varying vec2 vKwGlassUv;
`
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      `#include <worldpos_vertex>
vec4 kwGlassPos = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  kwGlassPos = instanceMatrix * kwGlassPos;
#endif
kwGlassPos = modelMatrix * kwGlassPos;
vKwGlassWorldPos = kwGlassPos.xyz;
vKwGlassWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
vKwGlassUv = uv;
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vKwGlassWorldPos;
varying vec3 vKwGlassWorldNormal;
varying vec2 vKwGlassUv;
uniform float uTime;
uniform vec3 uCameraPos;
uniform vec3 uFlashlightPos;
uniform vec3 uFlashlightDir;
uniform vec3 uFlashlightColor;
uniform float uFlashlightAngle;

${GLSL_COMMON_NOISE}

float kwRivuletTrack(vec2 uv, float xBase, float seed, float time, out vec2 normOffset) {
  float meander = (kwNoise2D(vec2(uv.y * 3.2, seed * 17.1)) - 0.5) * 0.022;
  float xCenter = xBase + meander;
  float dX = uv.x - xCenter;

  float flowPhase = uv.y * 1.5 + time * 0.35 + seed * 2.3;
  float pulse = kwNoise2D(vec2(flowPhase, seed * 7.7));

  float streamWidth = mix(0.0016, 0.0032, pulse);
  float inStream = smoothstep(streamWidth, streamWidth * 0.25, abs(dX));

  float totalMask = clamp(inStream * (0.65 + 0.35 * pulse), 0.0, 1.0);
  float nX = clamp(dX / max(0.0005, streamWidth), -1.0, 1.0) * inStream * 0.30;
  float nY = -0.04 * totalMask;
  normOffset = vec2(nX, nY);
  return totalMask;
}

float kwDroplets(vec2 uv, out vec2 normOffset) {
  vec2 uvGrid = uv * vec2(36.0, 54.0);
  vec2 cell = floor(uvGrid);
  vec2 f = fract(uvGrid);

  float h1 = kwHash21(cell);
  float h2 = kwHash21(cell + vec2(15.7, 39.2));

  float hasDrop = step(0.65, h1);
  vec2 center = vec2(h1, h2) * 0.5 + 0.25;
  vec2 dVec = f - center;
  float d = length(dVec);

  float rad = mix(0.08, 0.18, h2);
  float inDrop = hasDrop * smoothstep(rad, rad * 0.20, d);
  normOffset = hasDrop * (dVec / max(0.01, rad)) * inDrop * 0.25;
  return inDrop;
}

vec3 kwComputeGlassWater(vec2 uvCoord, float time, out float totalWater) {
  vec2 nRiv1, nRiv2, nRiv3;
  float r1 = kwRivuletTrack(uvCoord, 0.24, 1.1, time, nRiv1);
  float r2 = kwRivuletTrack(uvCoord, 0.52, 2.7, time, nRiv2);
  float r3 = kwRivuletTrack(uvCoord, 0.78, 4.3, time, nRiv3);

  vec2 nDrops;
  float drops = kwDroplets(uvCoord, nDrops);

  float rivTotal = max(max(r1, r2), r3);
  vec2 rivNorm = nRiv1 * r1 + nRiv2 * r2 + nRiv3 * r3;

  totalWater = clamp(rivTotal + drops, 0.0, 1.0);
  return vec3(rivNorm + nDrops, totalWater);
}
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
{
  float grimeFbm = kwFbm2D(vKwGlassUv * 12.0 + vec2(4.2, 9.1));
  float sootPatina = kwNoise2D(vKwGlassUv * 32.0 + vec2(15.3, 7.8));
  vec3 grimeTint = mix(vec3(0.24, 0.23, 0.19), vec3(0.18, 0.16, 0.13), sootPatina);
  diffuseColor.rgb = mix(diffuseColor.rgb, grimeTint, 0.65 + 0.30 * grimeFbm);
}
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
{
  float grimeFbm = kwFbm2D(vKwGlassUv * 12.0 + vec2(4.2, 9.1));
  float mineralDulled = clamp(0.68 + 0.18 * grimeFbm, 0.65, 0.85);
  float totalWaterMask = 0.0;
  kwComputeGlassWater(vKwGlassUv, uTime, totalWaterMask);
  roughnessFactor = mix(mineralDulled, 0.18, totalWaterMask * 0.85);
}
`
    );
  };

  mat.needsUpdate = true;
}

export function applyWindowFrameWeatheringShader(material: THREE.Material): void {
  if (!material || !("roughness" in material)) return;
  const stdMat = material as THREE.MeshStandardMaterial;

  if (stdMat.userData.keeperWindowFrameWeatheringApplied) return;
  stdMat.userData.keeperWindowFrameWeatheringApplied = true;

  const originalCacheKey = stdMat.customProgramCacheKey;
  stdMat.customProgramCacheKey = () => {
    const prev = originalCacheKey ? originalCacheKey.call(stdMat) : "";
    return `${prev}|keeper-window-frame-weathering-v3`;
  };

  const originalOnBeforeCompile = stdMat.onBeforeCompile;
  stdMat.onBeforeCompile = (shader, renderer) => {
    if (originalOnBeforeCompile) originalOnBeforeCompile.call(stdMat, shader, renderer);
    shader.uniforms.uTime = sharedKeeperUniforms.uTime;
  };

  stdMat.needsUpdate = true;
}

export function applyFurnitureMoistureShader(
  material: THREE.Material,
  options: { floorElevation?: number } = {}
): void {
  if (!material || !("roughness" in material)) return;
  const stdMat = material as THREE.MeshStandardMaterial;

  if (stdMat.userData.keeperFurnitureMoistureApplied) return;
  stdMat.userData.keeperFurnitureMoistureApplied = true;

  const originalCacheKey = stdMat.customProgramCacheKey;
  stdMat.customProgramCacheKey = () => {
    const prev = originalCacheKey ? originalCacheKey.call(stdMat) : "";
    return `${prev}|keeper-furniture-moisture-v3`;
  };

  const originalOnBeforeCompile = stdMat.onBeforeCompile;
  stdMat.onBeforeCompile = (shader, renderer) => {
    if (originalOnBeforeCompile) originalOnBeforeCompile.call(stdMat, shader, renderer);
    shader.uniforms.uFloorElevation = { value: options.floorElevation ?? 0.60 };
  };

  stdMat.needsUpdate = true;
}

export function applyStoveMoistureShader(
  material: THREE.Material,
  options: { floorElevation?: number } = {}
): void {
  if (!material || !("roughness" in material)) return;
  const stdMat = material as THREE.MeshStandardMaterial;

  if (stdMat.userData.keeperStoveMoistureApplied) return;
  stdMat.userData.keeperStoveMoistureApplied = true;

  const originalCacheKey = stdMat.customProgramCacheKey;
  stdMat.customProgramCacheKey = () => {
    const prev = originalCacheKey ? originalCacheKey.call(stdMat) : "";
    return `${prev}|keeper-stove-moisture-v3`;
  };

  const originalOnBeforeCompile = stdMat.onBeforeCompile;
  stdMat.onBeforeCompile = (shader, renderer) => {
    if (originalOnBeforeCompile) originalOnBeforeCompile.call(stdMat, shader, renderer);

    shader.uniforms.uTime = sharedKeeperUniforms.uTime;
    shader.uniforms.uFloorElevation = { value: options.floorElevation ?? 0.60 };
    shader.uniforms.uCameraPos = sharedKeeperUniforms.uCameraPos;
    shader.uniforms.uFlashlightPos = sharedKeeperUniforms.uFlashlightPos;
    shader.uniforms.uFlashlightDir = sharedKeeperUniforms.uFlashlightDir;
    shader.uniforms.uFlashlightColor = sharedKeeperUniforms.uFlashlightColor;
    shader.uniforms.uFlashlightAngle = sharedKeeperUniforms.uFlashlightAngle;

    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vKwStoveWorldPos;
varying vec3 vKwStoveWorldNormal;
`
    );

    shader.vertexShader = shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      `#include <worldpos_vertex>
vec4 kwStovePos = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  kwStovePos = instanceMatrix * kwStovePos;
#endif
kwStovePos = modelMatrix * kwStovePos;
vKwStoveWorldPos = kwStovePos.xyz;
vKwStoveWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
varying vec3 vKwStoveWorldPos;
varying vec3 vKwStoveWorldNormal;
uniform float uTime;
uniform float uFloorElevation;
uniform vec3 uCameraPos;
uniform vec3 uFlashlightPos;
uniform vec3 uFlashlightDir;
uniform vec3 uFlashlightColor;
uniform float uFlashlightAngle;

${GLSL_COMMON_NOISE}
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
{
  vec3 wPos = vKwStoveWorldPos;
  float heightAboveFloor = max(0.0, wPos.y - uFloorElevation);
  float stoveHoriz = abs(vKwStoveWorldNormal.x) > 0.5 ? wPos.z : wPos.x;

  if (vKwStoveWorldNormal.y > 0.45) {
    float poolNoise = kwFbm2D(wPos.xz * 9.0);
    float isPool = smoothstep(0.38, 0.72, poolNoise);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.35, 0.32, 0.30), isPool * 0.90);
  } else {
    float meander = kwNoise2D(vec2(heightAboveFloor * 3.5, stoveHoriz * 2.0)) * 0.14;
    float trickleField = kwFbm2D(vec2((stoveHoriz + meander) * 6.5, heightAboveFloor * 1.2 + 8.5));
    float waterTrickle = smoothstep(0.62, 0.86, trickleField);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.25, 0.22, 0.20), waterTrickle * 0.88);

    float rustNoise = kwFbm2D(vec2(stoveHoriz * 8.5, heightAboveFloor * 4.2 + 17.3));
    float rustMask = smoothstep(0.44, 0.80, rustNoise);
    vec3 rustColor = mix(vec3(0.38, 0.16, 0.07), vec3(0.24, 0.10, 0.04), rustNoise);
    diffuseColor.rgb = mix(diffuseColor.rgb, rustColor, rustMask * 0.75);

    float legSoak = 1.0 - smoothstep(0.0, 0.28, heightAboveFloor);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.38, 0.34, 0.30), legSoak * 0.85);
  }
}
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
{
  vec3 wPos = vKwStoveWorldPos;
  float heightAboveFloor = max(0.0, wPos.y - uFloorElevation);
  float stoveHoriz = abs(vKwStoveWorldNormal.x) > 0.5 ? wPos.z : wPos.x;

  if (vKwStoveWorldNormal.y > 0.45) {
    float poolNoise = kwFbm2D(wPos.xz * 9.0);
    float isPool = smoothstep(0.38, 0.72, poolNoise);
    roughnessFactor = mix(0.65, 0.08, isPool * 0.90);
  } else {
    roughnessFactor = clamp(roughnessFactor, 0.70, 0.85);
    float meander = kwNoise2D(vec2(heightAboveFloor * 3.5, stoveHoriz * 2.0)) * 0.14;
    float trickleField = kwFbm2D(vec2((stoveHoriz + meander) * 6.5, heightAboveFloor * 1.2 + 8.5));
    float waterTrickle = smoothstep(0.62, 0.86, trickleField);
    roughnessFactor = mix(roughnessFactor, 0.14, waterTrickle * 0.88);

    float legSoak = 1.0 - smoothstep(0.0, 0.28, heightAboveFloor);
    roughnessFactor = mix(roughnessFactor, 0.22, legSoak * 0.80);
  }
}
`
    );
  };

  stdMat.needsUpdate = true;
}

export function KeeperExteriorRain() {
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  const geometry = useMemo(() => {
    let s = 42819;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    const count = 1400;
    const totalVerts = count * 4;
    const totalIndices = count * 6;

    const positions = new Float32Array(totalVerts * 3);
    const corners = new Float32Array(totalVerts * 2);
    const data = new Float32Array(totalVerts * 3);
    const indices = new Uint32Array(totalIndices);

    const bMin = [-18, 0, -22];
    const bSize = [36, 15, 40];

    for (let i = 0; i < count; i++) {
      const rx = bMin[0] + rng() * bSize[0];
      const ry = bMin[1] + rng() * bSize[1];
      const rz = bMin[2] + rng() * bSize[2];

      const streakLength = 0.35 + rng() * 0.25;
      const speedMult = 0.85 + rng() * 0.30;
      const seed = rng() * 100.0;

      const vBase = i * 4;
      const cornerCoords = [
        [-0.5, 0.0],
        [ 0.5, 0.0],
        [-0.5, 1.0],
        [ 0.5, 1.0],
      ];

      for (let c = 0; c < 4; c++) {
        const vIdx = vBase + c;
        positions[vIdx * 3 + 0] = rx;
        positions[vIdx * 3 + 1] = ry;
        positions[vIdx * 3 + 2] = rz;

        corners[vIdx * 2 + 0] = cornerCoords[c][0];
        corners[vIdx * 2 + 1] = cornerCoords[c][1];

        data[vIdx * 3 + 0] = streakLength;
        data[vIdx * 3 + 1] = speedMult;
        data[vIdx * 3 + 2] = seed;
      }

      const iBase = i * 6;
      indices[iBase + 0] = vBase + 0;
      indices[iBase + 1] = vBase + 1;
      indices[iBase + 2] = vBase + 2;
      indices[iBase + 3] = vBase + 2;
      indices[iBase + 4] = vBase + 1;
      indices[iBase + 5] = vBase + 3;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("aOffset", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aCorner", new THREE.BufferAttribute(corners, 2));
    geo.setAttribute("aData", new THREE.BufferAttribute(data, 3));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    return geo;
  }, []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uVelocity: { value: new THREE.Vector3(-1.6, -7.4, -1.4) },
      uBoundsMin: { value: new THREE.Vector3(-18, 0, -22) },
      uBoundsSize: { value: new THREE.Vector3(36, 15, 40) },
      uFlashlightPos: sharedKeeperUniforms.uFlashlightPos,
      uFlashlightDir: sharedKeeperUniforms.uFlashlightDir,
      uFlashlightColor: sharedKeeperUniforms.uFlashlightColor,
      uFlashlightAngle: sharedKeeperUniforms.uFlashlightAngle,
      uCameraPos: sharedKeeperUniforms.uCameraPos,
    }),
    []
  );

  useFrame((state) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = state.clock.getElapsedTime();
    }
  });

  return (
    <mesh geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={materialRef}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={uniforms}
        vertexShader={`
          attribute vec3 aOffset;
          attribute vec2 aCorner;
          attribute vec3 aData;

          uniform float uTime;
          uniform vec3 uVelocity;
          uniform vec3 uBoundsMin;
          uniform vec3 uBoundsSize;

          varying vec2 vCorner;
          varying float vStreakLength;
          varying vec3 vWorldPos;

          void main() {
            vCorner = aCorner;
            vStreakLength = aData.x;

            vec3 rawPos = aOffset + uVelocity * (uTime * aData.y + aData.z);
            vec3 wPos;
            wPos.x = mod(rawPos.x - uBoundsMin.x, uBoundsSize.x) + uBoundsMin.x;
            wPos.y = mod(rawPos.y - uBoundsMin.y, uBoundsSize.y) + uBoundsMin.y;
            wPos.z = mod(rawPos.z - uBoundsMin.z, uBoundsSize.z) + uBoundsMin.z;

            if (wPos.y >= 0.55 && wPos.y <= 7.15 &&
                wPos.x >= -5.60 && wPos.x <= 4.70 &&
                wPos.z >= -7.40 && wPos.z <= 5.60) {
              gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
              return;
            }

            vWorldPos = wPos;
            vec3 dir = normalize(uVelocity);
            vec3 toCam = normalize(cameraPosition - wPos);
            vec3 side = normalize(cross(dir, toCam));

            float ribbonWidth = 0.014;
            vec3 vertOffset = side * (aCorner.x * ribbonWidth) + dir * (aCorner.y * aData.x);
            gl_Position = projectionMatrix * viewMatrix * vec4(wPos + vertOffset, 1.0);
          }
        `}
        fragmentShader={`
          uniform vec3 uFlashlightPos;
          uniform vec3 uFlashlightDir;
          uniform vec3 uFlashlightColor;
          uniform float uFlashlightAngle;

          varying vec2 vCorner;
          varying float vStreakLength;
          varying vec3 vWorldPos;

          void main() {
            float progress = vCorner.y;
            float headTail = smoothstep(0.0, 0.25, progress) * smoothstep(1.0, 0.55, progress);
            float edgeFade = 1.0 - abs(vCorner.x * 2.0);
            float baseAlpha = headTail * edgeFade * 0.45;

            vec3 rainColor = vec3(0.20, 0.24, 0.28);
            vec3 toLight = uFlashlightPos - vWorldPos;
            float lightDist = length(toLight);
            vec3 L = normalize(toLight);

            float spotCosine = dot(-L, normalize(uFlashlightDir));
            float spotConeLimit = cos(uFlashlightAngle);
            float inBeam = smoothstep(spotConeLimit - 0.05, spotConeLimit + 0.02, spotCosine);
            float atten = 1.0 / (1.0 + lightDist * 0.12 + lightDist * lightDist * 0.05);

            vec3 beamScattering = uFlashlightColor * inBeam * atten * 0.65;
            gl_FragColor = vec4(rainColor + beamScattering, baseAlpha);
          }
        `}
      />
    </mesh>
  );
}

export function applyPacificMoisturePass(
  material: THREE.Material,
  options: {
    absorption?: number;
    sheenRoughness?: number;
  } = {}
): void {
  if (!material || !("roughness" in material)) return;
  const stdMat = material as THREE.MeshStandardMaterial;

  if (stdMat.userData.pacificMoistureApplied) return;
  stdMat.userData.pacificMoistureApplied = true;

  const originalCacheKey = stdMat.customProgramCacheKey;
  stdMat.customProgramCacheKey = () => {
    const prev = originalCacheKey ? originalCacheKey.call(stdMat) : "";
    return `${prev}|pacific-moisture-v4`;
  };

  const absorption = options.absorption ?? 0.88;
  const targetRoughness = options.sheenRoughness ?? 0.62;

  const originalOnBeforeCompile = stdMat.onBeforeCompile;
  stdMat.onBeforeCompile = (shader, renderer) => {
    if (originalOnBeforeCompile) originalOnBeforeCompile.call(stdMat, shader, renderer);

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
diffuseColor.rgb *= ${absorption.toFixed(3)};
`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor * 0.85, ${targetRoughness.toFixed(3)}, 0.88);
`
    );
  };

  stdMat.needsUpdate = true;
}

export function isPlayerInPuddle(x: number, z: number, leaks: DripLeakPoint[] = KEEPER_CEILING_LEAKS): boolean {
  for (const leak of leaks) {
    const dx = x - leak.floorPos[0];
    const dz = z - leak.floorPos[2];
    if (Math.hypot(dx, dz) <= leak.radius) {
      return true;
    }
  }
  return false;
}

class KeeperAcousticEngine {
  private ctx: AudioContext | null = null;

  private initContext() {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    this.ctx = new AudioCtx();
    return this.ctx;
  }

  public unlock() {
    const ctx = this.initContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
  }

  public playDrip(x: number, z: number, listenerPos: THREE.Vector3) {
    const ctx = this.initContext();
    if (!ctx || ctx.state !== "running") return;

    const dx = x - listenerPos.x;
    const dz = z - listenerPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 18.0) return;

    const gainNode = ctx.createGain();
    const panNode = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

    const distanceFactor = Math.max(0.01, 1.0 - dist / 18.0);
    const volume = 0.16 * Math.pow(distanceFactor, 1.4);
    gainNode.gain.setValueAtTime(volume, ctx.currentTime);

    if (panNode) {
      const pan = THREE.MathUtils.clamp(dx / Math.max(dist, 1.0), -1.0, 1.0);
      panNode.pan.setValueAtTime(pan, ctx.currentTime);
      gainNode.connect(panNode);
      panNode.connect(ctx.destination);
    } else {
      gainNode.connect(ctx.destination);
    }

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(980 + Math.random() * 220, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(310 + Math.random() * 50, ctx.currentTime + 0.080);

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(760, ctx.currentTime);
    filter.Q.setValueAtTime(4.5, ctx.currentTime);

    const envGain = ctx.createGain();
    envGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    envGain.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 0.002);
    envGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.090);

    osc.connect(filter);
    filter.connect(envGain);
    envGain.connect(gainNode);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.095);
  }

  public playWaterloggedFootstep() {
    const ctx = this.initContext();
    if (!ctx || ctx.state !== "running") return;

    const now = ctx.currentTime;
    const duration = 0.22;
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);

    const buffer = ctx.createBuffer(1, length, sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const attack = Math.min(1.0, t / 0.008);
      const decay = Math.exp(-t * 22.0);
      const noise = (Math.random() * 2 - 1) * 0.45;
      const squelchChirp = Math.sin(2 * Math.PI * (340 - t * 800) * t) * 0.35;
      channel[i] = (noise + squelchChirp) * attack * decay;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + duration);

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0.24, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(ctx.destination);

    source.start(now);
  }
}

export const keeperAcousticEngine = new KeeperAcousticEngine();

function CeilingDripParticles({ leaks }: { leaks: DripLeakPoint[] }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const splashRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const dummySplash = useMemo(() => new THREE.Object3D(), []);

  const timeAccRef = useRef<number[]>(leaks.map((_, i) => (i * 0.73) % 2.0));

  useFrame((_, delta) => {
    if (!meshRef.current) return;
    const g = 9.8;

    for (let i = 0; i < leaks.length; i++) {
      const leak = leaks[i];
      timeAccRef.current[i] += delta;

      const height = Math.max(0.1, leak.ceilingY - leak.floorPos[1]);
      const fallDuration = Math.sqrt((2.0 * height) / g);
      const cyclePeriod = leak.interval;

      const cycleTime = timeAccRef.current[i] % cyclePeriod;
      const swellDuration = cyclePeriod - fallDuration;

      let currentY = leak.ceilingY;
      let scaleX = 0.003;
      let scaleY = 0.003;
      let scaleZ = 0.003;
      let splashProgress = 0;

      if (cycleTime < swellDuration) {
        const swellProgress = cycleTime / swellDuration;
        const currentRadius = 0.001 + swellProgress * 0.0022;
        scaleX = currentRadius;
        scaleY = currentRadius * (1.0 + swellProgress * 0.4);
        scaleZ = currentRadius;
        currentY = leak.ceilingY - scaleY * 0.5;
      } else {
        const fallTime = cycleTime - swellDuration;
        const fallDist = 0.5 * g * fallTime * fallTime;
        currentY = Math.max(leak.floorPos[1], leak.ceilingY - fallDist);

        const velocity = g * fallTime;
        const stretch = 1.0 + velocity * 0.18;
        scaleY = 0.003 * stretch;
        scaleX = 0.003 / Math.sqrt(stretch);
        scaleZ = scaleX;

        if (currentY <= leak.floorPos[1] + 0.05) {
          splashProgress = Math.min(1.0, (fallTime - (fallDuration - 0.04)) / 0.18);
        }
      }

      dummy.position.set(leak.floorPos[0], currentY, leak.floorPos[2]);
      dummy.scale.set(scaleX, scaleY, scaleZ);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);

      if (splashRef.current) {
        if (splashProgress > 0 && splashProgress < 1.0) {
          const sRadius = splashProgress * 0.045;
          const sHeight = Math.sin(splashProgress * Math.PI) * 0.035;
          dummySplash.position.set(leak.floorPos[0], leak.floorPos[1] + sHeight, leak.floorPos[2]);
          dummySplash.scale.set(sRadius, sRadius * 0.5, sRadius);
        } else {
          dummySplash.position.set(0, -999, 0);
          dummySplash.scale.set(0, 0, 0);
        }
        dummySplash.updateMatrix();
        splashRef.current.setMatrixAt(i, dummySplash.matrix);
      }
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (splashRef.current) splashRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group name="keeper-gravitational-drip-system">
      <instancedMesh
        ref={meshRef}
        args={[undefined, undefined, leaks.length]}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 12, 12]} />
        <meshPhysicalMaterial
          color="#dbeafc"
          roughness={0.02}
          metalness={0.0}
          transmission={0.88}
          ior={1.333}
          thickness={0.01}
          transparent
          opacity={0.92}
        />
      </instancedMesh>

      <instancedMesh
        ref={splashRef}
        args={[undefined, undefined, leaks.length]}
        frustumCulled={false}
      >
        <torusGeometry args={[1, 0.25, 8, 16]} />
        <meshStandardMaterial
          color="#e0f2fe"
          roughness={0.04}
          metalness={0.0}
          transparent
          opacity={0.65}
        />
      </instancedMesh>
    </group>
  );
}

export function KeeperAcoustics({
  leaks = KEEPER_CEILING_LEAKS,
  floorElevation = 0.60,
}: {
  leaks?: DripLeakPoint[];
  floorElevation?: number;
}) {
  const { camera } = useThree();
  const lastDripTimeRef = useRef<number[]>(leaks.map(() => 0));
  const prevPlayerPos = useRef<THREE.Vector3>(new THREE.Vector3());
  const distanceSinceLastStep = useRef(0);
  const tempDir = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const handleGesture = () => keeperAcousticEngine.unlock();
    window.addEventListener("pointerdown", handleGesture, { once: true });
    window.addEventListener("keydown", handleGesture, { once: true });
    return () => {
      window.removeEventListener("pointerdown", handleGesture);
      window.removeEventListener("keydown", handleGesture);
    };
  }, []);

  useFrame((state) => {
    const now = state.clock.getElapsedTime();
    const camPos = camera.position;

    sharedKeeperUniforms.uTime.value = now;
    sharedKeeperUniforms.uFloorElevation.value = floorElevation;
    sharedKeeperUniforms.uCameraPos.value.copy(camPos);
    sharedKeeperUniforms.uFlashlightPos.value.copy(camPos);
    camera.getWorldDirection(tempDir);
    sharedKeeperUniforms.uFlashlightDir.value.copy(tempDir);

    leaks.forEach((leak, idx) => {
      if (now - lastDripTimeRef.current[idx] >= leak.interval) {
        lastDripTimeRef.current[idx] = now;
        keeperAcousticEngine.playDrip(leak.floorPos[0], leak.floorPos[2], camPos);
      }
    });

    const distMoved = Math.hypot(camPos.x - prevPlayerPos.current.x, camPos.z - prevPlayerPos.current.z);
    if (distMoved > 0.001 && distMoved < 1.0) {
      distanceSinceLastStep.current += distMoved;

      if (distanceSinceLastStep.current >= 1.15) {
        distanceSinceLastStep.current = 0;
        if (isPlayerInPuddle(camPos.x, camPos.z, leaks)) {
          keeperAcousticEngine.playWaterloggedFootstep();
        }
      }
    }
    prevPlayerPos.current.copy(camPos);
  });

  return (
    <group name="keeper-environmental-atmosphere">
      <CeilingDripParticles leaks={leaks} />
    </group>
  );
}


