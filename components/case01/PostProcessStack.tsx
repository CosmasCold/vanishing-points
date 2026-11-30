"use client";

import React, { useMemo, useState } from "react";
import { wrapEffect } from "@react-three/postprocessing";
import { Effect, BlendFunction } from "postprocessing";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import SharedPostProcessing, { ScenePostProfile, ScenePostPreset } from "@/components/shared/SharedPostProcessing";
import { type EffectComposer as PostprocessingComposer } from "postprocessing";
import { setStElmoRenderTarget, getStElmoRenderTarget } from "./lifecycle/StElmoShaderWarmup";

export interface PostProcessStackProps {
  preset?: ScenePostPreset;
  enableDroplets?: boolean;
  dropletIntensity?: number;
  bloomThreshold?: number;
  bloomIntensity?: number;
  bloomSmoothing?: number;
  bloomRadius?: number;
}

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uWetLensAccum;
  uniform vec2 uResolution;

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float getCondensationFog(vec2 uv, vec2 aspect, float t) {
    vec2 centered = uv - 0.5;
    float dCenter = length(centered * vec2(aspect.x * 0.85, 1.0));
    float edgeVignette = smoothstep(0.34, 0.82, dCenter);
    edgeVignette = pow(edgeVignette, 2.0);

    float grain = hash12(floor(uv * vec2(36.0 * aspect.x, 36.0))) * 0.018;
    float condensation = edgeVignette * (0.85 + grain);
    return clamp(condensation * 0.20, 0.0, 0.16);
  }

  vec4 computeRivulet(vec2 uv, vec2 aspect, float t, float trackX, float seed, float delay, float speedMult) {
    float localTime = t + seed * 19.31 + delay;
    
    float cyclePeriod = mix(2.4, 4.2, hash11(seed * 43.1));
    float rawCycle = localTime / cyclePeriod;
    float cycleIdx = floor(rawCycle);
    float cycleFrac = fract(rawCycle);
    
    float slip = smoothstep(0.48, 0.94, cycleFrac);
    float fallDistance = (cycleIdx + slip) * mix(0.20, 0.34, hash11(seed * 27.9)) * speedMult;
    
    float yHead = 1.06 - mod(fallDistance, 1.35);
    float headActive = step(-0.15, yHead) * step(yHead, 1.08);

    float meander = sin(uv.y * 6.5 + seed * 23.0 + t * 0.12) * 0.0022
                  + sin(uv.y * 16.0 + seed * 37.0 - t * 0.06) * 0.0009;

    float headRadius = mix(0.011, 0.019, hash11(seed * 11.3));
    float headX = trackX + sin(yHead * 6.5 + seed * 23.0 + t * 0.12) * 0.0022;
    vec2 headDelta = vec2((uv.x - headX) * aspect.x, (uv.y - yHead) * aspect.y);

    float shapeY = headDelta.y > 0.0 ? headDelta.y * 2.0 : headDelta.y * 0.95;
    float headDist = length(vec2(headDelta.x, shapeY));
    float headMask = smoothstep(headRadius, headRadius * 0.22, headDist) * headActive;

    float trailAge = uv.y - yHead;
    float maxTrail = mix(0.25, 0.50, hash11(seed * 9.7));
    float trailCenter = trackX + meander;
    float trailDist = abs(uv.x - trailCenter) * aspect.x;

    float trailWidth = headRadius * 0.48 * mix(0.35, 1.0, clamp(1.0 - (trailAge / maxTrail), 0.0, 1.0));
    float trailMask = smoothstep(trailWidth, trailWidth * 0.20, trailDist)
                    * smoothstep(0.0, 0.02, trailAge)
                    * (1.0 - smoothstep(maxTrail * 0.70, maxTrail, trailAge))
                    * headActive;

    float cellH = 0.065 + seed * 0.025;
    float cellIdx = floor(uv.y / cellH);
    float cellSeed = hash11(cellIdx * 19.3 + seed * 53.0);
    float beadY = (cellIdx + 0.3 + cellSeed * 0.4) * cellH;
    float beadAge = beadY - yHead;
    float beadEligible = step(0.025, beadAge) * (1.0 - smoothstep(maxTrail * 0.82, maxTrail, beadAge)) * step(0.50, cellSeed) * headActive;

    float beadX = trackX + sin(beadY * 6.5 + seed * 23.0 + t * 0.12) * 0.0022;
    vec2 beadDelta = vec2((uv.x - beadX) * aspect.x, (uv.y - beadY) * aspect.y);
    float beadRadius = mix(0.0035, 0.0075, cellSeed);
    float beadDist = length(beadDelta);
    float beadMask = smoothstep(beadRadius, beadRadius * 0.25, beadDist) * beadEligible;

    vec2 norm = vec2(0.0);
    if (headDist < headRadius && headDist > 0.0001) {
      norm += (vec2(headDelta.x, shapeY) / headRadius) * sqrt(clamp(1.0 - headDist / headRadius, 0.0, 1.0)) * headActive;
    }
    if (trailDist < trailWidth && trailDist > 0.0001) {
      float normTrailX = clamp((uv.x - trailCenter) * aspect.x / max(trailWidth, 0.0001), -1.0, 1.0);
      norm.x += normTrailX * trailMask * 0.28;
    }
    if (beadDist < beadRadius && beadDist > 0.0001) {
      norm += (beadDelta / beadRadius) * sqrt(clamp(1.0 - beadDist / beadRadius, 0.0, 1.0)) * beadMask * 0.65;
    }

    float totalWater = clamp(headMask + trailMask * 0.35 + beadMask, 0.0, 1.0);
    float wipeField = clamp(headMask * 1.5 + trailMask * 1.25, 0.0, 1.0);

    return vec4(norm, totalWater, wipeField);
  }

  vec3 computeSparseStaticBeads(vec2 uv, vec2 aspect) {
    vec2 grid1 = uv * vec2(11.0 * aspect.x, 11.0 * aspect.y);
    vec2 id1 = floor(grid1);
    vec2 p1 = fract(grid1) - 0.5;
    vec2 rnd1 = hash22(id1);
    p1 += (rnd1 - 0.5) * 0.50;

    vec2 p1Screen = vec2(p1.x / (11.0 * aspect.x), p1.y / (11.0 * aspect.y)) * aspect;
    p1Screen.y += abs(p1Screen.x) * 0.08;
    float r1 = mix(0.004, 0.008, rnd1.x);
    float d1 = length(p1Screen);
    float h1 = clamp(1.0 - d1 / r1, 0.0, 1.0);
    float mask1 = smoothstep(0.0, 0.25, h1) * step(0.84, rnd1.y);
    vec2 norm1 = (d1 > 0.0001) ? (p1Screen / r1) * sqrt(h1) * mask1 : vec2(0.0);

    vec2 grid2 = uv * vec2(22.0 * aspect.x, 22.0 * aspect.y) + vec2(0.37, 0.63);
    vec2 id2 = floor(grid2);
    vec2 p2 = fract(grid2) - 0.5;
    vec2 rnd2 = hash22(id2);
    p2 += (rnd2 - 0.5) * 0.60;

    vec2 p2Screen = vec2(p2.x / (22.0 * aspect.x), p2.y / (22.0 * aspect.y)) * aspect;
    float r2 = mix(0.0025, 0.005, rnd2.x);
    float d2 = length(p2Screen);
    float h2 = clamp(1.0 - d2 / r2, 0.0, 1.0);
    float mask2 = smoothstep(0.0, 0.30, h2) * step(0.90, rnd2.y);
    vec2 norm2 = (d2 > 0.0001) ? (p2Screen / r2) * sqrt(h2) * mask2 : vec2(0.0);

    return vec3(norm1 * 0.85 + norm2 * 0.55, clamp(mask1 + mask2, 0.0, 1.0));
  }

  void mainImage(
    const in vec4 inputColor,
    const in vec2 uv,
    out vec4 outputColor
  ) {
    if (uIntensity <= 0.001) {
      outputColor = inputColor;
      return;
    }

    float aspectVal = uResolution.x / max(uResolution.y, 1.0);
    vec2 aspect = vec2(aspectVal, 1.0);
    float t = uTime;

    vec4 r1 = computeRivulet(uv, aspect, t, 0.08, 0.12, 0.2, 1.15);
    vec4 r2 = computeRivulet(uv, aspect, t, 0.20, 0.78, 1.8, 0.95);
    vec4 r3 = computeRivulet(uv, aspect, t, 0.34, 0.34, 0.5, 1.25);
    vec4 r4 = computeRivulet(uv, aspect, t, 0.48, 0.91, 2.7, 0.88);
    vec4 r5 = computeRivulet(uv, aspect, t, 0.62, 0.45, 1.1, 1.35);
    vec4 r6 = computeRivulet(uv, aspect, t, 0.76, 0.19, 3.4, 1.05);
    vec4 r7 = computeRivulet(uv, aspect, t, 0.88, 0.63, 0.8, 1.20);
    vec4 r8 = computeRivulet(uv, aspect, t, 0.96, 0.82, 2.1, 0.92);

    vec2 rivNorm = r1.xy + r2.xy + r3.xy + r4.xy + r5.xy + r6.xy + r7.xy + r8.xy;
    float rivWater = clamp(
      r1.z + r2.z + r3.z + r4.z + r5.z + r6.z + r7.z + r8.z, 0.0, 1.0
    );
    float rivWipe = clamp(
      r1.w + r2.w + r3.w + r4.w + r5.w + r6.w + r7.w + r8.w, 0.0, 1.0
    );

    vec3 beads = computeSparseStaticBeads(uv, aspect);
    float wipeFactor = 1.0 - rivWipe * 0.92;
    vec2 waterNorm = rivNorm + beads.xy * wipeFactor;
    float totalWater = clamp(rivWater + beads.z * wipeFactor, 0.0, 1.0);

    vec2 wetDropNorm = vec2(0.0);
    float wetDropWater = 0.0;
    if (uWetLensAccum > 0.001) {
      for (int d = 0; d < 3; d++) {
        float dSeed = float(d) * 19.37 + 3.14;
        float dSpeed = mix(0.18, 0.28, hash11(dSeed));
        float dCycle = (t * dSpeed + dSeed * 2.3);
        float dFall = fract(dCycle);
        float dX = mix(0.22, 0.78, hash11(dSeed * 7.9));
        float dY = 1.06 - dFall * 1.30;
        vec2 dDelta = vec2((uv.x - dX) * aspect.x, (uv.y - dY) * aspect.y);
        float dDist = length(dDelta);
        float dRadius = mix(0.016, 0.026, hash11(dSeed * 13.5));
        if (dDist < dRadius) {
          float dProf = sqrt(max(0.0, 1.0 - pow(dDist / dRadius, 2.0)));
          vec2 dN = (dDist > 0.0001 ? (dDelta / dDist) : vec2(0.0)) * dProf;
          wetDropNorm += dN * uWetLensAccum;
          wetDropWater += dProf * uWetLensAccum;
        }
      }
    }

    waterNorm += wetDropNorm;
    totalWater = clamp(totalWater + wetDropWater, 0.0, 1.0);

    float normLen = length(waterNorm);
    float mask = clamp(normLen * 3.0 + totalWater * 0.85, 0.0, 1.0) * uIntensity;

    vec2 baseDistortion = waterNorm * (0.026 * uIntensity) + wetDropNorm * (0.016 * uWetLensAccum);
    float dispersionStrength = (0.007 + 0.005 * normLen) * uIntensity;
    vec2 chromOffset = waterNorm * dispersionStrength;
    vec2 radialDir = (uv - 0.5) * aspect;
    vec2 radialDispersion = radialDir * (0.004 * normLen * uIntensity);
    vec2 totalDispersion = chromOffset + radialDispersion;

    vec2 uvR = clamp(uv - baseDistortion - totalDispersion * 1.5, vec2(0.001), vec2(0.999));
    vec2 uvG = clamp(uv - baseDistortion, vec2(0.001), vec2(0.999));
    vec2 uvB = clamp(uv - baseDistortion + totalDispersion * 1.5, vec2(0.001), vec2(0.999));

    vec3 refracted;
    refracted.r = texture2D(inputBuffer, uvR).r;
    refracted.g = texture2D(inputBuffer, uvG).g;
    refracted.b = texture2D(inputBuffer, uvB).b;

    vec3 moonLight = normalize(vec3(-0.35, 0.75, 0.65));
    vec3 streetLight = normalize(vec3(0.35, -0.25, 0.70));
    vec3 surfaceN = normalize(vec3(-waterNorm * 4.2, 1.0));

    float spec1 = pow(max(dot(surfaceN, moonLight), 0.0), 48.0);
    float spec2 = pow(max(dot(surfaceN, streetLight), 0.0), 24.0) * 0.5;
    float hotspot = pow(max(dot(surfaceN, moonLight), 0.0), 140.0) * 1.4;

    float fresnelRim = pow(clamp(normLen * 1.1, 0.0, 1.0), 1.8) * totalWater;

    float sceneLum = dot(inputColor.rgb, vec3(0.299, 0.587, 0.114));
    float lightVisibility = clamp(sceneLum * 2.5 + 0.18, 0.12, 1.0);

    float highlight = (spec1 + spec2) * totalWater * lightVisibility;
    hotspot = hotspot * totalWater * lightVisibility;
    
    float meniscusShadow = smoothstep(0.06, 0.60, normLen) * totalWater * 0.22 * clamp(sceneLum * 2.5, 0.0, 1.0);

    vec3 specColor = vec3(
      highlight * 0.90 + hotspot + fresnelRim * 0.12 * (1.0 + totalDispersion.x * 15.0),
      highlight * 0.95 + hotspot + fresnelRim * 0.14,
      highlight * 1.10 + hotspot + fresnelRim * 0.18 * (1.0 - totalDispersion.x * 15.0)
    ) * lightVisibility;

    vec3 composite = mix(inputColor.rgb, refracted, clamp(mask * 0.82, 0.0, 0.92));
    composite = composite * (1.0 - meniscusShadow) + specColor;

    float baseFog = getCondensationFog(uv, aspect, t);
    float activeFog = baseFog * (1.0 - smoothstep(0.04, 0.88, rivWipe)) * uIntensity;
    vec3 fogScattering = mix(vec3(0.38, 0.44, 0.52), inputColor.rgb * 1.3, 0.30);
    composite = mix(composite, composite * 0.78 + fogScattering * 0.32, activeFog);

    outputColor = vec4(composite, inputColor.a);
  }
`;

class CameraRainDropletEffectImpl extends Effect {
  constructor({ intensity = 1.0 }: { intensity?: number } = {}) {
    super("CameraRainDropletEffect", fragmentShader, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ["uTime", new THREE.Uniform(0)],
        ["uIntensity", new THREE.Uniform(intensity)],
        ["uWetLensAccum", new THREE.Uniform(0)],
        ["uResolution", new THREE.Uniform(new THREE.Vector2(1920, 1080))],
      ]),
    });
  }

  update(
    renderer: THREE.WebGLRenderer,
    _inputBuffer: THREE.WebGLRenderTarget,
    deltaTime: number,
  ) {
    const uTime = this.uniforms.get("uTime");
    const uResolution = this.uniforms.get("uResolution");
    const uWetLens = this.uniforms.get("uWetLensAccum");

    if (uTime) {
      uTime.value += deltaTime;
    }

    if (uResolution) {
      renderer.getSize(uResolution.value);
    }

    if (uWetLens) {
      const controls = window as unknown as {
        __stElmoCameraControls?: {
          getPitch?: () => number;
          isInterior?: () => boolean;
        };
        __stElmoSubsceneActive?: boolean;
        __stElmoIsInterior?: boolean;
      };
      const isInterior = Boolean(
        controls.__stElmoSubsceneActive ||
          controls.__stElmoIsInterior ||
          controls.__stElmoCameraControls?.isInterior?.(),
      );
      const pitch = controls.__stElmoCameraControls?.getPitch?.() ?? 0;
      const lookingUp = !isInterior && pitch > 0.2094;
      if (lookingUp) {
        uWetLens.value = Math.min(1.0, uWetLens.value + deltaTime * 0.95);
      } else {
        uWetLens.value = Math.max(0.0, uWetLens.value - deltaTime / 3.5);
      }
    }
  }
}

const RainDroplets = wrapEffect(CameraRainDropletEffectImpl);

export default function PostProcessStack({
  preset,
  enableDroplets = true,
  dropletIntensity = 1.75,
  bloomThreshold = 0.80,
  bloomIntensity = 0.18,
  bloomSmoothing = 0.38,
  bloomRadius = 0.72,
}: PostProcessStackProps) {
  const [isInterior, setIsInterior] = useState(false);
  const composerRef = React.useRef<PostprocessingComposer | null>(null);

  React.useEffect(() => {
    if (composerRef.current) {
      const composer = composerRef.current;
      (window as unknown as { __stElmoEffectComposer?: unknown }).__stElmoEffectComposer = composer;
      setStElmoRenderTarget(composer.inputBuffer);
    }
    return () => {
      delete (window as unknown as { __stElmoEffectComposer?: unknown }).__stElmoEffectComposer;
      setStElmoRenderTarget(null);
    };
  }, []);

  useFrame(() => {
    if (composerRef.current && !getStElmoRenderTarget()) {
      setStElmoRenderTarget(composerRef.current.inputBuffer);
    }
    if (preset) return;
    const controls = typeof window !== "undefined" ? (window as any) : undefined;
    if (!controls) return;
    const active = Boolean(
      controls.__stElmoSubsceneActive ||
        controls.__stElmoIsInterior ||
        controls.__stElmoCameraControls?.isInterior?.(),
    );
    if (active !== isInterior) {
      setIsInterior(active);
    }
  });

  const effectivePreset: ScenePostPreset = preset ?? (isInterior ? "keeper" : "stElmo");

  const overrides = useMemo<Partial<ScenePostProfile>>(
    () => ({
      bloom: {
        enabled: true,
        luminanceThreshold: bloomThreshold,
        luminanceSmoothing: bloomSmoothing,
        intensity: bloomIntensity,
        radius: bloomRadius,
      },
    }),
    [bloomThreshold, bloomSmoothing, bloomIntensity, bloomRadius],
  );

  return (
    <SharedPostProcessing
      composerRef={composerRef}
      preset={effectivePreset}
      overrides={overrides}
      prePasses={enableDroplets ? <RainDroplets intensity={dropletIntensity} /> : null}
      autofocus
      depthOfField={{
        enabled: true,
        focusDistance: 4.5,
        focalLength: 0.046,
        bokehScale: 0.65,
      }}
    />
  );
}

export const HorrorPostProcessing = PostProcessStack;
