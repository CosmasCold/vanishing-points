"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Procedural Overcast Autumn Sky Dome & Atmospheric Fog for Falkenruh Sanatorium
 * - Cold, overcast autumn day in the Brandenburg forest.
 * - Soft diffuse sky gradient with layered overcast cloud density.
 * - Drifting autumn foliage and pine needles particle effect.
 * - 360-degree sphere tracking camera position, eliminating any black void leaks.
 */
export default function FalkenruhAtmosphere() {
  const skyMeshRef = useRef<THREE.Mesh>(null);
  const leavesRef = useRef<THREE.Points>(null);

  // Autumn Overcast Sky Shader
  const skyShader = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uSunDirection: {
          value: new THREE.Vector3(0.35, 0.55, 0.40).normalize(),
        },
        uZenithColor: { value: new THREE.Color("#566472") },   // Overcast cool slate-grey
        uMidSkyColor: { value: new THREE.Color("#82909e") },   // Diffuse autumn cloud deck
        uHorizonColor: { value: new THREE.Color("#b4bcc4") },  // Pale silver-mist horizon
        uGroundColor: { value: new THREE.Color("#2a2622") },   // Dark forest soil baseline
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDirection;
        uniform vec3 uZenithColor;
        uniform vec3 uMidSkyColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uGroundColor;
        varying vec3 vWorldDir;

        // Simple hash noise for cloud layering
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        void main() {
          float height = vWorldDir.y;

          if (height < -0.05) {
            gl_FragColor = vec4(uGroundColor, 1.0);
            return;
          }

          // Smooth overcast vertical transition
          vec3 sky;
          if (height > 0.2) {
            float t = (height - 0.2) / 0.8;
            sky = mix(uMidSkyColor, uZenithColor, clamp(pow(t, 0.85), 0.0, 1.0));
          } else {
            float t = max(0.0, height) / 0.2;
            sky = mix(uHorizonColor, uMidSkyColor, clamp(pow(t, 0.9), 0.0, 1.0));
          }

          // Subtle sun position diffuse glow through thick clouds
          float sunDot = max(0.0, dot(normalize(vWorldDir), uSunDirection));
          float sunGlow = pow(sunDot, 6.0) * 0.18;
          sky += vec3(0.95, 0.92, 0.85) * sunGlow;

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
  }, []);

  // Drifting Autumn Leaves & Pine Needles
  const leavesData = useMemo(() => {
    const count = 350;
    const pos = new Float32Array(count * 3);
    const vels = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3 + 0] = (Math.random() - 0.5) * 140;
      pos[i * 3 + 1] = 1.0 + Math.random() * 18;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 140;

      vels[i * 3 + 0] = 0.3 + Math.random() * 0.5; // Wind drifting north-east
      vels[i * 3 + 1] = -(0.4 + Math.random() * 0.4); // Gentle descent
      vels[i * 3 + 2] = -(0.2 + Math.random() * 0.4);
    }
    return { pos, vels, count };
  }, []);

  useFrame(({ camera }) => {
    if (skyMeshRef.current) {
      skyMeshRef.current.position.copy(camera.position);
    }
    if (leavesRef.current) {
      const positions = leavesRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < leavesData.count; i++) {
        positions[i * 3 + 0] += leavesData.vels[i * 3 + 0] * 0.04;
        positions[i * 3 + 1] += leavesData.vels[i * 3 + 1] * 0.04;
        positions[i * 3 + 2] += leavesData.vels[i * 3 + 2] * 0.04;

        // Reset if hitting ground
        if (positions[i * 3 + 1] < 0.8) {
          positions[i * 3 + 0] = camera.position.x + (Math.random() - 0.5) * 80;
          positions[i * 3 + 1] = 16.0 + Math.random() * 6.0;
          positions[i * 3 + 2] = camera.position.z + (Math.random() - 0.5) * 80;
        }
      }
      leavesRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  return (
    <group name="falkenruh-atmosphere">
      {/* Infinite Sky Dome Tracking Camera */}
      <mesh ref={skyMeshRef}>
        <sphereGeometry args={[500, 32, 24]} />
        <primitive object={skyShader} attach="material" />
      </mesh>

      {/* Atmospheric Brandenburg Forest Mist */}
      <fogExp2 attach="fog" args={["#96a0aa", 0.007]} />

      {/* Drifting Autumn Foliage */}
      <points ref={leavesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[leavesData.pos, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.16}
          color="#c27329"
          transparent
          opacity={0.8}
          sizeAttenuation
        />
      </points>
    </group>
  );
}
