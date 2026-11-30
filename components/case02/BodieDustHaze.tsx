
"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

export interface BodieDustHazeProps {
  size?: number;
  color?: string;
  opacity?: number;
  wind?: [number, number];
  depthTexture?: THREE.Texture | null;
}

const DUST_COUNT = 150;
const TAU = Math.PI * 2;

const vertexShader = /* glsl */ `
  attribute float aSeed;
  attribute float aOpacity;
  attribute vec3 aDrift;

  uniform float uTime;
  uniform vec2 uWind;

  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vDistance;

  void main() {
    vUv = uv;
    vSeed = aSeed;
    vAlpha = aOpacity;

    // Start from the actual instance center in world space.
    vec4 center = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);

    float phase = aSeed * 6.2831853;

    // Slow, independent drift. Keep the motion restrained.
    center.x += sin(uTime * 0.075 + phase) * aDrift.x;
    center.y += sin(uTime * 0.11 + phase * 1.4) * aDrift.y;
    center.z += cos(uTime * 0.065 + phase) * aDrift.z;

    center.x += uWind.x * uTime * 0.035;
    center.z += uWind.y * uTime * 0.035;

    float width = length(instanceMatrix[0].xyz);
    float height = length(instanceMatrix[1].xyz);

    // Face each individual wisp toward the camera.
    // The parent group itself remains upright.
    vec3 cameraRight = normalize(vec3(
      viewMatrix[0][0],
      viewMatrix[1][0],
      viewMatrix[2][0]
    ));

    vec3 cameraUp = normalize(vec3(
      viewMatrix[0][1],
      viewMatrix[1][1],
      viewMatrix[2][1]
    ));

    vec3 worldPosition = center.xyz
      + cameraRight * position.x * width
      + cameraUp * position.y * height;

    vec4 viewPosition = viewMatrix * vec4(worldPosition, 1.0);

    vDistance = length(viewPosition.xyz);
    gl_Position = projectionMatrix * viewPosition;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uDustColor;

  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vDistance;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2d(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));

    return mix(
      mix(a, b, f.x),
      mix(c, d, f.x),
      f.y
    );
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;

    // Long, low wisps rather than round, opaque blobs.
    p.y *= 1.65;
    p.x *= 0.92 + vSeed * 0.12;

    float radius = length(p);

    // Gaussian falloff avoids visible sprite boundaries.
    float body = exp(-radius * radius * 3.8);

    // Small variations break up the uniform appearance.
    float n = noise2d(vUv * 3.0 + vec2(vSeed * 9.0, 1.7));
    float variation = 0.82 + n * 0.22;

    // Soft fade toward the horizon.
    float distanceFade = 1.0 - smoothstep(32.0, 78.0, vDistance);

    float alpha = body
      * variation
      * vAlpha
      * uOpacity
      * distanceFade;

    if (alpha < 0.002) discard;

    gl_FragColor = vec4(uDustColor, alpha);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function createDustGeometry(count: number) {
  const geometry = new THREE.PlaneGeometry(1, 1);

  const seeds = new Float32Array(count);
  const opacities = new Float32Array(count);
  const drifts = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    seeds[i] = Math.random();

    // Keep individual wisps faint. They should blend together.
    opacities[i] = 0.12 + Math.random() * 0.16;

    drifts[i * 3] = 0.12 + Math.random() * 0.42;
    drifts[i * 3 + 1] = 0.025 + Math.random() * 0.10;
    drifts[i * 3 + 2] = 0.12 + Math.random() * 0.42;
  }

  geometry.setAttribute(
    "aSeed",
    new THREE.InstancedBufferAttribute(seeds, 1)
  );

  geometry.setAttribute(
    "aOpacity",
    new THREE.InstancedBufferAttribute(opacities, 1)
  );

  geometry.setAttribute(
    "aDrift",
    new THREE.InstancedBufferAttribute(drifts, 3)
  );

  return geometry;
}

export default function BodieDustHaze({
  size = 120,
  color = "#8c806d",
  opacity = 0.20,
  wind = [0.28, 0.08],
}: BodieDustHazeProps) {
  const { camera } = useThree();

  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const geometry = useMemo(
    () => createDustGeometry(DUST_COUNT),
    []
  );

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: opacity },
          uWind: {
            value: new THREE.Vector2(wind[0], wind[1]),
          },
          uDustColor: {
            value: new THREE.Color(color),
          },
        },
        vertexShader,
        fragmentShader,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
      }),
    [opacity, color, wind[0], wind[1]]
  );

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const dummy = new THREE.Object3D();

    for (let i = 0; i < DUST_COUNT; i++) {
      const angle = Math.random() * TAU;
      const radius = Math.sqrt(Math.random()) * size * 0.47;

      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      // Strongly favor ground-level dust, with sparse higher wisps.
      const y = 0.08 + Math.pow(Math.random(), 3.0) * 2.6;

      const width = 2.8 + Math.random() * 5.5;
      const height = 0.45 + Math.random() * 1.0;

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, Math.random() * TAU);
      dummy.scale.set(width, height, 1);
      dummy.updateMatrix();

      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
  }, [size]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;

    if (groupRef.current) {
      // Follow horizontal camera movement without tilting the dust field.
      groupRef.current.position.x = camera.position.x;
      groupRef.current.position.z = camera.position.z;
    }
  });

  return (
    <group ref={groupRef}>
      <instancedMesh
        ref={meshRef}
        args={[geometry, material, DUST_COUNT]}
        frustumCulled={false}
        renderOrder={1}
      />
    </group>
  );
}
