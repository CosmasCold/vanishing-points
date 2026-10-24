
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
 * - 350 instances are transformed entirely in the vertex shader after setup.
 * - No per-frame InstancedMesh matrix writes.
 * - Camera-relative wrapping keeps the volume continuous without spawning more
 *   particles as the investigator walks.
 * - Depth testing remains enabled so mist naturally disappears behind terrain
 *   and architecture instead of reading as floating cards.
 */

const FOG_COUNT = 350;
const FOG_RADIUS = 45.0;
const FOG_DIAMETER = FOG_RADIUS * 2.0;
const FOG_SPEED = 0.4;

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

      scales[i] = 4.0 + r4 * 5.0;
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

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uFogColor: { value: new THREE.Color("#8294A0") },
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

        uniform float uTime;

        varying vec2 vUv;
        varying float vSeed;
        varying vec3 vWorldPos;
        varying float vDistance;
        varying float vWrapFade;

        void main() {
          vUv = uv;
          vSeed = aSeed;

          float t = uTime * 0.400;
          vec3 local = aOffset;
          local.x += aDrift.x * t;
          local.z += aDrift.z * t;
          local.y += sin(uTime * aWobble + aPhase) * 0.18;

          // Camera-relative infinite wrapping. Each cloud returns through the
          // far side of the volume instead of being respawned on the CPU.
          local.x = mod(local.x + 45.000, 90.000) - 45.000;
          local.z = mod(local.z + 45.000, 90.000) - 45.000;

          // Fade particles at BOTH sides of the wrap seam. Without this,
          // billboards teleport from +45 to -45 and create a visible fog reset.
          // The overlap band makes the recycle happen while fully transparent.
          float edgeX = smoothstep(0.0, 11.0, 45.0 - abs(local.x));
          float edgeZ = smoothstep(0.0, 11.0, 45.0 - abs(local.z));
          vWrapFade = edgeX * edgeZ;

          vec3 worldCenter = cameraPosition + local;
          vDistance = length(local);

          // Expand the billboard along camera-right/up axes in world space.
          // Pass the actual vertex position so flashlight scattering varies
          // smoothly across the quad instead of using one center for every fragment.
          vec3 cameraRight = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]));
          vec3 cameraUp = normalize(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]));
          vec3 worldVertex = worldCenter
            + cameraRight * (position.x * aScale)
            + cameraUp * (position.y * aScale);
          vWorldPos = worldVertex;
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

        uniform float uTime;
        uniform vec3 uFogColor;
        uniform vec3 uFlashlightPos;
        uniform vec3 uFlashlightDir;
        uniform float uFlashlightAngleCos;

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
          float distanceFade = 1.0 - smoothstep(30.0, 45.0, vDistance);
          float continuousFade = distanceFade * vWrapFade;
          if (continuousFade <= 0.002) discard;

          vec2 centered = vUv - vec2(0.5);

          // Same ColdBreath FBM domain warp, scaled up and slowed down for
          // environmental vapor.
          vec2 warp = vec2(
            fbm(centered * 2.0 + vec2(uTime * 0.05, vSeed)),
            fbm(centered * 2.0 + vec2(vSeed * 7.0, uTime * 0.04))
          );
          vec2 distortedUv = centered + (warp - 0.5) * 0.45;

          // Squared distance avoids a fragment-level sqrt for the feather edge.
          float dist2 = dot(distortedUv, distortedUv);
          float feather = 1.0 - smoothstep(0.0225, 0.25, dist2);

          vec2 plumeUv = distortedUv * 2.5 + vec2(
            uTime * 0.03,
            -uTime * 0.02 + vSeed * 0.13
          );
          float plumeStructure = fbm(plumeUv);
          float vaporDensity = smoothstep(0.18, 0.76, plumeStructure);

          float finalAlpha = feather * vaporDensity * 0.055 * continuousFade;
          if (finalAlpha <= 0.0005) discard;

          vec3 toMist = vWorldPos - uFlashlightPos;
          float lightDistance = length(toMist);
          vec3 dirToMist = lightDistance > 0.001
            ? toMist / lightDistance
            : vec3(0.0);

          float cone = dot(dirToMist, uFlashlightDir);
          float inFlashlight = smoothstep(
            uFlashlightAngleCos - 0.10,
            uFlashlightAngleCos + 0.10,
            cone
          );
          float lightDecay = 1.0 / (
            1.0 + lightDistance * 0.10 + lightDistance * lightDistance * 0.004
          );
          float scattering = inFlashlight * lightDecay;

          vec3 warmFlashlight = vec3(0.90, 0.84, 0.72);
          vec3 color = mix(uFogColor, warmFlashlight, scattering * 0.42);

          gl_FragColor = vec4(
            color,
            finalAlpha * (0.78 + scattering * 0.20)
          );
        }
      `,
    });

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, FOG_COUNT);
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

  update(time: number, camera: THREE.Camera) {
    this.material.uniforms.uTime.value = time;
    camera.getWorldPosition(this.material.uniforms.uFlashlightPos.value);
    camera.getWorldDirection(this.material.uniforms.uFlashlightDir.value);
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}

export default function ThinVolumetricFog() {
  const runtime = useMemo(() => new ThinVolumetricFogRuntime(), []);
  const { camera } = useThree();

  useEffect(() => {
    return () => runtime.dispose();
  }, [runtime]);

  useFrame(({ clock }) => {
    runtime.update(clock.elapsedTime, camera);
  });

  return <primitive object={runtime.mesh} dispose={null} />;
}