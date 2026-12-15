"use client";

import * as THREE from "three";
import {
  PROCEDURAL_DROPLET_GLSL,
  RD_DISPLAY_LIFT_GLSL,
} from "@/components/shared/rain/proceduralDroplets";

export interface TabletWeatherState {
  intensity: number;
  windWorld: [number, number, number];
  isSheltered: boolean;
}

export type TabletWeatherProvider = () => TabletWeatherState | null;

const weatherProviders = new Map<string, TabletWeatherProvider>();

/** Registers an opt-in weather source for a case's Survey Tablet rain. */
export function registerTabletWeatherProvider(
  caseId: string,
  provider: TabletWeatherProvider,
): () => void {
  weatherProviders.set(caseId, provider);
  return () => {
    if (weatherProviders.get(caseId) === provider) {
      weatherProviders.delete(caseId);
    }
  };
}

export function getTabletWeatherState(caseId: string | null | undefined): TabletWeatherState | null {
  if (!caseId) return null;
  const provider = weatherProviders.get(caseId);
  return provider ? provider() : null;
}

/**
 * Tablet surface classes for the rain shader:
 * 0 = polymer casing / bezel (beads + occasional runoff + wet highlight)
 * 1 = rubber grips / buttons (fine beads, low glint)
 * 2 = titanium / metal trim (small beads, sharp glints)
 * 3 = legends / ink (tiny sparse beads)
 */
export type TabletSurfaceClass = 0 | 1 | 2 | 3;

export function tabletSurfaceClassForMaterial(name: string): TabletSurfaceClass {
  if (name === "M_Rubber") return 1;
  if (name === "M_Titanium" || name === "M_Branding") return 2;
  if (name === "M_Ink" || name === "M_LED_Amber" || name === "M_LED_Green") return 3;
  return 0;
}

const TABLET_VERTEX_SHADER = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// In-focus display-glass rain: crisp liquid contact meniscus (darkened contact
// rim rather than a glowing bubble ring), strong UI pixel refraction with physical
// Cauchy chromatic dispersion, and subtle internal backlight focusing.
const TABLET_FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uDisplayTex;
uniform float uAspect;
uniform float uTime;
uniform float uIntensity;
uniform float uRefraction;
uniform float uSpeed;
uniform int uDebugMode;
uniform vec3 uGravity;
uniform float uPowerOn;
uniform float uRainDensity;
uniform float uTrailLen;

varying vec2 vUv;

${RD_DISPLAY_LIFT_GLSL}
${PROCEDURAL_DROPLET_GLSL}

vec3 sampleTabletDisplay(vec2 planeUv) {
  if (uPowerOn < 0.5) return vec3(0.012, 0.016, 0.020);
  // Display_ActiveArea uses flipY = false (row 0 at top of plane, plane vUv.y = 1 at top).
  vec2 texUv = clamp(vec2(planeUv.x, 1.0 - planeUv.y), vec2(0.001), vec2(0.999));
  return rdDisplayLift(texture2D(uDisplayTex, texUv).rgb);
}

void main() {
  // Centered, aspect-corrected tablet-display coordinates scaled for true
  // millimeter-scale drops on a handheld rugged glass display.
  vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5) * 1.18 + vec2(0.37, 0.61);
  vec2 g2 = vec2(0.0, -1.0);
  float height;
  vec2 grad;
  float trailMask;
  vec3 layerMask;
  // Tight 0.09 edge feather for sharp, in-focus handheld display glass.
  rdEvaluateEx(p, uTime * uSpeed + 3.7, g2, uIntensity, 0.09, height, grad, trailMask, layerMask);

  if (uDebugMode == 1) {
    vec3 nrm = normalize(vec3(grad * 0.85, 1.0));
    gl_FragColor = vec4(clamp(nrm.xy * 0.5 + 0.5, 0.0, 1.0), clamp(trailMask, 0.0, 1.0), 1.0);
    return;
  }
  if (uDebugMode == 2) {
    gl_FragColor = vec4(clamp(layerMask, 0.0, 1.0), 1.0);
    return;
  }

  vec3 base = sampleTabletDisplay(vUv);
  float baseLuma = dot(base, vec3(0.299, 0.587, 0.114));
  vec2 duv;
  float chroma;
  float coverage;
  float glint;
  float rim;
  rdOpticalParams(
    grad, height, trailMask, layerMask,
    uAspect, uIntensity, uRefraction, baseLuma,
    duv, chroma, coverage, glint, rim
  );

  if (coverage <= 0.002) discard;

  // Physical Cauchy dispersion: blue bends slightly more than green, red slightly less.
  vec2 cOff = duv * chroma;
  vec2 refrUv = clamp(vUv - duv, vec2(0.001), vec2(0.999));
  vec2 uvR = clamp(refrUv + cOff, vec2(0.001), vec2(0.999));
  vec2 uvB = clamp(refrUv - cOff, vec2(0.001), vec2(0.999));

  vec3 refracted;
  refracted.r = sampleTabletDisplay(uvR).r;
  refracted.g = sampleTabletDisplay(refrUv).g;
  refracted.b = sampleTabletDisplay(uvB).b;

  float refrLuma = dot(refracted, vec3(0.299, 0.587, 0.114));
  float litLuma = max(baseLuma, refrLuma);
  float gradLen = length(grad);
  vec2 gDir = gradLen > 1e-4 ? grad / gradLen : vec2(0.0);

  // Physical liquid meniscus on glass: thin DARK contact border (total internal
  // reflection at the glass-water rim) + focused lower belly caustic.
  float lowerFocus = dot(gDir, vec2(0.0, -1.0));
  float outerMeniscus = smoothstep(0.95, 1.95, gradLen);
  float upperShade = 1.0 - 0.38 * outerMeniscus * (0.55 + 0.45 * max(-lowerFocus, 0.0));
  float lowerCaustic = 1.0 + 0.36 * max(lowerFocus, 0.0) * smoothstep(0.35, 1.35, gradLen) * smoothstep(0.015, 0.24, litLuma);
  vec3 shadedRefract = refracted * (upperShade * lowerCaustic);

  // Faint OLED backlight scatter concentrated inside the lower curve only (no full ring).
  float bodyWeight = smoothstep(0.04, 0.34, height);
  float lowerArc = pow(max(lowerFocus, 0.0), 2.0) * smoothstep(0.35, 1.35, gradLen) * (1.0 - outerMeniscus * 0.65);
  shadedRefract += vec3(0.45, 0.62, 0.72) * lowerArc * bodyWeight * 0.038 * clamp(uIntensity, 0.0, 1.0);

  // Tight, single subtle upper-left sky reflection (never a bloated white bubble dot).
  vec3 N = normalize(vec3(grad * 1.05, 1.0));
  float specPin = pow(max(dot(N, normalize(vec3(-0.34, 0.62, 0.71))), 0.0), 140.0);
  float lightResponse = mix(0.20, 0.90, smoothstep(0.02, 0.26, litLuma));
  vec3 col = mix(base, shadedRefract, clamp(coverage * uRainDensity, 0.0, 0.98));
  col += vec3(0.86, 0.93, 1.0) * specPin * 0.42 * lightResponse * bodyWeight * clamp(uRefraction, 0.0, 1.5);

  float alpha = smoothstep(0.01, 0.14, coverage * uRainDensity);
  gl_FragColor = vec4(col, clamp(alpha * 0.98, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const SURFACE_VERTEX_HEADER = /* glsl */ `
uniform mat4 uTabletRainDeviceInv;
varying vec3 vTabletRainWorldPos;
varying vec3 vTabletRainWorldNormal;
varying vec3 vTabletRainLocalPos;
varying vec3 vTabletRainLocalNormal;
`;

const SURFACE_VERTEX_BODY = /* glsl */ `
vec4 trRainWorld4 = modelMatrix * vec4(transformed, 1.0);
vTabletRainWorldPos = trRainWorld4.xyz;
vTabletRainWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
vTabletRainLocalPos = (uTabletRainDeviceInv * trRainWorld4).xyz;
vTabletRainLocalNormal = normalize((uTabletRainDeviceInv * vec4(vTabletRainWorldNormal, 0.0)).xyz);
`;

const SURFACE_FRAGMENT_HEADER = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uRefraction;
uniform float uSpeed;
uniform int uDebugMode;
uniform vec3 uGravity;
uniform mat4 uTabletRainDeviceInv;
uniform float uTabletRainSurface;
varying vec3 vTabletRainWorldPos;
varying vec3 vTabletRainWorldNormal;
varying vec3 vTabletRainLocalPos;
varying vec3 vTabletRainLocalNormal;

${PROCEDURAL_DROPLET_GLSL}
`;

const SURFACE_FRAGMENT_WET = /* glsl */ `
  // Rain on the complete physical tablet body. Uses the shared procedural
  // droplet model in device-local metric coordinates, gated to upward-facing
  // world surfaces so water sits on the exposed casing, bezel, buttons, trim.
  float trWetMask = 0.0;
  float trGlint = 0.0;
  float trRoughTarget = 0.14;
  float trGlintGain = 0.36;
  float trClass = uTabletRainSurface;

  vec3 trN = normalize(vTabletRainWorldNormal);
  float trUpFacing = smoothstep(-0.10, 0.18, trN.y);
  float trFrontExposed = smoothstep(0.15, 0.72, trN.z) * 0.88;
  float trExposure = clamp(max(trUpFacing, trFrontExposed), 0.0, 1.0);

  if (trExposure > 0.001 && uIntensity > 0.001) {
    vec3 ln = normalize(vTabletRainLocalNormal);
    vec3 lp = vTabletRainLocalPos;
    const float pScale = 6.2; // device-local metric scaling
    vec2 trP;
    vec2 trG2;
    if (abs(ln.z) >= abs(ln.x) && abs(ln.z) >= abs(ln.y)) {
      trP = lp.xy;
      trG2 = vec2(0.0, -1.0);
    } else if (abs(ln.y) >= abs(ln.x)) {
      trP = vec2(lp.x, -lp.z);
      trG2 = vec2(uGravity.x, -uGravity.z);
    } else {
      trP = vec2(-lp.z, lp.y);
      trG2 = vec2(-uGravity.z, uGravity.y);
    }
    trP = trP * pScale + vec2(0.11 + trClass * 0.29, 0.23 + trClass * 0.17);

    float trDensity = 0.9;
    if (trClass < 0.5) {
      // Graphite polymer casing / front bezel.
      trRoughTarget = 0.12; trGlintGain = 0.48; trDensity = 0.95;
    } else if (trClass < 1.5) {
      // Rubber grips and buttons: matte, restrained glint.
      trRoughTarget = 0.30; trGlintGain = 0.22; trDensity = 0.88;
    } else if (trClass < 2.5) {
      // Titanium trim / screws: crisp small glints.
      trRoughTarget = 0.09; trGlintGain = 0.60; trDensity = 0.90;
    } else {
      // Printed legends / LEDs: sparse, keeps markings legible.
      trRoughTarget = 0.22; trGlintGain = 0.26; trDensity = 0.60;
    }

    float trH;
    vec2 trGrad;
    float trTrail;
    vec3 trLayers;
    float trI = uIntensity * trDensity * trExposure;
    rdEvaluate(trP, uTime * uSpeed + 11.0 + trClass * 5.3, trG2, trI,
      trH, trGrad, trTrail, trLayers);

    vec2 trDuv;
    float trChroma;
    float trCov;
    float trGl;
    float trR;
    rdOpticalParams(trGrad, trH, trTrail, trLayers, 1.0, trI, uRefraction, 0.65,
      trDuv, trChroma, trCov, trGl, trR);

    trWetMask = clamp(trCov * 1.10, 0.0, 1.0);
    trGlint = clamp(trGl, 0.0, 1.0);
    normal = normalize(normal + vec3(trGrad.x, trGrad.y, 0.0) * 0.24 * trExposure);
  }

  // Local wetting lowers roughness only inside the droplet/trail footprint,
  // and only partly, so the body never becomes a uniformly glossy surface.
  roughnessFactor = mix(roughnessFactor, min(roughnessFactor, trRoughTarget), clamp(trWetMask * 0.60, 0.0, 1.0));
`;

const SURFACE_FRAGMENT_OUT = /* glsl */ `
  // Localized crisp wet glints from the instrument rig lights (no broad gloss coat).
  outgoingLight += vec3(0.86, 0.93, 1.0) * trGlint * trGlintGain;
`;

export class TabletGlassRainRuntime {
  readonly mesh: THREE.Mesh;
  readonly geometry: THREE.PlaneGeometry;
  readonly material: THREE.ShaderMaterial;
  readonly uniforms: {
    uTime: { value: number };
    uIntensity: { value: number };
    uRefraction: { value: number };
    uSpeed: { value: number };
    uDebugMode: { value: number };
    uGravity: { value: THREE.Vector3 };
    uTabletRainDeviceInv: { value: THREE.Matrix4 };
    uTabletRainExposure: { value: number };
  };

  private readonly aspect: number;
  private readonly deviceInverse = new THREE.Matrix4();
  private readonly gravityWorld = new THREE.Vector3();
  private readonly gravityTarget = new THREE.Vector3(0, -1, 0);
  private seed = 0; // kept for API compatibility
  private exposure = 0;

  constructor(widthM: number, heightM: number, screenZ: number, displayTex: THREE.Texture) {
    this.aspect = Math.max(0.1, widthM / Math.max(0.01, heightM));
    this.geometry = new THREE.PlaneGeometry(widthM, heightM);

    this.uniforms = {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uRefraction: { value: 1 },
      uSpeed: { value: 1 },
      uDebugMode: { value: 0 },
      uGravity: { value: new THREE.Vector3(0, -1, 0) },
      uTabletRainDeviceInv: { value: new THREE.Matrix4() },
      uTabletRainExposure: { value: 0 },
    };

    this.material = new THREE.ShaderMaterial({
      vertexShader: TABLET_VERTEX_SHADER,
      fragmentShader: TABLET_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
      uniforms: {
        uDisplayTex: { value: displayTex },
        uAspect: { value: this.aspect },
        uTime: this.uniforms.uTime,
        uIntensity: this.uniforms.uIntensity,
        uRefraction: this.uniforms.uRefraction,
        uSpeed: this.uniforms.uSpeed,
        uDebugMode: this.uniforms.uDebugMode,
        uGravity: this.uniforms.uGravity,
        uPowerOn: { value: 1 },
        uRainDensity: { value: 1 },
        uTrailLen: { value: 1 },
      },
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = "tablet-glass-rain";
    // Confined strictly to the display glass quad.
    this.mesh.position.set(0, 0, screenZ + 0.00045);
    this.mesh.renderOrder = 5;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.visible = false;
  }

  /**
   * Adds the full-surface water response to an owned MeshStandardMaterial:
   * bezel, casing, corners, buttons, screws, trim and legends. The material
   * shader is patched in place; no geometry, texture or draw call is added.
   */
  applySurfaceRain(
    material: THREE.MeshStandardMaterial,
    surfaceClass: TabletSurfaceClass,
  ) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.uniforms.uTime;
      shader.uniforms.uIntensity = this.uniforms.uIntensity;
      shader.uniforms.uRefraction = this.uniforms.uRefraction;
      shader.uniforms.uSpeed = this.uniforms.uSpeed;
      shader.uniforms.uDebugMode = this.uniforms.uDebugMode;
      shader.uniforms.uGravity = this.uniforms.uGravity;
      shader.uniforms.uTabletRainDeviceInv = this.uniforms.uTabletRainDeviceInv;
      shader.uniforms.uTabletRainSurface = { value: surfaceClass };

      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${SURFACE_VERTEX_HEADER}`)
        .replace("#include <project_vertex>", `#include <project_vertex>\n${SURFACE_VERTEX_BODY}`);

      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${SURFACE_FRAGMENT_HEADER}`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${SURFACE_FRAGMENT_WET}`)
        .replace("#include <opaque_fragment>", `${SURFACE_FRAGMENT_OUT}\n#include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => `tablet-surface-rain-v6-${surfaceClass}`;
    material.needsUpdate = true;
  }

  setDebugMode(mode: number) {
    this.uniforms.uDebugMode.value = Math.max(0, Math.min(3, Math.round(mode)));
  }

  step(
    rawDt: number,
    time: number,
    deviceMatrixWorld: THREE.Matrix4,
    weather: TabletWeatherState | null,
    powerOn: boolean,
    active = true,
  ) {
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.material.uniforms.uPowerOn.value = powerOn ? 1 : 0;
    this.uniforms.uTime.value = time;

    this.deviceInverse.copy(deviceMatrixWorld).invert();
    this.uniforms.uTabletRainDeviceInv.value.copy(this.deviceInverse);

    const weatherIntensity =
      weather && !weather.isSheltered && weather.intensity > 0
        ? Math.min(1.15, weather.intensity)
        : 0;
    const rate = weatherIntensity > this.exposure ? 0.85 : 0.40;
    this.exposure = THREE.MathUtils.damp(this.exposure, weatherIntensity, rate, dt);
    if (active && weatherIntensity <= 0.001) {
      // Lowered/closed stage: clear promptly, display effect removed.
      this.exposure *= Math.exp(-1.6 * dt);
      if (this.exposure < 0.002) this.exposure = 0;
    }
    const exposure01 = Math.min(1, this.exposure);
    this.uniforms.uTabletRainExposure.value = exposure01;
    this.uniforms.uIntensity.value = Math.max(0, this.exposure);

    // Smoothly damped device-local gravity for casing side/top surfaces.
    this.gravityWorld.set(0, -1, 0);
    if (weather) {
      this.gravityWorld.x += weather.windWorld[0] * 0.05;
      this.gravityWorld.z += weather.windWorld[2] * 0.05;
    }
    this.gravityWorld.normalize();
    this.gravityTarget
      .copy(this.gravityWorld)
      .transformDirection(this.deviceInverse)
      .normalize();

    const g = this.uniforms.uGravity.value;
    g.x = THREE.MathUtils.damp(g.x, this.gravityTarget.x, 2.0, dt);
    g.y = THREE.MathUtils.damp(g.y, this.gravityTarget.y, 2.0, dt);
    g.z = THREE.MathUtils.damp(g.z, this.gravityTarget.z, 2.0, dt);
    if (g.lengthSq() > 1e-4) g.normalize();

    // Display overlay is visible only while there is rain exposure; it is
    // clipped to the quad and fully discards when coverage is zero.
    this.mesh.visible = this.exposure > 0.002 && powerOn;
    void this.seed;
  }

  getDebugState() {
    return {
      system: "shared-procedural-v4",
      exposure: this.exposure,
      activeDrops: this.exposure > 0.002 ? 4 : 0,
      activeTrails: this.exposure > 0.002 ? 2 : 0,
      visible: this.mesh.visible,
      surfaceExposure: this.uniforms.uTabletRainExposure.value as number,
      intensity: this.uniforms.uIntensity.value as number,
      refraction: this.uniforms.uRefraction.value as number,
      speed: this.uniforms.uSpeed.value as number,
      debugMode: this.uniforms.uDebugMode.value as number,
      gravityLocal: this.uniforms.uGravity.value.toArray(),
      gravity2D: [0, -1],
    };
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}