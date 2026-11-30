"use client";

import React, { forwardRef, useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, Effect } from "postprocessing";

const VOLUMETRIC_SCATTERING_SHADER = /* glsl */ `
  uniform mat4 uInvProjMatrix;
  uniform mat4 uInvViewMatrix;
  uniform vec3 uLightPosView;
  uniform vec3 uLightColor;
  uniform float uScattering;
  uniform float uDensity;
  uniform float uMaxRayDistance;
  uniform float uDustMotesIntensity;
  uniform float uTime;

  float hash3D(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }

  // Henyey-Greenstein Phase Function for forward volumetric atmospheric scattering
  float henyeyGreenstein(float cosTheta, float g) {
    float g2 = g * g;
    return (1.0 - g2) / (4.0 * 3.14159 * pow(1.0 + g2 - 2.0 * g * cosTheta, 1.5));
  }

  vec3 getViewPosition(vec2 uv, float depth) {
    float z = depth * 2.0 - 1.0;
    vec4 clip = vec4(uv * 2.0 - 1.0, z, 1.0);
    vec4 view = uInvProjMatrix * clip;
    return view.xyz / max(view.w, 0.00001);
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
    if (uDensity <= 0.0001) {
      outputColor = inputColor;
      return;
    }

    vec3 viewPos = getViewPosition(uv, depth);
    float sceneDist = length(viewPos);
    vec3 rayDir = viewPos / max(sceneDist, 0.001);

    // Limit raymarching to scene depth to prevent light passing through solid surfaces
    float marchDist = min(sceneDist, uMaxRayDistance);

    // 12 jittered steps - half-res paced for locked 60 FPS
    const int SAMPLES = 12;
    float stepLen = marchDist / float(SAMPLES);

    // Temporal interleaved jitter to eliminate stepping bands
    float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + uTime * 3.17) * 43758.5453);
    float t = stepLen * dither;

    vec3 accumulatedLight = vec3(0.0);

    for (int i = 0; i < SAMPLES; i++) {
      vec3 currentPos = rayDir * t;
      vec3 toLight = uLightPosView - currentPos;
      float distToLight = length(toLight);
      vec3 lightDir = toLight / max(distToLight, 0.001);

      // Light distance attenuation
      float lightAtten = 1.0 / (1.0 + distToLight * distToLight * 0.45);

      // Forward scattering phase towards camera
      float cosTheta = dot(rayDir, lightDir);
      float phase = henyeyGreenstein(cosTheta, uScattering);

      // Floating dust motes in the light beam
      float motes = 1.0;
      if (uDustMotesIntensity > 0.001) {
        vec3 worldPosApprox = currentPos * 2.5 + vec3(0.0, uTime * 0.04, 0.0);
        float h = hash3D(floor(worldPosApprox * 18.0));
        float sparkle = step(0.965, h) * hash3D(worldPosApprox * 54.0);
        motes += sparkle * uDustMotesIntensity * 3.5;
      }

      accumulatedLight += uLightColor * lightAtten * phase * motes * stepLen;

      t += stepLen;
    }

    vec3 scattered = accumulatedLight * uDensity;

    outputColor = vec4(inputColor.rgb + scattered, inputColor.a);
  }
`;

export interface VolumetricLightScatteringParams {
  density?: number;
  scattering?: number;
  maxRayDistance?: number;
  dustMotesIntensity?: number;
  lightPosition?: [number, number, number];
  lightColor?: [number, number, number] | string;
}

const _scratchLightView = new THREE.Vector3();

export class VolumetricLightScatteringEffect extends Effect {
  constructor(params: VolumetricLightScatteringParams = {}) {
    const {
      density = 0.28,
      scattering = 0.65,
      maxRayDistance = 14.0,
      dustMotesIntensity = 0.18,
      lightPosition = [0.0, 1.8, -1.2],
      lightColor = [1.08, 0.96, 0.78],
    } = params;

    const col = Array.isArray(lightColor)
      ? lightColor
      : [new THREE.Color(lightColor).r, new THREE.Color(lightColor).g, new THREE.Color(lightColor).b];

    super("VolumetricLightScatteringEffect", VOLUMETRIC_SCATTERING_SHADER, {
      blendFunction: BlendFunction.NORMAL,
      attributes: 1, // EffectAttribute.DEPTH
      uniforms: new Map<string, THREE.Uniform>([
        ["uInvProjMatrix", new THREE.Uniform(new THREE.Matrix4())],
        ["uInvViewMatrix", new THREE.Uniform(new THREE.Matrix4())],
        ["uLightPosView", new THREE.Uniform(new THREE.Vector3(...lightPosition))],
        ["uLightColor", new THREE.Uniform(new THREE.Vector3(...col))],
        ["uDensity", new THREE.Uniform(density)],
        ["uScattering", new THREE.Uniform(scattering)],
        ["uMaxRayDistance", new THREE.Uniform(maxRayDistance)],
        ["uDustMotesIntensity", new THREE.Uniform(dustMotesIntensity)],
        ["uTime", new THREE.Uniform(0.0)],
      ]),
    });
  }

  update(
    _renderer: THREE.WebGLRenderer,
    _inputBuffer: THREE.WebGLRenderTarget,
    deltaTime = 0.016,
  ) {
    const timeUniform = this.uniforms.get("uTime");
    if (timeUniform) {
      timeUniform.value = (timeUniform.value + deltaTime) % 1000.0;
    }
  }

  updateCamera(camera: THREE.Camera, worldLightPos: THREE.Vector3) {
    const uInvProj = this.uniforms.get("uInvProjMatrix");
    const uInvView = this.uniforms.get("uInvViewMatrix");
    const uLightView = this.uniforms.get("uLightPosView");

    if (uInvProj) uInvProj.value.copy(camera.projectionMatrixInverse);
    if (uInvView) uInvView.value.copy(camera.matrixWorld);

    if (uLightView) {
      _scratchLightView.copy(worldLightPos).applyMatrix4(camera.matrixWorldInverse);
      uLightView.value.copy(_scratchLightView);
    }
  }
}

export interface VolumetricLightScatteringProps extends VolumetricLightScatteringParams {
  enabled?: boolean;
}

export const VolumetricLightScattering = forwardRef<
  VolumetricLightScatteringEffect,
  VolumetricLightScatteringProps
>(function VolumetricLightScattering(
  {
    enabled = true,
    density = 0.28,
    scattering = 0.65,
    maxRayDistance = 14.0,
    dustMotesIntensity = 0.18,
    lightPosition = [0.0, 1.8, -1.2],
    lightColor = [1.08, 0.96, 0.78],
  },
  ref,
) {
  const { camera } = useThree();
  const effect = useMemo(() => new VolumetricLightScatteringEffect(), []);
  const worldLightPos = useMemo(
    () => new THREE.Vector3(...lightPosition),
    [lightPosition],
  );

  useEffect(() => {
    const uDens = effect.uniforms.get("uDensity");
    if (uDens) uDens.value = enabled ? density : 0.0;

    const uScat = effect.uniforms.get("uScattering");
    if (uScat) uScat.value = scattering;

    const uMax = effect.uniforms.get("uMaxRayDistance");
    if (uMax) uMax.value = maxRayDistance;

    const uMotes = effect.uniforms.get("uDustMotesIntensity");
    if (uMotes) uMotes.value = dustMotesIntensity;

    const col = Array.isArray(lightColor)
      ? lightColor
      : [new THREE.Color(lightColor).r, new THREE.Color(lightColor).g, new THREE.Color(lightColor).b];
    const uCol = effect.uniforms.get("uLightColor");
    if (uCol) (uCol.value as THREE.Vector3).set(col[0], col[1], col[2]);
  }, [enabled, density, scattering, maxRayDistance, dustMotesIntensity, lightColor, effect]);

  useFrame(() => {
    if (!enabled) return;
    effect.updateCamera(camera, worldLightPos);
  });

  useEffect(() => {
    return () => {
      effect.dispose();
    };
  }, [effect]);

  if (!enabled) return null;
  return <primitive ref={ref} object={effect} dispose={null} />;
});

export default VolumetricLightScattering;
