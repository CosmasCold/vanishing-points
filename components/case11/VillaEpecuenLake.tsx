"use client";

/**
 * Laguna Epecuén surface & underwater lens (case-11, Phase 3) — Borovsko-pattern
 * planar reflection + refraction/depth captures owned by the Rendering Framework
 * (`water:villa:*`, case-11), tuned for a shallow, hypersaline inland lagoon:
 * - Bed-clipped surface geometry (`villaLakeGeometry`) from `groundHeight` so
 *   no water plane ever conceals dry salt flat or dyke-breach terrain.
 * - Restrained inland lagoon swell (~1 cm broad, ~4 mm wind chop) + FBM detail.
 * - Turbid saline mineral coloration, shallow salt-margin foam, Fresnel sky/ruin
 *   reflection, GGX glint from `villa-morning-light`, and flashlight glint.
 * - `DoubleSide` surface + full-screen underwater lens with sediment backscatter.
 * - Explicit unmount disposal of geometry, materials, sky texture, and targets.
 */

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { getRenderingFramework } from "@/lib/rendering/RenderingFramework";
import { useRenderingFrameworkPasses } from "@/components/shared/useRenderingFrameworkPasses";
import { LAKE_LEVEL, groundHeight } from "./villaEpecuenLayout";

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Water geometry clipped to the flooded bed, with depth for the shader. */
export function villaLakeGeometry(): THREE.BufferGeometry {
  const nX = 150;
  const nZ = 130;
  const xMin = -2600;
  const xMax = 20;
  const zMin = -1600;
  const zMax = 1600;

  const xs: number[] = [];
  for (let i = 0; i <= nX; i++) {
    const t = i / nX;
    xs.push(xMin + (xMax - xMin) * (1 - Math.pow(1 - t, 1.9)));
  }
  const zs: number[] = [];
  for (let j = 0; j <= nZ; j++) zs.push(zMin + ((zMax - zMin) * j) / nZ);

  const positions: number[] = [];
  const depths: number[] = [];
  const alphas: number[] = [];

  for (let j = 0; j <= nZ; j++) {
    for (let i = 0; i <= nX; i++) {
      const x = xs[i];
      const z = zs[j];
      const depth = Math.max(0, LAKE_LEVEL - groundHeight(x, z));
      positions.push(x, LAKE_LEVEL, z);
      depths.push(depth);
      alphas.push(smoothstep(0.002, 0.16, depth));
    }
  }

  const indices: number[] = [];
  for (let j = 0; j < nZ; j++) {
    for (let i = 0; i < nX; i++) {
      const a = j * (nX + 1) + i;
      const b = a + nX + 1;
      const d = Math.max(depths[a], depths[a + 1], depths[b], depths[b + 1]);
      if (d <= 0.006) continue;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("aDepth", new THREE.Float32BufferAttribute(depths, 1));
  g.setAttribute("aAlpha", new THREE.Float32BufferAttribute(alphas, 1));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export function sampleLagoonWaveOffset(x: number, z: number, time: number): number {
  const broad = Math.sin(x * 0.085 + time * 0.9) * Math.cos(z * 0.065 + time * 0.75) * 0.01;
  const wind = Math.sin((-0.72 * x + 0.69 * z) * 0.72 + time * 2.1) * 0.004;
  const cross = Math.cos((0.48 * x - 0.88 * z) * 1.9 + time * 3.1) * 0.0015;
  return broad + wind + cross;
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
  m = m*m; m = m*m;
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

const WATER_WAVES_GLSL = /* glsl */ `
float surfaceWave(vec2 p, float t) {
  return sin(p.x * 0.085 + t * 0.90) * cos(p.y * 0.065 + t * 0.75) * 0.010
    + sin(dot(p, vec2(-0.72, 0.69)) * 0.72 + t * 2.10) * 0.004
    + cos(dot(p, vec2(0.48, -0.88)) * 1.90 + t * 3.10) * 0.0015;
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

// Turbid, hypersaline lagoon optics (higher attenuation & mineral scatter than Borovsko)
const vec3 WATER_EXTINCTION = vec3(0.28, 0.22, 0.24);
const vec3 WATER_SCATTER = vec3(0.0065, 0.0085, 0.0072);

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

vec3 undersideRadiance(vec3 ray, vec3 normal) {
  float cosI = clamp(dot(ray, normal), 0.0, 1.0);
  float sinT2 = 1.333 * 1.333 * (1.0 - cosI * cosI);
  vec3 internalRadiance = WATER_SCATTER * 0.75;
  if (sinT2 >= 1.0) return internalRadiance;
  vec3 refracted = normalize(1.333 * (-ray) + (1.333 * cosI - sqrt(1.0 - sinT2)) * normal);
  float fresnel = 0.02 + 0.98 * pow(1.0 - cosI, 5.0);
  return mix(skyRadiance(refracted), internalRadiance, clamp(fresnel * 1.2, 0.0, 1.0));
}

vec3 waterTransmit(vec3 background, float distanceMeters, vec3 sunColor) {
  vec3 T = exp(-WATER_EXTINCTION * max(distanceMeters, 0.0));
  vec3 scatter = WATER_SCATTER * mix(vec3(0.35), sunColor, 0.55) * (1.0 - T);
  return background * T + scatter;
}
`;

const WATER_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform mat4 uTextureMatrix;
attribute float aDepth;
attribute float aAlpha;
varying vec3 vWorldPos;
varying vec4 vReflectUv;
varying vec4 vClipPos;
varying float vDepth;
varying float vAlpha;

${WATER_WAVES_GLSL}

void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  worldPosition.y += surfaceWave(worldPosition.xz, uTime) * clamp(aDepth * 2.5, 0.0, 1.0);
  vWorldPos = worldPosition.xyz;
  vDepth = aDepth;
  vAlpha = aAlpha;
  vReflectUv = uTextureMatrix * worldPosition;
  vClipPos = projectionMatrix * viewMatrix * worldPosition;
  gl_Position = vClipPos;
}
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
${SIMPLEX_NOISE_GLSL}
${WATER_WAVES_GLSL}
${WATER_MEDIUM_GLSL}

uniform float uTime;
uniform sampler2D tReflection;
uniform sampler2D tRefraction;
uniform sampler2D tRefractionDepth;
uniform vec2 uResolution;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uFlashPos;
uniform vec3 uFlashDir;
uniform vec3 uFlashColor;
uniform float uFlashIntensity;
uniform float uFlashCosInner;
uniform float uFlashCosOuter;
uniform vec3 uFogColor;
uniform float uFogDensity;

varying vec3 vWorldPos;
varying vec4 vReflectUv;
varying vec4 vClipPos;
varying float vDepth;
varying float vAlpha;

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    value += amp * snoise(p);
    p = rot * p * 2.02;
    amp *= 0.5;
  }
  return value;
}

float ggxSpecular(vec3 N, vec3 V, vec3 L, float roughness) {
  vec3 H = normalize(V + L);
  float NdotH = max(dot(N, H), 0.0);
  float NdotV = max(dot(N, V), 0.001);
  float NdotL = max(dot(N, L), 0.0);
  float a = roughness * roughness;
  float a2 = a * a;
  float denom = NdotH * NdotH * (a2 - 1.0) + 1.0;
  float D = a2 / (3.14159265 * denom * denom);
  float k = (roughness + 1.0) * (roughness + 1.0) * 0.125;
  float G = (NdotV / (NdotV * (1.0 - k) + k)) * (NdotL / (NdotL * (1.0 - k) + k));
  return D * G / (4.0 * NdotV * NdotL + 0.001) * NdotL;
}

void main() {
  vec3 viewVec = cameraPosition - vWorldPos;
  float viewDist = length(viewVec);
  vec3 V = viewVec / max(viewDist, 0.001);
  vec2 screenUv = (vClipPos.xy / max(vClipPos.w, 0.0001)) * 0.5 + 0.5;

  // Macro swell + fine saline ripple
  vec3 macroN = surfaceNormal(vWorldPos.xz, uTime);
  float microFade = clamp(1.0 - viewDist / 90.0, 0.0, 1.0);
  float e = 0.03;
  vec2 p1 = vWorldPos.xz * 2.6 + vec2(uTime * 0.08, -uTime * 0.06);
  vec2 p2 = vWorldPos.xz * 5.8 - vec2(uTime * 0.09, uTime * 0.11);
  float c0 = fbm(p1) * 0.65 + fbm(p2) * 0.35;
  float cx = fbm(p1 + vec2(e, 0.0)) * 0.65 + fbm(p2 + vec2(e, 0.0)) * 0.35;
  float cz = fbm(p1 + vec2(0.0, e)) * 0.65 + fbm(p2 + vec2(0.0, e)) * 0.35;
  vec3 microN = vec3(-(cx - c0) / e * 0.028 * microFade, 0.0, -(cz - c0) / e * 0.028 * microFade);
  vec3 N = normalize(macroN + microN);

  float rawDepth = texture2D(tRefractionDepth, clamp(screenUv, 0.001, 0.999)).r;
  float waterPath = max(vDepth, 0.02);
  if (rawDepth < 0.9999) {
    vec3 bedWorld = capturedWorldPoint(screenUv, rawDepth);
    float d = length(bedWorld - vWorldPos);
    if (d < 80.0) waterPath = max(waterPath, d);
  }

  // Refracted bed colour with saline attenuation
  vec2 refractOffset = N.xz * clamp(waterPath * 0.045, 0.0, 0.028);
  vec2 refractUv = clamp(screenUv + refractOffset, 0.002, 0.998);
  vec3 bedColor = texture2D(tRefraction, refractUv).rgb;
  vec3 transmitted = waterTransmit(bedColor, waterPath, uSunColor);

  // Planar reflection
  vec2 projUv = vReflectUv.xy / max(vReflectUv.w, 0.0001);
  vec2 reflectUv = clamp(projUv + N.xz * 0.035, 0.002, 0.998);
  vec3 reflected = texture2D(tReflection, reflectUv).rgb;

  // Fresnel
  float cosTheta = max(dot(V, N), 0.0);
  float fresnel = 0.02 + 0.98 * pow(1.0 - cosTheta, 5.0);

  vec3 color;
  if (!gl_FrontFacing) {
    color = undersideRadiance(V, -N);
  } else {
    color = mix(transmitted, reflected, clamp(fresnel * 0.92, 0.04, 0.94));

    // Directional pre-dawn sun/sky glint
    vec3 L = normalize(uSunDir);
    color += uSunColor * ggxSpecular(N, V, L, 0.09) * 0.55;

    // Flashlight glint
    if (uFlashIntensity > 0.01) {
      vec3 toFrag = vWorldPos - uFlashPos;
      float fDist = length(toFrag);
      vec3 fDir = toFrag / max(fDist, 0.001);
      float cone = smoothstep(uFlashCosOuter, uFlashCosInner, dot(fDir, normalize(uFlashDir)));
      float atten = 1.0 / (1.0 + 0.035 * fDist + 0.003 * fDist * fDist);
      color += uFlashColor * uFlashIntensity * cone * atten * ggxSpecular(N, V, -fDir, 0.14) * 0.35;
    }

    // Subtle salt-foam mineral rim along shallowest margin (0..0.16 m)
    float foamNoise = 0.5 + 0.5 * fbm(vWorldPos.xz * 1.4 + vec2(uTime * 0.05, 0.0));
    float shoreFoam = (1.0 - smoothstep(0.01, 0.16, vDepth)) * smoothstep(0.38, 0.72, foamNoise);
    color = mix(color, vec3(0.76, 0.75, 0.70), shoreFoam * 0.28);
  }

  // Exponential fog matching VillaEpecuenEnvironment
  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * viewDist * viewDist);
  color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));

  gl_FragColor = vec4(color, vAlpha);
}
`;

const UNDERWATER_LENS_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const UNDERWATER_LENS_FRAGMENT = /* glsl */ `
${WATER_WAVES_GLSL}
${WATER_MEDIUM_GLSL}

uniform float uTime;
uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform vec3 uSunColor;
uniform vec3 uFlashPos;
uniform vec3 uFlashDir;
uniform vec3 uFlashColor;
uniform float uFlashIntensity;
uniform float uFlashCosInner;
uniform float uFlashCosOuter;

varying vec2 vUv;

void main() {
  vec3 worldNear = capturedWorldPoint(vUv, 0.0);
  vec3 worldFar = capturedWorldPoint(vUv, 1.0);
  vec3 ray = normalize(worldFar - worldNear);
  float waveY = surfaceWave(cameraPosition.xz, uTime);
  if (cameraPosition.y > waveY) discard;

  float depth = texture2D(tDepth, vUv).r;
  vec3 sceneRgb = texture2D(tScene, vUv).rgb;
  float dist = 35.0;
  if (depth < 0.9999) {
    vec3 hit = capturedWorldPoint(vUv, depth);
    dist = length(hit - cameraPosition);
  }

  vec3 col = waterTransmit(sceneRgb, dist, uSunColor);

  // Subtle saline sediment backscatter in flashlight cone
  if (uFlashIntensity > 0.01) {
    float align = smoothstep(uFlashCosOuter, uFlashCosInner, dot(ray, normalize(uFlashDir)));
    float scatterPath = min(dist, 12.0);
    col += uFlashColor * uFlashIntensity * align * WATER_SCATTER * scatterPath * 0.25;
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

function lagoonSkyTexture(): THREE.DataTexture {
  const w = 128;
  const h = 64;
  const data = new Uint8Array(w * h * 4);
  const zenith = new THREE.Color("#1c2329");
  const horizon = new THREE.Color("#495358");
  const nadir = new THREE.Color("#2a2c29");
  const c = new THREE.Color();
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    if (v >= 0.5) {
      c.copy(horizon).lerp(zenith, Math.pow((v - 0.5) * 2, 0.75));
    } else {
      c.copy(nadir).lerp(horizon, Math.pow(v * 2, 0.7));
    }
    const r = Math.round(c.r * 255);
    const g = Math.round(c.g * 255);
    const b = Math.round(c.b * 255);
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export default function VillaEpecuenLake() {
  const { gl, scene, camera, size } = useThree();
  const waterMeshRef = useRef<THREE.Mesh>(null);
  const lensMeshRef = useRef<THREE.Mesh>(null);
  const virtualCamera = useMemo(() => new THREE.PerspectiveCamera(), []);
  const textureMatrix = useMemo(() => new THREE.Matrix4(), []);
  const sunVec = useMemo(() => new THREE.Vector3(-150, 52, 90).normalize(), []);
  const flashPos = useMemo(() => new THREE.Vector3(), []);
  const flashDir = useMemo(() => new THREE.Vector3(0, 0, -1), []);

  const {
    waterGeometry,
    lensGeometry,
    skyMap,
    reflectionTarget,
    refractionTarget,
    waterMaterial,
    lensMaterial,
  } = useMemo(() => {
    const framework = getRenderingFramework();
    const wGeo = villaLakeGeometry();
    const lGeo = new THREE.PlaneGeometry(2, 2);
    const sMap = lagoonSkyTexture();

    const refW = Math.max(256, Math.floor(size.width * 0.5));
    const refH = Math.max(256, Math.floor(size.height * 0.5));
    const reflTarget = new THREE.WebGLRenderTarget(refW, refH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });
    const refrTarget = new THREE.WebGLRenderTarget(refW, refH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });
    refrTarget.depthTexture = new THREE.DepthTexture(refW, refH, THREE.UnsignedIntType);

    framework.registerTarget("water:villa:reflection", reflTarget, {
      caseId: "case-11",
      kind: "reflection",
      spec: { width: refW, height: refH },
    });
    framework.registerTarget("water:villa:refraction", refrTarget, {
      caseId: "case-11",
      kind: "refraction",
      spec: { width: refW, height: refH },
    });

    const wMat = new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX_SHADER,
      fragmentShader: WATER_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uTextureMatrix: { value: new THREE.Matrix4() },
        tReflection: { value: reflTarget.texture },
        tRefraction: { value: refrTarget.texture },
        tRefractionDepth: { value: refrTarget.depthTexture },
        uResolution: { value: new THREE.Vector2(refW, refH) },
        uSkyMap: { value: sMap },
        uSkyRotation: { value: new THREE.Matrix3() },
        uSkyIntensity: { value: 1 },
        uInverseProjection: { value: new THREE.Matrix4() },
        uCameraWorld: { value: new THREE.Matrix4() },
        uSunDir: { value: new THREE.Vector3(-150, 52, 90).normalize() },
        uSunColor: { value: new THREE.Color("#c6d0d4") },
        uFlashPos: { value: new THREE.Vector3() },
        uFlashDir: { value: new THREE.Vector3(0, 0, -1) },
        uFlashColor: { value: new THREE.Color("#fff3d9") },
        uFlashIntensity: { value: 0 },
        uFlashCosInner: { value: Math.cos(0.32) },
        uFlashCosOuter: { value: Math.cos(0.56) },
        uFogColor: { value: new THREE.Color("#2f363b") },
        uFogDensity: { value: 0.0013 },
      },
    });

    const lMat = new THREE.ShaderMaterial({
      vertexShader: UNDERWATER_LENS_VERTEX,
      fragmentShader: UNDERWATER_LENS_FRAGMENT,
      transparent: false,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        tScene: { value: refrTarget.texture },
        tDepth: { value: refrTarget.depthTexture },
        uSkyMap: { value: sMap },
        uSkyRotation: { value: new THREE.Matrix3() },
        uSkyIntensity: { value: 1 },
        uInverseProjection: { value: new THREE.Matrix4() },
        uCameraWorld: { value: new THREE.Matrix4() },
        uSunColor: { value: new THREE.Color("#c6d0d4") },
        uFlashPos: { value: new THREE.Vector3() },
        uFlashDir: { value: new THREE.Vector3(0, 0, -1) },
        uFlashColor: { value: new THREE.Color("#fff3d9") },
        uFlashIntensity: { value: 0 },
        uFlashCosInner: { value: Math.cos(0.32) },
        uFlashCosOuter: { value: Math.cos(0.56) },
      },
    });

    return {
      waterGeometry: wGeo,
      lensGeometry: lGeo,
      skyMap: sMap,
      reflectionTarget: reflTarget,
      refractionTarget: refrTarget,
      waterMaterial: wMat,
      lensMaterial: lMat,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const w = Math.max(256, Math.floor(size.width * 0.5));
    const h = Math.max(256, Math.floor(size.height * 0.5));
    reflectionTarget.setSize(w, h);
    refractionTarget.setSize(w, h);
    waterMaterial.uniforms.uResolution.value.set(w, h);
  }, [size.width, size.height, reflectionTarget, refractionTarget, waterMaterial]);

  useEffect(() => {
    return () => {
      const framework = getRenderingFramework();
      framework.releaseTarget("water:villa:reflection");
      framework.releaseTarget("water:villa:refraction");
      waterGeometry.dispose();
      lensGeometry.dispose();
      waterMaterial.dispose();
      lensMaterial.dispose();
      skyMap.dispose();
    };
  }, [waterGeometry, lensGeometry, waterMaterial, lensMaterial, skyMap]);

  useRenderingFrameworkPasses(
    "water:villa",
    [
      {
        id: "reflection",
        stage: "reflection",
        execution: "framework",
        maySkip: true,
        purpose: "Laguna Epecuén planar reflection pass",
      },
      {
        id: "refraction",
        stage: "refraction",
        execution: "framework",
        maySkip: true,
        purpose: "Laguna Epecuén refraction and depth capture pass",
      },
    ],
    "case-11",
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const waterMesh = waterMeshRef.current;
    const lensMesh = lensMeshRef.current;
    if (!waterMesh || !lensMesh) return;

    waterMaterial.uniforms.uTime.value = t;
    lensMaterial.uniforms.uTime.value = t;
    waterMaterial.uniforms.uInverseProjection.value.copy(camera.projectionMatrixInverse);
    waterMaterial.uniforms.uCameraWorld.value.copy(camera.matrixWorld);
    lensMaterial.uniforms.uInverseProjection.value.copy(camera.projectionMatrixInverse);
    lensMaterial.uniforms.uCameraWorld.value.copy(camera.matrixWorld);

    const morningLight = scene.getObjectByName("villa-morning-light") as THREE.DirectionalLight | undefined;
    if (morningLight) {
      sunVec.copy(morningLight.position).sub(morningLight.target.position).normalize();
      waterMaterial.uniforms.uSunDir.value.copy(sunVec);
      waterMaterial.uniforms.uSunColor.value.copy(morningLight.color);
      lensMaterial.uniforms.uSunColor.value.copy(morningLight.color);
    }

    const spot = scene.getObjectByName("investigator-flashlight-spot") as THREE.SpotLight | undefined;
    if (spot && spot.visible && spot.intensity > 0.01) {
      spot.getWorldPosition(flashPos);
      spot.target.getWorldPosition(flashDir).sub(flashPos).normalize();
      const cosOuter = Math.cos(spot.angle);
      const cosInner = Math.cos(spot.angle * (1 - spot.penumbra));
      for (const u of [waterMaterial.uniforms, lensMaterial.uniforms]) {
        u.uFlashPos.value.copy(flashPos);
        u.uFlashDir.value.copy(flashDir);
        u.uFlashColor.value.copy(spot.color);
        u.uFlashIntensity.value = spot.intensity;
        u.uFlashCosInner.value = cosInner;
        u.uFlashCosOuter.value = cosOuter;
      }
    } else {
      waterMaterial.uniforms.uFlashIntensity.value = 0;
      lensMaterial.uniforms.uFlashIntensity.value = 0;
    }

    const waveH = sampleLagoonWaveOffset(camera.position.x, camera.position.z, t);
    const underwater = camera.position.y < LAKE_LEVEL + waveH;
    lensMesh.visible = underwater;

    const framework = getRenderingFramework();
    const prevTarget = gl.getRenderTarget();
    const prevXr = gl.xr.enabled;
    gl.xr.enabled = false;

    const prevVis = waterMesh.visible;
    const prevLensVis = lensMesh.visible;
    waterMesh.visible = false;
    lensMesh.visible = false;

    // 1. Refraction + Depth capture
    framework.runPass("water:villa:refraction", () => {
      gl.setRenderTarget(refractionTarget);
      gl.clear();
      gl.render(scene, camera);
    });

    // 2. Planar reflection capture (above water)
    if (!underwater) {
      framework.runPass("water:villa:reflection", () => {
        virtualCamera.copy(camera as THREE.PerspectiveCamera);
        virtualCamera.position.y = 2 * LAKE_LEVEL - camera.position.y;
        const look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
        look.y = -look.y;
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
        up.y = -up.y;
        virtualCamera.up.copy(up);
        virtualCamera.lookAt(virtualCamera.position.clone().add(look));
        virtualCamera.updateMatrixWorld();

        textureMatrix.set(
          0.5, 0.0, 0.0, 0.5,
          0.0, 0.5, 0.0, 0.5,
          0.0, 0.0, 0.5, 0.5,
          0.0, 0.0, 0.0, 1.0,
        );
        textureMatrix.multiply(virtualCamera.projectionMatrix);
        textureMatrix.multiply(virtualCamera.matrixWorldInverse);
        waterMaterial.uniforms.uTextureMatrix.value.copy(textureMatrix);

        gl.setRenderTarget(reflectionTarget);
        gl.clear();
        gl.render(scene, virtualCamera);
      });
    }

    waterMesh.visible = prevVis;
    lensMesh.visible = prevLensVis;
    gl.setRenderTarget(prevTarget);
    gl.xr.enabled = prevXr;
  }, 0);

  return (
    <group name="villa-epecuen-lake">
      <mesh
        ref={waterMeshRef}
        name="villa-lagoon-surface"
        geometry={waterGeometry}
        material={waterMaterial}
        renderOrder={2}
      />
      <mesh
        ref={lensMeshRef}
        name="villa-lagoon-underwater-lens"
        geometry={lensGeometry}
        material={lensMaterial}
        frustumCulled={false}
        renderOrder={999}
        visible={false}
      />
    </group>
  );
}
