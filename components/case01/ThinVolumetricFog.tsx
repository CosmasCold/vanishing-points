"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

/**
 * ThinVolumetricFog
 *
 * Low-cost environmental ground mist built from the same procedural language
 * as ColdBreath: the exact hash/noise/FBM functions are retained, then slowed
 * down and enlarged for the St. Elmo coastal headland.
 *
 * Performance notes:
 * - 1500 instances are transformed entirely in the vertex shader after setup.
 * - No per-frame InstancedMesh matrix writes.
 * - Camera-relative wrapping keeps the volume continuous without spawning more
 *   particles as the investigator walks.
 * - Depth testing remains enabled so mist naturally disappears behind terrain
 *   and architecture instead of reading as floating cards.
 */

const FOG_COUNT = 1500;
const FOG_RADIUS = 140.0;
// Fixed banks occupy trail hollows and the sheltered edge of the clearing.
// Reuse 360 of the existing instances rather than adding meshes or passes.
const LOCAL_FOG_BANKS = [
  [-9, -34, 10], [12, -58, 13], [-14, -86, 15],
  [6, -116, 12], [-20, -8, 11], [22, 9, 14],
] as const;
const LOCAL_FOG_COUNT = 360;

interface FogParticle {
  offset: [number, number, number];
  scale: number;
  seed: number;
  drift: [number, number, number];
  wobble: number;
  phase: number;
}

function seededUnit(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

class ThinVolumetricFogRuntime {
  readonly mesh: THREE.InstancedMesh;
  readonly material: THREE.ShaderMaterial;
  readonly geometry: THREE.InstancedBufferGeometry;

  constructor() {
    this.geometry = new THREE.InstancedBufferGeometry();

    this.geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [
          -0.5, -0.5, 0,
           0.5, -0.5, 0,
           0.5,  0.5, 0,
          -0.5, -0.5, 0,
           0.5,  0.5, 0,
          -0.5,  0.5, 0,
        ],
        3,
      ),
    );

    this.geometry.setAttribute(
      "uv",
      new THREE.Float32BufferAttribute(
        [
          0, 0,
          1, 0,
          1, 1,
          0, 0,
          1, 1,
          0, 1,
        ],
        2,
      ),
    );

    const offsets = new Float32Array(FOG_COUNT * 3);
    const scales = new Float32Array(FOG_COUNT);
    const seeds = new Float32Array(FOG_COUNT);
    const drifts = new Float32Array(FOG_COUNT * 3);
    const wobbles = new Float32Array(FOG_COUNT);
    const phases = new Float32Array(FOG_COUNT);
    const localized = new Float32Array(FOG_COUNT);

    for (let i = 0; i < FOG_COUNT; i++) {
      const r1 = seededUnit(i * 4 + 1);
      const r2 = seededUnit(i * 4 + 2);
      const r3 = seededUnit(i * 4 + 3);
      const r4 = seededUnit(i * 4 + 4);

      const angle = r1 * Math.PI * 2.0;
      const radius = Math.sqrt(r2) * FOG_RADIUS;

      offsets[i * 3 + 0] = Math.cos(angle) * radius;
      offsets[i * 3 + 1] = 0.18 + r3 * 2.55;
      offsets[i * 3 + 2] = Math.sin(angle) * radius;
      if (i < LOCAL_FOG_COUNT) {
        const [x, z, bankRadius] = LOCAL_FOG_BANKS[i % LOCAL_FOG_BANKS.length];
        // Smooth radial concentration keeps each bank's perimeter irregular.
        const bankDistance = r2 * bankRadius;
        offsets[i * 3] = x + Math.cos(angle) * bankDistance;
        offsets[i * 3 + 2] = z + Math.sin(angle) * bankDistance * 0.65;
        localized[i] = 1;
      }

      scales[i] = (i < LOCAL_FOG_COUNT ? 6.0 : 4.0) + r4 * 5.0;
      seeds[i] = r1 * 100.0 + r3 * 17.0;
      drifts[i * 3 + 0] = -(0.65 + r2 * 0.45);
      drifts[i * 3 + 1] = 0.0;
      drifts[i * 3 + 2] = -(0.28 + r4 * 0.24);
      wobbles[i] = 0.18 + r3 * 0.42;
      phases[i] = r4 * Math.PI * 2.0;
    }

    this.geometry.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 3));
    this.geometry.setAttribute("aScale", new THREE.InstancedBufferAttribute(scales, 1));
    this.geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
    this.geometry.setAttribute("aDrift", new THREE.InstancedBufferAttribute(drifts, 3));
    this.geometry.setAttribute("aWobble", new THREE.InstancedBufferAttribute(wobbles, 1));
    this.geometry.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phases, 1));
    this.geometry.setAttribute("aLocalized", new THREE.InstancedBufferAttribute(localized, 1));

    // Force an infinite bounds so the transparent sorter never culls it
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 100000);
    this.geometry.boundingBox = new THREE.Box3(
      new THREE.Vector3(-100000, -100000, -100000),
      new THREE.Vector3(100000, 100000, 100000)
    );

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uCameraPosition: { value: new THREE.Vector3() },
        uFogColor: { value: new THREE.Color("#141818") },
        uFlashlightStrength: { value: 0 },
        uFlashlightColor: { value: new THREE.Color("#ffe8cd") },
        uFlashlightPos: { value: new THREE.Vector3() },
        uFlashlightDir: { value: new THREE.Vector3(0, 0, -1) },
        uFlashlightAngleCos: { value: Math.cos(THREE.MathUtils.degToRad(17)) },
      },
      vertexShader: `
        attribute vec3 aOffset;
        attribute float aScale;
        attribute float aSeed;
        attribute vec3 aDrift;
        attribute float aWobble;
        attribute float aPhase;
        attribute float aLocalized;

        uniform float uTime;
        uniform vec3 uCameraPosition;

        varying vec2 vUv;
        varying float vSeed;
        varying vec3 vWorldPos;
        varying float vDistance;
        varying float vWrapFade;
        varying float vLocalized;
        varying float vGroundClearance;

        float getStElmoTerrainHeight(float x, float z) {
          float leftHill = 7.5 * exp(-(((x + 82.0) * (x + 82.0)) / 1568.0 + ((z + 52.0) * (z + 52.0)) / 2312.0));
          float rightHill = 7.0 * exp(-(((x - 84.0) * (x - 84.0)) / 1682.0 + ((z + 50.0) * (z + 50.0)) / 2178.0));
          float leftRearHill = 5.2 * exp(-(((x + 126.0) * (x + 126.0)) / 1800.0 + ((z + 94.0) * (z + 94.0)) / 2592.0));
          float rightRearHill = 5.0 * exp(-(((x - 128.0) * (x - 128.0)) / 1922.0 + ((z + 92.0) * (z + 92.0)) / 2450.0));
          float leftRidge = 2.2 * exp(-(((x + 55.0) * (x + 55.0)) / 648.0 + ((z + 102.0) * (z + 102.0)) / 1458.0));
          float rightRidge = 2.4 * exp(-(((x - 58.0) * (x - 58.0)) / 722.0 + ((z + 106.0) * (z + 106.0)) / 1568.0));
          float rolling = 0.42 * sin(x * 0.075 + z * 0.031) + 0.30 * cos(x * 0.041 - z * 0.068) + 0.16 * sin(x * 0.17 - z * 0.11);
          float clearingMask = 1.0 - 0.82 * exp(-((x * x) / 1250.0 + ((z + 1.0) * (z + 1.0)) / 2312.0));
          float arrivalMask = 1.0 - 0.60 * exp(-((x * x) / 242.0 + ((z + 43.0) * (z + 43.0)) / 578.0));
          float centralCliffFade = clamp((16.0 - z) / 8.0, 0.0, 1.0);
          centralCliffFade = centralCliffFade * centralCliffFade * (3.0 - 2.0 * centralCliffFade);
          float shaped = (leftHill + rightHill + leftRearHill + rightRearHill + leftRidge + rightRidge) * clearingMask * arrivalMask + rolling;
          return shaped * centralCliffFade;
        }

        void main() {
          vUv = uv;
          vSeed = aSeed;
          vLocalized = aLocalized;

          float t = uTime * 0.400;
          vec3 local = aOffset;
          local.x += aDrift.x * t;
          local.z += aDrift.z * t;

          // Camera-relative infinite wrapping in horizontal XZ plane
          local.x = mod(local.x - uCameraPosition.x + 45.000, 90.000) - 45.000;
          local.z = mod(local.z - uCameraPosition.z + 45.000, 90.000) - 45.000;

          float edgeX = smoothstep(0.0, 11.0, 45.0 - abs(local.x));
          float edgeZ = smoothstep(0.0, 11.0, 45.0 - abs(local.z));
          vWrapFade = edgeX * edgeZ;

          vec3 worldCenter;
          worldCenter.x = uCameraPosition.x + local.x;
          worldCenter.z = uCameraPosition.z + local.z;
          if (aLocalized > 0.5) {
            // Banks stay in their world-space hollows. A bounded slow sway
            // prevents them drifting away or wrapping behind the investigator.
            worldCenter.x = aOffset.x + sin(uTime * 0.055 + aPhase) * 1.4;
            worldCenter.z = aOffset.z + sin(uTime * 0.04 + aPhase) * 0.6;
            vWrapFade = 1.0;
          }
          float groundY = mix(getStElmoTerrainHeight(worldCenter.x, worldCenter.z), -6.48, smoothstep(16.0, 27.0, worldCenter.z));
          
          // Floating offset + gentle vertical breathing so bottom cards sit organically just above the terrain
          worldCenter.y = groundY + 0.35 + abs(aOffset.y) * 0.18
            + aLocalized * 0.32 + sin(uTime * 0.5 + aPhase) * 0.12;

          vec3 toCam = uCameraPosition - worldCenter;
          vDistance = length(toCam);

          // Upright cylindrical billboarding: billboard stays vertical in world space
          // so camera pitch changes never tilt or distort the ground mist layer.
          toCam.y = 0.0;
          vec3 billboardRight = length(toCam) > 0.001
            ? normalize(cross(vec3(0.0, 1.0, 0.0), toCam))
            : vec3(1.0, 0.0, 0.0);
          vec3 billboardUp = vec3(0.0, 1.0, 0.0);

          vec3 worldVertex = worldCenter
            + billboardRight * (position.x * aScale)
            + billboardUp * (position.y * aScale * 0.28);
          vWorldPos = worldVertex;
          vGroundClearance = worldVertex.y - groundY;
          vec4 mvPosition = viewMatrix * vec4(worldVertex, 1.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying float vSeed;
        varying vec3 vWorldPos;
        varying float vDistance;
        varying float vWrapFade;
        varying float vLocalized;
        varying float vGroundClearance;

        uniform float uTime;
        uniform vec3 uFogColor;
        uniform vec3 uFlashlightPos;
        uniform vec3 uFlashlightDir;
        uniform float uFlashlightAngleCos;
        uniform float uFlashlightStrength;
        uniform vec3 uFlashlightColor;

        // These are intentionally the same procedural functions used by
        // ColdBreath.tsx in the current St. Elmo snapshot.
        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          v += 0.52 * noise(p); p = p * 2.03 + vec2(1.7, 9.2);
          v += 0.28 * noise(p); p = p * 2.01 + vec2(8.3, 2.8);
          v += 0.20 * noise(p);
          return v;
        }

        void main() {
          float distanceFade = 1.0 - smoothstep(30.0, 48.0, vDistance);
          float nearFade = smoothstep(0.3, 3.0, vDistance);
          float continuousFade = distanceFade * vWrapFade * nearFade;
          if (continuousFade <= 0.002) discard;

          vec2 centered = vUv - vec2(0.5);

          vec2 warp = vec2(
            fbm(centered * 1.8 + vec2(uTime * 0.04, vSeed)),
            fbm(centered * 1.8 + vec2(vSeed * 7.0, uTime * 0.03))
          );
          vec2 distortedUv = centered + (warp - 0.5) * 0.35;

          // Softer, wider radial feathering to eliminate harsh card edges
          float dist = length(distortedUv);
          float feather = 1.0 - smoothstep(0.12, 0.55, dist);

          vec2 plumeUv = distortedUv * 2.0 + vec2(
            uTime * 0.025,
            -uTime * 0.015 + vSeed * 0.13
          );
          float plumeStructure = fbm(plumeUv);
          float vaporDensity = smoothstep(0.15, 0.85, plumeStructure);

          // Warped density must never pull opacity back onto the quad border.
          vec2 edge = smoothstep(vec2(0.0), vec2(0.20), vUv)
            * (1.0 - smoothstep(vec2(0.80), vec2(1.0), vUv));
          float groundFade = smoothstep(0.02, 0.55, vGroundClearance);
          float density = mix(0.020, 0.034, vLocalized);
          float finalAlpha = feather * vaporDensity * density * continuousFade * edge.x * edge.y * groundFade;
          if (finalAlpha <= 0.0002) discard;

          vec3 toMist = vWorldPos - uFlashlightPos;
          float lightDistance = length(toMist);
          vec3 dirToMist = lightDistance > 0.001
            ? toMist / lightDistance
            : vec3(0.0);

          float cone = dot(dirToMist, uFlashlightDir);
          float inFlashlight = smoothstep(
            uFlashlightAngleCos - 0.12,
            uFlashlightAngleCos + 0.12,
            cone
          );
          float lightDecay = 1.0 / (
            1.0 + lightDistance * 0.08 + lightDistance * lightDistance * 0.003
          );
          float scattering = inFlashlight * lightDecay * uFlashlightStrength;

          // Dark neutral coastal mist with a restrained flashlight response.
          vec3 color = uFogColor + uFlashlightColor * scattering * 0.06;

          gl_FragColor = vec4(
            color,
            finalAlpha * (0.60 + scattering * 1.8)
          );
        }
      `,
    });

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, FOG_COUNT);
    this.mesh.name = "st-elmo-ground-fog";
    this.mesh.frustumCulled = false;
    // Default transparent render order: opaque terrain and architecture write depth first.
    this.mesh.renderOrder = 0;
    this.mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);

    const identity = new THREE.Matrix4();
    for (let i = 0; i < FOG_COUNT; i++) {
      this.mesh.setMatrixAt(i, identity);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  update(time: number, camera: THREE.Camera, light?: THREE.SpotLight) {
    this.material.uniforms.uTime.value = time;
    camera.getWorldPosition(this.material.uniforms.uCameraPosition.value);
    this.material.uniforms.uFlashlightStrength.value = light?.visible ? Math.min(1.5, light.intensity / 650) : 0;
    if (light) {
      light.getWorldPosition(this.material.uniforms.uFlashlightPos.value);
      light.target.getWorldPosition(this.material.uniforms.uFlashlightDir.value);
      this.material.uniforms.uFlashlightDir.value.sub(this.material.uniforms.uFlashlightPos.value).normalize();
      this.material.uniforms.uFlashlightAngleCos.value = Math.cos(light.angle);
      this.material.uniforms.uFlashlightColor.value.copy(light.color);
    }
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}

export default function ThinVolumetricFog() {
  const runtime = useMemo(() => new ThinVolumetricFogRuntime(), []);
  const { camera, scene } = useThree();

  useEffect(() => {
    return () => runtime.dispose();
  }, [runtime]);

  useFrame(({ clock }) => {
    runtime.update(clock.elapsedTime, camera, scene.userData.investigatorFlashlight);
  });

  return <primitive object={runtime.mesh} dispose={null} />;
}



