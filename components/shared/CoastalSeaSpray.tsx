"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

/**
 * CoastalSeaSpray
 *
 * Bounded, wind-driven salt-spray mist generated along exposed coastal
 * shoreline points. All motion is evaluated in the vertex shader using
 * deterministic lifecycle phase cycling (zero per-frame allocations).
 *
 * Opt-in per environment; does not affect other cases unless mounted.
 */

export interface CoastalSeaSprayProps {
  /** World-space XZ coordinates along exposed shoreline / surf zones. */
  shorePoints: readonly (readonly [number, number])[];
  /** Number of spray wisps (bounded instanced mesh). */
  count?: number;
  /** World-space prevailing wind vector (XZ). */
  wind?: [number, number];
  /** Gust modulation strength. */
  gustStrength?: number;
  /** Base spray opacity. */
  opacity?: number;
  /** Mist tint color. */
  sprayColor?: string;
  meshName?: string;
}

function seededUnit(seed: number) {
  const x = Math.sin(seed * 19.371 + 41.739) * 43758.5453;
  return x - Math.floor(x);
}

class CoastalSeaSprayRuntime {
  readonly mesh: THREE.InstancedMesh;
  readonly material: THREE.ShaderMaterial;
  readonly geometry: THREE.InstancedBufferGeometry;

  constructor(options: {
    shorePoints: readonly (readonly [number, number])[];
    count: number;
    wind: [number, number];
    gustStrength: number;
    opacity: number;
    sprayColor: string;
    meshName: string;
  }) {
    const { shorePoints, count, wind, gustStrength, opacity, sprayColor, meshName } = options;

    this.geometry = new THREE.InstancedBufferGeometry();
    this.geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [
          -0.5, -0.5, 0,
          0.5, -0.5, 0,
          0.5, 0.5, 0,
          -0.5, -0.5, 0,
          0.5, 0.5, 0,
          -0.5, 0.5, 0,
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

    const origins = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const seeds = new Float32Array(count);
    const rates = new Float32Array(count);
    const heights = new Float32Array(count);

    const safePoints = shorePoints.length > 0 ? shorePoints : [[0, 60] as const];

    for (let i = 0; i < count; i++) {
      const r1 = seededUnit(i * 5 + 1);
      const r2 = seededUnit(i * 5 + 2);
      const r3 = seededUnit(i * 5 + 3);
      const r4 = seededUnit(i * 5 + 4);
      const r5 = seededUnit(i * 5 + 5);

      const pt = safePoints[i % safePoints.length];
      const jitterAngle = r1 * Math.PI * 2.0;
      const jitterRadius = r2 * 6.5;

      origins[i * 3 + 0] = pt[0] + Math.cos(jitterAngle) * jitterRadius;
      origins[i * 3 + 1] = 0.06 + r3 * 0.35;
      origins[i * 3 + 2] = pt[1] + Math.sin(jitterAngle) * jitterRadius;

      // Discrete wind-torn water-droplet spray burst rather than broad fog/smoke cards
      scales[i] = 0.28 + r4 * 0.42;
      seeds[i] = r1 * 37.0 + r5 * 11.0;
      rates[i] = 0.32 + r3 * 0.38;
      heights[i] = 0.75 + r5 * 1.45;
    }

    this.geometry.setAttribute("aOrigin", new THREE.InstancedBufferAttribute(origins, 3));
    this.geometry.setAttribute("aScale", new THREE.InstancedBufferAttribute(scales, 1));
    this.geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
    this.geometry.setAttribute("aRate", new THREE.InstancedBufferAttribute(rates, 1));
    this.geometry.setAttribute("aHeight", new THREE.InstancedBufferAttribute(heights, 1));

    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 100000);
    this.geometry.boundingBox = new THREE.Box3(
      new THREE.Vector3(-100000, -100000, -100000),
      new THREE.Vector3(100000, 100000, 100000),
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
        uWind: { value: new THREE.Vector2(wind[0], wind[1]) },
        uGustStrength: { value: gustStrength },
        uOpacity: { value: opacity },
        uSprayColor: { value: new THREE.Color(sprayColor) },
        uFogColor: { value: new THREE.Color("#0b1118") },
        uFogDensity: { value: 0.0048 },
        uFlashlightStrength: { value: 0 },
        uFlashlightColor: { value: new THREE.Color("#ffe8cd") },
        uFlashlightPos: { value: new THREE.Vector3() },
        uFlashlightDir: { value: new THREE.Vector3(0, 0, -1) },
        uFlashlightAngleCos: { value: Math.cos(THREE.MathUtils.degToRad(17)) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aOrigin;
        attribute float aScale;
        attribute float aSeed;
        attribute float aRate;
        attribute float aHeight;

        uniform float uTime;
        uniform vec3 uCameraPosition;
        uniform vec2 uWind;
        uniform float uGustStrength;

        varying vec2 vUv;
        varying float vSeed;
        varying float vLife;
        varying float vDist;
        varying vec3 vWorldPos;

        void main() {
          vUv = uv;
          vSeed = aSeed;

          float life = fract(uTime * aRate + aSeed);
          vLife = life;

          float gust = 1.0 + 0.35 * uGustStrength * sin(uTime * 0.42 + aSeed * 1.7);
          vec2 driftXZ = uWind * (life * 3.4 * gust);
          float arcY = sin(life * 3.14159265) * aHeight;

          vec3 center = aOrigin + vec3(driftXZ.x, arcY, driftXZ.y);
          vec3 toCam = uCameraPosition - center;
          vDist = length(toCam);

          toCam.y = 0.0;
          vec3 right = length(toCam) > 0.001
            ? normalize(cross(vec3(0.0, 1.0, 0.0), toCam))
            : vec3(1.0, 0.0, 0.0);
          vec3 up = vec3(0.0, 1.0, 0.0);

          float size = aScale * (0.55 + 1.45 * life);
          vec3 worldVertex = center + right * (position.x * size) + up * (position.y * size * 0.62);
          vWorldPos = worldVertex;

          gl_Position = projectionMatrix * viewMatrix * vec4(worldVertex, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying float vSeed;
        varying float vLife;
        varying float vDist;
        varying vec3 vWorldPos;

        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uSprayColor;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform vec3 uFlashlightPos;
        uniform vec3 uFlashlightDir;
        uniform float uFlashlightAngleCos;
        uniform float uFlashlightStrength;
        uniform vec3 uFlashlightColor;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          float nearFade = smoothstep(0.4, 2.2, vDist);
          float farFade = 1.0 - smoothstep(65.0, 125.0, vDist);
          float lifeFade = sin(vLife * 3.14159265);
          float vis = nearFade * farFade * lifeFade;
          if (vis <= 0.004) discard;

          // Discrete fine water droplets inside the spray arc (zero smoky haze)
          vec2 centered = vUv - 0.5;
          vec2 cell = floor(centered * 7.0 + vec2(vSeed, vSeed * 2.3));
          vec2 local = fract(centered * 7.0 + vec2(vSeed, vSeed * 2.3)) - 0.5;
          float cellRand = hash21(cell + floor(uTime * 1.5) * 0.0);
          float drop = 1.0 - smoothstep(0.08, 0.24, length(local - (vec2(hash21(cell), hash21(cell + 11.3)) - 0.5) * 0.35));
          float radial = 1.0 - smoothstep(0.12, 0.48, length(centered));
          float fineMist = drop * step(0.48, cellRand) * radial;

          float alpha = fineMist * vis * uOpacity;
          if (alpha <= 0.002) discard;

          vec3 toSpray = vWorldPos - uFlashlightPos;
          float lightDist = length(toSpray);
          vec3 dirToSpray = lightDist > 0.001 ? toSpray / lightDist : vec3(0.0);
          float cone = dot(dirToSpray, uFlashlightDir);
          float inFlash = smoothstep(uFlashlightAngleCos - 0.12, uFlashlightAngleCos + 0.12, cone);
          float decay = 1.0 / (1.0 + lightDist * 0.08 + lightDist * lightDist * 0.003);
          float scatter = inFlash * decay * uFlashlightStrength;

          vec3 col = uSprayColor + uFlashlightColor * scatter * 0.18;
          if (uFogDensity > 0.00001) {
            float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vDist * vDist);
            col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
          }

          gl_FragColor = vec4(col, alpha * (0.75 + scatter * 1.5));
        }
      `,
    });

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, count);
    this.mesh.name = meshName;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);

    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      this.mesh.setMatrixAt(i, identity);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  update(time: number, scene: THREE.Scene, camera: THREE.Camera) {
    this.material.uniforms.uTime.value = time;
    camera.getWorldPosition(this.material.uniforms.uCameraPosition.value);
    const fog = scene.fog as THREE.FogExp2 | null;
    if (fog && "density" in fog) {
      this.material.uniforms.uFogColor.value.copy(fog.color);
      this.material.uniforms.uFogDensity.value = fog.density;
    } else {
      this.material.uniforms.uFogDensity.value = 0.0;
    }
    const light = scene.userData.investigatorFlashlight as THREE.SpotLight | undefined;
    this.material.uniforms.uFlashlightStrength.value = light?.visible
      ? Math.min(1.5, light.intensity / 650)
      : 0;
    if (light) {
      light.getWorldPosition(this.material.uniforms.uFlashlightPos.value);
      light.target.getWorldPosition(this.material.uniforms.uFlashlightDir.value);
      this.material.uniforms.uFlashlightDir.value
        .sub(this.material.uniforms.uFlashlightPos.value)
        .normalize();
      this.material.uniforms.uFlashlightAngleCos.value = Math.cos(light.angle);
      this.material.uniforms.uFlashlightColor.value.copy(light.color);
    }
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}

export default function CoastalSeaSpray({
  shorePoints,
  count = 900,
  wind = [-3.6, -1.6],
  gustStrength = 1.8,
  opacity = 0.14,
  sprayColor = "#2a3844",
  meshName = "coastal-sea-spray",
}: CoastalSeaSprayProps) {
  const runtime = useMemo(
    () =>
      new CoastalSeaSprayRuntime({
        shorePoints,
        count,
        wind,
        gustStrength,
        opacity,
        sprayColor,
        meshName,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shorePoints, count, meshName],
  );
  const { camera, scene } = useThree();

  useEffect(() => {
    runtime.material.uniforms.uWind.value.set(wind[0], wind[1]);
    runtime.material.uniforms.uGustStrength.value = gustStrength;
    runtime.material.uniforms.uOpacity.value = opacity;
    runtime.material.uniforms.uSprayColor.value.set(sprayColor);
  }, [runtime, wind, gustStrength, opacity, sprayColor]);

  useEffect(() => {
    return () => runtime.dispose();
  }, [runtime]);

  useFrame(({ clock }) => {
    runtime.update(clock.elapsedTime, scene, camera);
  });

  return <primitive object={runtime.mesh} dispose={null} />;
}
