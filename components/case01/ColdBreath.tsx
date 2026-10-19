"use client";

import { useRef, useMemo, useEffect } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

const NUM_BREATH_PARTICLES = 26;

interface ParticleState {
  spawned: boolean;
  spawnTime: number;
  lifespan: number;
  spawnPos: THREE.Vector3;
  spawnVel: THREE.Vector3;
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
const particlePosScratch = new THREE.Vector3();
const particleScaleScratch = new THREE.Vector3();
const playerVelScratch = new THREE.Vector3();
const upVector = new THREE.Vector3(0, 1, 0);
const dummyObj = new THREE.Object3D();

declare global {
  interface Window {
    __triggerColdBreath?: () => void;
    __isColdBreathExhaling?: () => boolean;
  }
}

export function ColdBreath() {
  const { camera } = useThree();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const prevCamPosRef = useRef(new THREE.Vector3());
  const initialDelayPassedRef = useRef(false);

  // Breath state cycle with natural breathing intervals & variation
  const breathCycleRef = useRef({
    timerUntilNext: 1.6, // Brief initial delay, then regular subtle breathing
    isExhaling: false,
    elapsed: 0,
    exhaleDuration: 1.35,
    breathStrength: 1.0,
    cycleSeed: 0.0,
  });

  // Track dynamic particles in world space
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
        lifespan: 1.15 + r1 * 0.55,
        spawnPos: new THREE.Vector3(),
        spawnVel: new THREE.Vector3(),
        initialRot: r2 * Math.PI * 2,
        rotSpeed: (r3 > 0.5 ? 1 : -1) * (0.08 + r1 * 0.12),
        maxScale: 0.12 + r2 * 0.07,
        density: 0.72 + r1 * 0.42,
        rand1: r1,
        rand2: r2,
        rand3: r3,
        seed: (i * 0.173 + 0.11) % 1.0,
      };
    })
  );

  useEffect(() => {
    window.__triggerColdBreath = () => {
      breathCycleRef.current.isExhaling = false;
      breathCycleRef.current.timerUntilNext = 0.01;
    };
    window.__isColdBreathExhaling = () => breathCycleRef.current.isExhaling;
    return () => {
      delete window.__triggerColdBreath;
      delete window.__isColdBreathExhaling;
    };
  }, []);

  // Instanced Geometry with custom buffer attributes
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

  // Soft feathered billboard puff shader with curl domain-warping
  const shaderDef = useMemo(() => {
    return {
      uniforms: {
        uTime: { value: 0 },
        uFlashlightActive: { value: 1.0 },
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

        void main() {
          vUv = uv;
          vAlpha = aAlpha;
          vProgress = aProgress;
          vSeed = aSeed;

          vec4 mvPosition = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
          vViewPos = mvPosition.xyz;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying float vAlpha;
        varying float vProgress;
        varying float vSeed;
        varying vec3 vViewPos;

        uniform float uTime;
        uniform float uFlashlightActive;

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
          if (vAlpha <= 0.0005) discard;

          vec2 centered = vUv - vec2(0.5);

          // Domain warp for fluid curl motion
          vec2 warp = vec2(
            fbm(centered * 3.4 + vec2(uTime * 0.18, vSeed * 17.0)),
            fbm(centered * 3.4 + vec2(vSeed * 23.0, uTime * 0.14))
          );
          
          vec2 distortedUv = centered + (warp - 0.5) * 0.22 * (0.6 + vProgress * 0.8);
          float distSq = dot(distortedUv, distortedUv);

          // Gaussian radial falloff - perfectly soft edges, eliminates hard circular/polygonal cuts
          // Broad, feathered plume body. Keep the center diffuse rather than forming
          // distinct circular puffs; the warped boundary supplies the irregular edge.
          float radialFalloff = exp(-distSq * 5.4) * (1.0 - smoothstep(0.18, 0.34, distSq));

          // Internal gossamer wisp structure
          vec2 plumeUv = distortedUv * (4.2 + vProgress * 3.8) + vec2(uTime * 0.13, -vProgress * 0.42);
          float plumeNoise = fbm(plumeUv);

          // Gentle density modulation (subtle wisps without harsh black holes)
          float densityMod = mix(0.78, 1.18, plumeNoise);

          // Delicate evaporation shredding as droplet radius shrinks below visible spectrum
          float evaporation = 1.0 - smoothstep(0.42, 1.0,
            vProgress * 0.88 + (1.0 - plumeNoise) * 0.20);

          float finalAlpha = radialFalloff * densityMod * evaporation * vAlpha;
          if (finalAlpha <= 0.00015) discard;

          // Flashlight scattering calculation:
          vec3 dirToPuff = normalize(vViewPos);
          float forwardCos = dot(dirToPuff, vec3(0.0, 0.0, -1.0));
          
          float spotFactor = smoothstep(0.65, 0.95, forwardCos) * uFlashlightActive;

          vec3 coolAmbient = vec3(0.40, 0.47, 0.54) * 0.14;
          // Neutral-cool scatter, consistent with the corrected cold flashlight.
          vec3 beamScattering = vec3(0.68, 0.75, 0.82) * 0.20;
          vec3 finalColor = mix(coolAmbient, beamScattering, spotFactor * 0.85);

          float illuminatedAlpha = finalAlpha * mix(0.30, 0.55, spotFactor);

          gl_FragColor = vec4(finalColor, illuminatedAlpha);
        }
      `,
    };
  }, []);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const frameDelta = Math.min(delta, 0.05);
    const cycle = breathCycleRef.current;

    // Track player camera velocity in world space
    camera.getWorldPosition(camPosScratch);
    if (!initialDelayPassedRef.current) {
      prevCamPosRef.current.copy(camPosScratch);
      initialDelayPassedRef.current = true;
    }
    playerVelScratch
      .copy(camPosScratch)
      .sub(prevCamPosRef.current)
      .divideScalar(frameDelta);
    const playerSpeed = playerVelScratch.length();
    prevCamPosRef.current.copy(camPosScratch);

    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value += frameDelta;
      const isFlashlightOn = typeof window !== "undefined"
        ? (window as unknown as { __stElmoFlashlightOn?: boolean }).__stElmoFlashlightOn !== false
        : true;
      materialRef.current.uniforms.uFlashlightActive.value = isFlashlightOn ? 1.0 : 0.0;
    }

    // 1. Cycle state machine: breathing cadence & organic intervals
    if (!cycle.isExhaling) {
      cycle.timerUntilNext -= frameDelta;
      if (cycle.timerUntilNext <= 0) {
        cycle.isExhaling = true;
        cycle.elapsed = 0;
        cycle.breathStrength = 0.80 + Math.random() * 0.40;
        cycle.exhaleDuration = 1.25 + Math.random() * 0.30;
        cycle.cycleSeed = Math.random() * 100.0;

        for (let i = 0; i < particleStates.current.length; i++) {
          particleStates.current[i].spawned = false;
        }

        mesh.visible = true;
      } else {
        mesh.visible = false;
        return;
      }
    }

    cycle.elapsed += frameDelta;
    const t = cycle.elapsed;

    const totalCycleLife = cycle.exhaleDuration + 0.65;
    if (t >= totalCycleLife) {
      cycle.isExhaling = false;
      const isMoving = playerSpeed > 1.2;
      const baseInterval = isMoving ? 0.55 : 0.85;
      cycle.timerUntilNext = baseInterval + Math.random() * 0.35;
      mesh.visible = false;
      return;
    }

    const camQuat = camera.quaternion;
    const alphaAttr = mesh.geometry.getAttribute("aAlpha") as THREE.BufferAttribute | undefined;
    const progressAttr = mesh.geometry.getAttribute("aProgress") as THREE.BufferAttribute | undefined;
    if (!alphaAttr || !progressAttr) return;

    const alphaArr = alphaAttr.array as Float32Array;
    const progressArr = progressAttr.array as Float32Array;

    // Camera basis vectors for new particle emissions
    camera.getWorldDirection(camForwardScratch);
    camRightScratch.set(1, 0, 0).applyQuaternion(camera.quaternion);
    camUpScratch.set(0, 1, 0).applyQuaternion(camera.quaternion);

    let activeParticlesCount = 0;

    for (let i = 0; i < NUM_BREATH_PARTICLES; i++) {
      const p = particleStates.current[i];
      // Guard against stale useRef state during Next.js hot reload after particle-count changes.
      if (!p) {
        dummyObj.position.set(0, -999, 0);
        dummyObj.scale.set(0, 0, 0);
        dummyObj.updateMatrix();
        mesh.setMatrixAt(i, dummyObj.matrix);
        alphaArr[i] = 0.0;
        progressArr[i] = 0.0;
        continue;
      }
      const normalizedEmission = Math.pow(i / (NUM_BREATH_PARTICLES - 1), 1.15);
      const scheduledSpawnTime = normalizedEmission * (cycle.exhaleDuration * 0.60);

      if (!p.spawned && t >= scheduledSpawnTime) {
        p.spawned = true;
        p.spawnTime = scheduledSpawnTime;

        // FIXED HEIGHT: Mouth is correctly positioned relative to eye level.
        // Eyes are at camera position (PLAYER_EYE_HEIGHT). Mouth is ~0.08m below eyes (-0.08) 
        // and ~0.26m forward along view direction so it appears directly in front of the viewer's mouth.
        mouthScratch
          .copy(camPosScratch)
          .addScaledVector(camForwardScratch, 0.26)
          .addScaledVector(camUpScratch, -0.07)
          .addScaledVector(camRightScratch, (p.rand1 - 0.5) * 0.02);
        p.spawnPos.copy(mouthScratch);

        const forwardSpeed = (0.68 + p.rand2 * 0.30) * cycle.breathStrength;
        p.spawnVel
          .copy(camForwardScratch)
          .multiplyScalar(forwardSpeed)
          .addScaledVector(camUpScratch, 0.035 + p.rand1 * 0.055)
          .addScaledVector(camRightScratch, (p.rand3 - 0.5) * 0.05)
          .addScaledVector(playerVelScratch, 0.16);
      }

      if (!p.spawned) {
        dummyObj.position.set(0, -999, 0);
        dummyObj.scale.set(0, 0, 0);
        dummyObj.updateMatrix();
        mesh.setMatrixAt(i, dummyObj.matrix);
        alphaArr[i] = 0.0;
        progressArr[i] = 0.0;
        continue;
      }

      const age = t - p.spawnTime;
      const progress = Math.min(1.0, age / p.lifespan);
      progressArr[i] = progress;

      if (progress >= 1.0) {
        dummyObj.position.set(0, -999, 0);
        dummyObj.scale.set(0, 0, 0);
        dummyObj.updateMatrix();
        mesh.setMatrixAt(i, dummyObj.matrix);
        alphaArr[i] = 0.0;
        continue;
      }

      activeParticlesCount++;

      const dragFactor = (1.0 - Math.exp(-3.2 * age)) / 3.2;
      const verticalRise = (0.10 + p.rand3 * 0.045) * Math.pow(age, 1.35);

      const swirlPhase = age * 3.2 + p.seed * 12.0 + cycle.cycleSeed;
      const swirlX = Math.sin(swirlPhase) * (0.012 + age * 0.012) * progress;
      const swirlZ = Math.cos(swirlPhase * 0.85) * (0.010 + age * 0.010) * progress;

      particlePosScratch
        .copy(p.spawnPos)
        .addScaledVector(p.spawnVel, dragFactor)
        .addScaledVector(upVector, verticalRise);
      particlePosScratch.x += swirlX;
      particlePosScratch.z += swirlZ;

      const expansion = 1.0 - Math.exp(-2.0 * age);
      const currentScale = 0.045 + (p.maxScale * cycle.breathStrength) * expansion;
      // Slightly elongated, individually varied wisps merge into one irregular plume.
      particleScaleScratch.set(
        currentScale * (0.78 + p.rand2 * 0.34),
        currentScale * (1.05 + p.rand1 * 0.42),
        currentScale
      );

      dummyObj.position.copy(particlePosScratch);
      dummyObj.quaternion.copy(camQuat);
      dummyObj.rotateZ(p.initialRot + age * p.rotSpeed);
      dummyObj.scale.copy(particleScaleScratch);
      dummyObj.updateMatrix();

      mesh.setMatrixAt(i, dummyObj.matrix);

      const fadeIn = THREE.MathUtils.smoothstep(progress, 0.0, 0.12);
      const fadeOut = 1.0 - THREE.MathUtils.smoothstep(progress, 0.58, 1.0);
      const targetMaxAlpha = 0.035 * cycle.breathStrength * p.density;
      alphaArr[i] = fadeIn * fadeOut * targetMaxAlpha;
    }

    if (activeParticlesCount === 0 && t > cycle.exhaleDuration) {
      mesh.visible = false;
    }

    mesh.instanceMatrix.needsUpdate = true;
    alphaAttr.needsUpdate = true;
    progressAttr.needsUpdate = true;
  });

  useEffect(() => {
    const activeMaterial = materialRef.current;
    return () => {
      geometry.dispose();
      activeMaterial?.dispose();
    };
  }, [geometry]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, undefined, NUM_BREATH_PARTICLES]}
      frustumCulled={false}
      renderOrder={20}
    >
      <shaderMaterial
        ref={materialRef}
        transparent
        depthWrite={false}
        depthTest={true}
        side={THREE.DoubleSide}
        blending={THREE.NormalBlending}
        uniforms={shaderDef.uniforms}
        vertexShader={shaderDef.vertexShader}
        fragmentShader={shaderDef.fragmentShader}
      />
    </instancedMesh>
  );
}

export default ColdBreath;