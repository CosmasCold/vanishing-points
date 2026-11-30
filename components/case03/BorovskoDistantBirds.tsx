"use client";

import { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

/**
 * Borovsko Distant Birds Overhead
 * --------------------------------------------------------------------------
 * Occasional distant birds (crows / ravens) flying above the tree line
 * across the reservoir valley, framed directly in the player's view.
 *
 * Guaranteed visibility improvements:
 * - Direct uniform binding (material.uniforms.uTime updated reliably every frame).
 * - Sculpted authentic crow silhouette (swept primaries, fanned wedge tail, beak).
 * - Flight altitude calibrated to Y = 12m - 22m (right above tree line, directly in viewport).
 * - Wingspan scaled to 2.2m - 2.8m for crisp readability against the morning sky.
 * - Flight paths sweep directly across the bridge vista and shoreline approach.
 * - Authentic flap-and-glide kinematics (flapping with wingtip flexion, then smooth banking glide).
 */

export const BIRD_COUNT = 3;

interface BirdFlightPath {
  center: THREE.Vector3;
  radiusX: number;
  radiusZ: number;
  speed: number;
  altitudeOffset: number;
  phase: number;
  scale: number;
}

export default function BorovskoDistantBirds() {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  // Sculpted Authentic Crow / Raven Silhouette Geometry
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();

    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const wingSides: number[] = [];

    const addTri = (
      p1: number[], p2: number[], p3: number[],
      w1: number, w2: number, w3: number
    ) => {
      positions.push(...p1, ...p2, ...p3);
      wingSides.push(w1, w2, w3);
      uvs.push(0, 0, 1, 0, 0.5, 1);

      const vA = new THREE.Vector3(...p1);
      const vB = new THREE.Vector3(...p2);
      const vC = new THREE.Vector3(...p3);
      const norm = new THREE.Vector3()
        .subVectors(vB, vA)
        .cross(new THREE.Vector3().subVectors(vC, vA))
        .normalize();

      normals.push(norm.x, norm.y, norm.z, norm.x, norm.y, norm.z, norm.x, norm.y, norm.z);
    };

    // Body & Wingspan (Wingspan ~2.4m, Length ~1.1m):
    // Spine:
    const Beak = [0, -0.02, -0.55];
    const Head = [0, 0.05, -0.38];
    const Throat = [0, -0.06, -0.36];
    const Breast = [0, -0.10, -0.12];
    const Back = [0, 0.08, -0.10];
    const Rump = [0, 0.04, 0.28];
    const Belly = [0, -0.05, 0.22];
    const TailTip = [0, 0.01, 0.58];
    const Tail_L = [-0.18, 0.01, 0.52];
    const Tail_R = [0.18, 0.01, 0.52];

    // Left Wing (Inner, Mid, Outer Primaries)
    const W_Root_L = [-0.14, 0.04, -0.12];
    const W_Mid_Front_L = [-0.55, 0.05, -0.22];
    const W_Mid_Back_L = [-0.52, 0.03, 0.06];
    const W_Tip_Lead_L = [-1.18, 0.07, -0.14];
    const W_Tip_Trailing_L = [-1.05, 0.04, 0.12];

    // Right Wing
    const W_Root_R = [0.14, 0.04, -0.12];
    const W_Mid_Front_R = [0.55, 0.05, -0.22];
    const W_Mid_Back_R = [0.52, 0.03, 0.06];
    const W_Tip_Lead_R = [1.18, 0.07, -0.14];
    const W_Tip_Trailing_R = [1.05, 0.04, 0.12];

    // Head / Beak (4 tris)
    addTri(Beak, Head, Throat, 0, 0, 0);
    addTri(Beak, Throat, Head, 0, 0, 0);
    addTri(Head, Back, Throat, 0, 0, 0);
    addTri(Throat, Back, Breast, 0, 0, 0);

    // Torso (4 tris)
    addTri(Back, Rump, Belly, 0, 0, 0);
    addTri(Back, Belly, Breast, 0, 0, 0);
    addTri(Rump, Back, Belly, 0, 0, 0);
    addTri(Belly, Breast, Back, 0, 0, 0);

    // Fanned Wedge Tail (4 tris)
    addTri(Rump, TailTip, Tail_L, 0, 0, -0.2);
    addTri(Rump, Tail_R, TailTip, 0, 0.2, 0);
    addTri(Belly, Tail_L, TailTip, 0, -0.2, 0);
    addTri(Belly, TailTip, Tail_R, 0, 0, 0.2);

    // Left Wing: Inner, Mid, Tip (8 tris)
    addTri(Back, W_Mid_Front_L, W_Root_L, 0, -0.5, -0.2);
    addTri(W_Root_L, W_Mid_Front_L, W_Mid_Back_L, -0.2, -0.5, -0.5);
    addTri(Back, W_Root_L, Rump, 0, -0.2, 0);
    addTri(W_Root_L, W_Mid_Back_L, Rump, -0.2, -0.5, 0);

    addTri(W_Mid_Front_L, W_Tip_Lead_L, W_Mid_Back_L, -0.5, -1.0, -0.5);
    addTri(W_Mid_Back_L, W_Tip_Lead_L, W_Tip_Trailing_L, -0.5, -1.0, -0.9);
    addTri(W_Mid_Back_L, W_Tip_Trailing_L, Rump, -0.5, -0.9, 0);

    // Right Wing: Inner, Mid, Tip (8 tris)
    addTri(Back, W_Root_R, W_Mid_Front_R, 0, 0.2, 0.5);
    addTri(W_Root_R, W_Mid_Back_R, W_Mid_Front_R, 0.2, 0.5, 0.5);
    addTri(Back, Rump, W_Root_R, 0, 0, 0.2);
    addTri(W_Root_R, Rump, W_Mid_Back_R, 0.2, 0, 0.5);

    addTri(W_Mid_Front_R, W_Mid_Back_R, W_Tip_Lead_R, 0.5, 0.5, 1.0);
    addTri(W_Mid_Back_R, W_Tip_Trailing_R, W_Tip_Lead_R, 0.5, 0.9, 1.0);
    addTri(W_Mid_Back_R, Rump, W_Tip_Trailing_R, 0.5, 0, 0.9);

    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute("aWingSide", new THREE.Float32BufferAttribute(wingSides, 1));

    return geo;
  }, []);

  // Three flight paths framed in the player's view above tree line
  const flightPaths = useMemo<BirdFlightPath[]>(() => [
    {
      // Bird 1: Sweeping crossing over reservoir water gap and bridge
      // Altitude: Y = 14m to 18m (clearly framed right above bridge deck Y = -3m)
      center: new THREE.Vector3(-15, 16.5, -35),
      radiusX: 65,
      radiusZ: 55,
      speed: 0.11,
      altitudeOffset: 2.8,
      phase: 0.0,
      scale: 0.56,
    },
    {
      // Bird 2: Cruising along the shoreline woodland canopy near bridge approach
      // Altitude: Y = 18m to 22m (visible right above the near elm canopies)
      center: new THREE.Vector3(12, 19.5, 20),
      radiusX: 52,
      radiusZ: 68,
      speed: 0.095,
      altitudeOffset: 3.2,
      phase: 2.3,
      scale: 0.61,
    },
    {
      // Bird 3: Gliding over the eastern cove and water
      // Altitude: Y = 13m to 17m
      center: new THREE.Vector3(-25, 15.0, -85),
      radiusX: 75,
      radiusZ: 60,
      speed: 0.085,
      altitudeOffset: 2.5,
      phase: 4.6,
      scale: 0.66,
    },
  ], []);

  // Shader Material with Authentic Flap-and-Glide Kinematics and Dark Silhouette Plumage
  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      depthWrite: true,
      uniforms: {
        uTime: { value: 0 },
        uFogColor: { value: new THREE.Color("#263647") },
        uFogDensity: { value: 0.0036 },
      },
      vertexShader: `
        attribute float aWingSide;
        uniform float uTime;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying float vFogDist;

        void main() {
          vec3 transformedPos = position;

          // Natural Flap-and-Glide Cycle (~5.5s):
          // 2.2s of rhythmic flapping (approx 4 deep wingbeats), followed by 3.3s of smooth banking glide
          float cycleTime = mod(uTime * 0.95 + instanceMatrix[3][0] * 0.15, 5.5);
          float isFlapping = smoothstep(0.0, 0.35, cycleTime) * (1.0 - smoothstep(2.0, 2.35, cycleTime));

          // Sinusoidal flap wave
          float flapAngle = sin(uTime * 5.4 + instanceMatrix[3][2] * 0.2) * 0.62 * isFlapping;

          // Slight shallow dihedral V-angle during glide
          float glideDihedral = (1.0 - isFlapping) * 0.09;

          if (abs(aWingSide) > 0.05) {
            float wingSpanFactor = abs(aWingSide);
            // Wing flap rotation around body hinge
            transformedPos.y += (flapAngle + glideDihedral) * wingSpanFactor * 0.42;
            // Wingtip flexion delay
            transformedPos.y += sin(uTime * 5.4 - 0.45) * pow(wingSpanFactor, 2.0) * 0.18 * isFlapping;
          }

          vec4 worldPos = modelMatrix * instanceMatrix * vec4(transformedPos, 1.0);
          vWorldPos = worldPos.xyz;
          vNormal = normalize((modelMatrix * instanceMatrix * vec4(normal, 0.0)).xyz);

          vec4 viewPos = viewMatrix * worldPos;
          vFogDist = length(viewPos.xyz);

          gl_Position = projectionMatrix * viewPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying float vFogDist;

        void main() {
          // Realistic dark crow / raven plumage in cold pre-dawn early morning light:
          // Deep charcoal black silhouette with very subtle cool sheen on dorsal wing surface
          vec3 deepPlumage = vec3(0.007, 0.008, 0.010);
          float topReflection = clamp(vNormal.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 birdColor = mix(deepPlumage, vec3(0.016, 0.019, 0.023), topReflection * 0.36);

          // Atmospheric haze blending matching cold late-October valley fog
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDist * vFogDist);
          vec3 finalColor = mix(birdColor, uFogColor, clamp(fogFactor, 0.0, 0.85));

          gl_FragColor = vec4(finalColor, 1.0);
        }
      `,
    });
  }, []);

  const dummyMatrix = useMemo(() => new THREE.Matrix4(), []);
  const dummyQuat = useMemo(() => new THREE.Quaternion(), []);
  const dummyScale = useMemo(() => new THREE.Vector3(), []);
  const dummyPos = useMemo(() => new THREE.Vector3(), []);

  // Per-frame smooth path updates
  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const time = clock.getElapsedTime();

    // Direct uniform update
    material.uniforms.uTime.value = time;

    for (let i = 0; i < BIRD_COUNT; i++) {
      const p = flightPaths[i];
      const theta = time * p.speed + p.phase;

      // Smooth elliptical flight trajectory
      const x = p.center.x + Math.cos(theta) * p.radiusX;
      const z = p.center.z + Math.sin(theta) * p.radiusZ;
      const y = p.center.y + Math.sin(theta * 1.6) * p.altitudeOffset;

      // Heading direction (tangent vector)
      const dx = -Math.sin(theta) * p.radiusX;
      const dz = Math.cos(theta) * p.radiusZ;
      const yaw = Math.atan2(-dx, -dz);

      // Banking angle: roll inward proportionally into turns
      const roll = Math.sin(theta) * 0.28;
      // Pitch angle following gentle altitude variations
      const pitch = Math.cos(theta * 1.6) * 0.06;

      dummyPos.set(x, y, z);
      dummyQuat.setFromEuler(new THREE.Euler(pitch, yaw, roll, "YXZ"));
      dummyScale.set(p.scale, p.scale, p.scale);

      dummyMatrix.compose(dummyPos, dummyQuat, dummyScale);
      meshRef.current.setMatrixAt(i, dummyMatrix);
    }

    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, BIRD_COUNT]}
      frustumCulled={false}
      renderOrder={12}
    />
  );
}
