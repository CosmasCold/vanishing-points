"use client";

import React, { forwardRef, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, Effect } from "postprocessing";

const TAA_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uHistoryTexture;
  uniform vec2 uTexelSize;
  uniform float uFeedback;
  uniform float uStationaryFeedback;
  uniform float uMotion;
  uniform float uEnabled;

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    if (uEnabled <= 0.5) {
      outputColor = inputColor;
      return;
    }

    vec3 current = inputColor.rgb;

    // 3x3 neighborhood sampling for color variance clamping
    vec3 minCol = current;
    vec3 maxCol = current;

    // Sample 4 cross neighbors
    vec3 top    = texture2D(inputBuffer, uv + vec2(0.0, uTexelSize.y)).rgb;
    vec3 bottom = texture2D(inputBuffer, uv - vec2(0.0, uTexelSize.y)).rgb;
    vec3 left   = texture2D(inputBuffer, uv - vec2(uTexelSize.x, 0.0)).rgb;
    vec3 right  = texture2D(inputBuffer, uv + vec2(uTexelSize.x, 0.0)).rgb;

    minCol = min(minCol, min(min(top, bottom), min(left, right)));
    maxCol = max(maxCol, max(max(top, bottom), max(left, right)));

    // Sample history buffer
    vec3 history = texture2D(uHistoryTexture, uv).rgb;

    // Neighborhood Color Clamping: kills motion ghosting and trailing artifacts
    vec3 historyClamped = clamp(history, minCol, maxCol);

    // Adaptive temporal accumulation weight based on camera motion
    float blendFactor = mix(uStationaryFeedback, uFeedback, clamp(uMotion * 2.5, 0.0, 1.0));

    vec3 blended = mix(current, historyClamped, blendFactor);

    outputColor = vec4(blended, inputColor.a);
  }
`;

export interface TemporalAntiAliasingParams {
  feedback?: number;
  stationaryFeedback?: number;
}

export class TemporalAntiAliasingEffect extends Effect {
  private historyTarget: THREE.WebGLRenderTarget | null = null;
  private copyMaterial: THREE.MeshBasicMaterial;
  private quad: THREE.Mesh;
  private quadCamera: THREE.OrthographicCamera;
  private quadScene: THREE.Scene;

  constructor(params: TemporalAntiAliasingParams = {}) {
    const { feedback = 0.88, stationaryFeedback = 0.94 } = params;

    super("TemporalAntiAliasingEffect", TAA_FRAGMENT_SHADER, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ["uHistoryTexture", new THREE.Uniform(null)],
        ["uTexelSize", new THREE.Uniform(new THREE.Vector2(1 / 1920, 1 / 1080))],
        ["uFeedback", new THREE.Uniform(feedback)],
        ["uStationaryFeedback", new THREE.Uniform(stationaryFeedback)],
        ["uMotion", new THREE.Uniform(0.0)],
        ["uEnabled", new THREE.Uniform(1.0)],
      ]),
    });

    this.copyMaterial = new THREE.MeshBasicMaterial();
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadScene = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.copyMaterial);
    this.quadScene.add(this.quad);
  }

  setSize(width: number, height: number) {
    const uTex = this.uniforms.get("uTexelSize");
    if (uTex) (uTex.value as THREE.Vector2).set(1 / max(width, 1), 1 / max(height, 1));

    if (this.historyTarget) this.historyTarget.dispose();
    this.historyTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
    });

    const uHist = this.uniforms.get("uHistoryTexture");
    if (uHist) uHist.value = this.historyTarget.texture;
  }

  update(
    renderer: THREE.WebGLRenderer,
    inputBuffer: THREE.WebGLRenderTarget,
    _deltaTime = 0.016,
  ) {
    if (!this.historyTarget) {
      this.setSize(inputBuffer.width, inputBuffer.height);
    }

    // After current frame renders, copy current inputBuffer into history for next frame
    if (this.historyTarget) {
      const prevTarget = renderer.getRenderTarget();
      this.copyMaterial.map = inputBuffer.texture;
      renderer.setRenderTarget(this.historyTarget);
      renderer.render(this.quadScene, this.quadCamera);
      renderer.setRenderTarget(prevTarget);
    }
  }

  dispose() {
    super.dispose();
    if (this.historyTarget) this.historyTarget.dispose();
    this.copyMaterial.dispose();
    this.quad.geometry.dispose();
  }
}

function max(a: number, b: number) {
  return a > b ? a : b;
}

// Halton 2,3 sequence for sub-pixel camera jitter
function halton(index: number, base: number) {
  let result = 0;
  let f = 1 / base;
  let i = index;
  while (i > 0) {
    result += f * (i % base);
    i = Math.floor(i / base);
    f = f / base;
  }
  return result;
}

export interface TemporalAntiAliasingProps extends TemporalAntiAliasingParams {
  enabled?: boolean;
}

export const TemporalAntiAliasing = forwardRef<
  TemporalAntiAliasingEffect,
  TemporalAntiAliasingProps
>(function TemporalAntiAliasing(
  { enabled = true, feedback = 0.88, stationaryFeedback = 0.94 },
  ref,
) {
  const { camera, size } = useThree();
  const effect = useMemo(() => new TemporalAntiAliasingEffect(), []);
  const frameRef = useRef(0);
  const prevCamPos = useRef(new THREE.Vector3());

  useEffect(() => {
    const uEn = effect.uniforms.get("uEnabled");
    if (uEn) uEn.value = enabled ? 1.0 : 0.0;

    const uFeed = effect.uniforms.get("uFeedback");
    if (uFeed) uFeed.value = feedback;

    const uStat = effect.uniforms.get("uStationaryFeedback");
    if (uStat) uStat.value = stationaryFeedback;
  }, [enabled, feedback, stationaryFeedback, effect]);

  useFrame(() => {
    if (!enabled) return;

    frameRef.current = (frameRef.current + 1) % 16;
    const jX = (halton(frameRef.current, 2) - 0.5) / size.width;
    const jY = (halton(frameRef.current, 3) - 0.5) / size.height;

    // Sub-pixel projection matrix jitter
    if ((camera as THREE.PerspectiveCamera).setViewOffset) {
      (camera as THREE.PerspectiveCamera).setViewOffset(
        size.width,
        size.height,
        jX * size.width * 0.4,
        jY * size.height * 0.4,
        size.width,
        size.height,
      );
    }

    // Calculate motion delta to dynamically blend TAA
    const motion = camera.position.distanceTo(prevCamPos.current);
    prevCamPos.current.copy(camera.position);

    const uMotion = effect.uniforms.get("uMotion");
    if (uMotion) uMotion.value = motion;
  });

  useEffect(() => {
    return () => {
      // Clear view offset on unmount
      if ((camera as THREE.PerspectiveCamera).clearViewOffset) {
        (camera as THREE.PerspectiveCamera).clearViewOffset();
      }
      effect.dispose();
    };
  }, [camera, effect]);

  if (!enabled) return null;
  return <primitive ref={ref} object={effect} dispose={null} />;
});

export default TemporalAntiAliasing;
