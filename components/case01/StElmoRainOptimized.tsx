"use client";

import { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

/**
 * Lightweight, subtle coastal rain for St. Elmo.
 *
 * Performance choices:
 * - 4,800 GPU-instanced ribbons in a compact, player-centered volume
 * - no per-drop time-varying trigonometry
 * - minimal vertex/fragment shader work
 * - no CPU-side particle updates or per-frame allocations
 */

const RAIN_PARTICLE_COUNT = 4800;
const BOX_SIZE = new THREE.Vector3(28.0, 16.0, 28.0);
const WIND_TILT = new THREE.Vector3(-0.75, -19.5, 0.5);
const BASE_WIDTH = 0.0048;

function createPRNG(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export default function StElmoRainOptimized() {
  const { camera } = useThree();
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);
  const cameraPositionRef = useRef(new THREE.Vector3());
  const cameraDirectionRef = useRef(new THREE.Vector3());

  const geometry = useMemo(() => {
    const rng = createPRNG(19420815);
    const halfW = BASE_WIDTH * 0.5;
    const instGeo = new THREE.InstancedBufferGeometry();

    instGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(
        new Float32Array([
          -halfW, 0, 0,
           halfW, 0, 0,
          -halfW, 1, 0,
           halfW, 1, 0,
        ]),
        3,
      ),
    );
    instGeo.setAttribute(
      "uv",
      new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2),
    );
    instGeo.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1));
    instGeo.instanceCount = RAIN_PARTICLE_COUNT;

    const offsets = new Float32Array(RAIN_PARTICLE_COUNT * 3);
    const speeds = new Float32Array(RAIN_PARTICLE_COUNT);
    const scales = new Float32Array(RAIN_PARTICLE_COUNT);
    const wander = new Float32Array(RAIN_PARTICLE_COUNT * 2);

    for (let i = 0; i < RAIN_PARTICLE_COUNT; i++) {
      offsets[i * 3] = (rng() - 0.5) * BOX_SIZE.x;
      offsets[i * 3 + 1] = (rng() - 0.5) * BOX_SIZE.y;
      offsets[i * 3 + 2] = (rng() - 0.5) * BOX_SIZE.z;
      speeds[i] = 0.9 + rng() * 0.2;
      scales[i] = 0.72 + rng() * 0.38;
      wander[i * 2] = (rng() - 0.5) * 0.45;
      wander[i * 2 + 1] = (rng() - 0.5) * 0.45;
    }

    instGeo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 3));
    instGeo.setAttribute("aSpeed", new THREE.InstancedBufferAttribute(speeds, 1));
    instGeo.setAttribute("aScale", new THREE.InstancedBufferAttribute(scales, 1));
    instGeo.setAttribute("aWander", new THREE.InstancedBufferAttribute(wander, 2));
    return instGeo;
  }, []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uCameraPos: { value: new THREE.Vector3() },
          uCameraDir: { value: new THREE.Vector3(0, 0, -1) },
          uBoxSize: { value: BOX_SIZE },
          uWindTilt: { value: WIND_TILT },
          uStreakLength: { value: 0.30 },
          uRainColor: { value: new THREE.Color("#aebbc5") },
          uGlintColor: { value: new THREE.Color("#dce5eb") },
          uBaseAlpha: { value: 0.11 },
        },
        vertexShader: `
          attribute vec3 aOffset;
          attribute float aSpeed;
          attribute float aScale;
          attribute vec2 aWander;

          uniform float uTime;
          uniform vec3 uCameraPos;
          uniform vec3 uCameraDir;
          uniform vec3 uBoxSize;
          uniform vec3 uWindTilt;
          uniform float uStreakLength;

          varying vec2 vUv;
          varying float vDistToCam;
          varying float vLightFactor;

          void main() {
            vUv = uv;
            vec3 velocity = (uWindTilt + vec3(aWander.x, 0.0, aWander.y)) * aSpeed;
            vec3 p = aOffset + velocity * uTime;

            // Wrap each drop into a camera-centered volume without CPU particle updates.
            // Bias the local rain volume slightly upward so more drops occupy the
            // visible air above ground instead of being wasted below the terrain.
            vec3 rainCenter = uCameraPos + vec3(0.0, uBoxSize.y * 0.18, 0.0);
            vec3 rel = p - rainCenter;
            vec3 wrappedRel = mod(rel + 0.5 * uBoxSize, uBoxSize) - 0.5 * uBoxSize;
            vec3 dropCenter = wrappedRel + rainCenter;

            vec3 tangent = normalize(velocity);
            vec3 toCam = normalize(uCameraPos - dropCenter);
            vec3 sideVector = cross(tangent, toCam);
            float sideLength = length(sideVector);
            vec3 ribbonRight = sideLength > 0.0001 ? sideVector / sideLength : vec3(1.0, 0.0, 0.0);

            float streakLen = uStreakLength * aSpeed * aScale;
            vec3 worldVertexPos = dropCenter + ribbonRight * (position.x * aScale)
              - tangent * (position.y * streakLen);

            vDistToCam = length(uCameraPos - worldVertexPos);
            vec3 toDrop = normalize(worldVertexPos - uCameraPos);
            vLightFactor = smoothstep(0.84, 0.98, dot(toDrop, normalize(uCameraDir)));

            gl_Position = projectionMatrix * viewMatrix * vec4(worldVertexPos, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uRainColor;
          uniform vec3 uGlintColor;
          uniform float uBaseAlpha;

          varying vec2 vUv;
          varying float vDistToCam;
          varying float vLightFactor;

          void main() {
            float along = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.72, 1.0, vUv.y));
            float across = 1.0 - smoothstep(0.18, 0.5, abs(vUv.x - 0.5));
            float nearFade = smoothstep(0.35, 1.0, vDistToCam);
            float alpha = uBaseAlpha * along * across * nearFade * (0.78 + 0.30 * vLightFactor);
            if (alpha < 0.004) discard;

            vec3 color = mix(uRainColor, uGlintColor, vLightFactor * 0.22);
            gl_FragColor = vec4(color, alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    [],
  );

  useEffect(() => {
    materialRef.current = material;
    return () => {
      if (materialRef.current === material) materialRef.current = null;
      // Strict Mode replays effect cleanup/setup without replacing useMemo values.
      // Dispose only if this material was not reclaimed by the next setup.
      window.setTimeout(() => {
        if (materialRef.current === material) return;
        geometry.dispose();
        material.dispose();
      }, 0);
    };
  }, [geometry, material]);

  useFrame((state) => {
    // Update the actual material directly. A cleanup/setup replay can briefly
    // clear materialRef during development, but must never freeze the rain clock.
    // Use the same clock accessor as the vegetation wind system.
    material.uniforms.uTime.value = state.clock.getElapsedTime();
    camera.getWorldPosition(cameraPositionRef.current);
    camera.getWorldDirection(cameraDirectionRef.current);
    material.uniforms.uCameraPos.value.copy(cameraPositionRef.current);
    material.uniforms.uCameraDir.value.copy(cameraDirectionRef.current);
  });

  return (
    <mesh
      geometry={geometry}
      material={material}
      frustumCulled={false}
      renderOrder={950}
    />
  );
}
