"use client";

/**
 * St Kilda North Atlantic sea surface — a Borovsko-pattern water
 * surface adapted via the case-10 (Goli Otok) precedent: planar
 * reflection and refraction/depth captures owned by the Rendering
 * Framework (`water:stkilda:*`, case-15), analytic wave normals, Fresnel
 * reflection of the captured overcast sky/cliffs, a GGX glint from the
 * shared `stkilda-twilight-light` directional, a flashlight glint read
 * from the shared rig spot (`investigator-flashlight-spot`), shore foam
 * from the captured depth, and an underwater lens with distance
 * absorption and torch backscatter.
 *
 * Adaptations from components/case03/BorovskoReservoirWater.tsx:
 * - a 3200 m camera-following sea plane at SEA_LEVEL (0) instead of the
 *   reservoir level/pier geometry; snapped in 20 m steps each frame so
 *   the shader's world-space waves stay continuous; terrain (including
 *   the authored seabed) remains the depth/collision authority;
 * - no Borovsko pier/bridge occlusion constants and no runoff lens
 *   film: Case 15 does not publish playerWaterState (its flashlight
 *   rig runs with waterInteraction off, per the Ani precedent);
 * - underside sky radiance from a small generated equirect matching
 *   the St Kilda overcast dusk rig;
 * - sea swell/chop amplitudes in sampleSurfaceWaveOffset (and the
 *   mirrored vertex-wave sum) scaled up from the Ani river values.
 * Ripple uniforms/events retain Borovsko parity; no emitter is wired yet.
 */

import React, { useMemo, useRef, useEffect } from "react";
import { PLAYER_HEAD_LAYER } from "@/lib/firstPersonCamera/PlayerEyeAnchor";
import * as THREE from "three";
import { useThree, useFrame } from "@react-three/fiber";
import { getRenderingFramework } from "@/lib/rendering/RenderingFramework";
import { useRenderingFrameworkPasses } from "@/components/shared/useRenderingFrameworkPasses";
import { SEA_LEVEL } from "./stKildaLayout";

export const MAX_RIPPLES = 16;
const waterRippleEventsA = new Float32Array(MAX_RIPPLES * 4); // (x, z, time, strength)
const waterRippleEventsB = new Float32Array(MAX_RIPPLES * 4); // (speed, wavelength, lifetime, direction)
let nextRippleSlot = 0;

export interface WaterRippleOptions {
  strength?: number;
  speed?: number;
  wavelength?: number;
  lifetime?: number;
  direction?: number;
}

export function emitStKildaRipple(
  x: number,
  z: number,
  time: number,
  optionsOrStrength: number | WaterRippleOptions = 1.0,
) {
  const slot = nextRippleSlot;
  nextRippleSlot = (nextRippleSlot + 1) % MAX_RIPPLES;

  let strength = 1.0;
  let speed = 0.95;
  let wavelength = 0.45;
  let lifetime = 3.5;
  let direction = -1.0;

  if (typeof optionsOrStrength === "number") {
    strength = optionsOrStrength;
  } else if (optionsOrStrength) {
    if (optionsOrStrength.strength !== undefined) strength = optionsOrStrength.strength;
    if (optionsOrStrength.speed !== undefined) speed = optionsOrStrength.speed;
    if (optionsOrStrength.wavelength !== undefined) wavelength = optionsOrStrength.wavelength;
    if (optionsOrStrength.lifetime !== undefined) lifetime = optionsOrStrength.lifetime;
    if (optionsOrStrength.direction !== undefined) direction = optionsOrStrength.direction;
  }

  waterRippleEventsA[slot * 4] = x;
  waterRippleEventsA[slot * 4 + 1] = z;
  waterRippleEventsA[slot * 4 + 2] = time;
  waterRippleEventsA[slot * 4 + 3] = strength;

  waterRippleEventsB[slot * 4] = speed;
  waterRippleEventsB[slot * 4 + 1] = wavelength;
  waterRippleEventsB[slot * 4 + 2] = lifetime;
  waterRippleEventsB[slot * 4 + 3] = direction;
}

if (typeof window !== "undefined") {
  (window as unknown as { __emitStKildaRipple?: typeof emitStKildaRipple }).__emitStKildaRipple = emitStKildaRipple;
}

export function sampleSurfaceWaveOffset(x: number, z: number, time: number): number {
  // Stormy North Atlantic multi-scale swells + wind chop (non-orthogonal, steepened crests).
  const s1 = 0.5 + 0.5 * Math.sin((-0.88 * x - 0.47 * z) * 0.125 + time * 1.38);
  const swellA = (Math.pow(s1, 1.5) * 2.0 - 1.0) * 0.52;
  const s2 = 0.5 + 0.5 * Math.sin((-0.54 * x + 0.84 * z) * 0.235 + time * 1.92);
  const swellB = (Math.pow(s2, 1.4) * 2.0 - 1.0) * 0.30;
  const cross = Math.sin((0.39 * x - 0.92 * z) * 0.41 - time * 2.45) * 0.16;
  const chop = Math.cos((0.71 * x + 0.70 * z) * 0.86 + time * 3.35) * 0.07;
  return swellA + swellB + cross + chop;
}

const SIMPLEX_NOISE_GLSL = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x*34.0)+1.0)*x); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
  m = m*m;
  m = m*m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
`;

// Shared by the mesh and lens: one surface height, one water medium, and
// one air/water interface regardless of which side of the surface is visible.
const WATER_WAVES_GLSL = /* glsl */ `
float surfaceWave(vec2 p, float t) {
  float s1 = 0.5 + 0.5 * sin(dot(p, vec2(-0.88, -0.47)) * 0.125 + t * 1.38);
  float swellA = (pow(s1, 1.5) * 2.0 - 1.0) * 0.52;
  float s2 = 0.5 + 0.5 * sin(dot(p, vec2(-0.54, 0.84)) * 0.235 + t * 1.92);
  float swellB = (pow(s2, 1.4) * 2.0 - 1.0) * 0.30;
  float crossW = sin(dot(p, vec2(0.39, -0.92)) * 0.41 - t * 2.45) * 0.16;
  float chop = cos(dot(p, vec2(0.71, 0.70)) * 0.86 + t * 3.35) * 0.07;
  return swellA + swellB + crossW + chop;
}

vec3 surfaceNormal(vec2 p, float t) {
  float dx = surfaceWave(p + vec2(0.04, 0.0), t) - surfaceWave(p - vec2(0.04, 0.0), t);
  float dz = surfaceWave(p + vec2(0.0, 0.04), t) - surfaceWave(p - vec2(0.0, 0.04), t);
  return normalize(vec3(-dx / 0.08, 1.0, -dz / 0.08));
}
`;

const WATER_MEDIUM_GLSL = /* glsl */ `
uniform sampler2D uSkyMap;
uniform mat3 uSkyRotation;
uniform float uSkyIntensity;
uniform mat4 uInverseProjection;
uniform mat4 uCameraWorld;
uniform mat4 uViewMatrix;
uniform mat4 uProjection;

const vec3 WATER_EXTINCTION = vec3(0.10, 0.055, 0.065);
const vec3 WATER_SCATTER = vec3(0.0018, 0.0042, 0.0046);

vec3 capturedWorldPoint(vec2 uv, float depth) {
  vec4 point = uInverseProjection * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  return (uCameraWorld * vec4(point.xyz / max(point.w, 0.000001), 1.0)).xyz;
}

vec3 skyRadiance(vec3 ray) {
  vec3 direction = normalize(uSkyRotation * ray);
  vec2 uv = vec2(atan(direction.z, direction.x) * 0.159154943 + 0.5,
    asin(clamp(direction.y, -1.0, 1.0)) * 0.318309886 + 0.5);
  return texture2D(uSkyMap, uv).rgb * uSkyIntensity;
}

vec3 undersideRadiance(vec3 ray, vec3 normal, float surfaceY) {
  // Refract upward into the actual sky. A flipped screen UV cannot provide
  // an underwater reflection: it reproduces the flashlight-lit bed overhead.
  float cosI = clamp(dot(ray, normal), 0.0, 1.0);
  float sinT2 = 1.333 * 1.333 * (1.0 - cosI * cosI);
  vec3 internalRadiance = WATER_SCATTER * 0.6;
  if (sinT2 >= 1.0) return internalRadiance;
  float cosT = sqrt(max(0.0, 1.0 - sinT2));
  vec3 airRay = normalize(refract(ray, -normal, 1.333));
  vec3 transmitted = skyRadiance(airRay);

  // Preserve visible bridge/shore silhouettes only when the capture really
  // contains above-water geometry along the transmitted direction.
  vec4 projected = uProjection * vec4(mat3(uViewMatrix) * airRay, 0.0);
  vec2 uv = projected.xy / max(projected.w, 0.00001) * 0.5 + 0.5;
  vec2 sampleUv = clamp(uv, 0.001, 0.999);
  float depth = texture2D(tDepth, sampleUv).r;
  vec3 point = capturedWorldPoint(sampleUv, depth);
  float inside = step(0.001, projected.w) * step(0.001, uv.x) * step(uv.x, 0.999)
    * step(0.001, uv.y) * step(uv.y, 0.999);
  float validAir = inside * (1.0 - step(0.99999, depth)) * step(surfaceY + 0.04, point.y);
  float edge = smoothstep(0.0, 0.06, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));
  transmitted = mix(transmitted, texture2D(tRefraction, sampleUv).rgb, validAir * edge);

  float rs = (1.333 * cosI - cosT) / max(1.333 * cosI + cosT, 0.0001);
  float rp = (cosI - 1.333 * cosT) / max(cosI + 1.333 * cosT, 0.0001);
  float fresnel = clamp(0.5 * (rs * rs + rp * rp), 0.0, 1.0);
  return mix(transmitted, internalRadiance, fresnel);
}

vec3 underwaterGlint(vec3 ray, vec3 point, vec3 lightPosition, vec3 lightDirection,
  vec3 lightColor, float intensity, float range, vec2 cone) {
  vec3 lightDelta = lightPosition - point;
  float distanceToLight = max(length(lightDelta), 0.05);
  vec3 L = lightDelta / distanceToLight;
  float spot = smoothstep(cone.x, cone.y, dot(-L, lightDirection));
  float rangeFade = 1.0 - smoothstep(range * 0.75, range, distanceToLight);
  float belowSurface = 1.0 - smoothstep(point.y - 0.02, point.y + 0.04, lightPosition.y);
  vec3 N = -surfaceNormal(point.xz, uTime);
  vec2 capillary = vec2(
    sin(dot(point.xz, vec2(139.2, 85.7)) + uTime * 7.3) * 0.65 + sin(dot(point.xz, vec2(-326.3, 243.1)) - uTime * 11.8) * 0.35,
    cos(dot(point.xz, vec2(-126.3, 143.1)) - uTime * 6.8) * 0.65 + cos(dot(point.xz, vec2(239.2, 385.7)) + uTime * 13.3) * 0.35);
  N = normalize(N + vec3(capillary.x, 0.0, capillary.y) * 0.11);
  vec3 H = normalize(L - ray);
  float NdotH = max(0.0, dot(N, H));
  float fresnel = 0.0204 + 0.9796 * pow(1.0 - max(0.0, dot(-ray, H)), 5.0);
  float roughnessSquared = 0.0025;
  float denominator = NdotH * NdotH * (roughnessSquared - 1.0) + 1.0;
  float distribution = roughnessSquared / max(3.141593 * denominator * denominator, 0.00001);
  float NdotV = max(dot(N, -ray), 0.01);
  float NdotL = max(dot(N, L), 0.0);
  float visibilityV = 2.0 * NdotV / (NdotV + sqrt(roughnessSquared + (1.0 - roughnessSquared) * NdotV * NdotV));
  float visibilityL = 2.0 * NdotL / max(NdotL + sqrt(roughnessSquared + (1.0 - roughnessSquared) * NdotL * NdotL), 0.001);
  float specular = distribution * visibilityV * visibilityL * fresnel / (4.0 * NdotV);
  // A restrained scattering veil reveals the moving capillary facets even
  // away from the exact specular angle. It cannot reproduce scene imagery.
  float rippleSheen = 0.65 + 0.35 * capillary.x * capillary.y;
  float interfaceScatter = 0.00025 * rippleSheen * max(0.0, dot(N, L));
  vec3 radiance = lightColor * exp(-WATER_EXTINCTION * distanceToLight)
    * (specular + interfaceScatter) * intensity * spot * rangeFade * belowSurface
    / (1.0 + distanceToLight * distanceToLight);
  return radiance / (1.0 + radiance / 0.30);
}
`;

const WATER_VERTEX_SHADER = /* glsl */ `
uniform mat4 textureMatrix;
uniform float uTime;

varying vec4 vReflectUv;
varying vec3 vWorldPosition;
varying vec3 vViewPosition;

${WATER_WAVES_GLSL}

void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  worldPos.y += surfaceWave(worldPos.xz, uTime);
  vWorldPosition = worldPos.xyz;
  vReflectUv = textureMatrix * inverse(modelMatrix) * worldPos;

  vec4 mvPosition = viewMatrix * worldPos;
  vViewPosition = -mvPosition.xyz;

  gl_Position = projectionMatrix * mvPosition;
}
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D tReflection;
uniform sampler2D tRefraction;
uniform sampler2D tDepth;

uniform vec2 uResolution;
uniform float uNear;
uniform float uFar;
uniform float uTime;
uniform vec4 uRippleA[16];
uniform vec4 uRippleB[16];

uniform vec3 uFlashlightPos;
uniform vec3 uFlashlightDir;
uniform vec3 uFlashlightColor;
uniform float uFlashlightIntensity;
uniform float uFlashlightAngle;
uniform float uFlashlightPenumbra;
uniform float uFlashlightDistance;
uniform vec3 uCameraWorldPos;
uniform vec3 uTwilightDirection;
uniform vec3 uTwilightRadiance;

varying vec4 vReflectUv;
varying vec3 vWorldPosition;
varying vec3 vViewPosition;

${SIMPLEX_NOISE_GLSL}
${WATER_WAVES_GLSL}
${WATER_MEDIUM_GLSL}

float depthToLinearDistance(float depth, float near, float far) {
  float z_ndc = 2.0 * depth - 1.0;
  return (2.0 * near * far) / (far + near - z_ndc * (far - near));
}

vec3 computeWaterNormal(
  vec2 p,
  float time,
  float depth,
  out float outN1,
  out float outN2,
  out float outShoreLap,
  out float outCrestHighlight
) {
  float shallowCalm = smoothstep(0.0, 0.45, depth);
  float ampScale = mix(0.32, 1.0, shallowCalm);

  // Domain-warped North Atlantic storm swell + multi-octave FBM wind-chop normal
  vec2 warp = vec2(
    snoise(p * 0.028 + vec2(time * 0.065, -time * 0.038)),
    snoise(p * 0.028 + vec2(-time * 0.042, time * 0.055) + 17.3)
  ) * 4.6;
  vec2 wp = p + warp;

  vec2 d1 = vec2(-0.880, -0.475);
  float c1 = cos(dot(d1, wp) * 0.16 + time * 1.38);

  vec2 d2 = vec2(-0.540, 0.841);
  float c2 = cos(dot(d2, wp) * 0.34 + time * 1.95);

  vec2 d3 = vec2(0.390, -0.921);
  float c3 = cos(dot(d3, wp) * 0.64 - time * 2.55);

  float fbm0 = snoise(wp * 0.28 + vec2(time * 0.16, -time * 0.11)) * 0.55
             + snoise(wp * 0.72 - vec2(time * 0.28, time * 0.21)) * 0.30
             + snoise(p * 1.65 + vec2(time * 0.42, -time * 0.34)) * 0.18
             + snoise(p * 3.40 - vec2(time * 0.61, time * 0.48)) * 0.10;
  float eps = 0.08;
  vec2 wpX = wp + vec2(eps, 0.0);
  vec2 wpZ = wp + vec2(0.0, eps);
  float fbmX = snoise(wpX * 0.28 + vec2(time * 0.16, -time * 0.11)) * 0.55
             + snoise(wpX * 0.72 - vec2(time * 0.28, time * 0.21)) * 0.30
             + snoise((p + vec2(eps, 0.0)) * 1.65 + vec2(time * 0.42, -time * 0.34)) * 0.18
             + snoise((p + vec2(eps, 0.0)) * 3.40 - vec2(time * 0.61, time * 0.48)) * 0.10;
  float fbmZ = snoise(wpZ * 0.28 + vec2(time * 0.16, -time * 0.11)) * 0.55
             + snoise(wpZ * 0.72 - vec2(time * 0.28, time * 0.21)) * 0.30
             + snoise((p + vec2(0.0, eps)) * 1.65 + vec2(time * 0.42, -time * 0.34)) * 0.18
             + snoise((p + vec2(0.0, eps)) * 3.40 - vec2(time * 0.61, time * 0.48)) * 0.10;

  outN1 = fbm0;
  outN2 = snoise(p * 2.20 - vec2(time * 0.54, time * 0.42));
  vec2 microNoise = vec2((fbmX - fbm0) / eps, (fbmZ - fbm0) / eps) * 0.17 * ampScale;

  float shoalPhase = clamp(depth, 0.0, 2.2) * 5.8 + p.x * 0.28 - p.y * 0.24 + outN1 * 1.45;
  float lapWaveA = sin(shoalPhase + time * 2.75);
  float lapWaveB = cos(shoalPhase * 1.32 - time * 3.35 + outN2 * 1.1);
  outShoreLap = (lapWaveA * 0.6 + lapWaveB * 0.4) * smoothstep(1.6, 0.02, depth);

  vec2 rippleGradient = vec2(0.0);
  float crestAccum = 0.0;
  for (int i = 0; i < 16; i++) {
    vec4 ripA = uRippleA[i];
    vec4 ripB = uRippleB[i];
    float age = time - ripA.z;
    float maxLife = ripB.z;
    if (age <= 0.002 || age >= maxLife || ripA.w <= 0.001) continue;

    vec2 delta = p - ripA.xy;
    float dist = length(delta);
    float speed = ripB.x;
    float wavelength = max(0.06, ripB.y);
    float waveRadius = speed * age;

    float envWidth = wavelength * (1.20 + age * 0.28);
    float deltaRadius = dist - waveRadius;
    if (abs(deltaRadius) > envWidth * 2.35) continue;

    float env = exp(-0.5 * (deltaRadius * deltaRadius) / (envWidth * envWidth));
    float spreading = 1.0 / sqrt(1.0 + 1.8 * dist);
    float normalizedAge = age / maxLife;
    float viscous = exp(-2.3 * normalizedAge) * (1.0 - normalizedAge);

    float k = 6.2831853 / wavelength;
    float phase = k * (waveRadius - dist);
    float waveProfile = sin(phase);
    float waveSlope = cos(phase);

    float dirVal = ripB.w;
    float angMod = 1.0;
    if (dirVal >= 0.0) {
      float angle = atan(delta.y, delta.x);
      float relAngle = angle - dirVal;
      angMod = 0.82 + 0.38 * cos(relAngle);
    } else {
      float angle = atan(delta.y, delta.x);
      float seed = -dirVal;
      angMod = 1.0 + 0.08 * sin(3.0 * angle + seed * 6.2831);
    }

    vec2 ur = delta / max(0.0001, dist);
    float slopeMag = ripA.w * spreading * viscous * env * (-k * waveSlope) * angMod;
    rippleGradient += ur * (slopeMag * 0.034);

    float crest = max(0.0, waveProfile) * env * spreading * viscous * ripA.w;
    crestAccum += crest * max(0.0, -waveSlope);
  }
  outCrestHighlight = crestAccum;

  float gradX = (d1.x * 0.052 * c1 + d2.x * 0.058 * c2 + d3.x * 0.048 * c3) * ampScale +
                microNoise.x + rippleGradient.x;

  float gradZ = (d1.y * 0.052 * c1 + d2.y * 0.058 * c2 + d3.y * 0.048 * c3) * ampScale +
                microNoise.y + rippleGradient.y;

  return normalize(vec3(-gradX, 1.0, -gradZ));
}

void main() {
  vec2 screenUV = clamp(gl_FragCoord.xy / uResolution, 0.001, 0.999);

  float rawDepth = texture2D(tDepth, screenUV).r;
  float sceneDist = depthToLinearDistance(rawDepth, uNear, uFar);
  float waterDist = length(vViewPosition);
  vec3 bedPoint = capturedWorldPoint(screenUV, rawDepth);
  float opticalDepth = max(0.0, sceneDist - vViewPosition.z) * waterDist / max(vViewPosition.z, 0.001);
  // Normals and all lighting vectors below are in world space.
  vec3 viewDir = normalize(uCameraWorldPos - vWorldPosition);
  float verticalDepth = rawDepth > 0.99999 ? 40.0 : max(0.0, vWorldPosition.y - bedPoint.y);

  float n1 = 0.0;
  float n2 = 0.0;
  float shoreLap = 0.0;
  float crestHighlight = 0.0;
  vec3 normal = computeWaterNormal(vWorldPosition.xz, uTime, verticalDepth, n1, n2, shoreLap, crestHighlight);

  if (!gl_FrontFacing) {
    vec3 transmission = exp(-WATER_EXTINCTION * waterDist);
    vec3 interfaceLight = undersideRadiance(-viewDir, surfaceNormal(vWorldPosition.xz, uTime), vWorldPosition.y);
    interfaceLight += underwaterGlint(-viewDir, vWorldPosition, uFlashlightPos, uFlashlightDir,
      uFlashlightColor, uFlashlightIntensity, uFlashlightDistance,
      vec2(cos(uFlashlightAngle), cos(uFlashlightAngle * (1.0 - uFlashlightPenumbra))));
    vec3 finalUnderside = interfaceLight * transmission + WATER_SCATTER * (1.0 - transmission);
    gl_FragColor = vec4(finalUnderside, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  float refrDepthScale = smoothstep(0.0, 0.22, verticalDepth);
  vec2 refrOffset = (mat3(uViewMatrix) * normal).xy * 0.015 * refrDepthScale;
  vec2 candidateUV = clamp(screenUV + refrOffset, 0.001, 0.999);

  float refrRawDepth = texture2D(tDepth, candidateUV).r;
  float refrSceneDist = depthToLinearDistance(refrRawDepth, uNear, uFar);
  float validSubmerged = clamp((refrSceneDist - vViewPosition.z) * 8.0, 0.0, 1.0);
  vec2 refrUV = mix(screenUV, candidateUV, validSubmerged);

  vec3 refractedBg = texture2D(tRefraction, refrUV).rgb;

  vec3 transmission = exp(-WATER_EXTINCTION * opticalDepth);
  vec3 transmittedBg = refractedBg * transmission;

  vec3 subsurfaceColor = transmittedBg + WATER_SCATTER * (1.0 - transmission);

  float littoralShallows = 1.0 - smoothstep(0.05, 0.85, verticalDepth);
  float littoralSiltNoise = 0.5 + 0.5 * snoise(vWorldPosition.xz * 0.42 + vec2(uTime * 0.035, -uTime * 0.026));
  vec3 littoralSiltTint = mix(vec3(0.32, 0.36, 0.24), vec3(0.48, 0.45, 0.31), littoralSiltNoise);
  subsurfaceColor = mix(subsurfaceColor, subsurfaceColor * littoralSiltTint, littoralShallows * 0.20);

  float contactAO = mix(0.76, 1.0, smoothstep(0.02, 0.35, verticalDepth));
  subsurfaceColor *= contactAO;

  float reflectionValid = step(0.0, vReflectUv.w);
  vec2 reflectUv = vReflectUv.xy / max(0.0001, vReflectUv.w);
  float reflDistortScale = smoothstep(0.16, 0.70, verticalDepth);
  reflectUv += (mat3(uViewMatrix) * normal).xy * 0.024 * reflDistortScale;
  reflectUv = clamp(reflectUv, 0.001, 0.999);
  vec3 reflectionColor = texture2D(tReflection, reflectUv).rgb * reflectionValid;

  vec3 naturalReflection = reflectionColor * vec3(0.40, 0.46, 0.50) * reflectionValid;

  float NdotV = max(0.0, dot(normal, viewDir));
  float shoreReflectionGuard = smoothstep(0.015, 0.24, verticalDepth);
  float fresnel = (0.02 + 0.98 * pow(1.0 - NdotV, 5.0)) * shoreReflectionGuard;
  fresnel *= 0.85 + 0.15 * (0.5 + 0.5 * n2);

  vec3 finalColor = mix(subsurfaceColor, naturalReflection, fresnel);

  // Broad overcast storm sheen across steep wave faces; avoid a tight moonlit stripe.
  vec3 sunHalf = normalize(viewDir + uTwilightDirection);
  float sunNL = max(dot(normal, uTwilightDirection), 0.0);
  float sunNV = max(dot(normal, viewDir), 0.001);
  float sunNH = max(dot(normal, sunHalf), 0.0);
  float sunVH = max(dot(viewDir, sunHalf), 0.0);
  float sunAlpha = 0.18;
  float sunA2 = sunAlpha * sunAlpha;
  float sunDenom = sunNH * sunNH * (sunA2 - 1.0) + 1.0;
  float sunD = sunA2 / max(3.141593 * sunDenom * sunDenom, 0.000001);
  float sunGv = 2.0 * sunNV / (sunNV + sqrt(sunA2 + (1.0 - sunA2) * sunNV * sunNV));
  float sunGl = 2.0 * sunNL / max(sunNL + sqrt(sunA2 + (1.0 - sunA2) * sunNL * sunNL), 0.001);
  float sunF = 0.0204 + 0.9796 * pow(1.0 - sunVH, 5.0);
  vec3 sunGlint = uTwilightRadiance * sunD * sunGv * sunGl * sunF / (4.0 * sunNV);
  finalColor += (sunGlint * (0.65 + 0.35 * n2)) / (1.0 + sunGlint / 0.011);

  finalColor += vec3(0.14, 0.18, 0.19) * clamp(crestHighlight * 0.045, 0.0, 0.11);

  float organicBubbleMask = smoothstep(0.06, 0.72, n1 * 0.52 + n2 * 0.48);
  float swashPhase = vWorldPosition.x * 0.20 - vWorldPosition.z * 0.095 + uTime * 0.55 +
                     snoise(vWorldPosition.xz * 0.12) * 1.45;
  float swashFront = 0.5 + 0.5 * sin(swashPhase);
  float movingFoamDepth = 0.05 + 0.18 * (0.5 + 0.5 * shoreLap);
  float foamBand = exp(-pow((verticalDepth - movingFoamDepth) / (0.11 + 0.08 * littoralShallows), 2.0));
  float swashBreak = smoothstep(0.42, 0.88, swashFront) *
    smoothstep(0.02, 0.85, littoralShallows) *
    (0.45 + 0.55 * snoise(vWorldPosition.xz * 0.72 + vec2(uTime * 0.34, -uTime * 0.24)));
  float slopeSteepness = length(normal.xz);
  float offshoreWhitecap = smoothstep(0.32, 0.58, slopeSteepness) *
    smoothstep(0.28, 0.72, n1 * 0.65 + n2 * 0.35) *
    smoothstep(0.4, 2.5, verticalDepth);
  // Break the long straight crest lines of the cosine swell gradients with
  // fine animated noise so foam reads as churn, not geometry shards.
  float crestBreak = smoothstep(0.05, 0.62,
    0.5 + 0.5 * snoise(vWorldPosition.xz * 0.85 + vec2(uTime * 0.55, -uTime * 0.42))
    + 0.35 * snoise(vWorldPosition.xz * 2.6 - vec2(uTime * 0.8, uTime * 0.5)));
  offshoreWhitecap *= crestBreak;
  float foamIntensity = clamp(foamBand * organicBubbleMask * (0.42 + swashBreak * 0.62) + offshoreWhitecap * 0.22, 0.0, 1.0);
  vec3 foamColor = mix(vec3(0.30, 0.36, 0.40), vec3(0.42, 0.48, 0.52), organicBubbleMask);
  finalColor = mix(finalColor, foamColor * 0.17, foamIntensity * 0.5);

  // Blend the bed into the water body over a small optical distance. The
  // old 1.8 cm transition exposed a razor-thin ring whenever the depth buffer
  // crossed the riverbed at grazing angles.
  float edgeFeather = smoothstep(0.0, 0.12, verticalDepth);
  finalColor = mix(refractedBg, finalColor, edgeFeather);

  if (uFlashlightIntensity > 0.001) {
    vec3 toLight = uFlashlightPos - vWorldPosition;
    float distToLight = length(toLight);

    if (distToLight < uFlashlightDistance && distToLight > 0.01) {
      vec3 L = toLight / distToLight;
      vec3 L_dir = -L;

      float cosAngle = dot(L_dir, uFlashlightDir);
      float cosOuter = cos(uFlashlightAngle);
      float cosInner = cos(uFlashlightAngle * (1.0 - uFlashlightPenumbra * 0.68));
      float spotCone = smoothstep(cosOuter, cosInner, cosAngle);
      spotCone *= spotCone * (0.88 + 0.12 * n1);

      if (spotCone > 0.0005) {
        float distNorm = distToLight / uFlashlightDistance;
        float rangeWindow = clamp(1.0 - distNorm * distNorm, 0.0, 1.0);
        rangeWindow *= rangeWindow;
        float distAtten = rangeWindow / (1.0 + distToLight * distToLight);

        float beamStrength = spotCone * distAtten * uFlashlightIntensity;

        if (beamStrength > 0.0001) {
          vec3 V = normalize(uCameraWorldPos - vWorldPosition);
          vec3 waveFacetNormal = normalize(vec3(normal.x * 2.35, normal.y, normal.z * 2.35));
          vec3 H = normalize(L + V);
          float NdotH = max(0.0, dot(waveFacetNormal, H));
          float NdotL = max(0.0, dot(waveFacetNormal, L));
          float VdotH = max(0.0, dot(V, H));

          float flashFresnel = 0.028 + 0.972 * pow(clamp(1.0 - VdotH, 0.0, 1.0), 5.0);
          float specGlint = pow(NdotH, 64.0) * 0.5;
          float specWaveSheen = pow(NdotH, 28.0) * 0.10;
          float waveCrestMod = 0.72 + 0.56 * clamp(n1 * 0.6 + n2 * 0.4 + 0.5, 0.0, 1.0);
          float fineBreak = 0.55 + 0.45 * (0.5 + 0.5 * snoise(vWorldPosition.xz * 2.3 + vec2(uTime * 0.9, -uTime * 0.6)));
          float specularWave = min((specGlint + specWaveSheen) * (0.25 + 0.75 * NdotL) * flashFresnel * waveCrestMod * fineBreak, 0.85);
          vec3 foamFlashlight = uFlashlightColor * max(0.0, dot(vec3(0.0, 1.0, 0.0), L)) * foamIntensity * 0.028;

          vec3 flashlightTotal = (
            uFlashlightColor * specularWave * 0.85 +
            foamFlashlight
          ) * beamStrength;

          finalColor += flashlightTotal * edgeFeather;
        }
      }
    }
  }

  // St Kilda renders no fog or sea-mist layer: the water stays clear to the
  // horizon and the distant islands keep their silhouette.
  gl_FragColor = vec4(finalColor, 1.0);

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const UNDERWATER_LENS_VERTEX_SHADER = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Borovsko underwater lens minus the runoff film (Case 04 publishes no
// playerWaterState runoff): submerged rays only.
const UNDERWATER_LENS_FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D tRefraction;
uniform sampler2D tDepth;
uniform float uNear;
uniform float uFar;
uniform float uTime;
uniform float uSurfaceHeight;
uniform vec2 uResolution;
uniform vec3 uLightPosition;
uniform vec3 uLightDirection;
uniform vec3 uLightColor;
uniform float uLightIntensity;
uniform float uLightRange;
uniform vec2 uLightCone;
varying vec2 vUv;

${WATER_WAVES_GLSL}
${WATER_MEDIUM_GLSL}

float depthToLinearDistance(float depth, float near, float far) {
  float z_ndc = 2.0 * depth - 1.0;
  return (2.0 * near * far) / (far + near - z_ndc * (far - near));
}

void main() {
  vec2 screenUV = clamp(gl_FragCoord.xy / uResolution, 0.001, 0.999);

  // Water in front of a sealed flat lens does not wobble the whole image.
  // Refraction belongs at the actual surface and in the draining lens film.
  vec2 uwUV = screenUV;

  float rawDepth = texture2D(tDepth, uwUV).r;
  vec4 viewH = uInverseProjection * vec4(uwUV * 2.0 - 1.0, rawDepth * 2.0 - 1.0, 1.0);
  vec3 viewPoint = viewH.xyz / max(viewH.w, 0.00001);
  float sceneDist = min(length(viewPoint), 80.0);
  vec3 worldRay = normalize(mat3(uCameraWorld) * viewPoint);
  vec3 eye = uCameraWorld[3].xyz;
  // The water surface already renders the air-to-water interface. Only
  // replace rays whose near-plane sample is actually inside the water.
  // Projecting a fictitious plane 35cm from the eye painted a horizontal
  // green band while still in air, then snapped it full-screen on immersion.
  float nearDistance = uNear / max(-normalize(viewPoint).z, 0.0001);
  vec3 lensPoint = eye + worldRay * nearDistance;
  float meanSurface = ${SEA_LEVEL.toFixed(2)};
  float signedHeight = lensPoint.y - (meanSurface + surfaceWave(lensPoint.xz, uTime));
  float edgeWidth = max(fwidth(signedHeight) * 1.5, 0.0015);
  float submergedPixelMask = 1.0 - smoothstep(-edgeWidth, edgeWidth, signedHeight);
  if (submergedPixelMask <= 0.001) discard;
  float waterPath = sceneDist;
  float entryDistance = 0.0;
  float exitDistance = 10000.0;
  bool eyeInWater = eye.y < meanSurface + surfaceWave(eye.xz, uTime);
  if (abs(worldRay.y) > 0.001) {
    float crossing = max(0.0, (uSurfaceHeight - eye.y) / worldRay.y);
    // Solve against the animated surface, rather than a different flat plane
    // at the lens. This keeps the two sides attached during entry and exit.
    for (int i = 0; i < 3; i++) {
      vec3 point = eye + worldRay * crossing;
      crossing = max(0.0, (meanSurface + surfaceWave(point.xz, uTime) - eye.y) / worldRay.y);
    }
    if (eyeInWater && worldRay.y > 0.0) {
      exitDistance = crossing;
      waterPath = min(waterPath, exitDistance);
    } else if (!eyeInWater && worldRay.y < 0.0) {
      entryDistance = crossing;
      waterPath = max(0.0, sceneDist - entryDistance);
    }
  }

  vec3 clearUnderwaterScene = texture2D(tRefraction, uwUV).rgb;
  if (exitDistance < sceneDist) {
    vec3 surfacePoint = eye + worldRay * exitDistance;
    clearUnderwaterScene = undersideRadiance(worldRay, surfaceNormal(surfacePoint.xz, uTime), surfacePoint.y);
    clearUnderwaterScene += underwaterGlint(worldRay, surfacePoint, uLightPosition, uLightDirection,
      uLightColor, uLightIntensity, uLightRange, uLightCone);
  }

  // Distance-dependent freshwater absorption: warm wavelengths disappear
  // first. Nearby surfaces keep their authored colors and the torch's light.
  vec3 extinction = WATER_EXTINCTION;
  vec3 transmittance = exp(-extinction * waterPath);
  vec3 ambientWater = WATER_SCATTER;
  vec3 beamScatter = vec3(0.0);
  // Integrate only the water between the lens and the opaque surface. The
  // actual flashlight origin/direction replaces the old painted screen cone.
  // Concentrate samples around the near-field beam. Uniform steps across a
  // 65m empty-water ray started 5m away and missed nearly all torch scatter.
  float marchDistance = min(waterPath, min(uLightRange, 24.0));
  for (int i = 0; i < 10; i++) {
    float intervalStart = float(i) / 10.0;
    float intervalEnd = (float(i) + 1.0) / 10.0;
    float startDistance = intervalStart * intervalStart * marchDistance;
    float endDistance = intervalEnd * intervalEnd * marchDistance;
    float stepLength = endDistance - startDistance;
    float rayDistance = (startDistance + endDistance) * 0.5;
    vec3 p = eye + worldRay * (entryDistance + rayDistance);
    vec3 lightToPoint = p - uLightPosition;
    float lightDistance = max(length(lightToPoint), 0.05);
    vec3 lightRay = lightToPoint / lightDistance;
    float cone = smoothstep(uLightCone.x, uLightCone.y, dot(lightRay, uLightDirection));
    float rangeFade = 1.0 - smoothstep(uLightRange * 0.7, uLightRange, lightDistance);
    // Forward-peaked particulate phase, evaluated toward the observer.
    float mu = dot(lightRay, -worldRay);
    float phase = 0.75 / (12.56637 * pow(max(1.25 - mu, 0.05), 1.5));
    vec3 attenuation = exp(-extinction * (rayDistance + lightDistance));
    beamScatter += uLightColor * attenuation * vec3(0.0008, 0.0012, 0.001)
      * (uLightIntensity * cone * rangeFade * phase * stepLength / (1.0 + lightDistance * lightDistance));
  }
  vec3 uwColor = clearUnderwaterScene * transmittance + ambientWater * (1.0 - transmittance) + beamScatter;

  gl_FragColor = vec4(uwColor, submergedPixelMask);
  // Remain linear HDR: the shared compositor owns display conversion.
}
`;

// Equirect twin of the Phase 10.7 twilight dome, sampled only for
// underwater underside radiance (scene.background is a plain Color in
// Case 04, so there is no background texture to sample as Borovsko does).
// v: 1 zenith #26303f, 0.5 horizon #6a6255, 0 dark ground. The west glow
// sits on the u seam (atan2(z,x) = pi looking west), so it is painted at
// both canvas edges.
function twilightSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#05080b");
  grad.addColorStop(0.42, "#10161c");
  grad.addColorStop(0.5, "#1b1e1a");
  grad.addColorStop(0.58, "#141613");
  grad.addColorStop(1, "#0a0b0b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);
  for (const gx of [0, 512]) {
    const g = ctx.createRadialGradient(gx, 122, 0, gx, 122, 110);
    g.addColorStop(0, "rgba(90,85,70,0.28)");
    g.addColorStop(1, "rgba(150,130,100,0)");
    ctx.fillStyle = g;
    ctx.fillRect(gx - 110, 12, 220, 220);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function StKildaSeaWater() {
  const { gl, scene, camera, size } = useThree();
  const captureDpr = useThree(state => Math.min(state.viewport.dpr, 1.5));

  const meshRef = useRef<THREE.Mesh>(null);
  const textureMatrix = useRef(new THREE.Matrix4());
  const reflectionCamera = useRef<THREE.PerspectiveCamera>(new THREE.PerspectiveCamera());
  const drawingBufferSize = useRef(new THREE.Vector2());
  const skyRotationMatrix = useMemo(() => new THREE.Matrix4(), []);
  const skyRotation = useMemo(() => new THREE.Matrix3(), []);
  const underwaterLensRef = useRef<THREE.Mesh>(null);

  const hasPopulatedTargetsRef = useRef(false);

  const waterBounds = useMemo(() => new THREE.Box3(), []);
  const viewProjection = useMemo(() => new THREE.Matrix4(), []);
  const waterFrustum = useMemo(() => new THREE.Frustum(), []);

  const reflWidth = Math.max(384, Math.min(1024, Math.floor(size.width * 0.8)));
  const reflHeight = Math.max(216, Math.min(576, Math.floor(size.height * 0.8)));

  // Keep one colour/depth allocation through entry and exit. Resizing the
  // sampled depth attachment during immersion invalidates the world capture.
  // Normalized screen UVs support the same capture on both sides of the water.
  const refrWidth = Math.max(384, Math.min(1600, Math.floor(size.width * captureDpr)));
  const refrHeight = Math.max(216, Math.min(1200, Math.floor(size.height * captureDpr)));

  // Framework-owned reflection allocation: identical options, but acquire,
  // reuse, resize replacement and disposal have one owner. Reference counting
  // means a duplicate acquisition in the same frame reuses this allocation.
  const reflectionRenderTarget = useMemo(() => {
    return getRenderingFramework().acquireTarget(
      "water:stkilda:reflection",
      { width: reflWidth, height: reflHeight, bytesPerChannel: 2, depth: false },
      () =>
        new THREE.WebGLRenderTarget(reflWidth, reflHeight, {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          format: THREE.RGBAFormat,
          type: THREE.HalfFloatType,
          stencilBuffer: false,
          generateMipmaps: false,
        }),
      { caseId: "case-10", kind: "reflection", replaceOnResize: true },
    ).target;
  }, [reflWidth, reflHeight]);
  useEffect(
    () => () => {
      const framework = getRenderingFramework();
      // On a resize the new allocation already replaced the registry entry; the
      // old target was disposed there. Only release the entry we still own.
      // Duplicate acquisition is possible (StrictMode, a repeated memo run).
      // Release every reference this owner holds, then dispose the last one.
      for (let attempt = 0; attempt < 4; attempt += 1) {
        if (framework.getTarget("water:stkilda:reflection") !== reflectionRenderTarget) break;
        framework.releaseTarget("water:stkilda:reflection", { dispose: true });
      }
    },
    [reflectionRenderTarget],
  );

  const refractionRenderTarget = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(refrWidth, refrHeight, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      stencilBuffer: false,
    });
    rt.depthTexture = new THREE.DepthTexture(refrWidth, refrHeight);
    rt.depthTexture.format = THREE.DepthFormat;
    rt.depthTexture.type = THREE.UnsignedIntType;
    return rt;
  }, [refrWidth, refrHeight]);

  useEffect(() => () => refractionRenderTarget.dispose(), [refractionRenderTarget]);

  useEffect(() => {
    const framework = getRenderingFramework();
    framework.registerTarget("water:stkilda:refraction", refractionRenderTarget, {
      caseId: "case-10",
      kind: "refraction",
      spec: {
        width: refractionRenderTarget.width,
        height: refractionRenderTarget.height,
        bytesPerChannel: 2,
        depth: true,
      },
    });
    return () => {
      framework.releaseTarget("water:stkilda:refraction", { dispose: false });
    };
  }, [refractionRenderTarget]);

  useRenderingFrameworkPasses(
    "water:stkilda",
    [
      {
        id: "captures",
        stage: "environment",
        execution: "framework",
        maySkip: true,
        purpose: "reflection and refraction world captures, in that order",
      },
      {
        id: "reflection",
        stage: "reflection",
        dependsOn: ["captures"],
        maySkip: true,
        purpose: "mirror world capture (nested in captures)",
      },
      {
        id: "refraction",
        stage: "refraction",
        dependsOn: ["captures"],
        maySkip: true,
        purpose: "world image below the surface (nested in captures)",
      },
      {
        id: "surface",
        stage: "scene",
        dependsOn: ["refraction"],
        maySkip: true,
        purpose: "water surface shading",
      },
      {
        id: "underwater-lens",
        stage: "overlay",
        dependsOn: ["surface"],
        maySkip: true,
        purpose: "underwater lens",
      },
    ],
    "case-10",
  );

  const skyTexture = useMemo(() => twilightSkyTexture(), []);
  useEffect(() => () => skyTexture.dispose(), [skyTexture]);

  // Camera-following sea plane in local plane space (Borovsko pattern):
  // the mesh rotX(-90) lays it flat at SEA_LEVEL and useFrame snaps it to
  // the camera in 20 m steps, so the generic reflector maths applies and
  // the shader's world-space wave field stays continuous.
  const { geometry, groupPosition, groupYaw } = useMemo(() => {
    const surface = new THREE.PlaneGeometry(3200, 3200, 224, 224);
    surface.computeBoundingSphere();
    surface.computeBoundingBox();
    return {
      geometry: surface,
      groupPosition: [0, SEA_LEVEL, 0] as [number, number, number],
      groupYaw: 0,
    };
  }, []);

  const material = useMemo(() => {
    const dpr = gl.getPixelRatio();
    return new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX_SHADER,
      fragmentShader: WATER_FRAGMENT_SHADER,
      uniforms: {
        tReflection: { value: reflectionRenderTarget.texture },
        tRefraction: { value: refractionRenderTarget.texture },
        tDepth: { value: refractionRenderTarget.depthTexture },
        textureMatrix: { value: textureMatrix.current },
        uResolution: { value: new THREE.Vector2(size.width * dpr, size.height * dpr) },
        uNear: { value: camera.near },
        uFar: { value: camera.far },
        uTime: { value: 0 },
        uSkyMap: { value: skyTexture },
        uSkyRotation: { value: skyRotation },
        uSkyIntensity: { value: 1 },
        uInverseProjection: { value: new THREE.Matrix4() },
        uCameraWorld: { value: new THREE.Matrix4() },
        uViewMatrix: { value: new THREE.Matrix4() },
        uProjection: { value: new THREE.Matrix4() },
        uRippleA: { value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -999, 0)) },
        uRippleB: { value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0.95, 0.45, 3.5, -1)) },
        uFlashlightPos: { value: new THREE.Vector3() },
        uFlashlightDir: { value: new THREE.Vector3(0, 0, -1) },
        uFlashlightColor: { value: new THREE.Color("#ffd48a") },
        uFlashlightIntensity: { value: 0 },
        uFlashlightAngle: { value: Math.PI / 6 },
        uFlashlightPenumbra: { value: 0.7 },
        uFlashlightDistance: { value: 85 },
        uCameraWorldPos: { value: new THREE.Vector3() },
        // stkilda-twilight-light offset (-190, 90, -130) from its target;
        // refreshed per frame from the named light.
        uTwilightDirection: { value: new THREE.Vector3(-190, 90, -130).normalize() },
        uTwilightRadiance: { value: new THREE.Color(0, 0, 0) },
      },
      transparent: true,
      depthWrite: true,
      depthTest: true,
      side: THREE.DoubleSide,
    });
  }, [gl, skyTexture, skyRotation, reflectionRenderTarget, refractionRenderTarget, camera.near, camera.far, size.width, size.height]);

  const underwaterLensMaterial = useMemo(() => {
    const dpr = gl.getPixelRatio();
    return new THREE.ShaderMaterial({
      vertexShader: UNDERWATER_LENS_VERTEX_SHADER,
      fragmentShader: UNDERWATER_LENS_FRAGMENT_SHADER,
      uniforms: {
        tRefraction: { value: refractionRenderTarget.texture },
        tDepth: { value: refractionRenderTarget.depthTexture },
        uNear: { value: camera.near },
        uFar: { value: camera.far },
        uTime: { value: 0 },
        uSkyMap: { value: skyTexture },
        uSkyRotation: { value: skyRotation },
        uSkyIntensity: { value: 1 },
        uSurfaceHeight: { value: SEA_LEVEL },
        uInverseProjection: { value: new THREE.Matrix4() },
        uCameraWorld: { value: new THREE.Matrix4() },
        uViewMatrix: { value: new THREE.Matrix4() },
        uProjection: { value: new THREE.Matrix4() },
        uLightPosition: { value: new THREE.Vector3() },
        uLightDirection: { value: new THREE.Vector3(0, 0, -1) },
        uLightColor: { value: new THREE.Color("#ffe8cd") },
        uLightIntensity: { value: 0 },
        uLightRange: { value: 14 },
        uLightCone: { value: new THREE.Vector2(0.97, 1.0) },
        uResolution: { value: new THREE.Vector2(size.width * dpr, size.height * dpr) },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
  }, [gl, skyTexture, skyRotation, refractionRenderTarget, camera.near, camera.far, size.width, size.height]);

  const underwaterLensGeometry = useMemo(() => new THREE.PlaneGeometry(4, 4), []);

  useEffect(() => {
    const lens = underwaterLensRef.current;
    if (!lens) return;
    camera.add(lens);
    return () => {
      camera.remove(lens);
    };
  }, [camera]);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => () => underwaterLensMaterial.dispose(), [underwaterLensMaterial]);
  useEffect(() => () => underwaterLensGeometry.dispose(), [underwaterLensGeometry]);

  const mathHelper = useMemo(() => {
    return {
      reflectorWorldPosition: new THREE.Vector3(),
      cameraWorldPosition: new THREE.Vector3(),
      rotationMatrix: new THREE.Matrix4(),
      normal: new THREE.Vector3(0, 1, 0),
      view: new THREE.Vector3(),
      lookAtPosition: new THREE.Vector3(),
      target: new THREE.Vector3(),
      reflectorPlane: new THREE.Plane(),
      clipPlane: new THREE.Vector4(),
      q: new THREE.Vector4(),
      scratchLightPos: new THREE.Vector3(),
      scratchTargetPos: new THREE.Vector3(),
      scratchLightDir: new THREE.Vector3(),
      scratchCamPos: new THREE.Vector3(),
    };
  }, []);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const time = clock.getElapsedTime();
    const twilight = scene.getObjectByName("stkilda-twilight-light") as THREE.DirectionalLight | undefined;
    if (twilight) {
      material.uniforms.uTwilightDirection.value.subVectors(twilight.position, twilight.target.position).normalize();
      material.uniforms.uTwilightRadiance.value.copy(twilight.color).multiplyScalar(twilight.intensity * 0.24);
    }
    camera.updateMatrixWorld();
    // The sea follows the investigator (Borovsko-pattern camera-following
    // plane): snap in 20 m steps so the shader's world-space wave field
    // does not swim with the mesh.
    mesh.position.set(
      Math.round(camera.position.x / 20) * 20,
      0,
      Math.round(camera.position.z / 20) * 20,
    );
    mesh.updateWorldMatrix(true, false);

    const localWaterY =
      SEA_LEVEL + sampleSurfaceWaveOffset(camera.position.x, camera.position.z, time);
    const surfaceDist = localWaterY - camera.position.y;

    const {
      scratchLightPos,
      scratchTargetPos,
      scratchLightDir,
      scratchCamPos,
    } = mathHelper;
    const fovRad =
      camera instanceof THREE.PerspectiveCamera
        ? THREE.MathUtils.degToRad(camera.fov)
        : THREE.MathUtils.degToRad(50);
    const aspect = camera instanceof THREE.PerspectiveCamera ? camera.aspect : size.width / Math.max(size.height, 1);
    // Enclose every near-plane corner, including rolled/steeply pitched views.
    const nearRadius = camera.near * Math.sqrt(1 + Math.tan(fovRad * 0.5) ** 2 * (1 + aspect * aspect));

    const cameraIsUnderwater = surfaceDist >= 0.0;

    mesh.visible = true;

    const spotLight = scene.getObjectByName("investigator-flashlight-spot") as THREE.SpotLight | undefined;

    const lensNeedsRender = surfaceDist >= -nearRadius;

    const needsRefractionPass = !cameraIsUnderwater || lensNeedsRender;

    const lensWasVisible = underwaterLensRef.current?.visible ?? false;

    if (!mesh.geometry.boundingBox) {
      mesh.geometry.computeBoundingBox();
    }
    waterBounds
      .copy(mesh.geometry.boundingBox!)
      .applyMatrix4(mesh.matrixWorld)
      .expandByScalar(0.05);

    viewProjection.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    waterFrustum.setFromProjectionMatrix(viewProjection);

    const waterInFrustum = waterFrustum.intersectsBox(waterBounds);

    const waterPassesRequired =
      needsRefractionPass &&
      (waterInFrustum || lensNeedsRender || lensWasVisible || !hasPopulatedTargetsRef.current);

    if (waterPassesRequired) {
      getRenderingFramework().runPass("water:stkilda:captures", () => {
      gl.getDrawingBufferSize(drawingBufferSize.current);
      const {
        reflectorWorldPosition,
        cameraWorldPosition,
        rotationMatrix,
        normal,
        view,
        lookAtPosition,
        target,
        reflectorPlane,
        clipPlane,
        q,
      } = mathHelper;

      mesh.visible = false;
      if (underwaterLensRef.current) underwaterLensRef.current.visible = false;

      const currentRenderTarget = gl.getRenderTarget();
      const currentShadowAutoUpdate = gl.shadowMap.autoUpdate;
      const currentXrEnabled = gl.xr?.enabled ?? false;

      gl.shadowMap.autoUpdate = false;
      if (gl.xr) gl.xr.enabled = false;

      const flashlightBeam = scene.getObjectByName("investigator-flashlight-volumetric-beam");
      const flashlightBeamWasVisible = flashlightBeam?.visible ?? false;
      if (flashlightBeam) flashlightBeam.visible = false;

      const flashlightSpot = scene.getObjectByName("investigator-flashlight-spot");
      const flashlightModel = scene.getObjectByName("investigator-flashlight-holder");
      const flashlightModelWasVisible = flashlightModel?.visible ?? false;
      const originalCameraMask = camera.layers.mask;
      try {
        // First-person equipment is absent from the water's world image; its
        // illumination belongs in both captures. Keep the light/shadow layout
        // identical to the main view, including the first shadow-map allocation.
        if (flashlightModel) flashlightModel.visible = false;
        if (flashlightSpot instanceof THREE.SpotLight && flashlightSpot.castShadow && !flashlightSpot.shadow.map) {
          gl.shadowMap.needsUpdate = true;
        }

        if (!cameraIsUnderwater) {
          reflectorWorldPosition.setFromMatrixPosition(mesh.matrixWorld);
          cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld);

          rotationMatrix.extractRotation(mesh.matrixWorld);
          normal.set(0, 0, 1);
          normal.applyMatrix4(rotationMatrix);

          view.subVectors(reflectorWorldPosition, cameraWorldPosition);
          if (view.dot(normal) <= 0) {
            view.reflect(normal).negate();
            view.add(reflectorWorldPosition);

            rotationMatrix.extractRotation(camera.matrixWorld);
            lookAtPosition.set(0, 0, -1);
            lookAtPosition.applyMatrix4(rotationMatrix);
            lookAtPosition.add(cameraWorldPosition);

            target.subVectors(reflectorWorldPosition, lookAtPosition);
            target.reflect(normal).negate();
            target.add(reflectorWorldPosition);

            const reflCam = reflectionCamera.current;
            reflCam.layers.enable(0);
            reflCam.layers.disable(1);
            reflCam.layers.enable(PLAYER_HEAD_LAYER);
            reflCam.position.copy(view);
            reflCam.up.set(0, 1, 0);
            reflCam.up.applyMatrix4(rotationMatrix);
            reflCam.up.reflect(normal);
            reflCam.lookAt(target);
            reflCam.near = camera.near;
            reflCam.far = camera.far;
            reflCam.aspect =
              camera instanceof THREE.PerspectiveCamera
                ? camera.aspect
                : size.width / Math.max(1, size.height);
            reflCam.updateProjectionMatrix();
            reflCam.updateMatrixWorld();
            reflCam.projectionMatrix.copy(camera.projectionMatrix);

            textureMatrix.current.set(
              0.5, 0.0, 0.0, 0.5,
              0.0, 0.5, 0.0, 0.5,
              0.0, 0.0, 0.5, 0.5,
              0.0, 0.0, 0.0, 1.0,
            );
            textureMatrix.current.multiply(reflCam.projectionMatrix);
            textureMatrix.current.multiply(reflCam.matrixWorldInverse);
            textureMatrix.current.multiply(mesh.matrixWorld);

            reflectorPlane.setFromNormalAndCoplanarPoint(normal, reflectorWorldPosition);
            reflectorPlane.constant -= 0.04;
            reflectorPlane.applyMatrix4(reflCam.matrixWorldInverse);
            clipPlane.set(
              reflectorPlane.normal.x,
              reflectorPlane.normal.y,
              reflectorPlane.normal.z,
              reflectorPlane.constant,
            );

            const proj = reflCam.projectionMatrix;
            q.x = (Math.sign(clipPlane.x) + proj.elements[8]) / proj.elements[0];
            q.y = (Math.sign(clipPlane.y) + proj.elements[9]) / proj.elements[5];
            q.z = -1.0;
            q.w = (1.0 + proj.elements[10]) / proj.elements[14];

            const clipDot = clipPlane.dot(q);
            if (Math.abs(clipDot) > 1e-6) {
              clipPlane.multiplyScalar(2.0 / clipDot);
              proj.elements[2] = clipPlane.x;
              proj.elements[6] = clipPlane.y;
              proj.elements[10] = clipPlane.z + 1.0;
              proj.elements[14] = clipPlane.w;
            }

            gl.setRenderTarget(reflectionRenderTarget);
            gl.state.buffers.depth.setMask(true);
            gl.clear();
            const passes = getRenderingFramework();
            passes.beginPass("water:stkilda:reflection");
            gl.render(scene, reflCam);
            passes.endPass("water:stkilda:reflection");
          }

        }

        // Capture only the world. The handheld renders after the water lens;
        // putting it in this texture refracts a second copy over the real mesh.
        gl.setRenderTarget(refractionRenderTarget);
        gl.state.buffers.depth.setMask(true);
        gl.clear();
        camera.layers.disable(1);
        getRenderingFramework().beginPass("water:stkilda:refraction");
        gl.render(scene, camera);
        getRenderingFramework().endPass("water:stkilda:refraction");
        hasPopulatedTargetsRef.current = true;
      } finally {
        camera.layers.mask = originalCameraMask;

        if (flashlightBeam) flashlightBeam.visible = flashlightBeamWasVisible;
        if (flashlightModel) flashlightModel.visible = flashlightModelWasVisible;

        gl.setRenderTarget(currentRenderTarget);
        gl.shadowMap.autoUpdate = currentShadowAutoUpdate;
        if (gl.xr) gl.xr.enabled = currentXrEnabled;
        mesh.visible = true;
      }
      });
    } else {
      getRenderingFramework().skipPass(
        "water:stkilda:captures",
        "water captures not required this frame",
      );
    }

    gl.getDrawingBufferSize(drawingBufferSize.current);
    material.uniforms.uResolution.value.copy(drawingBufferSize.current);
    material.uniforms.uTime.value = time;
    const rippleUniformsA = material.uniforms.uRippleA.value as THREE.Vector4[];
    const rippleUniformsB = material.uniforms.uRippleB.value as THREE.Vector4[];
    for (let i = 0; i < MAX_RIPPLES; i++) {
      rippleUniformsA[i].set(
        waterRippleEventsA[i * 4],
        waterRippleEventsA[i * 4 + 1],
        waterRippleEventsA[i * 4 + 2],
        waterRippleEventsA[i * 4 + 3],
      );
      rippleUniformsB[i].set(
        waterRippleEventsB[i * 4],
        waterRippleEventsB[i * 4 + 1],
        waterRippleEventsB[i * 4 + 2],
        waterRippleEventsB[i * 4 + 3],
      );
    }
    material.uniforms.uNear.value = camera.near;
    material.uniforms.uFar.value = camera.far;

    camera.getWorldPosition(scratchCamPos);
    material.uniforms.uCameraWorldPos.value.copy(scratchCamPos);

    const isFlashlightOn =
      (spotLight?.visible ?? false) &&
      (spotLight ? spotLight.intensity > 0.01 : false);

    if (spotLight && isFlashlightOn) {
      spotLight.getWorldPosition(scratchLightPos);
      material.uniforms.uFlashlightPos.value.copy(scratchLightPos);

      if (spotLight.target) {
        spotLight.target.getWorldPosition(scratchTargetPos);
        scratchLightDir.subVectors(scratchTargetPos, scratchLightPos).normalize();
      } else {
        camera.getWorldDirection(scratchLightDir);
      }
      material.uniforms.uFlashlightDir.value.copy(scratchLightDir);

      material.uniforms.uFlashlightColor.value.copy(spotLight.color);
      // Use the same photometric intensity as the actual spotlight. The old
      // normalized value made the surface response 420 times too weak after
      // inverse-square distance attenuation was introduced.
      material.uniforms.uFlashlightIntensity.value = spotLight.intensity;
      material.uniforms.uFlashlightAngle.value = spotLight.angle;
      material.uniforms.uFlashlightPenumbra.value = spotLight.penumbra;
      material.uniforms.uFlashlightDistance.value = spotLight.distance;
    } else {
      material.uniforms.uFlashlightIntensity.value = 0.0;
    }

    underwaterLensMaterial.uniforms.uResolution.value.copy(drawingBufferSize.current);
    underwaterLensMaterial.uniforms.uNear.value = camera.near;
    underwaterLensMaterial.uniforms.uFar.value = camera.far;
    underwaterLensMaterial.uniforms.uTime.value = time;
    underwaterLensMaterial.uniforms.uSurfaceHeight.value = localWaterY;
    underwaterLensMaterial.uniforms.uInverseProjection.value.copy(camera.projectionMatrixInverse);
    underwaterLensMaterial.uniforms.uCameraWorld.value.copy(camera.matrixWorld);
    underwaterLensMaterial.uniforms.uViewMatrix.value.copy(camera.matrixWorldInverse);
    underwaterLensMaterial.uniforms.uProjection.value.copy(camera.projectionMatrix);
    skyRotation.setFromMatrix4(skyRotationMatrix.makeRotationFromEuler(scene.backgroundRotation)).transpose();
    for (const waterMaterial of [material, underwaterLensMaterial]) {
      waterMaterial.uniforms.uSkyMap.value = skyTexture;
      waterMaterial.uniforms.uSkyIntensity.value = 1;
      waterMaterial.uniforms.uInverseProjection.value.copy(camera.projectionMatrixInverse);
      waterMaterial.uniforms.uCameraWorld.value.copy(camera.matrixWorld);
      waterMaterial.uniforms.uViewMatrix.value.copy(camera.matrixWorldInverse);
      waterMaterial.uniforms.uProjection.value.copy(camera.projectionMatrix);
    }
    underwaterLensMaterial.uniforms.uLightPosition.value.copy(material.uniforms.uFlashlightPos.value);
    underwaterLensMaterial.uniforms.uLightDirection.value.copy(material.uniforms.uFlashlightDir.value);
    underwaterLensMaterial.uniforms.uLightColor.value.copy(material.uniforms.uFlashlightColor.value);
    underwaterLensMaterial.uniforms.uLightIntensity.value = isFlashlightOn && spotLight ? spotLight.intensity : 0;
    underwaterLensMaterial.uniforms.uLightRange.value = spotLight?.distance || 14;
    const angle = spotLight?.angle ?? 0.23;
    const innerAngle = angle * (1 - (spotLight?.penumbra ?? 0.95));
    underwaterLensMaterial.uniforms.uLightCone.value.set(Math.cos(angle), Math.cos(innerAngle));

    if (underwaterLensRef.current) {
      underwaterLensRef.current.visible = lensNeedsRender;
    }
  });

  return (
    <>
      <group position={groupPosition} rotation={[0, groupYaw, 0]}>
        <mesh
          ref={meshRef}
          name="stkilda-sea-water"
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={geometry}
          material={material}
          renderOrder={1}
        />
      </group>
      <mesh
        ref={underwaterLensRef}
        name="ani-underwater-lens"
        geometry={underwaterLensGeometry}
        material={underwaterLensMaterial}
        position={[0, 0, -0.35]}
        renderOrder={100}
        frustumCulled={false}
      />
    </>
  );
}
