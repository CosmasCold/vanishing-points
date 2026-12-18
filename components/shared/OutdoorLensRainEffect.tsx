"use client";

import React, { forwardRef, useEffect, useMemo } from "react";
import * as THREE from "three";
import { BlendFunction, Effect } from "postprocessing";
import { wrapEffect } from "@react-three/postprocessing";

const OUTDOOR_LENS_RAIN_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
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

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float trackPathX(float y, float baseTrackX, float seed) {
    return baseTrackX
      + sin(y * 8.5 + seed * 23.0) * 0.0018
      + sin(y * 27.0 + seed * 47.0) * 0.00055
      + sin(y * 58.0 + seed * 11.0) * 0.00018;
  }

  vec4 computeRivulet(vec2 uv, vec2 aspect, float t, float trackX, float seed, float delay, float speedMult) {
    float localTime = max(0.0, t - delay) + hash11(seed * 31.7) * 8.0;
    float cyclePeriod = mix(2.8, 6.0, hash11(seed * 43.1));
    float rawCycle = localTime / cyclePeriod;
    float cycleIdx = floor(rawCycle);
    float cycleFrac = fract(rawCycle);

    float slip = mix(cycleFrac, smoothstep(0.12, 0.88, cycleFrac), 0.72);
    float fallDistance = (cycleIdx + slip) * mix(0.18, 0.32, hash11(seed * 27.9)) * speedMult;

    float yHead = 1.06 - mod(fallDistance, 1.35);
    float headActive = step(-0.15, yHead) * step(yHead, 1.08);
    float passIdx = floor(fallDistance / 1.35);

    float baseTrackX = trackX + (hash11(seed * 92.3 + passIdx) - 0.5) * 0.045;
    float headRadius = mix(0.0058, 0.0102, hash11(seed * 11.3 + passIdx * 3.7));
    float headX = trackPathX(yHead, baseTrackX, seed);

    vec2 headDelta = vec2((uv.x - headX) * aspect.x, (uv.y - yHead) * aspect.y);
    float shapeY = headDelta.y * 0.72;
    float headDist = length(vec2(headDelta.x, shapeY));
    float headMask = (1.0 - smoothstep(headRadius * 0.64, headRadius, headDist)) * headActive;

    float trailAge = uv.y - yHead;
    float trailCenter = trackPathX(uv.y, baseTrackX, seed);
    float trailDist = abs(uv.x - trailCenter) * aspect.x;

    float edgeWobble = (noise(vec2(uv.y * 42.0, seed * 17.3 + passIdx)) - 0.5) * headRadius * 0.28;
    float clearWidth = headRadius * 0.82 + edgeWobble;
    float channelAgeFade = smoothstep(-headRadius * 0.2, headRadius * 0.6, trailAge)
                         * (1.0 - smoothstep(0.42, 0.98, trailAge));
    float clearChannel = (1.0 - smoothstep(clearWidth * 0.55, clearWidth, trailDist))
                       * channelAgeFade * headActive;

    float cellH1 = mix(0.020, 0.036, hash11(seed * 61.4));
    float cellIdx1 = floor(uv.y / cellH1);
    float cellSeed1 = hash11(cellIdx1 * 19.3 + seed * 53.0 + passIdx * 7.1);
    float beadY1 = (cellIdx1 + 0.22 + cellSeed1 * 0.56) * cellH1;
    float beadAge1 = beadY1 - yHead;
    float beadEligible1 = smoothstep(headRadius * 2.2, headRadius * 3.4, beadAge1)
                        * (1.0 - smoothstep(0.48, 0.95, beadAge1))
                        * step(0.30, cellSeed1) * headActive;

    float beadX1 = trackPathX(beadY1, baseTrackX, seed)
                 + (hash11(cellSeed1 * 81.7) - 0.5) * headRadius * 0.72 / aspect.x;
    vec2 beadDelta1 = vec2((uv.x - beadX1) * aspect.x, (uv.y - beadY1) * aspect.y);
    float beadRadius1 = mix(0.0010, 0.0029, hash11(cellSeed1 * 24.8));
    float beadDist1 = length(beadDelta1);
    float beadMask1 = (1.0 - smoothstep(beadRadius1 * 0.5, beadRadius1, beadDist1)) * beadEligible1;

    float cellH2 = mix(0.009, 0.015, hash11(seed * 29.1));
    float cellIdx2 = floor(uv.y / cellH2);
    float cellSeed2 = hash11(cellIdx2 * 37.9 + seed * 71.3 + passIdx * 11.3);
    float beadY2 = (cellIdx2 + 0.18 + cellSeed2 * 0.64) * cellH2;
    float beadAge2 = beadY2 - yHead;
    float beadEligible2 = smoothstep(headRadius * 1.9, headRadius * 3.0, beadAge2)
                        * (1.0 - smoothstep(0.38, 0.85, beadAge2))
                        * step(0.56, cellSeed2) * headActive;

    float beadX2 = trackPathX(beadY2, baseTrackX, seed)
                 + (hash11(cellSeed2 * 63.1) - 0.5) * headRadius * 0.95 / aspect.x;
    vec2 beadDelta2 = vec2((uv.x - beadX2) * aspect.x, (uv.y - beadY2) * aspect.y);
    float beadRadius2 = mix(0.0005, 0.00135, hash11(cellSeed2 * 41.2));
    float beadDist2 = length(beadDelta2);
    float beadMask2 = (1.0 - smoothstep(beadRadius2 * 0.45, beadRadius2, beadDist2)) * beadEligible2;

    vec2 norm = vec2(0.0);
    if (headDist < headRadius && headDist > 0.0001) {
      norm += (vec2(headDelta.x, shapeY) / headRadius)
            * sqrt(clamp(1.0 - headDist / headRadius, 0.0, 1.0)) * headActive;
    }
    if (beadDist1 < beadRadius1 && beadDist1 > 0.0001) {
      norm += (beadDelta1 / beadRadius1)
            * sqrt(clamp(1.0 - beadDist1 / beadRadius1, 0.0, 1.0)) * beadMask1 * 0.65;
    }
    if (beadDist2 < beadRadius2 && beadDist2 > 0.0001) {
      norm += (beadDelta2 / beadRadius2)
            * sqrt(clamp(1.0 - beadDist2 / beadRadius2, 0.0, 1.0)) * beadMask2 * 0.48;
    }

    float totalWater = clamp(headMask * 0.88 + beadMask1 * 0.85 + beadMask2 * 0.65, 0.0, 1.0);
    float wipeField = clamp(headMask + clearChannel * 0.92, 0.0, 1.0);

    return vec4(norm, totalWater, wipeField);
  }

  vec3 computeStaticBeads(vec2 uv, vec2 aspect) {
    vec2 grid1 = uv * vec2(16.0 * aspect.x, 16.0 * aspect.y);
    vec2 id1 = floor(grid1);
    vec2 p1 = fract(grid1) - 0.5;
    vec2 rnd1 = hash22(id1);
    p1 += (rnd1 - 0.5) * 0.65;

    vec2 p1Screen = vec2(p1.x / (16.0 * aspect.x), p1.y / (16.0 * aspect.y)) * aspect;
    p1Screen.y += abs(p1Screen.x) * 0.12;
    p1Screen.x *= mix(0.88, 1.16, rnd1.y);
    float r1 = mix(0.0025, 0.009, rnd1.x * rnd1.x);
    float d1 = length(p1Screen);
    float h1 = clamp(1.0 - d1 / r1, 0.0, 1.0);
    float mask1 = smoothstep(0.0, 0.22, h1) * step(rnd1.y, 0.56);
    vec2 norm1 = (d1 > 0.0001) ? (p1Screen / r1) * sqrt(h1) * mask1 : vec2(0.0);

    vec2 grid2 = uv * vec2(32.0 * aspect.x, 32.0 * aspect.y) + vec2(0.43, 0.57);
    vec2 id2 = floor(grid2);
    vec2 p2 = fract(grid2) - 0.5;
    vec2 rnd2 = hash22(id2);
    p2 += (rnd2 - 0.5) * 0.75;

    vec2 p2Screen = vec2(p2.x / (32.0 * aspect.x), p2.y / (32.0 * aspect.y)) * aspect;
    p2Screen.y *= mix(0.85, 1.18, rnd2.y);
    float r2 = mix(0.0012, 0.0042, rnd2.x * rnd2.x);
    float d2 = length(p2Screen);
    float h2 = clamp(1.0 - d2 / r2, 0.0, 1.0);
    float mask2 = smoothstep(0.0, 0.3, h2) * step(rnd2.y, 0.58);
    vec2 norm2 = (d2 > 0.0001) ? (p2Screen / r2) * sqrt(h2) * mask2 : vec2(0.0);

    return vec3(norm1 * 0.85 + norm2 * 0.6, clamp(mask1 + mask2, 0.0, 1.0));
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    if (uIntensity <= 0.001) {
      outputColor = inputColor;
      return;
    }

    float aspectVal = uResolution.x / uResolution.y;
    vec2 aspect = vec2(aspectVal, 1.0);
    float t = uTime;

    vec4 r1  = computeRivulet(uv, aspect, t, 0.06, 0.12, 0.2, 1.15);
    vec4 r2  = computeRivulet(uv, aspect, t, 0.14, 0.78, 1.8, 0.95);
    vec4 r3  = computeRivulet(uv, aspect, t, 0.22, 0.34, 0.5, 1.25);
    vec4 r4  = computeRivulet(uv, aspect, t, 0.31, 0.91, 2.7, 0.88);
    vec4 r5  = computeRivulet(uv, aspect, t, 0.40, 0.45, 1.1, 1.35);
    vec4 r6  = computeRivulet(uv, aspect, t, 0.49, 0.19, 3.4, 1.05);
    vec4 r7  = computeRivulet(uv, aspect, t, 0.58, 0.63, 0.8, 1.20);
    vec4 r8  = computeRivulet(uv, aspect, t, 0.67, 0.82, 2.1, 0.92);
    vec4 r9  = computeRivulet(uv, aspect, t, 0.75, 0.27, 0.3, 1.40);
    vec4 r10 = computeRivulet(uv, aspect, t, 0.83, 0.54, 1.6, 1.10);
    vec4 r11 = computeRivulet(uv, aspect, t, 0.90, 0.39, 2.9, 0.85);
    vec4 r12 = computeRivulet(uv, aspect, t, 0.97, 0.71, 0.6, 1.30);

    vec2 rivNorm = r1.xy + r2.xy + r3.xy + r4.xy + r5.xy + r6.xy
                 + r7.xy + r8.xy + r9.xy + r10.xy + r11.xy + r12.xy;
    float rivWater = clamp(
      r1.z + r2.z + r3.z + r4.z + r5.z + r6.z +
      r7.z + r8.z + r9.z + r10.z + r11.z + r12.z, 0.0, 1.0
    );
    float rivWipe = clamp(
      r1.w + r2.w + r3.w + r4.w + r5.w + r6.w +
      r7.w + r8.w + r9.w + r10.w + r11.w + r12.w, 0.0, 1.0
    );

    vec3 beads = computeStaticBeads(uv, aspect);
    vec2 waterNorm = (rivNorm + beads.xy) * uIntensity;
    float totalWater = clamp((rivWater + beads.z) * uIntensity, 0.0, 1.0);

    vec2 refractOffset = waterNorm * 0.013 * uIntensity;
    vec2 uvR = clamp(uv - refractOffset, vec2(0.002), vec2(0.998));
    vec2 uvG = clamp(uv - refractOffset, vec2(0.002), vec2(0.998));
    vec2 uvB = clamp(uv - refractOffset, vec2(0.002), vec2(0.998));

    vec3 sceneColor = vec3(
      texture2D(inputBuffer, uvR).r,
      texture2D(inputBuffer, uvG).g,
      texture2D(inputBuffer, uvB).b
    );

    vec3 moonLight = normalize(vec3(-0.4, 0.85, 0.7));
    vec3 streetLight = normalize(vec3(0.5, -0.4, 0.6));
    vec3 surfaceN = normalize(vec3(-waterNorm * 5.2, 1.0));

    float spec1 = pow(max(dot(surfaceN, moonLight), 0.0), 110.0);
    float spec2 = pow(max(dot(surfaceN, streetLight), 0.0), 45.0) * 0.6;
    float highlight = (spec1 + spec2) * totalWater * 0.30;
    float hotspot = pow(max(dot(surfaceN, moonLight), 0.0), 260.0) * totalWater * 0.34;
    float meniscusShadow = smoothstep(0.05, 0.6, length(waterNorm)) * totalWater * 0.14;

    vec3 finalColor = sceneColor * (1.0 - meniscusShadow)
                    + vec3(0.92, 0.96, 1.0) * highlight
                    + vec3(1.0) * hotspot;

    float grain = (hash12(uv * uResolution + fract(t) * 100.0) - 0.5) * 0.018 * uIntensity;
    finalColor += grain;

    outputColor = vec4(finalColor, inputColor.a);
  }
`;

export interface OutdoorLensRainParams {
  intensity?: number;
  getExposure?: () => number;
  isInterior?: () => boolean;
}

export class OutdoorLensRainEffect extends Effect {
  private baseIntensity: number;
  private getExposure?: () => number;
  private isInterior?: () => boolean;
  private accumulation = 0;

  constructor(params: OutdoorLensRainParams = {}) {
    const { intensity = 1.0, getExposure, isInterior } = params;
    super("OutdoorLensRainEffect", OUTDOOR_LENS_RAIN_SHADER, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ["uTime", new THREE.Uniform(0)],
        ["uIntensity", new THREE.Uniform(0)],
        ["uResolution", new THREE.Uniform(new THREE.Vector2(1920, 1080))],
      ]),
    });
    this.baseIntensity = Math.min(1, Math.max(0, intensity));
    this.getExposure = getExposure;
    this.isInterior = isInterior;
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

    uTime.value += dt;
    renderer.getSize(uResolution.value);

    let target = 1;
    if (this.getExposure) {
      target = this.getExposure();
    }
    if (this.isInterior && this.isInterior()) {
      target = 0;
    }
    target = Math.min(1, Math.max(0, target));

    // Smoothly damp over ~0.6-0.9s
    const rate = target > this.accumulation ? 1.4 : 1.1;
    this.accumulation = THREE.MathUtils.damp(this.accumulation, target, rate, dt);
    if (this.accumulation < 0.001 && target === 0) this.accumulation = 0;

    uIntensity.value = Math.min(1.0, this.baseIntensity * this.accumulation);
  }
}

const OutdoorLensRainWrapped = wrapEffect(OutdoorLensRainEffect);

export interface OutdoorLensRainProps {
  intensity?: number;
  getExposure?: () => number;
  isInterior?: () => boolean;
  enabled?: boolean;
}

export const OutdoorLensRain = forwardRef<OutdoorLensRainEffect, OutdoorLensRainProps>(
  function OutdoorLensRain({ intensity = 1.0, getExposure, isInterior, enabled = true }, ref) {
    const effect = useMemo(
      () => new OutdoorLensRainEffect({ intensity, getExposure, isInterior }),
      [intensity, getExposure, isInterior],
    );

    useEffect(() => {
      return () => {
        effect.dispose();
      };
    }, [effect]);

    if (!enabled) return null;
    return <primitive ref={ref} object={effect} dispose={null} />;
  },
);

export default OutdoorLensRain;
