"use client";

import React, { forwardRef, useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, Effect, EffectAttribute, type BloomEffect } from "postprocessing";
import { EffectGroup } from "@react-three/postprocessing";
import { GpuEyeAdaptation } from "./GpuEyeAdaptation";
import { CINEMATIC_DEFAULTS, cinematicFeatureEnabled, cinematicValue, type CinematicSettings } from "@/lib/cinematics/cinematicSettings";

export const UNIFIED_SENSOR_FRAGMENT_SHADER = /* glsl */ `
  uniform float uExposure;
  uniform sampler2D uAdaptedExposure;
  uniform float uBarrelDistortion;
  uniform float uContrast;
  uniform float uSaturation;
  uniform vec3 uShadowTint;
  uniform vec3 uMidtoneTint;
  uniform vec3 uHighlightTint;
  uniform float uNoirVignetteStrength;
  uniform sampler2D uOpticalBloom;
  uniform float uHasOpticalBloom;
  uniform vec4 uHalation; // intensity, threshold, warmth, spread in pixels
  uniform float uVignetteFalloff;
  uniform float uDirtThreshold;
  uniform float uTonalSeparation;
  uniform float uHighlightShoulder;
  uniform float uPeripheralSoftness;
  uniform vec2 uShadowShape; // depth, protected near-black range
  uniform vec4 uCoastalFog; // extinction, height falloff, base height, max path
  uniform vec3 uAtmosphereCamera;
  uniform vec3 uCoastalFogColor;

  // --- Cinematic optics extensions -------------------------------------------
  uniform float uMicroGI;
  uniform float uAnamorphicIntensity;
  uniform float uAnamorphicThreshold;
  uniform float uAberrationStrength;
  uniform float uMotionBlurStrength;
  uniform mat4 uPrevViewProjection;
  uniform mat4 uInvViewProjection;

  float sceneLuma(vec3 c) {
    return dot(c, vec3(0.2126, 0.7152, 0.0722));
  }

  float sensorCoverage(vec2 uv) {
    return step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  }

  vec3 opticalTap(vec2 uv) {
    vec2 halfTexel = 0.5 / resolution;
    // Unobserved light outside the sensor contributes no energy. Clamping
    // flare taps alone repeats a bright border texel into a long streak.
    return texture2D(inputBuffer, clamp(uv, halfTexel, 1.0 - halfTexel)).rgb * sensorCoverage(uv);
  }

  // Low-cost screen-space indirect light: four rotated neighbour taps of the
  // already-resolved scene. Depth ordering rejects occluders, so a bright lamp
  // washes its light into adjacent shadowed geometry without raymarching.
  vec3 sampleMicroGI(vec2 uv, float centerViewZ, vec2 offset) {
    vec2 dirs[4];
    dirs[0] = vec2( 0.92,  0.39);
    dirs[1] = vec2(-0.39,  0.92);
    dirs[2] = vec2(-0.92, -0.39);
    dirs[3] = vec2( 0.39, -0.92);

    vec3 accum = vec3(0.0);
    float weightSum = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 sampleUv = uv + dirs[i] * offset;
      vec2 tapUv = clamp(sampleUv, 0.5 / resolution, 1.0 - 0.5 / resolution);
      float tapDepth = texture2D(depthBuffer, tapUv).r;
      float tapViewZ = getViewZ(tapDepth);
      // View Z is negative. Smooth rejection avoids binary silhouettes and
      // excludes samples on unrelated surfaces on either side of the fragment.
      float depthWeight = 1.0 - smoothstep(0.0, 0.45, abs(tapViewZ - centerViewZ));
      vec3 tapColor = texture2D(inputBuffer, tapUv).rgb;
      float tapLuma = sceneLuma(tapColor);
      float emissive = smoothstep(0.16, 0.85, tapLuma);
      // Soft-compress specular radiance so high-frequency specular sparks
      // do not create 4-tap discrete starburst shimmer during camera motion.
      vec3 diffuseBounce = tapColor / (1.0 + max(tapLuma - 1.0, 0.0) * 0.75);
      accum += diffuseBounce * emissive * depthWeight * sensorCoverage(sampleUv);
      weightSum += 1.0;
    }
    return weightSum > 0.0001 ? accum / weightSum : vec3(0.0);
  }

  // Smooth optical anamorphic streak across bright emitters.
  // Sampling the pre-filtered optical bloom texture eliminates discrete Dirac-delta ghosting
  // and sharp geometry replication, producing an authentic, continuous horizontal lens flare.
  vec3 sampleAnamorphic(vec2 uv) {
    vec2 texel = 1.0 / resolution;
    float aspectScale = max(texel.x / texel.y, 1.0);
    vec3 colorAccum = vec3(0.0);
    float weightSum = 0.0;

    float offsets[5];
    offsets[0] = 0.004;
    offsets[1] = 0.010;
    offsets[2] = 0.020;
    offsets[3] = 0.035;
    offsets[4] = 0.055;
    float weights[5];
    weights[0] = 0.35;
    weights[1] = 0.28;
    weights[2] = 0.18;
    weights[3] = 0.12;
    weights[4] = 0.07;

    for (int i = 0; i < 5; i++) {
      vec2 stepUv = vec2(offsets[i] * aspectScale, 0.0);
      vec3 left = uHasOpticalBloom > 0.5
        ? texture2D(uOpticalBloom, clamp(uv - stepUv, texel * 0.5, 1.0 - texel * 0.5)).rgb
        : opticalTap(uv - stepUv);
      vec3 right = uHasOpticalBloom > 0.5
        ? texture2D(uOpticalBloom, clamp(uv + stepUv, texel * 0.5, 1.0 - texel * 0.5)).rgb
        : opticalTap(uv + stepUv);

      float threshold = uHasOpticalBloom > 0.5 ? uAnamorphicThreshold * 0.40 : uAnamorphicThreshold;
      float lL = smoothstep(threshold, threshold + 0.50, sceneLuma(left));
      float lR = smoothstep(threshold, threshold + 0.50, sceneLuma(right));
      colorAccum += (left * lL + right * lR) * weights[i];
      weightSum += 2.0 * weights[i];
    }

    if (weightSum < 0.0001) return vec3(0.0);

    vec3 streak = colorAccum / weightSum;
    // Faint optical blue/cyan fringe on the outer vector, warm core in the center.
    streak = mix(streak, streak * vec3(0.72, 0.88, 1.18), 0.45);
    return streak;
  }

  // Camera-only velocity reprojection: reconstruct world position from depth,
  // project it through last frame's view-projection, and sample along the
  // resulting screen-space motion vector.
  vec3 sampleMotionBlur(vec2 uv, float depth, vec2 velocity) {
    float speed = length(velocity * vec2(aspect, 1.0));
    if (speed < 0.00015) return texture2D(inputBuffer, uv).rgb;

    vec3 accum = texture2D(inputBuffer, uv).rgb;
    float totalWeight = 1.0;

    // Three localized taps are enough for camera translation/rotation smear
    // and cost a fraction of a full scene-motion buffer.
    accum += texture2D(inputBuffer, clamp(uv - velocity * 0.35, vec2(0.001), vec2(0.999))).rgb * 0.6;
    totalWeight += 0.6;
    accum += texture2D(inputBuffer, clamp(uv - velocity * 0.72, vec2(0.001), vec2(0.999))).rgb * 0.4;
    totalWeight += 0.4;
    accum += texture2D(inputBuffer, clamp(uv - velocity * 1.0, vec2(0.001), vec2(0.999))).rgb * 0.2;
    totalWeight += 0.2;

    return accum / totalWeight;
  }

  void mainImage(
    const in vec4 inputColor,
    const in vec2 screenUv,
    const in float depth,
    out vec4 outputColor
  ) {
    // Boundary-preserving radial warp. A finite image has no overscan: an
    // outward warp followed by clamp repeats whole rows/columns at its edges.
    // Keep the perimeter fixed, with a smooth derivative and unchanged FOV.
    vec2 lens = screenUv - 0.5;
    float lensRadius = dot(lens * vec2(1.0, 0.75), lens * vec2(1.0, 0.75));
    vec2 border = max(vec2(0.0), 1.0 - 4.0 * lens * lens);
    float coverage = border.x * border.y;
    vec2 uv = 0.5 + lens * (1.0 + uBarrelDistortion * lensRadius * coverage);
    float sampledDepth = texture2D(depthBuffer, uv).r;
    float centerViewZ = getViewZ(sampledDepth);
    vec2 texel = 1.0 / resolution;

    // 0. Edge chromatic aberration + camera velocity blur (fused, single pass).
    vec2 radial = uv - 0.5;
    float radialSq = dot(radial, radial);
    float edgeMask = smoothstep(0.045, 0.62, radialSq);
    float aberration = uAberrationStrength * 0.0032 * edgeMask;
    vec2 caOffset = radial * aberration;

    vec3 scene = texture2D(inputBuffer, uv).rgb;
    if (uPeripheralSoftness > 0.0001) {
      // Radial, depth-aware softness in the outer frame only. Two taps along
      // the radius soften the corners without touching the centre, and the
      // depth gate prevents silhouettes bleeding across a plane edge.
      float periphery = smoothstep(0.30, 0.50, length(lens));
      vec2 radialDir = radial / max(length(radial), 0.0001);
      vec3 soft = scene;
      float softWeight = 1.0;
      for (int i = -1; i <= 1; i += 2) {
        vec2 tapUv = clamp(uv + radialDir * float(i) * texel * 2.2, 0.5 * texel, 1.0 - 0.5 * texel);
        float dz = abs(getViewZ(texture2D(depthBuffer, tapUv).r) - centerViewZ);
        float weight = 0.35 * (1.0 - smoothstep(0.01, max(0.03, abs(centerViewZ) * 0.01), dz));
        soft += texture2D(inputBuffer, tapUv).rgb * weight;
        softWeight += weight;
      }
      scene = mix(scene, soft / softWeight, periphery * uPeripheralSoftness);
    }
    if (uAberrationStrength > 0.0001) {
      scene.r = texture2D(inputBuffer, clamp(uv + caOffset, vec2(0.001), vec2(0.999))).r;
      scene.b = texture2D(inputBuffer, clamp(uv - caOffset, vec2(0.001), vec2(0.999))).b;
    }

    if (uMotionBlurStrength > 0.0001) {
      vec4 worldH = uInvViewProjection * vec4(uv * 2.0 - 1.0, sampledDepth * 2.0 - 1.0, 1.0);
      worldH /= max(worldH.w, 0.0001);
      vec4 prevClip = uPrevViewProjection * vec4(worldH.xyz, 1.0);
      prevClip.xy /= max(prevClip.w, 0.0001);
      vec2 prevUv = prevClip.xy * 0.5 + 0.5;
      vec2 velocity = clamp(prevUv - uv, vec2(-0.035), vec2(0.035)) * uMotionBlurStrength;
      scene += sampleMotionBlur(uv, sampledDepth, velocity) - texture2D(inputBuffer, uv).rgb;
    }

    // Analytic height-fog integral, fused into the existing depth-aware resolve.
    // Opaque depth terminates the path exactly at geometry, so the atmosphere
    // has no card/ground intersection lines and does not wash over near props.
    if (uCoastalFog.x > 0.0) {
      vec4 worldFogH = uInvViewProjection * vec4(uv * 2.0 - 1.0, sampledDepth * 2.0 - 1.0, 1.0);
      vec3 worldFog = worldFogH.xyz / max(worldFogH.w, 0.00001);
      float pathLength = min(length(worldFog - uAtmosphereCamera), uCoastalFog.w);
      float h0 = clamp(uAtmosphereCamera.y - uCoastalFog.z, 0.0, 60.0);
      float h1 = clamp(worldFog.y - uCoastalFog.z, 0.0, 60.0);
      float deltaHeight = h1 - h0;
      float meanDensity = exp(-uCoastalFog.y * h0);
      if (abs(deltaHeight) > 0.001) {
        meanDensity = (meanDensity - exp(-uCoastalFog.y * h1)) / (uCoastalFog.y * deltaHeight);
      }
      // A well-mixed coastal aerosol layer remains above the low ground mist.
      // Without it, elevated sightlines expose the edge of the terrain sheet.
      meanDensity = mix(0.35, 1.0, clamp(meanDensity, 0.0, 1.0));
      float transmission = exp(-uCoastalFog.x * pathLength * meanDensity * smoothstep(0.8, 8.0, pathLength));
      scene = mix(uCoastalFogColor, scene, transmission);
    }

    // 1. Authoritative Linear Exposure (Eye-Accommodation aware)
    float eyeExposure = texture2D(uAdaptedExposure, vec2(0.5)).r;
    vec3 col = max(scene * uExposure * eyeExposure, vec3(0.0));
    if (!(col.r >= 0.0 && col.r <= 65504.0)) col.r = 0.0;
    if (!(col.g >= 0.0 && col.g <= 65504.0)) col.g = 0.0;
    if (!(col.b >= 0.0 && col.b <= 65504.0)) col.b = 0.0;
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));

    // 2. High-Fidelity Vibrancy & Chromatic Density Retention
    // Subtractive color response: shadows and midtones retain deep pigment (walnut, rugs, leather, moss)
    float maxChroma = max(col.r, max(col.g, col.b));
    float minChroma = min(col.r, min(col.g, col.b));
    float chromaSat = (maxChroma - minChroma) / max(maxChroma, 0.0001);

    // Selective vibrance boost for muted secondary tones + slight shadow density preservation
    // Keep dark porous materials from acquiring a synthetic saturated coating.
    float vibrance = uSaturation * (1.0 + (1.0 - chromaSat) * 0.04);

    // Smooth fade to neutral only at the microscopic noise floor (below 0.001 linear)
    float noiseFloorFade = smoothstep(0.0005, 0.004, luma);
    float finalSat = mix(1.0, vibrance, noiseFloorFade);
    col = max(mix(vec3(luma), col, finalSat), vec3(0.0));

    // 2b. Screen-space micro-GI: bounce neighbouring lit albedo into local shadow.
    if (uMicroGI > 0.0001) {
      vec3 bleed = sampleMicroGI(uv, centerViewZ, texel * 7.0);
      float shadowZone = 1.0 - smoothstep(0.018, 0.42, sceneLuma(col));
      vec3 bounceTint = mix(uShadowTint, vec3(1.0, 0.94, 0.86), 0.45);
      col += bleed * bounceTint * shadowZone * uMicroGI;
    }

    // 3. Analog Emulsion Halation around Practicals (Tungsten-Amber Glow)
    float highlightScattering = smoothstep(uHalation.y, uHalation.y + 1.0, luma);
    vec3 halationTint = mix(vec3(1.0), vec3(1.0, 0.36, 0.12), uHalation.z);
    vec3 bloomRadiance = vec3(0.0);
    if (uHasOpticalBloom > 0.5) {
      vec2 bloomStep = texel * uHalation.w;
      bloomRadiance = texture2D(uOpticalBloom, uv).rgb * 0.5;
      bloomRadiance += texture2D(uOpticalBloom, clamp(uv + bloomStep, texel * 0.5, 1.0 - texel * 0.5)).rgb * 0.25;
      bloomRadiance += texture2D(uOpticalBloom, clamp(uv - bloomStep, texel * 0.5, 1.0 - texel * 0.5)).rgb * 0.25;
    }
    float bloomGate = smoothstep(uHalation.y, uHalation.y + 1.0, sceneLuma(bloomRadiance));
    col += (col * highlightScattering + bloomRadiance * bloomGate * uExposure * eyeExposure) * halationTint * uHalation.x;

    // 3b. Anamorphic horizontal flare streak across specular emitters.
    if (uAnamorphicIntensity > 0.0001) {
      vec3 streak = sampleAnamorphic(uv);
      vec3 streakTint = mix(vec3(0.62, 0.84, 1.0), vec3(1.0, 0.86, 0.66), 0.55);
      col += streak * streakTint * uAnamorphicIntensity * 0.22;
    }

    // 4. Luminance contrast anchored at middle grey, with a smooth black toe.
    // A shared RGB gain preserves pigment hue/saturation instead of applying
    // different contrast exponents to each channel. Zero stays exactly zero;
    // there is no offset, clipping threshold, or exposure compensation.
    const float midGrey = 0.18;
    float contrastLuma = sceneLuma(col);
    if (contrastLuma > 0.0) {
      float contrastWeight = smoothstep(0.001, 0.09, contrastLuma);
      float contrastedLuma = midGrey * pow(contrastLuma / midGrey, mix(1.0, uContrast, contrastWeight));
      // Confine density to shadows: fully neutral by 0.14 linear, below the
      // mid-grey pivot. A rational toe retains gradients without crushing a
      // range of navigable interior values to a single flat black.
      float toeDensity = 0.004 * (1.0 - smoothstep(0.012, 0.14, contrastLuma));
      float toeGain = contrastLuma / (contrastLuma + toeDensity);
      col *= (contrastedLuma / contrastLuma) * toeGain;
    }

    // 5. Three-Way Split Toning (Cool Slate Shadows / Grounded Midtones / Warm Highlights)
    float gradedLuma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    float shadowWeight = 1.0 - smoothstep(0.001, 0.22, gradedLuma);
    float highlightWeight = smoothstep(0.28, 1.20, gradedLuma);
    float midtoneWeight = clamp(1.0 - shadowWeight * 0.80 - highlightWeight * 0.80, 0.0, 1.0);

    vec3 splitTint =
      uShadowTint * shadowWeight +
      uMidtoneTint * midtoneWeight +
      uHighlightTint * highlightWeight;
    splitTint /= max(shadowWeight + midtoneWeight + highlightWeight, 0.0001);
    col *= mix(vec3(1.0), splitTint, uTonalSeparation);
    // Exposure-aware shadow shaping leaves absolute black and the toe intact;
    // midtones/highlights and material hue are unaffected.
    float toeProtect = smoothstep(0.0, max(uShadowShape.y, 0.0001), gradedLuma);
    float shadowBand = 1.0 - smoothstep(0.015, 0.18, gradedLuma);
    col *= 1.0 - uShadowShape.x * toeProtect * shadowBand;

    // 6. One broad, feathered vignette in normalized sensor coordinates.
    // Frame-relative radius keeps the clear centre and edge coverage stable
    // across resolution/aspect changes, without a circular/binocular cutoff.
    if (uNoirVignetteStrength > 0.0001) {
      vec2 sensorPosition = (screenUv - 0.5) * 2.0;
      float radiusSquared = dot(sensorPosition, sensorPosition) * 0.5;
      float feather = smoothstep(0.035, 1.0, radiusSquared);
      float opticalVignette = pow(feather, clamp(uVignetteFalloff / 2.4, 0.75, 1.5));
      float vignettePreserveHighlights = mix(1.0, 0.55, smoothstep(0.35, 1.4, gradedLuma));
      float vignetteStrength = min(0.46 + uNoirVignetteStrength, 0.85);
      float vignetteMask = opticalVignette * vignetteStrength * vignettePreserveHighlights;
      col *= exp(-vignetteMask);
    }

    // 7. Built-in ACES Filmic Tone Mapping Pass. No procedural screen-space
    // grain, smudge, dither, or noise is added after this point.
    // Seamlessly unifies tonemapping, contrast, color correction, and optical vignetting into a single fullscreen pass
    // Radiance entering the shoulder must remain nonnegative, including when
    // the shoulder strength is zero.
    col = max(col, vec3(0.0));
    float shoulderLuma = sceneLuma(col);
    float excess = max(shoulderLuma - 1.0, 0.0);
    float rolledLuma = min(shoulderLuma, 1.0) + excess / (1.0 + excess * uHighlightShoulder);
    col *= rolledLuma / max(shoulderLuma, 0.000001);
    vec3 aV = col * 0.95;
    float aA = 2.51;
    float aB = 0.03;
    float aC = 2.43;
    float aD = 0.59;
    float aE = 0.14;
    col = clamp((aV * (aA * aV + aB)) / (aV * (aC * aV + aD) + aE), 0.0, 1.0);
    if (!(col.r >= 0.0 && col.r <= 1.0)) col.r = 0.0;
    if (!(col.g >= 0.0 && col.g <= 1.0)) col.g = 0.0;
    if (!(col.b >= 0.0 && col.b <= 1.0)) col.b = 0.0;

    outputColor = vec4(col, inputColor.a);
  }
`;

export type ColorTintInput = [number, number, number] | string;

export function resolveTintVector(
  input: ColorTintInput | undefined,
  fallback: [number, number, number],
  isShadow = false,
): [number, number, number] {
  if (!input) return fallback;
  if (Array.isArray(input)) return input;
  const c = new THREE.Color(input);
  if (isShadow) {
    const avg = (c.r + c.g + c.b) / 3;
    if (avg < 0.25) {
      const boost = 0.92 - avg;
      return [
        THREE.MathUtils.clamp(c.r + boost, 0.82, 1.08),
        THREE.MathUtils.clamp(c.g + boost, 0.82, 1.08),
        THREE.MathUtils.clamp(c.b + boost, 0.82, 1.08),
      ];
    }
  }
  return [
    THREE.MathUtils.clamp(c.r, 0.75, 1.15),
    THREE.MathUtils.clamp(c.g, 0.75, 1.15),
    THREE.MathUtils.clamp(c.b, 0.75, 1.15),
  ];
}

export interface UnifiedSensorGradeParams {
  coastalAtmosphere?: boolean;
  cinematic?: CinematicSettings;
  bloomRef?: React.RefObject<BloomEffect | null>;
  /** Radial curvature; zero restores an undistorted lens. */
  barrelDistortion?: number;
  exposure?: number;
  contrast?: number;
  saturation?: number;
  shadowTint?: ColorTintInput;
  midtoneTint?: ColorTintInput;
  highlightTint?: ColorTintInput;
  grainIntensity?: number;
  ditherIntensity?: number;
  lensSmudgeIntensity?: number;
  noirVignetteStrength?: number;
  /** Screen-space micro-GI bleed strength (0 disables the taps). */
  microGI?: number;
  /** Horizontal anamorphic streak strength. */
  anamorphicIntensity?: number;
  /** Luminance threshold for streak emitters. */
  anamorphicThreshold?: number;
  /** Edge-only radial chromatic aberration strength. */
  aberrationStrength?: number;
  /** Camera-velocity motion blur strength (0 disables depth reprojection). */
  motionBlurStrength?: number;
}

export class UnifiedSensorGradeEffect extends Effect {
  private eyeAdaptation = new GpuEyeAdaptation();
  private currentViewProjection = new THREE.Matrix4();
  private inverseViewProjection = new THREE.Matrix4();
  private scratchMatrix = new THREE.Matrix4();
  private lastFrameCameraId = -1;

  constructor({
    barrelDistortion = 0.045,
    exposure = 1.08,
    contrast = 1.08,
    saturation = 1.06,
    shadowTint = [0.96, 0.98, 1.03],
    midtoneTint = [1.02, 1.00, 0.96],
    highlightTint = [1.12, 1.02, 0.90],
    grainIntensity = 0.016,
    ditherIntensity = 0.95,
    lensSmudgeIntensity = 0.038,
    noirVignetteStrength = 0.20,
    microGI = 0.34,
    anamorphicIntensity = 0.55,
    anamorphicThreshold = 0.62,
    aberrationStrength = 1.0,
    motionBlurStrength = 0.55,
  }: UnifiedSensorGradeParams = {}) {
    const sTint = resolveTintVector(shadowTint, [0.96, 0.98, 1.03], true);
    const mTint = resolveTintVector(midtoneTint, [1.02, 1.00, 0.96], false);
    const hTint = resolveTintVector(highlightTint, [1.12, 1.02, 0.90], false);

    super("UnifiedSensorGradeEffect", UNIFIED_SENSOR_FRAGMENT_SHADER, {
      blendFunction: BlendFunction.NORMAL,
      // Neighbour sampling MUST be a convolution. Otherwise EffectPass sorts
      // this ahead of Bloom and merges UV effects: the shader resamples the
      // raw buffer, discards prior color, then receives unwarped, untonemapped
      // bloom on top. The composer needs the preceding effects resolved first.
      attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, THREE.Uniform>([
        ["uExposure", new THREE.Uniform(exposure)],
        ["uAdaptedExposure", new THREE.Uniform(null)],
        ["uBarrelDistortion", new THREE.Uniform(barrelDistortion)],
        ["uContrast", new THREE.Uniform(contrast)],
        ["uSaturation", new THREE.Uniform(saturation)],
        ["uShadowTint", new THREE.Uniform(new THREE.Vector3(...sTint))],
        ["uMidtoneTint", new THREE.Uniform(new THREE.Vector3(...mTint))],
        ["uHighlightTint", new THREE.Uniform(new THREE.Vector3(...hTint))],
        ["uNoirVignetteStrength", new THREE.Uniform(noirVignetteStrength)],
        ["uMicroGI", new THREE.Uniform(microGI)],
        ["uAnamorphicIntensity", new THREE.Uniform(anamorphicIntensity)],
        ["uAnamorphicThreshold", new THREE.Uniform(anamorphicThreshold)],
        ["uAberrationStrength", new THREE.Uniform(aberrationStrength)],
        ["uMotionBlurStrength", new THREE.Uniform(motionBlurStrength)],
        ["uPrevViewProjection", new THREE.Uniform(new THREE.Matrix4())],
        ["uInvViewProjection", new THREE.Uniform(new THREE.Matrix4())],
        ["uOpticalBloom", new THREE.Uniform(null)],
        ["uHasOpticalBloom", new THREE.Uniform(0)],
        ["uHalation", new THREE.Uniform(new THREE.Vector4(0, 1, 0.8, 1.5))],
        ["uVignetteFalloff", new THREE.Uniform(2.4)],
        ["uDirtThreshold", new THREE.Uniform(0.9)],
        ["uTonalSeparation", new THREE.Uniform(1)],
        ["uHighlightShoulder", new THREE.Uniform(0)],
        ["uPeripheralSoftness", new THREE.Uniform(0)],
        ["uShadowShape", new THREE.Uniform(new THREE.Vector2(0, 0.012))],
        ["uCoastalFog", new THREE.Uniform(new THREE.Vector4(0, 0.18, 0.8, 180))],
        ["uAtmosphereCamera", new THREE.Uniform(new THREE.Vector3())],
        ["uCoastalFogColor", new THREE.Uniform(new THREE.Color("#141818"))],
      ]),
    });
  }

  /**
   * Caches last frame's view-projection and this frame's inverse so the shader
   * can reproject a depth-derived world position into screen space.
   */
  updateCameraMatrices(camera: THREE.Camera) {
    const viewProjection = this.scratchMatrix;
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);

    const prevUniform = this.uniforms.get("uPrevViewProjection");
    const invUniform = this.uniforms.get("uInvViewProjection");

    // A non-finite matrix must never become the reference frame: motion blur
    // would then reproject every pixel through it, which reads as the image
    // tearing, warping and finally collapsing. Keep the last finite pair.
    const elements = viewProjection.elements;
    for (let i = 0; i < 16; i++) {
      if (!Number.isFinite(elements[i])) {
        this.eyeAdaptation.reset();
        return;
      }
    }

    if (this.lastFrameCameraId !== camera.id) {
      // First frame with this camera (scene swap): seed the previous matrix so
      // the first reprojection is identity instead of a screen-wide smear.
      this.lastFrameCameraId = camera.id;
      this.eyeAdaptation.reset();
      this.currentViewProjection.copy(viewProjection);
    }

    if (prevUniform) (prevUniform.value as THREE.Matrix4).copy(this.currentViewProjection);
    if (invUniform) {
      (invUniform.value as THREE.Matrix4).copy(viewProjection).invert();
    }
    this.currentViewProjection.copy(viewProjection);
  }

  update(
    _renderer: THREE.WebGLRenderer,
    _inputBuffer: THREE.WebGLRenderTarget,
    deltaTime = 0.016,
  ) {
    this.uniforms.get("uAdaptedExposure")!.value = this.eyeAdaptation.update(
      _renderer, _inputBuffer.texture, deltaTime,
    );
  }

  dispose() {
    this.eyeAdaptation.dispose();
    super.dispose();
  }
}

export const UnifiedSensorGradePass = forwardRef<
  UnifiedSensorGradeEffect,
  UnifiedSensorGradeParams
>(function UnifiedSensorGradePass(
  {
    coastalAtmosphere = false,
    cinematic = CINEMATIC_DEFAULTS,
    bloomRef,
    barrelDistortion = 0.045,
    exposure = 1.08,
    contrast = 1.08,
    saturation = 1.06,
    shadowTint = [0.96, 0.98, 1.03],
    midtoneTint = [1.02, 1.00, 0.96],
    highlightTint = [1.12, 1.02, 0.90],
    grainIntensity = 0.016,
    ditherIntensity = 0.95,
    lensSmudgeIntensity = 0.038,
    noirVignetteStrength = 0.20,
    microGI = 0.34,
    anamorphicIntensity = 0.55,
    anamorphicThreshold = 0.62,
    aberrationStrength = 1.0,
    motionBlurStrength = 0.55,
  },
  ref,
) {
  const effect = useMemo(() => new UnifiedSensorGradeEffect(), []);
  const camera = useThree((state) => state.camera);
  const settingValue = useMemo(() => (key: keyof CinematicSettings) => cinematicValue(cinematic, key), [cinematic]);

  useFrame(() => {
    // Also detects camera changes to reset metering when motion blur is disabled.
    camera.updateMatrixWorld();
    effect.updateCameraMatrices(camera);
    const uniforms = effect.uniforms;
    (uniforms.get("uCoastalFog")!.value as THREE.Vector4).x = coastalAtmosphere ? 0.052 : 0;
    camera.getWorldPosition(uniforms.get("uAtmosphereCamera")!.value);
    const value = settingValue;
    const enabled = cinematicFeatureEnabled;
    uniforms.get("uOpticalBloom")!.value = bloomRef?.current?.texture ?? null;
    uniforms.get("uHasOpticalBloom")!.value = bloomRef?.current ? 1 : 0;
    (uniforms.get("uHalation")!.value as THREE.Vector4).set(enabled("halation") ? value("halationIntensity") : 0, value("halationThreshold"), value("halationWarmth"), value("halationSpread"));
    uniforms.get("uVignetteFalloff")!.value = value("vignetteFalloff");
    uniforms.get("uDirtThreshold")!.value = value("dirtThreshold");
    uniforms.get("uTonalSeparation")!.value = enabled("tonalSeparation") ? value("tonalSeparation") : 0;
    uniforms.get("uHighlightShoulder")!.value = enabled("highlightShoulder") ? value("highlightShoulder") : 0;
    uniforms.get("uPeripheralSoftness")!.value = enabled("peripheralSoftness") ? value("peripheralSoftness") : 0;
    (uniforms.get("uShadowShape")!.value as THREE.Vector2).set(enabled("shadows") ? value("shadowDepth") : 0, value("shadowToe"));
    uniforms.get("uBarrelDistortion")!.value = enabled("distortion") ? value("distortion") : 0;
    uniforms.get("uNoirVignetteStrength")!.value = enabled("vignette") ? noirVignetteStrength : 0;
  });

  useEffect(() => {
    const sTint = resolveTintVector(shadowTint, [0.96, 0.98, 1.03], true);
    const mTint = resolveTintVector(midtoneTint, [1.02, 1.00, 0.96], false);
    const hTint = resolveTintVector(highlightTint, [1.12, 1.02, 0.90], false);

    const setUniform = (name: string, value: unknown) => {
      const uniform = effect.uniforms.get(name);
      if (uniform) uniform.value = value;
    };

    setUniform("uExposure", exposure);
    setUniform("uBarrelDistortion", barrelDistortion);
    setUniform("uContrast", contrast);
    setUniform("uSaturation", saturation);
    const uShad = effect.uniforms.get("uShadowTint");
    if (uShad) (uShad.value as THREE.Vector3).set(...sTint);
    const uMid = effect.uniforms.get("uMidtoneTint");
    if (uMid) (uMid.value as THREE.Vector3).set(...mTint);
    const uHigh = effect.uniforms.get("uHighlightTint");
    if (uHigh) (uHigh.value as THREE.Vector3).set(...hTint);

    setUniform("uNoirVignetteStrength", noirVignetteStrength);
    setUniform("uMicroGI", microGI);
    setUniform("uAnamorphicIntensity", anamorphicIntensity);
    setUniform("uAnamorphicThreshold", anamorphicThreshold);
    setUniform("uAberrationStrength", aberrationStrength);
    setUniform("uMotionBlurStrength", motionBlurStrength);

    (window as unknown as { __sensorGradeEffect?: unknown }).__sensorGradeEffect = effect;
  }, [
    effect,
    exposure,
    barrelDistortion,
    contrast,
    saturation,
    shadowTint,
    midtoneTint,
    highlightTint,
    grainIntensity,
    ditherIntensity,
    lensSmudgeIntensity,
    noirVignetteStrength,
    microGI,
    anamorphicIntensity,
    anamorphicThreshold,
    aberrationStrength,
    motionBlurStrength,
  ]);

  useEffect(() => {
    return () => {
      effect.dispose();
    };
  }, [effect]);

  // Resolve bloom before the resampling grade. EffectGroup owns a real
  // EffectPass; never register an abstract Pass as a merge separator.
  return <EffectGroup>
    <primitive ref={ref} object={effect} dispose={null} />
  </EffectGroup>;
});

export default UnifiedSensorGradePass;
