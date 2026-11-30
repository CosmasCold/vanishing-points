
"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

/** Low-cost GPU-driven airborne dust. One Points draw call, no per-particle CPU updates. */
export default function BodieAirborneDust({
  count = 650,
}: {
  count?: number;
}) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const pointsRef = useRef<THREE.Points>(null);
  const { camera } = useThree();

  const geometry = useMemo(() => {
    let seed = 43129;

    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * 34;
      positions[i * 3 + 1] = rand() * 12;
      positions[i * 3 + 2] = (rand() - 0.5) * 34;

      phases[i] = rand() * Math.PI * 2;
      sizes[i] = 0.35 + rand() * 0.9;
    }

    const geo = new THREE.BufferGeometry();

    geo.setAttribute(
      "position",
      new THREE.BufferAttribute(positions, 3)
    );
    geo.setAttribute(
      "aPhase",
      new THREE.BufferAttribute(phases, 1)
    );
    geo.setAttribute(
      "aSize",
      new THREE.BufferAttribute(sizes, 1)
    );

    geo.computeBoundingSphere();

    return geo;
  }, [count]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,

        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color("#b7a98b") },
        },

        vertexShader: `
          uniform float uTime;

          attribute float aPhase;
          attribute float aSize;

          varying float vAlpha;

          void main() {
            vec3 pos = position;

            pos.x += sin(uTime * 0.17 + aPhase) * 1.15;
            pos.y += sin(uTime * 0.11 + aPhase * 1.7) * 0.55;
            pos.z += cos(uTime * 0.14 + aPhase * 1.3) * 1.15;

            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);

            gl_Position = projectionMatrix * mvPosition;

            gl_PointSize = clamp(
              (10.0 * aSize) / max(1.0, -mvPosition.z),
              1.0,
              5.0
            );

            vAlpha =
              smoothstep(1.0, 5.0, -mvPosition.z) *
              (1.0 - smoothstep(24.0, 38.0, -mvPosition.z));
          }
        `,

        fragmentShader: `
          uniform vec3 uColor;

          varying float vAlpha;

          void main() {
            vec2 p = gl_PointCoord - vec2(0.5);
            float d = length(p);

            if (d > 0.5) discard;

            float alpha =
              (1.0 - smoothstep(0.08, 0.5, d)) *
              vAlpha *
              0.38;

            gl_FragColor = vec4(uColor, alpha);

            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    []
  );

  useFrame((state) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value =
        state.clock.elapsedTime;
    }

    if (pointsRef.current) {
      pointsRef.current.position.copy(camera.position);
    }
  });

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material]
  );

  return (
    <points
      ref={pointsRef}
      geometry={geometry}
      frustumCulled={false}
      renderOrder={2}
    >
      <primitive
        object={material}
        ref={materialRef}
        attach="material"
        dispose={null}
      />
    </points>
  );
}
