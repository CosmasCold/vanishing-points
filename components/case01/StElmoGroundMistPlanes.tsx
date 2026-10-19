"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

/**
 * ST. ELMO VOLUMETRIC LOW-ALTITUDE GROUND MIST
 *
 * Lightweight, zero-particle, zero-raymarching atmospheric mist planes
 * that hover just above the terrain (0.8m - 2.5m) across the arrival trail,
 * forest floor, and station grounds.
 *
 * - Uses 3 horizontal planes with analytical drifting noise shaders
 * - Camera proximity fade prevents near-plane clipping
 * - Smooth radial boundary falloff
 * - Time animated smoothly per-frame
 */
export default function StElmoGroundMistPlanes() {
  const meshRef1 = useRef<THREE.Mesh>(null);
  const meshRef2 = useRef<THREE.Mesh>(null);
  const meshRef3 = useRef<THREE.Mesh>(null);

  const timeRef = useRef({ value: 0 });

  const mistShaderMaterial1 = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: timeRef.current,
        uFogColor: { value: new THREE.Color(0x3a5568) },
        uOpacity: { value: 0.28 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uOpacity;
        varying vec3 vWorldPos;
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
          return mistNoise(p) * 0.62 + mistNoise(p * 2.1 + 1.3) * 0.38;
        }

        void main() {
          // Circular radial falloff from center of plane
          float dCenter = distance(vUv, vec2(0.5));
          float edgeAlpha = smoothstep(0.50, 0.20, dCenter);

          // Drifting wind coordinates
          vec2 drift1 = vWorldPos.xz * 0.045 + vec2(uTime * 0.028, uTime * 0.012);
          vec2 drift2 = vWorldPos.xz * 0.022 - vec2(uTime * 0.015, uTime * 0.020);

          float n1 = mistFBM(drift1);
          float n2 = mistNoise(drift2 + 4.2);
          float billow = mix(n1, n2, 0.40);

          // Soft translucent ground mist density
          float density = smoothstep(0.20, 0.75, billow) * edgeAlpha * uOpacity;

          // Camera proximity fade to avoid harsh near clipping
          float distToCam = length(cameraPosition - vWorldPos);
          float camFade = smoothstep(1.5, 6.0, distToCam);

          gl_FragColor = vec4(uFogColor * (0.85 + 0.30 * billow), density * camFade);
        }
      `,
    });
  }, []);

  const mistShaderMaterial2 = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: timeRef.current,
        uFogColor: { value: new THREE.Color(0x324d60) },
        uOpacity: { value: 0.24 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uOpacity;
        varying vec3 vWorldPos;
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
          return mistNoise(p) * 0.65 + mistNoise(p * 2.05 + 2.7) * 0.35;
        }

        void main() {
          float dCenter = distance(vUv, vec2(0.5));
          float edgeAlpha = smoothstep(0.50, 0.18, dCenter);

          vec2 drift = vWorldPos.xz * 0.038 + vec2(uTime * 0.032, uTime * 0.018);
          float billow = mistFBM(drift);

          float density = smoothstep(0.22, 0.78, billow) * edgeAlpha * uOpacity;
          float distToCam = length(cameraPosition - vWorldPos);
          float camFade = smoothstep(1.8, 7.0, distToCam);

          gl_FragColor = vec4(uFogColor * (0.90 + 0.25 * billow), density * camFade);
        }
      `,
    });
  }, []);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    timeRef.current.value = t;
  });

  return (
    <group name="st-elmo-ground-mist-volumes">
      {/* Low primary ground mist hugging the arrival trail, puddles, and ferns */}
      <mesh
        ref={meshRef1}
        position={[0, 1.25, -35]}
        rotation={[-Math.PI / 2, 0, 0.2]}
        material={mistShaderMaterial1}
      >
        <planeGeometry args={[160, 160, 1, 1]} />
      </mesh>

      {/* Drifting mist ribbon hovering over the headland clearing and lighthouse */}
      <mesh
        ref={meshRef2}
        position={[10, 2.15, -15]}
        rotation={[-Math.PI / 2, 0, -0.15]}
        material={mistShaderMaterial2}
      >
        <planeGeometry args={[180, 180, 1, 1]} />
      </mesh>

      {/* Inland deep forest mist canopy veil along the northern arrival route */}
      <mesh
        ref={meshRef3}
        position={[-10, 1.75, -80]}
        rotation={[-Math.PI / 2, 0, 0.35]}
        material={mistShaderMaterial1}
      >
        <planeGeometry args={[160, 160, 1, 1]} />
      </mesh>
    </group>
  );
}
