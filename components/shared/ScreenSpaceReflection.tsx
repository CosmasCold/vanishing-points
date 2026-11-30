"use client";

import React, { forwardRef, useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, Effect } from "postprocessing";

const SSR_FRAGMENT_SHADER = /* glsl */ `
  uniform mat4 uProjMatrix;
  uniform mat4 uInvProjMatrix;
  uniform mat4 uViewMatrix;
  uniform mat4 uInvViewMatrix;
  uniform vec2 uResolution;
  uniform float uIntensity;
  uniform float uMaxDistance;
  uniform float uStepSize;
  uniform float uThickness;
  uniform float uRoughnessCutoff;
  uniform float uFadeEdge;
  uniform float uHalfRes;

  // Reconstruct view-space position from camera depth
  vec3 getViewPosition(vec2 uv, float depth) {
    float z = depth * 2.0 - 1.0;
    vec4 clip = vec4(uv * 2.0 - 1.0, z, 1.0);
    vec4 view = uInvProjMatrix * clip;
    return view.xyz / max(view.w, 0.00001);
  }

  // Reconstruct view-space normal from depth gradients (Fast, 0 G-buffer overhead)
  vec3 reconstructNormal(vec3 pos, vec2 uv) {
    vec3 dX = dFdx(pos);
    vec3 dY = dFdy(pos);
    return normalize(cross(dX, dY));
  }

  // High-performance screen-space raymarcher
  // Optimized with half-res stepping for locked 60 FPS on polished surfaces (mahogany desks, brass, wet slate)
  bool raymarch(vec3 origin, vec3 dir, out vec2 hitUV, out float hitDist) {
    float stepLen = uStepSize * (uHalfRes > 0.5 ? 1.4 : 1.0);
    vec3 rayPos = origin + dir * stepLen * 1.5;
    
    // Dither step along the ray to break aliasing bands
    float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    rayPos += dir * stepLen * dither;

    const int MAX_STEPS = 14;
    for (int i = 0; i < MAX_STEPS; i++) {
      // Project ray to screen space
      vec4 proj = uProjMatrix * vec4(rayPos, 1.0);
      vec2 sampleUV = (proj.xy / proj.w) * 0.5 + 0.5;

      // Off-screen culling
      if (sampleUV.x < 0.0 || sampleUV.x > 1.0 || sampleUV.y < 0.0 || sampleUV.y > 1.0) {
        return false;
      }

      // Half-res coordinate quantization to leverage GPU texture cache
      if (uHalfRes > 0.5) {
        sampleUV = floor(sampleUV * uResolution * 0.5) / (uResolution * 0.5);
      }

      float sampleDepth = texture2D(depthBuffer, sampleUV).r;
      vec3 scenePos = getViewPosition(sampleUV, sampleDepth);

      float depthDiff = rayPos.z - scenePos.z;

      // Hit detected if ray passed behind geometry within thickness threshold
      if (depthDiff > 0.0 && depthDiff < uThickness) {
        // 2-step binary refinement for sub-pixel contact precision
        vec3 fineRay = rayPos - dir * stepLen;
        for (int b = 0; b < 2; b++) {
          vec4 bProj = uProjMatrix * vec4(fineRay, 1.0);
          vec2 bUV = (bProj.xy / bProj.w) * 0.5 + 0.5;
          float bDepth = texture2D(depthBuffer, bUV).r;
          vec3 bScene = getViewPosition(bUV, bDepth);
          if (fineRay.z > bScene.z) {
            fineRay -= dir * (stepLen * 0.5 / float(1 << b));
          } else {
            fineRay += dir * (stepLen * 0.5 / float(1 << b));
          }
        }
        vec4 finalProj = uProjMatrix * vec4(fineRay, 1.0);
        hitUV = (finalProj.xy / finalProj.w) * 0.5 + 0.5;
        hitDist = length(fineRay - origin);
        return true;
      }

      rayPos += dir * stepLen;
      if (length(rayPos - origin) > uMaxDistance) break;
    }
    return false;
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
    if (depth >= 0.99999 || uIntensity <= 0.001) {
      outputColor = inputColor;
      return;
    }

    vec3 viewPos = getViewPosition(uv, depth);
    vec3 normal = reconstructNormal(viewPos, uv);
    vec3 viewDir = normalize(viewPos);

    // Only reflect upward-facing or polished horizontal/angled surfaces
    float upwardFacing = clamp(normal.y * 0.7 + 0.3, 0.0, 1.0);
    if (upwardFacing < 0.05) {
      outputColor = inputColor;
      return;
    }

    // Schlick Fresnel approximation
    float cosTheta = max(dot(-viewDir, normal), 0.0);
    float fresnel = mix(0.04, 1.0, pow(1.0 - cosTheta, 4.0));

    vec3 reflectDir = reflect(viewDir, normal);

    vec2 hitUV;
    float hitDist;
    if (raymarch(viewPos, reflectDir, hitUV, hitDist)) {
      // Screen edge falloff
      vec2 edgeDist = min(hitUV, 1.0 - hitUV);
      float edgeFade = smoothstep(0.0, uFadeEdge, min(edgeDist.x, edgeDist.y));

      // Distance attenuation
      float distFade = clamp(1.0 - (hitDist / uMaxDistance), 0.0, 1.0);
      distFade = distFade * distFade;

      vec4 reflectedColor = texture2D(inputBuffer, hitUV);

      // Linear HDR reflection compositing
      float reflectionWeight = uIntensity * fresnel * edgeFade * distFade * upwardFacing;
      vec3 finalCol = inputColor.rgb + reflectedColor.rgb * reflectionWeight;

      outputColor = vec4(finalCol, inputColor.a);
      return;
    }

    outputColor = inputColor;
  }
`;

export interface ScreenSpaceReflectionParams {
  intensity?: number;
  maxDistance?: number;
  stepSize?: number;
  thickness?: number;
  roughnessCutoff?: number;
  fadeEdge?: number;
  halfRes?: boolean;
}

export class ScreenSpaceReflectionEffect extends Effect {
  constructor(params: ScreenSpaceReflectionParams = {}) {
    const {
      intensity = 0.45,
      maxDistance = 8.0,
      stepSize = 0.22,
      thickness = 0.40,
      roughnessCutoff = 0.75,
      fadeEdge = 0.08,
      halfRes = true,
    } = params;

    super("ScreenSpaceReflectionEffect", SSR_FRAGMENT_SHADER, {
      blendFunction: BlendFunction.NORMAL,
      attributes: 1, // EffectAttribute.DEPTH
      uniforms: new Map<string, THREE.Uniform>([
        ["uProjMatrix", new THREE.Uniform(new THREE.Matrix4())],
        ["uInvProjMatrix", new THREE.Uniform(new THREE.Matrix4())],
        ["uViewMatrix", new THREE.Uniform(new THREE.Matrix4())],
        ["uInvViewMatrix", new THREE.Uniform(new THREE.Matrix4())],
        ["uResolution", new THREE.Uniform(new THREE.Vector2(1920, 1080))],
        ["uIntensity", new THREE.Uniform(intensity)],
        ["uMaxDistance", new THREE.Uniform(maxDistance)],
        ["uStepSize", new THREE.Uniform(stepSize)],
        ["uThickness", new THREE.Uniform(thickness)],
        ["uRoughnessCutoff", new THREE.Uniform(roughnessCutoff)],
        ["uFadeEdge", new THREE.Uniform(fadeEdge)],
        ["uHalfRes", new THREE.Uniform(halfRes ? 1.0 : 0.0)],
      ]),
    });
  }

  updateCamera(camera: THREE.Camera, resolution: THREE.Vector2) {
    const uProj = this.uniforms.get("uProjMatrix");
    const uInvProj = this.uniforms.get("uInvProjMatrix");
    const uView = this.uniforms.get("uViewMatrix");
    const uInvView = this.uniforms.get("uInvViewMatrix");
    const uRes = this.uniforms.get("uResolution");

    if (uProj) uProj.value.copy(camera.projectionMatrix);
    if (uInvProj) uInvProj.value.copy(camera.projectionMatrixInverse);
    if (uView) uView.value.copy(camera.matrixWorldInverse);
    if (uInvView) uInvView.value.copy(camera.matrixWorld);
    if (uRes) uRes.value.copy(resolution);
  }
}

export interface ScreenSpaceReflectionProps extends ScreenSpaceReflectionParams {
  enabled?: boolean;
}

const _scratchRes = new THREE.Vector2();

export const ScreenSpaceReflection = forwardRef<
  ScreenSpaceReflectionEffect,
  ScreenSpaceReflectionProps
>(function ScreenSpaceReflection(
  {
    enabled = true,
    intensity = 0.45,
    maxDistance = 8.0,
    stepSize = 0.22,
    thickness = 0.40,
    roughnessCutoff = 0.75,
    fadeEdge = 0.08,
    halfRes = true,
  },
  ref,
) {
  const { camera, size } = useThree();
  const effect = useMemo(() => new ScreenSpaceReflectionEffect(), []);

  useEffect(() => {
    const uInt = effect.uniforms.get("uIntensity");
    if (uInt) uInt.value = enabled ? intensity : 0.0;

    const uDist = effect.uniforms.get("uMaxDistance");
    if (uDist) uDist.value = maxDistance;

    const uStep = effect.uniforms.get("uStepSize");
    if (uStep) uStep.value = stepSize;

    const uThick = effect.uniforms.get("uThickness");
    if (uThick) uThick.value = thickness;

    const uRough = effect.uniforms.get("uRoughnessCutoff");
    if (uRough) uRough.value = roughnessCutoff;

    const uFade = effect.uniforms.get("uFadeEdge");
    if (uFade) uFade.value = fadeEdge;

    const uHalf = effect.uniforms.get("uHalfRes");
    if (uHalf) uHalf.value = halfRes ? 1.0 : 0.0;
  }, [enabled, intensity, maxDistance, stepSize, thickness, roughnessCutoff, fadeEdge, halfRes, effect]);

  useFrame(() => {
    if (!enabled) return;
    _scratchRes.set(size.width, size.height);
    effect.updateCamera(camera, _scratchRes);
  });

  useEffect(() => {
    return () => {
      effect.dispose();
    };
  }, [effect]);

  if (!enabled) return null;
  return <primitive ref={ref} object={effect} dispose={null} />;
});

export default ScreenSpaceReflection;
