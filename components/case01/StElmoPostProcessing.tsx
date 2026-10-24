
"use client";

import { useMemo, useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, SMAAPreset } from "postprocessing";

/**
 * ST. ELMO UNIFIED EXTERIOR POST-PROCESSING PIPELINE
 *
 * Combines:
 * 1. Cinematic Mipmap-Blur Bloom Pass (pmndrs/postprocessing):
 *    - luminanceThreshold: 0.88 (higher threshold ignores ambient glints)
 *    - luminanceSmoothing: 0.55 (soft, non-linear knee removes pinpoint sparkle fireflies)
 *    - mipmapBlur: true (progressive multi-pass pyramid down/upsampling creates wide, foggy camera haze)
 * 2. High-Fidelity Antialiasing (MSAA 4x + SMAA Ultra).
 * 3. Photographic Vignette (corners darken smoothly into coastal night).
 * 4. Optical Edge Dispersion / Chromatic Aberration (aged glass / lens moisture).
 * 5. Animated Fine Film Grain (dithers marine fog gradients, eliminates digital banding).
 */

interface StElmoPostProps {
  vignetteIntensity?: number;
  chromaticAberration?: number;
  grainIntensity?: number;
  bloomThreshold?: number;
  bloomSmoothing?: number;
  bloomStrength?: number;
  bloomRadius?: number;
}

declare global {
  interface Window {
    __stElmoBloomMetrics?: {
      active: boolean;
      threshold: number;
      smoothing: number;
      mipmapBlur: boolean;
      strength: number;
      radius: number;
    } | null;
  }
}

export default function StElmoExteriorPostProcessing({
  vignetteIntensity = 0.48,
  chromaticAberration = 0.0008,
  grainIntensity = 0.018,
  bloomThreshold = 0.32,
  bloomSmoothing = 0.40,
  bloomStrength = 0.14,
  bloomRadius = 0.85,
}: StElmoPostProps) {
  const { gl, scene, camera, size } = useThree();
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);
  const composerRef = useRef<EffectComposer | null>(null);

  // Initialize EffectComposer with RenderPass and mipmapBlur BloomEffect + SMAA
  useEffect(() => {
    const composer = new EffectComposer(gl, {
      multisampling: 4,
      frameBufferType: THREE.HalfFloatType,
    });
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    // Mipmap-blur bloom with wide smoothing knee completely eliminates fireflies
    const bloomEffect = new BloomEffect({
      luminanceThreshold: bloomThreshold,
      luminanceSmoothing: bloomSmoothing,
      mipmapBlur: true,
      intensity: bloomStrength,
      radius: bloomRadius,
    });
    const smaaEffect = new SMAAEffect({
      preset: SMAAPreset.ULTRA,
    });
    const effectPass = new EffectPass(camera, bloomEffect, smaaEffect);
    composer.addPass(effectPass);

    composer.setSize(size.width, size.height);
    composerRef.current = composer;
    // Expose composer globally for development toggles
    if (process.env.NODE_ENV !== "production") {
      (window as any).__stElmoComposer = composer;
    }

    if (typeof window !== "undefined") {
      window.__stElmoBloomMetrics = {
        active: true,
        threshold: bloomThreshold,
        smoothing: bloomSmoothing,
        mipmapBlur: true,
        strength: bloomStrength,
        radius: bloomRadius,
      };
    }

    return () => {
      composer.dispose();
      composerRef.current = null;
      if (typeof window !== "undefined") {
        window.__stElmoBloomMetrics = null;
      }
    };
  }, [gl, scene, camera, bloomStrength, bloomRadius, bloomThreshold, bloomSmoothing]);

  useEffect(() => {
    if (composerRef.current) {
      composerRef.current.setSize(size.width, size.height);
    }
  }, [size.width, size.height]);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uVignetteIntensity: { value: vignetteIntensity },
        uChromaticAberration: { value: chromaticAberration },
        uGrainIntensity: { value: grainIntensity },
        uTime: { value: 0 },
        uAspect: { value: size.width / Math.max(1, size.height) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uVignetteIntensity;
        uniform float uChromaticAberration;
        uniform float uGrainIntensity;
        uniform float uTime;
        uniform float uAspect;
        varying vec2 vUv;

        float stElmoPostHash(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        void main() {
          vec2 uv = vUv;
          vec2 centered = (uv - 0.5) * vec2(1.0, 1.0 / max(0.1, uAspect));
          float dist = length(centered) * 1.4142;

          // 1. Photographic Coastal Vignette (gradual corner darkening)
          float vig = smoothstep(0.42, 1.28, dist) * uVignetteIntensity;

          // 2. Optical Edge Dispersion / Chromatic Aberration
          // Simulates vintage 1940s torch lens moisture and peripheral glass dispersion
          float edgeDispersion = smoothstep(0.58, 1.35, dist);
          float angle = atan(centered.y, centered.x);
          vec3 fringe = mix(
            vec3(0.015, 0.035, 0.09), // cool slate-blue tint on one side of lens
            vec3(0.09, 0.030, 0.01), // warm amber tint on opposite side
            sin(angle * 2.0) * 0.5 + 0.5
          ) * edgeDispersion * (uChromaticAberration * 45.0);

          // 3. Fine Animated Film Grain (eliminates banding across marine fog)
          vec2 grainCoord = gl_FragCoord.xy * 0.5 + vec2(fract(uTime * 41.123), fract(uTime * 83.456));
          float grain = stElmoPostHash(grainCoord);
          float grainDither = (grain - 0.5) * uGrainIntensity;

          // Base overlay: vignette darkens to black, fringe tints edges, grain breaks up banding
          vec3 overlayColor = clamp(fringe + vec3(grainDither), 0.0, 1.0);
          float overlayAlpha = clamp(vig + abs(grainDither) * 0.90 + edgeDispersion * 0.04, 0.0, 0.95);

          gl_FragColor = vec4(overlayColor, overlayAlpha);
        }
      `,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
  }, [vignetteIntensity, chromaticAberration, grainIntensity, size.width, size.height]);

  useEffect(() => {
    const activeMaterial = materialRef.current;
    if (!activeMaterial) return;
    activeMaterial.uniforms.uVignetteIntensity.value = vignetteIntensity;
    activeMaterial.uniforms.uChromaticAberration.value = chromaticAberration;
    activeMaterial.uniforms.uGrainIntensity.value = grainIntensity;
    activeMaterial.uniforms.uAspect.value = size.width / Math.max(1, size.height);
  }, [vignetteIntensity, chromaticAberration, grainIntensity, size.width, size.height, material]);

  useEffect(() => {
    materialRef.current = material;
  }, [material]);

  useFrame((_, delta) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value += delta;
    }
    if (composerRef.current) {
      composerRef.current.render(delta);
    }
  }, 1);

  return (
    <mesh renderOrder={99999} frustumCulled={false} material={material}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}




