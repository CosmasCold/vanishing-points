"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { playerWaterState } from "@/components/shared/PlayerWaterState";

/**
 * Borovsko Natural Autumn Midges
 * --------------------------------------------------------------------------
 * Authentic late-October non-biting lake midges (Chironomidae).
 *
 * Characteristics:
 * - Natural appearance: very small, dark charcoal/brown-grey insect silhouettes.
 *   Solid, discernible specks with natural contrast against the morning sky,
 *   haze, and water surface. No glowing bodies or bright oversized dots.
 * - Reactive lighting: catches subtle warm chitin specular when swept by flashlight
 *   or lamp, while preserving its dark insect body silhouette.
 * - Ecological distribution across 22 natural irregular clusters:
 *     * Low near the shoreline littoral shelf, rocky banks, shallows, and cove waterlines
 *     * On the bridge carriageways, approach road, deck, arch crown, and parapet railings
 *     * In the sheltered woods, forest slopes, hollows, glades, and understory tree lines
 * - Dipteran swarm dance kinematics: multi-frequency vertical bobbing,
 *   brief hovering pauses, irregular horizontal darts, and subtle wind drift.
 */

// Swarm distribution cluster definitions
const SWARM_CLUSTERS = [
  // --- LOW NEAR THE SHORE (Waterline Y = -6.50, low littoral hovering Y in [-6.4, -4.8]) ---
  // Shore 1: NW littoral rocky shelf & pier footings
  { cx: -13.5, cy: -5.6, cz: 11.0, rx: 7.0, ry: 0.9, rz: 9.0, count: 420 },
  // Shore 2: NW reed beds & shallow shoreline water edge
  { cx: -18.0, cy: -5.7, cz: 24.0, rx: 8.0, ry: 0.8, rz: 10.0, count: 450 },
  // Shore 3: North abutment cove & shoreline shallows
  { cx: -8.5, cy: -5.8, cz: 38.0, rx: 5.5, ry: 0.7, rz: 7.5, count: 360 },
  // Shore 4: Calm water surface bay north of bridge
  { cx: -5.0, cy: -6.0, cz: -18.0, rx: 8.5, ry: 0.6, rz: 12.0, count: 340 },
  // Shore 5: SE shoreline littoral shelf & bank rocks
  { cx: 16.5, cy: -5.6, cz: 26.0, rx: 7.5, ry: 0.8, rz: 9.5, count: 400 },
  // Shore 6: SE shallow rocky cove & waterline margins
  { cx: 22.0, cy: -5.7, cz: 12.0, rx: 8.0, ry: 0.8, rz: 11.0, count: 350 },
  // Shore 7: Low waterline shelf along south pier footings
  { cx: 6.5, cy: -6.0, cz: -42.0, rx: 9.0, ry: 0.6, rz: 13.0, count: 280 },

  // --- ON THE BRIDGE (Road Level Y = 0.11, parapets Y = 1.02 - 1.22) ---
  // Bridge 1: Foreground entrance approach & walkway
  { cx: -4.8, cy: 0.6, cz: 56.0, rx: 4.5, ry: 0.8, rz: 6.0, count: 350 },
  // Bridge 2: North carriageway & deck roadway
  { cx: -5.7, cy: 0.8, cz: 35.0, rx: 5.0, ry: 0.7, rz: 14.0, count: 400 },
  // Bridge 3: South carriageway & deck roadway
  { cx: 5.7, cy: 0.8, cz: 32.0, rx: 5.0, ry: 0.7, rz: 14.0, count: 380 },
  // Bridge 4: Mid-bridge streetlamp vicinity & central walkway
  { cx: -7.5, cy: 1.2, cz: 46.0, rx: 3.5, ry: 1.0, rz: 6.0, count: 320 },
  // Bridge 5: Main arch crown deck & carriageways
  { cx: 0.0, cy: 0.9, cz: -5.0, rx: 7.0, ry: 0.8, rz: 16.0, count: 350 },
  // Bridge 6: Outer north parapet railing low hover (over balusters)
  { cx: -10.8, cy: 1.3, cz: 15.0, rx: 1.5, ry: 0.6, rz: 18.0, count: 250 },
  // Bridge 7: Outer south parapet railing low hover (over balusters)
  { cx: 10.8, cy: 1.3, cz: 15.0, rx: 1.5, ry: 0.6, rz: 18.0, count: 250 },
  // Bridge 8: Far bridge approach deck
  { cx: -5.0, cy: 0.8, cz: -50.0, rx: 6.0, ry: 0.8, rz: 15.0, count: 300 },

  // --- IN THE WOODS (Valley slopes, forest glades, and tree canopy margins) ---
  // Woods 1: Sheltered woodland clearing & glade (NW)
  { cx: -24.0, cy: -1.5, cz: 36.0, rx: 8.0, ry: 1.8, rz: 11.0, count: 350 },
  // Woods 2: Dense spruce & pine understory (NW slope)
  { cx: -35.0, cy: 0.8, cz: 22.0, rx: 9.5, ry: 2.2, rz: 12.0, count: 380 },
  // Woods 3: Forest margin along road approach & ditch
  { cx: -17.0, cy: 1.2, cz: 68.0, rx: 7.0, ry: 1.5, rz: 10.0, count: 320 },
  // Woods 4: Sheltered south-east birch & oak woodland slope
  { cx: 28.0, cy: 0.5, cz: 35.0, rx: 9.0, ry: 1.8, rz: 12.0, count: 380 },
  // Woods 5: Deep south woodland hollow & stream ravine
  { cx: 40.0, cy: 1.8, cz: 18.0, rx: 10.0, ry: 2.0, rz: 14.0, count: 320 },
  // Woods 6: Forest treeline canopy margin (East approach)
  { cx: 19.0, cy: 1.5, cz: 64.0, rx: 8.0, ry: 1.6, rz: 10.0, count: 300 },
  // Woods 7: Far north forest hillside
  { cx: -30.0, cy: -0.5, cz: -8.0, rx: 9.0, ry: 1.8, rz: 12.0, count: 290 },
];

export const MIDGE_COUNT = SWARM_CLUSTERS.reduce((sum, c) => sum + c.count, 0);

interface MidgeData {
  origin: THREE.Vector3;
  clusterId: number;
  phaseX: number;
  phaseY: number;
  phaseZ: number;
  speed: number;
  driftX: number;
  driftY: number;
  driftZ: number;
  scale: number;
}

export default function BorovskoMidges() {
  const { camera } = useThree();
  const meshRef = useRef<THREE.InstancedMesh>(null);

  // Midge swarm distribution across all natural clusters
  const midges = useMemo<MidgeData[]>(() => {
    const list: MidgeData[] = [];

    let seed = 84927;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    let clusterIndex = 0;
    let inClusterCount = 0;

    for (let i = 0; i < MIDGE_COUNT; i++) {
      const c = SWARM_CLUSTERS[clusterIndex];

      // Irregular distribution within cluster with Gaussian-like falloff
      const r1 = rnd();
      const theta = rnd() * Math.PI * 2;
      const rad = Math.sqrt(r1);

      const x = c.cx + Math.cos(theta) * rad * c.rx + (rnd() - 0.5) * 1.2;
      const y = c.cy + (rnd() - 0.5) * 2.0 * c.ry;
      const z = c.cz + Math.sin(theta) * rad * c.rz + (rnd() - 0.5) * 1.2;

      list.push({
        origin: new THREE.Vector3(x, y, z),
        clusterId: clusterIndex,
        phaseX: rnd() * Math.PI * 2,
        phaseY: rnd() * Math.PI * 2,
        phaseZ: rnd() * Math.PI * 2,
        speed: 1.6 + rnd() * 1.8, // 1.6 to 3.4 rad/s realistic insect tempo
        driftX: 0.12 + rnd() * 0.16,
        driftY: 0.08 + rnd() * 0.14,
        driftZ: 0.12 + rnd() * 0.16,
        scale: 0.015 + rnd() * 0.014, // 15mm to 29mm discernible dipteran wingspan
      });

      inClusterCount++;
      if (inClusterCount >= c.count && clusterIndex < SWARM_CLUSTERS.length - 1) {
        clusterIndex++;
        inClusterCount = 0;
      }
    }

    return list;
  }, []);

  // Billboard quad geometry
  const geometry = useMemo(() => {
    return new THREE.PlaneGeometry(1, 1);
  }, []);

  // Shader material with natural insect contrast and subtle light reactivity
  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uFlashlightPos: { value: new THREE.Vector3() },
        uFlashlightDir: { value: new THREE.Vector3(0, 0, -1) },
        uFlashlightAngle: { value: Math.PI / 6 },
        uFlashlightDistance: { value: 68 },
        uFogColor: { value: new THREE.Color("#263647") },
        uFogDensity: { value: 0.0036 },
      },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying float vFogDist;

        void main() {
          vUv = uv;

          // Spherical billboarding: always face camera
          vec4 worldPos = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vWorldPos = worldPos.xyz;

          vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

          float quadScale = length(vec3(instanceMatrix[0][0], instanceMatrix[1][0], instanceMatrix[2][0]));
          vec3 cornerPos = worldPos.xyz + (camRight * position.x + camUp * position.y) * quadScale;

          vec4 viewPos = viewMatrix * vec4(cornerPos, 1.0);
          vFogDist = length(viewPos.xyz);

          gl_Position = projectionMatrix * viewPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uFlashlightPos;
        uniform vec3 uFlashlightDir;
        uniform float uFlashlightAngle;
        uniform float uFlashlightDistance;
        uniform vec3 uFogColor;
        uniform float uFogDensity;

        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying float vFogDist;

        void main() {
          // Precise dipteran insect silhouette (slender elongated thorax and abdomen)
          vec2 center = vUv - vec2(0.5);
          float ellipseDist = (center.x * 2.5) * (center.x * 2.5) + (center.y * 1.05) * (center.y * 1.05);
          if (ellipseDist > 0.22) discard;

          // Solid insect core with crisp silhouette edge
          float bodyMask = smoothstep(0.20, 0.04, ellipseDist);

          // 1. Flashlight Beam Reactivity
          vec3 toMidge = vWorldPos - uFlashlightPos;
          float distToLight = length(toMidge);
          vec3 dirToMidge = toMidge / max(0.001, distToLight);

          float cosAngle = dot(dirToMidge, normalize(uFlashlightDir));
          float coneCutoff = cos(uFlashlightAngle);
          float coneInner = cos(uFlashlightAngle * 0.60);
          float coneSpot = smoothstep(coneCutoff, coneInner, cosAngle);
          float distAtten = pow(max(0.0, 1.0 - distToLight / uFlashlightDistance), 1.6);
          float flashlightIntensity = coneSpot * distAtten;

          // 2. Victorian Streetlamp Reactivity (position ~ [-8.0, 3.2, 58.0])
          vec3 lampPos = vec3(-8.0, 3.2, 58.0);
          float distToLamp = length(vWorldPos - lampPos);
          float lampIntensity = pow(max(0.0, 1.0 - distToLamp / 16.0), 2.0) * 0.45;

          float totalLight = clamp(flashlightIntensity + lampIntensity, 0.0, 1.0);

          // Natural Appearance:
          // Unlit pre-dawn ambient: dark charcoal/brown insect chitin (discernible speck)
          vec3 ambientColor = vec3(0.048, 0.042, 0.038);
          // Swept by beam: warm chitin specular glint, retaining dark insect silhouette (never a glowing light bulb)
          vec3 litColor = vec3(0.52, 0.44, 0.30);

          vec3 midgeColor = mix(ambientColor, litColor, totalLight * 0.90);

          // Subtle wing-flutter micro-shimmer
          float shimmer = 0.90 + 0.10 * sin(uTime * 34.0 + vWorldPos.x * 12.0 + vWorldPos.z * 16.0);
          midgeColor *= shimmer;

          // High core opacity so tiny insects remain distinct dark specks against sky/water/fog
          float alpha = mix(0.85, 0.96, totalLight) * bodyMask;

          // Atmospheric haze blending (restrained so silhouette contrast is preserved)
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDist * vFogDist);
          midgeColor = mix(midgeColor, uFogColor, clamp(fogFactor * 0.70, 0.0, 0.65));

          gl_FragColor = vec4(midgeColor, alpha);
        }
      `,
    });
  }, []);

  const camDirScratch = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const isUnderwater =
      camera.position.y < -6.20 ||
      playerWaterState.underwater ||
      playerWaterState.swimming;
    meshRef.current.visible = !isUnderwater;
    if (isUnderwater) return;

    const time = clock.getElapsedTime();

    // Uniform updates
    material.uniforms.uTime.value = time;
    material.uniforms.uFlashlightPos.value.copy(camera.position);
    camera.getWorldDirection(camDirScratch);
    material.uniforms.uFlashlightDir.value.copy(camDirScratch);

    // Direct Float32Array updates for high-performance zero-allocation transforms
    const attr = meshRef.current.instanceMatrix;
    const array = attr.array as Float32Array;

    for (let i = 0; i < MIDGE_COUNT; i++) {
      const m = midges[i];
      const t = time * m.speed;

      // 1. Dual-harmonic vertical bobbing with intermittent hovering pauses
      const bobPrimary = Math.sin(t * 3.4 + m.phaseY);
      const bobSecondary = Math.sin(t * 7.1 + m.phaseX * 1.5) * 0.35;
      const offsetY = (bobPrimary + bobSecondary) * m.driftY;

      // 2. Irregular horizontal darting and micro-hovering
      const dartX = Math.sin(t * 2.1 + m.phaseX) * m.driftX + Math.cos(t * 4.9 + m.phaseZ) * (m.driftX * 0.35);
      const dartZ = Math.cos(t * 1.8 + m.phaseZ) * m.driftZ + Math.sin(t * 4.4 + m.phaseY) * (m.driftZ * 0.35);

      // 3. Gentle collective breeze drift along prevailing wind (-0.906, 0.423)
      const windDrift = Math.sin(time * 0.32 + m.clusterId * 1.1) * 0.16;
      const driftX = -0.906 * windDrift;
      const driftZ = 0.423 * windDrift;

      const px = m.origin.x + dartX + driftX;
      const py = m.origin.y + offsetY;
      const pz = m.origin.z + dartZ + driftZ;
      const s = m.scale;

      const idx = i * 16;
      array[idx] = s;
      array[idx + 5] = s;
      array[idx + 10] = s;
      array[idx + 12] = px;
      array[idx + 13] = py;
      array[idx + 14] = pz;
      array[idx + 15] = 1.0;
    }

    attr.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, MIDGE_COUNT]}
      frustumCulled={false}
      renderOrder={4}
    />
  );
}
