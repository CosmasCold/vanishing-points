"use client";

/**
 * CameraScreenRain — the canonical first-person camera-lens rain effect.
 *
 * Models water sitting directly on the front optical element of a camera lens:
 *  - Soft out-of-focus droplet boundaries (no razor-sharp floating bubble outlines),
 *  - Local 7-tap chromatic micro-bokeh refraction strictly inside droplets,
 *  - Physical Cauchy dispersion (blue refracts slightly more than green, red less),
 *  - Pure scene-light driven optics (refracts & blooms nearby flashlight/lamp light;
 *    never paints pale blue Fresnel halos or white specular dots over black sky).
 */

import { useEffect } from "react";
import { wrapEffect } from "@react-three/postprocessing";
import { useThree } from "@react-three/fiber";
import { Effect, BlendFunction } from "postprocessing";
import * as THREE from "three";
import { PROCEDURAL_DROPLET_GLSL } from "./rain/proceduralDroplets";

export interface CameraScreenRainParams {
  /** Base effect strength (clamped to 0..1). */
  intensity?: number;
  /** Refraction strength (1 = calibrated default). */
  refraction?: number;
  /** Droplet animation speed multiplier. */
  speed?: number;
  /** 0 final composite, 1 normals RG + trail mask B, 2 layer masks, 3 coverage. */
  debugMode?: number;
  /** Camera pitch supplier (radians, positive looks up). */
  getPitch?: () => number;
  /** True indoors / under shelter (stops wet-lens accumulation). */
  isInterior?: () => boolean;
  /** Optional 0..1 weather exposure multiplier (shelter / UI suppression). */
  getExposure?: () => number;
  /** World-space wind vector (kept for API compatibility). */
  wind?: [number, number, number];
}

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uRefraction;
  uniform float uSpeed;
  uniform int uDebugMode;
  uniform vec2 uGravity;
  uniform float uAspect;
  uniform vec2 uResolution;
  uniform float uFlashBoost;

  ${PROCEDURAL_DROPLET_GLSL}

  void mainImage(
    const in vec4 inputColor,
    const in vec2 uv,
    out vec4 outputColor
  ) {
    // Center coordinates so aspect changes never shift droplets asymmetrically.
    vec2 p = vec2((uv.x - 0.5) * uAspect, uv.y - 0.5);
    float height;
    vec2 grad;
    float trailMask;
    vec3 layerMask;
    // Soft 0.24 optical edge feather: water on the front lens element is out of focus.
    rdEvaluateEx(p, uTime * uSpeed, uGravity, uIntensity, 0.24, height, grad, trailMask, layerMask);

    if (uDebugMode == 1) {
      // Raw droplet normals in RG, trail mask in B.
      vec3 nrm = normalize(vec3(grad * 0.85, 1.0));
      outputColor = vec4(clamp(nrm.xy * 0.5 + 0.5, 0.0, 1.0), clamp(trailMask, 0.0, 1.0), 1.0);
      return;
    }
    if (uDebugMode == 2) {
      // Layer separation: micro/static R, medium G, primary runners B.
      outputColor = vec4(clamp(layerMask, 0.0, 1.0), 1.0);
      return;
    }
    if (uDebugMode == 3) {
      float cov = clamp(max(max(layerMask.x, max(layerMask.y, layerMask.z)), max(height * 1.45, trailMask * 0.90)), 0.0, 1.0);
      outputColor = vec4(vec3(cov), 1.0);
      return;
    }

    float baseLuma = dot(inputColor.rgb, vec3(0.299, 0.587, 0.114));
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

    if (coverage <= 0.002) {
      outputColor = inputColor;
      return;
    }

    // Stronger lens-element refraction + local 7-tap chromatic micro-bokeh
    // strictly inside the droplet footprint (0 extra taps outside droplets).
    vec2 lensDuv = duv * 1.28;
    vec2 refrUv = clamp(uv - lensDuv, vec2(0.002), vec2(0.998));
    // Physical Cauchy dispersion: blue bends slightly more than green, red slightly less.
    vec2 cOff = lensDuv * chroma * 1.45;
    vec2 uvR = clamp(refrUv + cOff, vec2(0.002), vec2(0.998));
    vec2 uvB = clamp(refrUv - cOff, vec2(0.002), vec2(0.998));

    vec2 px = 1.0 / max(uResolution, vec2(1.0));
    float blurPx = mix(1.1, 3.0, smoothstep(0.10, 0.85, height));
    vec2 b1 = px * blurPx;
    vec2 b2 = vec2(-b1.x, b1.y);

    vec3 tap0  = texture2D(inputBuffer, refrUv).rgb;
    vec3 tapR0 = texture2D(inputBuffer, uvR).rgb;
    vec3 tapB0 = texture2D(inputBuffer, uvB).rgb;
    vec3 tapR1 = texture2D(inputBuffer, clamp(uvR + b1, vec2(0.002), vec2(0.998))).rgb;
    vec3 tapR2 = texture2D(inputBuffer, clamp(uvR - b1, vec2(0.002), vec2(0.998))).rgb;
    vec3 tapB1 = texture2D(inputBuffer, clamp(uvB + b2, vec2(0.002), vec2(0.998))).rgb;
    vec3 tapB2 = texture2D(inputBuffer, clamp(uvB - b2, vec2(0.002), vec2(0.998))).rgb;

    vec3 refracted;
    refracted.r = tapR0.r * 0.40 + (tapR1.r + tapR2.r) * 0.30;
    refracted.g = tap0.g  * 0.32 + (tapR1.g + tapR2.g + tapB1.g + tapB2.g) * 0.17;
    refracted.b = tapB0.b * 0.40 + (tapB1.b + tapB2.b) * 0.30;

    // Pure optical light transmission: bright scene areas focus softly inside the
    // lower droplet belly, while upper contact edges darken slightly from internal
    // reflection. Zero painted Fresnel ring or fake blue glow over pitch-black sky.
    float refrLuma = dot(refracted, vec3(0.299, 0.587, 0.114));
    float litLuma = max(baseLuma, refrLuma);
    float gradLen = length(grad);
    vec2 gDir = gradLen > 1e-4 ? grad / gradLen : vec2(0.0);

    float lowerFocus = dot(gDir, vec2(0.0, -1.0));
    float edgeBand = smoothstep(0.45, 1.55, gradLen);
    float contactDark = 1.0 - 0.18 * edgeBand * (0.45 + 0.55 * max(-lowerFocus, 0.0));
    float lowerCaustic = 1.0 + 0.30 * max(lowerFocus, 0.0) * edgeBand * smoothstep(0.02, 0.24, litLuma);
    vec3 shadedRefract = refracted * (contactDark * lowerCaustic);

    // Subtle soft lens-bloom reflection ONLY where actual scene light is present.
    vec3 N = normalize(vec3(grad * 0.90, 1.0));
    float softSpec = pow(max(dot(N, normalize(vec3(-0.28, 0.58, 0.76))), 0.0), 28.0);
    float sceneLightGate = smoothstep(0.04, 0.32, litLuma);
    float bodyWeight = smoothstep(0.06, 0.42, height);
    vec3 sceneTint = mix(vec3(0.88, 0.94, 1.0), normalize(refracted + vec3(0.001)) * 1.35, 0.55);
    shadedRefract += sceneTint * softSpec * 0.14 * sceneLightGate * bodyWeight * (0.65 + 0.55 * uFlashBoost);

    float mask = clamp(coverage, 0.0, 0.96);
    vec3 composite = mix(inputColor.rgb, shadedRefract, mask);
    outputColor = vec4(composite, inputColor.a);
  }
`;

const debugOverrides = { debugMode: 0, refraction: 1, speed: 1 };

let activeCamera: THREE.Camera | null = null;
let activeFlashBoost = 0;

function CameraRainCameraBinding() {
  const camera = useThree((state) => state.camera);
  const scene = useThree((state) => state.scene);
  useEffect(() => {
    activeCamera = camera;
    const id = window.setInterval(() => {
      const spot = scene.userData.investigatorFlashlight as THREE.SpotLight | undefined;
      activeFlashBoost = spot?.visible ? Math.min(1, spot.intensity / 650) : 0;
    }, 100);
    return () => {
      window.clearInterval(id);
      if (activeCamera === camera) {
        activeCamera = null;
        activeFlashBoost = 0;
      }
    };
  }, [camera, scene]);
  return null;
}

let publishedDebug: Record<string, unknown> | null = null;

function publishDebug(next: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  publishedDebug = {
    ...next,
    setDebugMode: (mode: number) => {
      debugOverrides.debugMode = Math.max(0, Math.min(3, Math.round(mode)));
    },
    setRefraction: (value: number) => {
      debugOverrides.refraction = Math.max(0, Math.min(2, value));
    },
    setSpeed: (value: number) => {
      debugOverrides.speed = Math.max(0, Math.min(3, value));
    },
  };
  (window as unknown as { __cameraRainDroplets?: unknown }).__cameraRainDroplets =
    publishedDebug;
}

class CameraScreenRainDropletEffectImpl extends Effect {
  private readonly baseIntensity: number;
  private readonly baseRefraction: number;
  private readonly baseSpeed: number;
  private readonly getPitch?: () => number;
  private readonly isInterior?: () => boolean;
  private readonly getExposure?: () => number;
  private readonly wind: [number, number, number] | null;
  private accumulation = 0;

  constructor({
    intensity = 0.85,
    refraction = 1,
    speed = 1,
    debugMode = 0,
    getPitch,
    isInterior,
    getExposure,
    wind,
  }: CameraScreenRainParams = {}) {
    super("CameraRainDropletEffect", fragmentShader, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ["uTime", new THREE.Uniform(0)],
        ["uIntensity", new THREE.Uniform(0)],
        ["uRefraction", new THREE.Uniform(refraction)],
        ["uSpeed", new THREE.Uniform(speed)],
        ["uDebugMode", new THREE.Uniform(debugMode)],
        ["uGravity", new THREE.Uniform(new THREE.Vector2(0, -1))],
        ["uAspect", new THREE.Uniform(16 / 9)],
        ["uResolution", new THREE.Uniform(new THREE.Vector2(1920, 1080))],
        ["uFlashBoost", new THREE.Uniform(0)],
      ]),
    });
    this.baseIntensity = Math.min(1, Math.max(0, intensity));
    this.baseRefraction = refraction;
    this.baseSpeed = speed;
    this.getPitch = getPitch;
    this.isInterior = isInterior;
    this.getExposure = getExposure;
    this.wind = wind ?? null;
    this.uniforms.get("uRefraction")!.value = debugOverrides.refraction || refraction;
    this.uniforms.get("uSpeed")!.value = debugOverrides.speed || speed;
    this.uniforms.get("uDebugMode")!.value = debugMode;
  }

  update(
    renderer: THREE.WebGLRenderer,
    _inputBuffer: THREE.WebGLRenderTarget,
    deltaTime: number,
  ) {
    const dt = Math.min(Math.max(deltaTime, 0), 0.1);
    const uTime = this.uniforms.get("uTime")!;
    const uIntensity = this.uniforms.get("uIntensity")!;
    const uResolution = this.uniforms.get("uResolution")!;
    const uAspect = this.uniforms.get("uAspect")!;
    const uGravity = this.uniforms.get("uGravity")!;
    const uRefraction = this.uniforms.get("uRefraction")!;
    const uSpeed = this.uniforms.get("uSpeed")!;
    const uDebugMode = this.uniforms.get("uDebugMode")!;
    const uFlashBoost = this.uniforms.get("uFlashBoost")!;

    uTime.value += dt;
    renderer.getSize(uResolution.value);
    uAspect.value = uResolution.value.x / Math.max(1, uResolution.value.y);
    uRefraction.value = debugOverrides.refraction;
    uSpeed.value = debugOverrides.speed;
    uDebugMode.value = debugOverrides.debugMode;
    uFlashBoost.value = activeFlashBoost;

    // Exposure: accumulate in rain, clear gradually indoors / under shelter.
    const w = typeof window !== "undefined" ? (window as unknown as Record<string, unknown>) : null;
    let target = 1;
    let interior = false;
    let pitch = 0;
    if (this.getExposure) {
      target = this.getExposure();
      interior = this.isInterior ? Boolean(this.isInterior()) : false;
      pitch = this.getPitch ? this.getPitch() : 0;
    } else if (w) {
      const controls = w.__stElmoCameraControls as
        | { getPitch?: () => number; isInterior?: () => boolean }
        | undefined;
      interior = Boolean(
        w.__stElmoSubsceneActive || w.__stElmoIsInterior || controls?.isInterior?.(),
      );
      pitch = controls?.getPitch?.() ?? 0;
      target =
        w.__tabletOverlayOpen || w.__stkildaPanelOpen || interior ? 0 : 1;
    }
    if (interior) target = 0;
    target = Math.min(1, Math.max(0, target));
    const rate = target > this.accumulation ? 0.9 : 0.38;
    this.accumulation = THREE.MathUtils.damp(this.accumulation, target, rate, dt);
    if (this.accumulation < 0.001 && target === 0) this.accumulation = 0;

    // Keep screen-lens gravity locked cleanly downward so camera yaw/pitch/headbob
    // never rotates or whips the procedural droplet grid across the frame.
    (uGravity.value as THREE.Vector2).set(0, -1);
    void this.wind;
    void activeCamera;

    // Looking up in exposed rain adds a subtle increase in lens wetting.
    const lookUp = !interior && pitch > 0.2 ? 1.06 : 1;
    uIntensity.value = Math.min(1.05, this.baseIntensity * this.accumulation * lookUp);

    publishDebug({
      system: "shared-procedural-v4",
      exposure: this.accumulation,
      wetLens: this.accumulation,
      intensity: uIntensity.value,
      refraction: uRefraction.value,
      speed: uSpeed.value,
      debugMode: uDebugMode.value,
      gravity: [0, -1],
      resolution: [uResolution.value.x, uResolution.value.y],
      time: uTime.value,
    });
  }
}

const CameraScreenRainEffect = wrapEffect(CameraScreenRainDropletEffectImpl);

export function CameraScreenRain(props: CameraScreenRainParams) {
  return (
    <>
      <CameraRainCameraBinding />
      <CameraScreenRainEffect {...props} />
    </>
  );
}

export default CameraScreenRain;