"use client";

import { useRef, useMemo, useEffect } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { getCameraViewDirection } from "./ArchitecturalKeystoneProjection";

export interface ColdBreathProps {
  /** Suppress the breath while the player is submerged (case 03). */
  underwater?: () => boolean;
  /** Per-frame gate: return false where the air is not cold enough. */
  enabled?: () => boolean;
  /** Overall density multiplier. 1 reproduces Borovsko's output exactly. */
  intensity?: number;
  /** Ambient (unlit) mist colour. */
  ambientColor?: [number, number, number];
  /** Extra debug trigger name kept for an existing case's tooling. */
  triggerName?: string;
}

const NUM_BREATH_PARTICLES = 42;

interface ParticleState {
  spawned: boolean;
  spawnTime: number;
  lifespan: number;
  spawnPos: THREE.Vector3;
  spawnVel: THREE.Vector3;
  currentPos: THREE.Vector3;
  initialRot: number;
  rotSpeed: number;
  maxScale: number;
  density: number;
  rand1: number;
  rand2: number;
  rand3: number;
  seed: number;
}

const mouthScratch = new THREE.Vector3();
const camPosScratch = new THREE.Vector3();
const camForwardScratch = new THREE.Vector3();
const camRightScratch = new THREE.Vector3();
const camUpScratch = new THREE.Vector3();
const particleScaleScratch = new THREE.Vector3();
const playerVelScratch = new THREE.Vector3();
const upVector = new THREE.Vector3(0, 1, 0);
const dummyObj = new THREE.Object3D();

export default function ColdBreath({
  underwater,
  enabled,
  intensity = 1,
  ambientColor = [0.10, 0.11, 0.10],
  triggerName,
}: ColdBreathProps = {}) {
  const { camera, scene } = useThree();
  const lightTarget = useMemo(() => new THREE.Vector3(), []);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const prevCamPosRef = useRef(new THREE.Vector3());
  const initialDelayPassedRef = useRef(false);
  const emissionBudget = useRef(0);

  // A short exhalation followed by a variable resting pause.
  const breathCycleRef = useRef({
    timerUntilNext: 2.0,
    isExhaling: false,
    elapsed: 0,
    exhaleDuration: 1.35,
    breathStrength: 1.0,
    cycleSeed: 0.0,
  });

  useEffect(() => {
    const trigger = () => {
      breathCycleRef.current.timerUntilNext = 0;
      breathCycleRef.current.isExhaling = true;
      breathCycleRef.current.elapsed = 0.2;
    };
    (window as any).__triggerColdBreath = trigger;
    if (triggerName) (window as any)[triggerName] = trigger;
    return () => {
      if ((window as any).__triggerColdBreath === trigger) delete (window as any).__triggerColdBreath;
      if (triggerName && (window as any)[triggerName] === trigger) delete (window as any)[triggerName];
    };
  }, [triggerName]);

  // Reusable particle pool with fine, organic variance
  const particleStates = useRef<ParticleState[]>(
    Array.from({ length: NUM_BREATH_PARTICLES }, (_, i) => {
      const prng = (s: number) => {
        const val = Math.sin(s * 12.9898 + 78.233) * 43758.5453;
        return val - Math.floor(val);
      };
      const r1 = prng(i * 3 + 1);
      const r2 = prng(i * 3 + 2);
      const r3 = prng(i * 3 + 3);

      return {
        spawned: false,
        spawnTime: 0,
        lifespan: 1.15 + r1 * 0.45,
        spawnPos: new THREE.Vector3(),
        spawnVel: new THREE.Vector3(),
        currentPos: new THREE.Vector3(),
        initialRot: r2 * Math.PI * 2,
        rotSpeed: (r3 > 0.5 ? 1 : -1) * (0.03 + r1 * 0.06),
        maxScale: 0.11 + r2 * 0.07,
        density: 0.30 + r1 * 0.22,
        rand1: r1,
        rand2: r2,
        rand3: r3,
        seed: (i * 0.173 + 0.11) % 1.0,
      };
    })
  );

  // Instanced Quad Geometry
  const geometry = useMemo(() => {
    const geo = new THREE.InstancedBufferGeometry();

    const positions = new Float32Array([
      -0.5, -0.5, 0,
       0.5, -0.5, 0,
       0.5,  0.5, 0,
      -0.5, -0.5, 0,
       0.5,  0.5, 0,
      -0.5,  0.5, 0,
    ]);

    const uvs = new Float32Array([
      0, 0,
      1, 0,
      1, 1,
      0, 0,
      1, 1,
      0, 1,
    ]);

    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));

    const alphaData = new Float32Array(NUM_BREATH_PARTICLES);
    const progressData = new Float32Array(NUM_BREATH_PARTICLES);
    const seedData = new Float32Array(NUM_BREATH_PARTICLES);

    for (let i = 0; i < NUM_BREATH_PARTICLES; i++) {
      seedData[i] = (i * 0.173 + 0.11) % 1.0;
    }

    geo.setAttribute("aAlpha", new THREE.InstancedBufferAttribute(alphaData, 1));
    geo.setAttribute("aProgress", new THREE.InstancedBufferAttribute(progressData, 1));
    geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seedData, 1));

    return geo;
  }, []);

  // Highly refined shader with organic smoke-like turbulence and subtle flashlight forward scatter
  const shaderDef = useMemo(() => {
    return {
      uniforms: {
        uTime: { value: 0 },
        uFlashlightActive: { value: 1.0 },
        uFlashlightColor: { value: new THREE.Color("#ffe6b8") },
        uLightPosition: { value: new THREE.Vector3() },
        uLightDirection: { value: new THREE.Vector3(0, 0, -1) },
        uLightCone: { value: new THREE.Vector2(0.7, 0.99) },
        uIntensity: { value: intensity },
        uAmbientColor: { value: new THREE.Color(ambientColor[0], ambientColor[1], ambientColor[2]) },
      },
      vertexShader: `
        attribute float aAlpha;
        attribute float aProgress;
        attribute float aSeed;
        
        varying vec2 vUv;
        varying float vAlpha;
        varying float vProgress;
        varying float vSeed;
        varying vec3 vViewPos;
        varying vec3 vWorldPos;

        void main() {
          vUv = uv;
          vAlpha = aAlpha;
          vProgress = aProgress;
          vSeed = aSeed;

          vec4 mvPosition = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
          vViewPos = mvPosition.xyz;
          vWorldPos = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying float vAlpha;
        varying float vProgress;
        varying float vSeed;
        varying vec3 vViewPos;
        varying vec3 vWorldPos;

        uniform float uTime;
        uniform float uFlashlightActive;
        uniform vec3 uFlashlightColor;
        uniform vec3 uLightPosition;
        uniform vec3 uLightDirection;
        uniform vec2 uLightCone;
        uniform float uIntensity;
        uniform vec3 uAmbientColor;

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
          v += 0.50 * noise(p); p = p * 2.10 + vec2(1.7, 9.2);
          v += 0.30 * noise(p); p = p * 2.05 + vec2(8.3, 2.8);
          v += 0.20 * noise(p);
          return v;
        }

        void main() {
          if (vAlpha <= 0.0001) discard;

          vec2 centered = vUv - vec2(0.5);

          // Organic wispy curl distortion
          vec2 warp = vec2(
            fbm(centered * 2.8 + vec2(uTime * 0.12, vSeed * 17.0)),
            fbm(centered * 2.8 + vec2(vSeed * 25.0, uTime * 0.09))
          );
          
          vec2 distortedUv = centered + (warp - 0.5) * 0.15 * (0.3 + vProgress * 0.7);
          float distSq = dot(distortedUv, distortedUv);

          // Narrow, elongated vapor filament instead of a round opaque puff.
          float filament = exp(-pow(abs(distortedUv.x) * 3.2, 1.7)) *
                            exp(-pow(abs(distortedUv.y) * 1.25, 2.0));
          float radialFalloff = filament * (1.0 - smoothstep(0.18, 0.48, distSq));

          // Fine gossamer tendrils
          vec2 plumeUv = distortedUv * (3.0 + vProgress * 2.0) + vec2(uTime * 0.08, -vProgress * 0.25);
          float plumeNoise = fbm(plumeUv);
          float tendril = smoothstep(0.34, 0.72, plumeNoise) *
                          (0.72 + 0.28 * sin(plumeUv.y * 7.0 + plumeNoise * 4.0));

          float densityMod = mix(0.90, 1.10, plumeNoise);
          // Rapid thermal dissipation into ambient air
          float evaporation = 1.0 - smoothstep(0.25, 1.0, vProgress * 0.85 + (1.0 - plumeNoise) * 0.18);

          // Overlapping translucent filaments keep the exhalation soft.
          float finalAlpha = radialFalloff * densityMod * tendril * evaporation * vAlpha * 0.30;
          if (finalAlpha <= 0.00005) discard;

          // Scatter only within the actual handheld light's cone.
          vec3 dirToPuff = normalize(vWorldPos - uLightPosition);
          float forwardCos = dot(dirToPuff, uLightDirection);
          float spotFactor = smoothstep(uLightCone.x, uLightCone.y, forwardCos) * uFlashlightActive;

          // Slate blue-grey mist matching scene fog
          vec3 coolAmbient = uAmbientColor;
          // Very soft warm flashlight scattering
          vec3 warmScattering = uFlashlightColor * 0.32;
          vec3 finalColor = mix(coolAmbient, warmScattering, spotFactor * 0.70);

          float illuminatedAlpha = finalAlpha * mix(0.40, 0.80, spotFactor) * uIntensity;

          gl_FragColor = vec4(finalColor, illuminatedAlpha);
        }
      `,
    };
  }, []);

  useFrame((state, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const frameDelta = Math.min(delta, 0.05);
    const cycle = breathCycleRef.current;

    // Track player camera position & velocity
    camera.getWorldPosition(camPosScratch);
    const isUnderwater = underwater?.() ?? false;
    const isEnabled = enabled?.() ?? true;
    if (isUnderwater || !isEnabled) {
      cycle.isExhaling = false;
      if (mesh) mesh.visible = false;
      return;
    }
    if (mesh) mesh.visible = true;
    getCameraViewDirection(camera, camForwardScratch);
    camRightScratch.crossVectors(camForwardScratch, upVector).normalize();
    camUpScratch.crossVectors(camRightScratch, camForwardScratch).normalize();

    if (!initialDelayPassedRef.current) {
      prevCamPosRef.current.copy(camPosScratch);
      initialDelayPassedRef.current = true;
    }
    playerVelScratch
      .copy(camPosScratch)
      .sub(prevCamPosRef.current)
      .divideScalar(Math.max(0.0001, frameDelta));
    prevCamPosRef.current.copy(camPosScratch);

    // Flashlight status
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value += frameDelta;
      const isFlashlightOn = typeof window !== "undefined"
        ? (window as unknown as { __stElmoFlashlightOn?: boolean }).__stElmoFlashlightOn !== false
        : true;
      materialRef.current.uniforms.uFlashlightActive.value = isFlashlightOn ? 1.0 : 0.0;
      const light = scene.userData.investigatorFlashlight as THREE.SpotLight | undefined;
      if (light) {
        const uniforms = materialRef.current.uniforms;
        light.getWorldPosition(uniforms.uLightPosition.value);
        light.target.getWorldPosition(lightTarget);
        uniforms.uLightDirection.value.subVectors(lightTarget, uniforms.uLightPosition.value).normalize();
        uniforms.uLightCone.value.set(Math.cos(light.angle), Math.cos(light.angle * (1 - light.penumbra)));
        uniforms.uFlashlightColor.value.copy(light.color);
        uniforms.uFlashlightActive.value = isFlashlightOn && light.visible ? Math.min(light.intensity / 430, 1.5) : 0;
      }
    }

    // Breathing cycle management (natural calm pauses)
    if (!cycle.isExhaling) {
      cycle.timerUntilNext -= frameDelta;
      if (cycle.timerUntilNext <= 0) {
        cycle.isExhaling = true;
        cycle.elapsed = 0;
        cycle.timerUntilNext = 4.0 + Math.random() * 1.5;
        cycle.exhaleDuration = 1.25 + Math.random() * 0.25;
        emissionBudget.current = 0;
        cycle.breathStrength = 0.75 + Math.random() * 0.20;
        cycle.cycleSeed = Math.random();
      }
    } else {
      cycle.elapsed += frameDelta;
      if (cycle.elapsed >= cycle.exhaleDuration) {
        cycle.isExhaling = false;
      }
    }

    // Keep the rising exhalation inside the lower edge of the 50-degree view.
    mouthScratch
      .copy(camPosScratch)
      .addScaledVector(camForwardScratch, 0.28)
      .addScaledVector(camUpScratch, -0.105)
      .addScaledVector(camRightScratch, 0.02);

    const currentTime = state.clock.getElapsedTime();
    const alphaAttr = geometry.getAttribute("aAlpha") as THREE.InstancedBufferAttribute;
    const progressAttr = geometry.getAttribute("aProgress") as THREE.InstancedBufferAttribute;

    // Active particle spawn during exhalation
    if (cycle.isExhaling) {
      const exhaleProgress = cycle.elapsed / cycle.exhaleDuration;
      const exhaleCurve = Math.sin(exhaleProgress * Math.PI);
      emissionBudget.current = Math.min(4, emissionBudget.current + frameDelta * 34 * exhaleCurve);

      for (let i = 0; i < NUM_BREATH_PARTICLES; i++) {
        const p = particleStates.current[i];
        if (!p) continue;
        if (!p.spawned && emissionBudget.current >= 1) {
          emissionBudget.current -= 1;
          p.spawned = true;
          p.spawnTime = currentTime;
          p.lifespan = 1.1 + p.rand1 * 0.40;
          p.spawnPos.copy(mouthScratch);
          p.currentPos.copy(mouthScratch);

          const spreadX = (p.rand1 - 0.5) * 0.05;
          const spreadY = (p.rand2 - 0.5) * 0.04;
          p.spawnVel
            .copy(camForwardScratch)
            .multiplyScalar(0.28 * cycle.breathStrength)
            .addScaledVector(camRightScratch, spreadX)
            .addScaledVector(camUpScratch, spreadY)
            .addScaledVector(playerVelScratch, 0.35);
        }
      }
    }

    // Subtle valley breeze drifting particles
    const breezeX = 0.030;
    const breezeZ = -0.012;

    for (let i = 0; i < NUM_BREATH_PARTICLES; i++) {
      const p = particleStates.current[i];
      if (!p) continue;
      if (!p.spawned) {
        alphaAttr.setX(i, 0.0);
        progressAttr.setX(i, 0.0);
        dummyObj.position.set(0, -9999, 0);
        dummyObj.updateMatrix();
        mesh.setMatrixAt(i, dummyObj.matrix);
        continue;
      }

      const age = currentTime - p.spawnTime;
      const progress = age / p.lifespan;

      if (progress >= 1.0) {
        p.spawned = false;
        alphaAttr.setX(i, 0.0);
        progressAttr.setX(i, 0.0);
        dummyObj.position.set(0, -9999, 0);
        dummyObj.updateMatrix();
        mesh.setMatrixAt(i, dummyObj.matrix);
        continue;
      }

      const dragFactor = Math.exp(-2.8 * age);
      const buoyancy = Math.min(age * 0.06, 0.08);

      p.currentPos.x = p.spawnPos.x + p.spawnVel.x * ((1 - dragFactor) / 2.8) + breezeX * age;
      p.currentPos.y = p.spawnPos.y + p.spawnVel.y * ((1 - dragFactor) / 2.8) + buoyancy;
      p.currentPos.z = p.spawnPos.z + p.spawnVel.z * ((1 - dragFactor) / 2.8) + breezeZ * age;

      const currentScale = p.maxScale * (0.40 + Math.pow(progress, 0.55) * 0.60);
      particleScaleScratch.set(currentScale, currentScale, currentScale);

      dummyObj.position.copy(p.currentPos);
      dummyObj.quaternion.copy(camera.quaternion);
      dummyObj.rotateZ(p.initialRot + p.rotSpeed * age);
      dummyObj.scale.copy(particleScaleScratch);
      dummyObj.updateMatrix();
      mesh.setMatrixAt(i, dummyObj.matrix);

      const fadeIn = Math.min(progress / 0.12, 1.0);
      const fadeOut = 1.0 - Math.pow(progress, 1.8);
      const alpha = fadeIn * fadeOut * p.density;

      alphaAttr.setX(i, alpha);
      progressAttr.setX(i, progress);
    }

    mesh.instanceMatrix.needsUpdate = true;
    alphaAttr.needsUpdate = true;
    progressAttr.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, undefined, NUM_BREATH_PARTICLES]}
      frustumCulled={false}
      renderOrder={999}
    >
      <shaderMaterial
        ref={materialRef}
        args={[shaderDef]}
        transparent
        depthWrite={false}
        depthTest={true}
        blending={THREE.NormalBlending}
      />
    </instancedMesh>
  );
}
