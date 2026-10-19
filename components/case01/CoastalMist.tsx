"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useDepthBuffer } from "@react-three/drei";

/**
 * Multi-layered coastal mist. Keeps the original procedural rolling fog while
 * using the live scene depth buffer to soften intersections with terrain and
 * architecture. The external depthTexture prop can still override the default.
 */
export interface CoastalMistProps {
  baseFogColor?: string;
  baseFogDensity?: number;
  mistElevation?: number;
  mistSize?: [number, number];
  mistColor?: string;
  mistOpacity?: number;
  windDrift?: [number, number];
  depthTexture?: THREE.Texture | null;
}

export default function CoastalMist({
  baseFogColor = "#070b12",
  baseFogDensity = 0.042,
  mistElevation = 1.1,
  mistSize = [120, 120],
  mistColor = "#486173",
  mistOpacity = 0.48,
  windDrift = [0.035, 0.018],
  depthTexture = null,
}: CoastalMistProps) {
  const { camera, size } = useThree();
  // Drei maintains a depth texture for the current scene. Without this, the
  // old shader silently skipped its surface-intersection fade in normal use.
  const automaticDepthTexture = useDepthBuffer();
  const effectiveDepthTexture = depthTexture ?? automaticDepthTexture;
  const materialRef1 = useRef<THREE.ShaderMaterial | null>(null);
  const materialRef2 = useRef<THREE.ShaderMaterial | null>(null);

  const createMistMaterial = useCallback(
    (driftMultiplier: number, scaleMultiplier: number) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: true,
        fog: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uFogColor: { value: new THREE.Color(mistColor) },
          uOpacity: { value: mistOpacity },
          uWindDrift: {
            value: new THREE.Vector2(
              windDrift[0] * driftMultiplier,
              windDrift[1] * driftMultiplier
            ),
          },
          uScale: { value: scaleMultiplier },
          uCameraPos: { value: new THREE.Vector3() },
          uResolution: { value: new THREE.Vector2(size.width, size.height) },
          uNear: { value: camera.near },
          uFar: { value: camera.far },
          uDepthTexture: { value: effectiveDepthTexture },
          uHasDepthTexture: { value: Boolean(effectiveDepthTexture) },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          varying float vEyeDepth;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vec4 viewPos = viewMatrix * worldPos;
            vWorldPos = worldPos.xyz;
            vEyeDepth = -viewPos.z;
            gl_Position = projectionMatrix * viewPos;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uFogColor;
          uniform float uOpacity;
          uniform vec2 uWindDrift;
          uniform float uScale;
          uniform vec3 uCameraPos;
          uniform vec2 uResolution;
          uniform float uNear;
          uniform float uFar;
          uniform sampler2D uDepthTexture;
          uniform bool uHasDepthTexture;
          varying vec3 vWorldPos;
          varying float vEyeDepth;
          varying vec2 vUv;

          float mistHash(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
          }
          float mistNoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            float a = mistHash(i);
            float b = mistHash(i + vec2(1.0, 0.0));
            float c = mistHash(i + vec2(0.0, 1.0));
            float d = mistHash(i + vec2(1.0, 1.0));
            return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
          }
          float mistFBM(vec2 p) {
            float v = 0.0;
            v += 0.52 * mistNoise(p); p *= 2.04;
            v += 0.28 * mistNoise(p + 1.7); p *= 2.05;
            v += 0.14 * mistNoise(p + 3.9);
            return v * 1.06;
          }
          void main() {
            vec2 driftUv = (vWorldPos.xz * 0.042 * uScale) + (uWindDrift * uTime);
            vec2 crossUv = (vWorldPos.xz * 0.024 * uScale) - (uWindDrift.yx * uTime * 0.65);
            float billowA = mistFBM(driftUv);
            float billowB = mistFBM(crossUv + 5.12);
            float fineTexture = mistNoise(driftUv * 2.7 + crossUv * 0.8 + vec2(3.4, 8.1));
            float fogTexture = clamp(mix(billowA, billowB, 0.38) * 0.84 + fineTexture * 0.16, 0.0, 1.0);
            float bank = smoothstep(0.24, 0.69, fogTexture);
            float wisps = smoothstep(0.35, 0.78, fineTexture);
            float density = clamp(bank * (0.78 + wisps * 0.22), 0.0, 1.0);

            // Break up the sheet's outer boundary so its footprint does not
            // read as a clean circular/rectangular fog-card edge.
            vec2 edgeUv = (vUv - 0.5) * 2.0;
            float edgeNoise = mistFBM(vWorldPos.xz * 0.075 + vec2(11.7, 4.2));
            float edgeDistance = length(edgeUv) - (edgeNoise - 0.5) * 0.22;
            float boundaryFalloff = 1.0 - smoothstep(0.58, 1.02, edgeDistance);

            float cameraDistance = length(uCameraPos - vWorldPos);
            float cameraNearFade = smoothstep(1.4, 5.0, cameraDistance);

            // Both values are linear eye-space depth, unlike the old shader
            // which compared eye depth against Euclidean camera distance.
            float softDepthFade = 1.0;
            if (uHasDepthTexture) {
              vec2 screenUv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
              float depthSample = texture2D(uDepthTexture, screenUv).r;
              float zNdc = 2.0 * depthSample - 1.0;
              float sceneEyeDepth = (2.0 * uNear * uFar) /
                (uFar + uNear - zNdc * (uFar - uNear));
              float separation = sceneEyeDepth - vEyeDepth;
              softDepthFade = smoothstep(0.02, 1.65, separation);
            }

            float finalAlpha = density * boundaryFalloff * cameraNearFade * softDepthFade * uOpacity;
            if (finalAlpha < 0.004) discard;
            vec3 finalColor = uFogColor * (0.88 + 0.20 * fogTexture);
            gl_FragColor = vec4(finalColor, finalAlpha);
          }
        `,
      }),
    [camera, effectiveDepthTexture, mistColor, mistOpacity, size.height, size.width, windDrift]
  );

  const material1 = useMemo(() => createMistMaterial(1.0, 1.0), [createMistMaterial]);
  const material2 = useMemo(() => createMistMaterial(0.68, 1.55), [createMistMaterial]);

  useFrame((state) => {
    const update = (material: THREE.ShaderMaterial | null) => {
      if (!material) return;
      material.uniforms.uTime.value = state.clock.getElapsedTime();
      material.uniforms.uCameraPos.value.copy(state.camera.position);
      material.uniforms.uResolution.value.set(state.size.width, state.size.height);
      material.uniforms.uNear.value = state.camera.near;
      material.uniforms.uFar.value = state.camera.far;
    };
    update(materialRef1.current);
    update(materialRef2.current);
  });

  useEffect(() => {
    materialRef1.current = material1;
    materialRef2.current = material2;
    return () => {
      material1.dispose();
      material2.dispose();
    };
  }, [material1, material2]);

  return (
    <group name="coastal-mist-system">
      <fogExp2 attach="fog" args={[baseFogColor, baseFogDensity]} />
      <mesh
        position={[0, mistElevation, -16]}
        rotation={[-Math.PI / 2, 0, 0.15]}
        material={material1}
        frustumCulled={false}
      >
        <planeGeometry args={[mistSize[0], mistSize[1], 1, 1]} />
      </mesh>
      <mesh
        position={[0, mistElevation + 1.2, -12]}
        rotation={[-Math.PI / 2, 0, -0.22]}
        material={material2}
        frustumCulled={false}
      >
        <planeGeometry args={[mistSize[0] * 1.15, mistSize[1] * 1.15, 1, 1]} />
      </mesh>
    </group>
  );
}