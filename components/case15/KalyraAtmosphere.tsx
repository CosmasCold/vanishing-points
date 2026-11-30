"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Procedural Mediterranean Nighttime Sky Dome for Case 15: Kalyra (The Empty Season)
 * - Hot July 1974 Mediterranean night (Famagusta coast, 35°N).
 * - Deep midnight indigo zenith transitioning to dark cobalt mid-sky and cool sea horizon.
 * - Directional lunar silver disk with cool atmospheric halo and subtle starfield.
 * - Continuous 360-degree sphere geometry tracking camera position, eliminating black voids.
 */
export default function KalyraAtmosphere() {
  const skyMeshRef = useRef<THREE.Mesh>(null);
  const dustRef = useRef<THREE.Points>(null);

  // Mediterranean Night Sky Shader
  const skyShader = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uMoonDirection: {
          value: new THREE.Vector3(0.55, 0.65, 0.70).normalize(),
        },
        uZenithColor: { value: new THREE.Color("#030712") },    // Deep Mediterranean Midnight Navy
        uMidSkyColor: { value: new THREE.Color("#091428") },    // Dark Cobalt / Indigo
        uHorizonColor: { value: new THREE.Color("#121f36") },   // Coastal Atmospheric Night Haze
        uMoonGlowColor: { value: new THREE.Color("#c8dcfa") },  // Cool Silver Moonlight Wash
        uGroundColor: { value: new THREE.Color("#050a14") },    // Dark Coastal Sand Horizon Skirt
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uMoonDirection;
        uniform vec3 uZenithColor;
        uniform vec3 uMidSkyColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uMoonGlowColor;
        uniform vec3 uGroundColor;
        varying vec3 vWorldDir;

        // Pseudo-random hash for stars
        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        void main() {
          float height = vWorldDir.y;

          if (height < -0.04) {
            // Below sea horizon
            gl_FragColor = vec4(uGroundColor, 1.0);
            return;
          }

          // Non-linear nocturnal altitude gradient (Zenith -> Mid -> Horizon)
          vec3 sky;
          if (height > 0.25) {
            float t = (height - 0.25) / 0.75;
            sky = mix(uMidSkyColor, uZenithColor, clamp(pow(t, 0.75), 0.0, 1.0));
          } else {
            float t = max(0.0, height) / 0.25;
            sky = mix(uHorizonColor, uMidSkyColor, clamp(pow(t, 0.85), 0.0, 1.0));
          }

          // Distant Mediterranean Stars
          if (height > 0.08) {
            vec3 starCoord = floor(vWorldDir * 240.0);
            float n = hash(starCoord);
            if (n > 0.993) {
              float starIntensity = pow((n - 0.993) / 0.007, 3.0) * smoothstep(0.08, 0.25, height);
              sky += vec3(0.85, 0.92, 1.0) * starIntensity * 0.85;
            }
          }

          // Lunar disk and atmospheric silver halo
          float moonDot = max(0.0, dot(normalize(vWorldDir), uMoonDirection));
          
          // Wide lunar atmospheric glow (cool silver wash)
          float moonHalo = pow(moonDot, 14.0) * 0.35;
          // Sharp lunar core disk
          float moonDisk = smoothstep(0.9982, 0.9995, moonDot) * 1.6;
          
          vec3 finalColor = sky + uMoonGlowColor * (moonHalo + moonDisk);

          gl_FragColor = vec4(finalColor, 1.0);
        }
      `,
    });
  }, []);

  // Nighttime sea-salt motes drifting in gentle Mediterranean nocturnal breeze
  const particleCount = 280;
  const positions = useMemo(() => {
    const pos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 180;
      pos[i * 3 + 1] = Math.random() * 28 + 0.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 180;
    }
    return pos;
  }, []);

  useFrame(({ camera }, delta) => {
    if (skyMeshRef.current) {
      skyMeshRef.current.position.copy(camera.position);
    }
    if (dustRef.current) {
      dustRef.current.rotation.y += delta * 0.008;
    }
  });

  return (
    <group name="kalyra-atmosphere">
      {/* 1. Real 360-Degree Night Sky Dome Mesh (Never renders black void) */}
      <mesh
        ref={skyMeshRef}
        renderOrder={-1000}
        frustumCulled={false}
        material={skyShader}
      >
        <sphereGeometry args={[550, 48, 24]} />
      </mesh>

      {/* 2. Coastal Night Atmospheric Depth Fog */}
      <fogExp2 attach="fog" args={["#0c1626", 0.0016]} />

      {/* 3. Floating Nocturnal Sea-Salt & Dust Motes */}
      <points ref={dustRef} position={[0, 0, 0]}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[positions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.09}
          color={0x90b8e0}
          transparent
          opacity={0.35}
          sizeAttenuation
        />
      </points>
    </group>
  );
}
