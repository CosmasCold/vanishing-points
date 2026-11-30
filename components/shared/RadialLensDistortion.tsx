"use client";

import React, { forwardRef, useEffect, useMemo } from "react";
import * as THREE from "three";
import { BlendFunction, Effect } from "postprocessing";

const RADIAL_LENS_DISTORTION_SHADER = /* glsl */ `
  uniform float uDistortion;
  uniform float uDistortionCubic;
  uniform float uDispersion;
  uniform float uRadialModulation;
  uniform vec2 uCenter;

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    if (abs(uDistortion) < 0.0001 && abs(uDispersion) < 0.00001) {
      outputColor = inputColor;
      return;
    }

    vec2 coord = uv - uCenter;
    float r2 = dot(coord, coord);
    float r4 = r2 * r2;

    // 1. Optical Barrel Distortion Curve
    float distortionFactor = 1.0 + uDistortion * r2 + uDistortionCubic * r4;
    vec2 distortedUV = uCenter + coord * distortionFactor;

    // 2. Radial Chromatic Dispersion (Optical Prism Flare at Lens Periphery)
    // Dispersion scales quadratically with distance from the optical axis
    float radialStrength = pow(r2 * 4.0, uRadialModulation);
    vec2 dispersionOffset = coord * uDispersion * radialStrength;

    vec2 uvR = distortedUV + dispersionOffset;
    vec2 uvG = distortedUV;
    vec2 uvB = distortedUV - dispersionOffset;

    // Sample channels with boundary clamping
    float r = texture2D(inputBuffer, clamp(uvR, 0.0, 1.0)).r;
    float g = texture2D(inputBuffer, clamp(uvG, 0.0, 1.0)).g;
    float b = texture2D(inputBuffer, clamp(uvB, 0.0, 1.0)).b;

    outputColor = vec4(r, g, b, inputColor.a);
  }
`;

export interface RadialLensDistortionParams {
  distortion?: number;
  distortionCubic?: number;
  dispersion?: number;
  radialModulation?: number;
  center?: [number, number];
}

export class RadialLensDistortionEffect extends Effect {
  constructor(params: RadialLensDistortionParams = {}) {
    const {
      distortion = 0.024,
      distortionCubic = 0.016,
      dispersion = 0.0028,
      radialModulation = 1.15,
      center = [0.5, 0.5],
    } = params;

    super("RadialLensDistortionEffect", RADIAL_LENS_DISTORTION_SHADER, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ["uDistortion", new THREE.Uniform(distortion)],
        ["uDistortionCubic", new THREE.Uniform(distortionCubic)],
        ["uDispersion", new THREE.Uniform(dispersion)],
        ["uRadialModulation", new THREE.Uniform(radialModulation)],
        ["uCenter", new THREE.Uniform(new THREE.Vector2(...center))],
      ]),
    });
  }
}

export interface RadialLensDistortionProps extends RadialLensDistortionParams {
  enabled?: boolean;
}

export const RadialLensDistortion = forwardRef<
  RadialLensDistortionEffect,
  RadialLensDistortionProps
>(function RadialLensDistortion(
  {
    enabled = true,
    distortion = 0.024,
    distortionCubic = 0.016,
    dispersion = 0.0028,
    radialModulation = 1.15,
    center = [0.5, 0.5],
  },
  ref,
) {
  const effect = useMemo(() => new RadialLensDistortionEffect(), []);

  useEffect(() => {
    const uDist = effect.uniforms.get("uDistortion");
    if (uDist) uDist.value = enabled ? distortion : 0.0;

    const uDistC = effect.uniforms.get("uDistortionCubic");
    if (uDistC) uDistC.value = enabled ? distortionCubic : 0.0;

    const uDisp = effect.uniforms.get("uDispersion");
    if (uDisp) uDisp.value = enabled ? dispersion : 0.0;

    const uRad = effect.uniforms.get("uRadialModulation");
    if (uRad) uRad.value = radialModulation;

    const uCen = effect.uniforms.get("uCenter");
    if (uCen) (uCen.value as THREE.Vector2).set(center[0], center[1]);
  }, [enabled, distortion, distortionCubic, dispersion, radialModulation, center, effect]);

  useEffect(() => {
    return () => {
      effect.dispose();
    };
  }, [effect]);

  if (!enabled) return null;
  return <primitive ref={ref} object={effect} dispose={null} />;
});

export default RadialLensDistortion;
