
"use client";

import { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

/**
 * ST. ELMO LIGHTHOUSE SWEEPING LANTERN BEAM
 *
 * Adds the rotating Fresnel lantern beam atop the 30m lighthouse tower.
 * - Sweeps continuously across the Pacific ocean, coastal cliffs, and marine fog
 * - Casts dynamic directional light and volumetric atmospheric beam
 * - Interacts visually with the marine fog layer and wet surfaces
 */

const LANTERN_ORIGIN = new THREE.Vector3(13.1564, 28.5, 9.9946);
const BEAM_DISTANCE = 160.0;
const BEAM_ANGLE = THREE.MathUtils.degToRad(7.5); // Narrow, concentrated Fresnel lens beam

export default function StElmoLighthouseSweepingBeam() {
  const groupRef = useRef<THREE.Group>(null);
  const spotLightRef = useRef<THREE.SpotLight>(null);
  const targetRef = useRef<THREE.Object3D>(null);

  const coneGeo = useMemo(() => {
    const radius = BEAM_DISTANCE * Math.tan(BEAM_ANGLE);
    const geo = new THREE.CylinderGeometry(0.35, radius, BEAM_DISTANCE, 32, 1, true);
    geo.translate(0, -BEAM_DISTANCE / 2, 0);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  const beamMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color("#fff2cc") },
        uDistance: { value: BEAM_DISTANCE },
        uAngle: { value: BEAM_ANGLE },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vLocalPosition;
        varying vec3 vWorldPosition;
        void main() {
          vLocalPosition = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPosition = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uDistance;
        uniform float uAngle;
        uniform float uTime;
        varying vec3 vLocalPosition;
        varying vec3 vWorldPosition;

        void main() {
          float distZ = vLocalPosition.z;
          if (distZ < 0.0 || distZ > uDistance) discard;

          float r = length(vLocalPosition.xy);
          float maxR = max(0.01, distZ * tan(uAngle));
          float normR = clamp(r / maxR, 0.0, 1.0);

          // Concentrated central core with soft penumbra
          float radialAlpha = pow(1.0 - normR, 2.4);

          // Distance falloff into the marine fog
          float depthAlpha = pow(max(0.0, 1.0 - (distZ / uDistance)), 1.5);

          // Subtle atmospheric haze flicker
          float flicker = sin(uTime * 4.0 + distZ * 0.1) * 0.04 + 0.96;

          float finalAlpha = radialAlpha * depthAlpha * flicker * 0.38;
          gl_FragColor = vec4(uColor, finalAlpha);
        }
      `,
    });
  }, []);

  useEffect(() => {
    const light = spotLightRef.current;
    const target = targetRef.current;
    if (light && target) light.target = target;
  }, []);

  const beamMaterialRef = useRef<THREE.ShaderMaterial | null>(null);
  useEffect(() => {
    beamMaterialRef.current = beamMaterial;
  }, [beamMaterial]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    // Rotate beam ~1 full rotation every 38 seconds
    groupRef.current.rotation.y += delta * 0.165;
    if (beamMaterialRef.current) beamMaterialRef.current.uniforms.uTime.value += delta;
  });

  return (
    <group position={LANTERN_ORIGIN}>
      <group ref={groupRef}>
        <spotLight
          ref={spotLightRef}
          color="#fff5db"
          intensity={120}
          distance={150}
          angle={BEAM_ANGLE}
          penumbra={0.7}
          decay={1.8}
          castShadow={false}
        />
        <object3D ref={targetRef} position={[0, -2.5, 50]} />
        <mesh geometry={coneGeo} material={beamMaterial} />

        {/* Small warm beacon omni-glow at the lantern room center */}
        <pointLight color="#ffe8aa" intensity={25} distance={14} decay={2} castShadow={false} />
      </group>
    </group>
  );
}



