"use client";

import { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

export interface CoastalShoreEffectsProps {
  sprayHeight?: number;
  windPush?: number;
  sprayIntensity?: number;
  sprayCount?: number;
}

// A continuous, irregular shoreline band rather than eight isolated splash emitters.
// The small deterministic offsets preserve the layout between renders.
const SHORELINE_SPLASH_POINTS = Array.from({ length: 52 }, (_, i) => {
  // Deterministic hash-style scatter: no periodic sine spacing or repeating wave peaks.
  const h = (n: number) => {
    const v = Math.sin((i + 1) * 127.1 + n * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  return {
    x: -118 + h(1) * 224,
    y: -6.52 + h(2) * 0.18,
    z: 24 + h(3) * 16,
    period: 3.4 + h(4) * 4.8,
    delay: h(5) * 22.0,
  };
});

const DEFAULT_NUM_PLUMES = 300;

export function CoastalShoreEffects({
  sprayHeight = 2.7,
  windPush = 0.48,
  sprayIntensity = 0.58,
  sprayCount = DEFAULT_NUM_PLUMES,
}: CoastalShoreEffectsProps) {
  const { camera } = useThree();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);

  const { geometry, matrices } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 1, 1, 1);
    geo.translate(0, 0.5, 0); // Ground pivot at base

    const customData = new Float32Array(sprayCount * 4);
    const burstDurations = new Float32Array(sprayCount);
    const initialVelocities = new Float32Array(sprayCount * 3);
    const matrixList: THREE.Matrix4[] = [];

    let seed = 9182;
    const prng = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const numPoints = SHORELINE_SPLASH_POINTS.length;
    const dummy = new THREE.Object3D();

    for (let i = 0; i < sprayCount; i++) {
      const pt = SHORELINE_SPLASH_POINTS[i % numPoints];

      const x = pt.x + (prng() - 0.5) * 5.2;
      const y = pt.y + prng() * 0.38;
      const z = pt.z + (prng() - 0.5) * 4.2;

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, (prng() - 0.5) * 0.6, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      matrixList.push(dummy.matrix.clone());

      customData[i * 4 + 0] = 3.2 + prng() * 3.8;
      customData[i * 4 + 1] = prng() * 100.0;
      customData[i * 4 + 2] = prng() * 100.0;
      customData[i * 4 + 3] = 0.45 + prng() * 0.85;
      burstDurations[i] = 1.5 + prng() * 2.0;

      initialVelocities[i * 3 + 0] = (prng() - 0.5) * 0.9;
      initialVelocities[i * 3 + 1] = 0.18 + prng() * 0.95;
      initialVelocities[i * 3 + 2] = -0.15 - prng() * 0.65;
    }

    geo.setAttribute("aCustomData", new THREE.InstancedBufferAttribute(customData, 4));
    geo.setAttribute("aBurstDuration", new THREE.InstancedBufferAttribute(burstDurations, 1));
    geo.setAttribute("aVelocity", new THREE.InstancedBufferAttribute(initialVelocities, 3));

    return { geometry: geo, matrices: matrixList };
  }, [sprayCount]);

  // Initialize all instance matrices so the mesh isn't scaled to zero
  useEffect(() => {
    if (!meshRef.current) return;
    matrices.forEach((mat, i) => {
      meshRef.current!.setMatrixAt(i, mat);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, [matrices]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMaxHeight: { value: sprayHeight },
      uWindPush: { value: windPush },
      uIntensity: { value: sprayIntensity },
      uFlashlightPos: { value: new THREE.Vector3() },
      uFlashlightDir: { value: new THREE.Vector3(0, 0, -1) },
      uFlashlightAngleCos: { value: Math.cos(THREE.MathUtils.degToRad(34)) },
      uFlashlightColor: { value: new THREE.Color(0xffdda0) },
      uMoonDir: { value: new THREE.Vector3(0.35, 0.72, -0.6).normalize() },
      uMoonColor: { value: new THREE.Color("#95b0c7") },
    }),
    [sprayHeight, windPush, sprayIntensity]
  );

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      vertexShader: `
        attribute vec4 aCustomData;
        attribute float aBurstDuration;
        attribute vec3 aVelocity;

        uniform float uTime;
        uniform float uMaxHeight;
        uniform float uWindPush;

        varying vec3 vWorldPos;
        varying vec2 vUv;
        varying float vAlpha;
        varying float vProgress;
        varying float vSeed;

        void main() {
          vUv = uv;

          float period = aCustomData.x;
          float delay = aCustomData.y;
          vSeed = aCustomData.z;
          float widthRatio = aCustomData.w;

          float cycleTime = mod(uTime + delay, period);
          float activeDuration = aBurstDuration;

          if (cycleTime > activeDuration) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
          }

          float t = cycleTime / activeDuration;
          vProgress = t;

          float rise = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.58, 1.0, t));
          float eruptionHeight = rise * uMaxHeight * (0.24 + widthRatio * 0.24);
          // Narrow, low, broken wisps: no broad vertical curtain silhouettes.
          float curtainWidth = mix(0.10, 0.58, widthRatio) * (0.88 + 0.12 * fract(sin(vSeed * 17.13 + floor(t * 5.0) * 7.7) * 43758.5453));

          vec2 gale = normalize(vec2(-0.7, -0.72));
          float inlandDrift = pow(t, 1.1) * 1.25 * uWindPush;

          vec3 origin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          // Keep spray near the playable camera's current shoreline view instead of
          // relying on a potentially stale hard-coded world-space shoreline.
          float cameraSide = sign(cameraPosition.x);
          origin.x += clamp(cameraPosition.x * 0.22, -22.0, 22.0);
          origin.z += clamp((cameraPosition.z - 6.0) * 0.16, -16.0, 16.0);
          origin.x += aVelocity.x * t * 0.8 + gale.x * inlandDrift;
          origin.z += aVelocity.z * t * 0.8 + gale.y * inlandDrift;

          // Safe cylindrical billboarding (facing camera around Y axis)
          vec2 toCamXZ = cameraPosition.xz - origin.xz;
          float len = length(toCamXZ);
          vec2 fwdXZ = len > 0.001 ? toCamXZ / len : vec2(0.0, 1.0);
          vec3 rgt = vec3(-fwdXZ.y, 0.0, fwdXZ.x);

          vec3 localPos = (position.x * curtainWidth) * rgt + vec3(0.0, position.y * eruptionHeight, 0.0);
          vec3 worldPos = origin + localPos;

          vWorldPos = worldPos;
          vAlpha = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.48, 1.0, t));

          gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;

        uniform float uIntensity;
        uniform vec3 uFlashlightPos;
        uniform vec3 uFlashlightDir;
        uniform float uFlashlightAngleCos;
        uniform vec3 uFlashlightColor;
        uniform vec3 uMoonDir;
        uniform vec3 uMoonColor;

        varying vec3 vWorldPos;
        varying vec2 vUv;
        varying float vAlpha;
        varying float vProgress;
        varying float vSeed;

        float hash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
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
          vec2 flowUv = vec2(vUv.x * 4.6 + vSeed * 0.13, vUv.y * 1.7 - vProgress * 0.55 + vSeed);
          
          vec2 warp = vec2(
            fbm(flowUv + vec2(0.0, vSeed)),
            fbm(flowUv + vec2(vSeed, 1.4))
          );
          
          float fluidShape = fbm(flowUv + (warp - 0.5) * 0.58);

          float erosion = mix(0.43, 0.65, vProgress) + vUv.y * 0.08;
          float curtainMask = smoothstep(erosion, erosion + 0.25, fluidShape);
          float fineBreakup = fbm(flowUv * 3.2 + vec2(vSeed * 2.7, -vProgress * 1.1));
          curtainMask *= smoothstep(0.27, 0.66, fineBreakup);
          // Dissolve the plane silhouette with a rounded, non-linear envelope.
          // This keeps neighboring billboards from exposing straight shared edges.
          vec2 centeredUv = (vUv - 0.5) * vec2(1.0, 0.82);
          float roundedEnvelope = 1.0 - smoothstep(0.22, 0.50, length(centeredUv));
          float edgeNoise = fbm(vUv * vec2(5.0, 3.0) + vec2(vSeed, vProgress * 0.45));
          roundedEnvelope *= smoothstep(0.18, 0.55, edgeNoise);
          curtainMask *= roundedEnvelope;

          // Fade the edges of each plume so it reads as airborne spray, not a rectangle.
          float edgeSoftness = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
          float verticalFade = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.72, 1.0, vUv.y));

          float structureAlpha = curtainMask * edgeSoftness * verticalFade;
          if (structureAlpha <= 0.005) discard;

          vec3 toSpray = vWorldPos - uFlashlightPos;
          float distToLight = length(toSpray);
          vec3 dirToSpray = toSpray / max(distToLight, 0.001);

          float cosFlash = dot(dirToSpray, uFlashlightDir);
          float inFlashlight = smoothstep(uFlashlightAngleCos - 0.06, uFlashlightAngleCos + 0.06, cosFlash);
          float lightDecay = 1.0 / (1.0 + distToLight * 0.045 + distToLight * distToLight * 0.0025);
          float torchScattering = inFlashlight * lightDecay * 2.1;

          vec3 V = normalize(vWorldPos - cameraPosition);
          float moonRim = pow(max(dot(V, uMoonDir), 0.0), 3.0) * 0.8;

          vec3 denseWater = vec3(0.38, 0.47, 0.53);
          vec3 finalColor = denseWater + uMoonColor * (0.12 + moonRim * 0.45) + uFlashlightColor * torchScattering * 0.72;

          float finalAlpha = structureAlpha * vAlpha * uIntensity * (0.62 + torchScattering * 0.72);

          gl_FragColor = vec4(finalColor, clamp(finalAlpha, 0.0, 0.58));
        }
      `,
    });
  }, [uniforms]);

  useEffect(() => {
    materialRef.current = material;
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  const camForward = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    const mat = materialRef.current;
    if (!mat) return;

    mat.uniforms.uTime.value += delta;
    mat.uniforms.uFlashlightPos.value.copy(camera.position);
    camera.getWorldDirection(camForward);
    mat.uniforms.uFlashlightDir.value.copy(camForward);
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, sprayCount]}
      frustumCulled={false}
      renderOrder={100}
    />
  );
}

export default CoastalShoreEffects;
