"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

/**
 * High Arctic winter night sky for Veyrsk.
 *
 * The settlement previously sat under a pure black void: no horizon, no
 * mountain silhouette separation, no aurora, and snow particles that read as
 * stars. This dome gives the scene a navigable sky, a low aurora over the
 * mountain and a moon that explains the cold key light.
 */
export default function VeyrskAtmosphere() {
  const domeRef = useRef<THREE.Mesh>(null);
  const pointsRef = useRef<THREE.Points>(null);

  const sky = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          uMoonDir: { value: new THREE.Vector3(-0.28, 0.34, -0.9).normalize() },
        },
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uMoonDir;
          varying vec3 vDir;

          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
          }

          float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
              mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
              u.y
            );
          }

          void main() {
            vec3 dir = normalize(vDir);
            float h = clamp(dir.y, -0.2, 1.0);

            // Deep polar night gradient with a pale horizon haze.
            vec3 zenith = vec3(0.008, 0.014, 0.026);
            vec3 mid    = vec3(0.028, 0.046, 0.070);
            vec3 horizon = vec3(0.080, 0.108, 0.136);
            vec3 skyCol = mix(horizon, mid, smoothstep(0.0, 0.22, h));
            skyCol = mix(skyCol, zenith, smoothstep(0.28, 0.9, h));

            // Faint high cloud banding.
            float cloud = noise(vec2(atan(dir.z, dir.x) * 3.0, h * 9.0 + uTime * 0.006));
            skyCol += vec3(0.020, 0.026, 0.034) * cloud * smoothstep(0.05, 0.5, h);

            // Aurora borealis: a low green curtain in the northern sky.
            float north = smoothstep(0.15, 0.85, -dir.z) * (1.0 - smoothstep(0.55, 0.95, h));
            float ribbon = sin(dir.x * 7.0 + uTime * 0.05 + noise(vec2(dir.x * 4.0, uTime * 0.02)) * 2.2);
            float curtain = smoothstep(0.2, 1.0, ribbon) * smoothstep(0.02, 0.16, h) * north;
            float upper = smoothstep(0.24, 0.04, h) * north;
            float folds = 0.55 + 0.45 * sin(h * 60.0 + dir.x * 12.0 + uTime * 0.09);
            skyCol += vec3(0.05, 0.20, 0.14) * curtain * folds * 0.30;
            skyCol += vec3(0.015, 0.075, 0.09) * upper * 0.16;

            // Stars: sparse, faint, thinning toward the horizon.
            vec2 grid = vec2(atan(dir.z, dir.x) * 190.0, h * 260.0);
            float star = step(0.9965, hash(floor(grid)));
            float twinkle = 0.65 + 0.35 * sin(uTime * 1.7 + hash(floor(grid)) * 30.0);
            skyCol += vec3(0.85, 0.9, 1.0) * star * twinkle * smoothstep(0.08, 0.45, h) * 0.75;

            // Moon disc and halo over the mountain.
            float moonDot = max(0.0, dot(dir, uMoonDir));
            skyCol += vec3(0.80, 0.86, 0.95) * pow(moonDot, 4200.0) * 1.1;
            skyCol += vec3(0.18, 0.26, 0.38) * pow(moonDot, 90.0) * 0.16;

            gl_FragColor = vec4(skyCol, 1.0);
          }
        `,
      }),
    [],
  );

  // Fine drifting snow close to the viewer, so it reads as weather rather than stars.
  const snow = useMemo(() => {
    const COUNT = 900;
    const positions = new Float32Array(COUNT * 3);
    const velocities = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * 70;
      positions[i * 3 + 1] = Math.random() * 22;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 70;
      velocities[i * 3 + 0] = -0.9 - Math.random() * 1.1;
      velocities[i * 3 + 1] = -0.7 - Math.random() * 0.9;
      velocities[i * 3 + 2] = 0.6 + Math.random() * 0.9;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("velocity", new THREE.BufferAttribute(velocities, 3));
    const mat = new THREE.PointsMaterial({
      color: "#e8f1f7",
      size: 0.075,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    return { geo, mat };
  }, []);

  useFrame((state, delta) => {
    sky.uniforms.uTime.value = state.clock.elapsedTime;
    if (domeRef.current) domeRef.current.position.copy(state.camera.position);
    if (!pointsRef.current) return;
    const pos = pointsRef.current.geometry.attributes.position;
    const vel = pointsRef.current.geometry.attributes.velocity;
    const dt = Math.min(delta, 0.05);
    const cam = state.camera.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i) + vel.getX(i) * dt;
      let y = pos.getY(i) + vel.getY(i) * dt;
      let z = pos.getZ(i) + vel.getZ(i) * dt;
      if (y < cam.y - 2) y = cam.y + 18;
      if (x < cam.x - 35) x = cam.x + 35;
      if (x > cam.x + 35) x = cam.x - 35;
      if (z > cam.z + 35) z = cam.z - 35;
      if (z < cam.z - 35) z = cam.z + 35;
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
  });

  return (
    <group name="veyrsk-atmosphere-and-snowfall">
      <mesh ref={domeRef} name="veyrsk-polar-sky-dome" renderOrder={-1}>
        <sphereGeometry args={[620, 32, 24]} />
        <primitive object={sky} attach="material" />
      </mesh>

      <fogExp2 attach="fog" args={["#22303d", 0.0024]} />

      <points ref={pointsRef} geometry={snow.geo} material={snow.mat} />
    </group>
  );
}
