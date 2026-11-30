"use client";

import React, { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { KAMEN_SPAWN } from "./kamenLayout";

/** Cold continental overcast. Low sun, thin haze, drifting snow. */
export default function KamenAtmosphere() {
  const { scene } = useThree();
  const dome = useRef<THREE.Mesh>(null);
  const snow = useRef<THREE.Points>(null);
  const { camera } = useThree();

  scene.fog = useMemo(() => new THREE.FogExp2("#a4b0b7", 0.00062), [scene]);

  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uSun: { value: new THREE.Vector3(-0.45, 0.22, 0.86).normalize() },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vDir;
          uniform vec3 uSun;
          void main() {
            float h = clamp(vDir.y, 0.0, 1.0);
            vec3 zenith = vec3(0.085, 0.120, 0.158);
            vec3 mid = vec3(0.245, 0.290, 0.325);
            vec3 horizon = vec3(0.500, 0.530, 0.535);
            vec3 col = mix(horizon, mid, smoothstep(0.0, 0.28, h));
            col = mix(col, zenith, smoothstep(0.22, 0.85, h));
            // diffuse solar glow through overcast
            float sd = max(0.0, dot(vDir, uSun));
            col += vec3(0.42, 0.38, 0.30) * pow(sd, 26.0) * 1.1;
            col += vec3(0.28, 0.27, 0.24) * pow(sd, 4.0) * 0.22;
            // thin cloud banding near the horizon
            float band = sin(vDir.y * 26.0 + vDir.x * 4.0) * 0.5 + 0.5;
            col += vec3(0.05, 0.055, 0.06) * band * smoothstep(0.55, 0.12, h);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    [],
  );

  const snowGeo = useMemo(() => {
    const count = 900;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 130;
      positions[i * 3 + 1] = Math.random() * 45;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 130;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return g;
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (dome.current) dome.current.position.copy(camera.position);
    const arr = snowGeo.attributes.position as THREE.BufferAttribute;
    if (snow.current) {
      snow.current.position.set(camera.position.x, camera.position.y - 18, camera.position.z);
      for (let i = 0; i < arr.count; i++) {
        let y = arr.getY(i) - delta * 1.6;
        let x = arr.getX(i) + Math.sin(t * 0.3 + i) * delta * 0.25;
        if (y < 0) y = 45;
        if (x > 65) x = -65;
        arr.setY(i, y);
        arr.setX(i, x);
      }
      arr.needsUpdate = true;
    }
  });

  void KAMEN_SPAWN;

  return (
    <group name="kamen-atmosphere">
      <mesh ref={dome} material={skyMaterial} frustumCulled={false}>
        <sphereGeometry args={[1600, 32, 20]} />
      </mesh>
      <points ref={snow} geometry={snowGeo} frustumCulled={false}>
        <pointsMaterial color="#e6eef4" size={0.07} sizeAttenuation transparent opacity={0.55} depthWrite={false} />
      </points>
    </group>
  );
}
