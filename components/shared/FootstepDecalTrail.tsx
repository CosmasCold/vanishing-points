"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";

export interface FootstepDecalTrailProps {
  /** Number of pooled decals. VRAM stays flat because instances are recycled. */
  poolSize?: number;
  /** Metres between consecutive prints. */
  stride?: number;
  /** Decal lifetime in seconds before the slot is recycled. */
  lifetime?: number;
  /** Ground sampler in world space (terrain height). */
  heightAt: (x: number, z: number) => number;
  enabled?: boolean;
}

const FOOT_COUNT = 32;

const vertexShader = /* glsl */ `
  attribute float aFade;
  attribute vec3 aTint;
  varying float vFade;
  varying vec2 vUv;
  varying vec3 vTint;

  void main() {
    vUv = uv;
    vFade = aFade;
    vTint = aTint;
    vec4 worldPosition = instanceMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * modelViewMatrix * worldPosition;
  }
`;

const fragmentShader = /* glsl */ `
  varying float vFade;
  varying vec2 vUv;
  varying vec3 vTint;

  void main() {
    if (vFade <= 0.001) discard;

    vec2 p = vUv - 0.5;
    // Ball of the foot and heel pads; the arch stays open like a real print.
    float toe = 1.0 - smoothstep(0.13, 0.27, length((p - vec2(0.0, 0.19)) * vec2(1.65, 1.0)));
    float heel = 1.0 - smoothstep(0.10, 0.20, length((p - vec2(0.0, -0.25)) * vec2(1.8, 1.0)));
    float arch = (1.0 - smoothstep(0.03, 0.09, abs(p.x))) * (1.0 - smoothstep(0.05, 0.24, abs(p.y + 0.03))) * 0.55;
    float footprint = max(max(toe, heel), arch);

    // Grooved rubber sole tread.
    float tread = 0.72 + 0.28 * smoothstep(0.30, 0.62, sin(vUv.y * 46.0) * 0.5 + 0.5);

    // Soft edge erosion so prints never read as clean decals.
    float erosion = smoothstep(0.0, 0.10, vFade) * smoothstep(1.0, 0.82, vFade);
    float alpha = footprint * tread * vFade * 0.62 * erosion;
    if (alpha <= 0.004) discard;

    gl_FragColor = vec4(vTint, alpha);
  }
`;

/**
 * Pooled, cyclical footstep decals.
 *
 * A fixed InstancedMesh holds every print. New steps overwrite the oldest slot,
 * so decal VRAM and draw-call count never grow. Tint and fade are instanced
 * attributes updated on the GPU-side buffer, not per-material clones.
 */
export default function FootstepDecalTrail({
  poolSize = 24,
  stride = 0.82,
  lifetime = 11,
  heightAt,
  enabled = true,
}: FootstepDecalTrailProps) {
  const count = Math.min(poolSize, FOOT_COUNT);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const camera = useThree((state) => state.camera);
  const lastPositionRef = useRef(new THREE.Vector3());
  const travelledRef = useRef(0);
  const nextIndexRef = useRef(0);
  const footSideRef = useRef(1);
  const birthRef = useRef<Float32Array>(new Float32Array(FOOT_COUNT).fill(-100));
  const initialisedRef = useRef(false);

  const scratchMatrix = useMemo(() => new THREE.Matrix4(), []);
  const scratchQuat = useMemo(() => new THREE.Quaternion(), []);
  const scratchScale = useMemo(() => new THREE.Vector3(), []);
  const scratchPos = useMemo(() => new THREE.Vector3(), []);
  const scratchAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);


  const { geometry, material, fadeAttribute, tintAttribute } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(0.34, 0.62, 1, 1);
    geo.rotateX(-Math.PI / 2);

    const fades = new Float32Array(FOOT_COUNT);
    const tints = new Float32Array(FOOT_COUNT * 3).fill(1);
    const fadeAttr = new THREE.InstancedBufferAttribute(fades, 1);
    fadeAttr.setUsage(THREE.DynamicDrawUsage);
    const tintAttr = new THREE.InstancedBufferAttribute(tints, 3);
    geo.setAttribute("aFade", fadeAttr);
    geo.setAttribute("aTint", tintAttr);

    const mat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.DoubleSide,
    });

    return { geometry: geo, material: mat, fadeAttribute: fadeAttr, tintAttribute: tintAttr };
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh || !enabled) return;

    const dt = Math.min(delta, 0.05);
    const now = performance.now() * 0.001;

    // Retire prints whose lifetime has elapsed.
    const fades = fadeAttribute.array as Float32Array;
    for (let i = 0; i < count; i += 1) {
      const age = now - birthRef.current[i];
      fades[i] = age < 0 || age > lifetime ? 0 : Math.pow(1 - age / lifetime, 1.35);
    }
    fadeAttribute.needsUpdate = true;

    if (!initialisedRef.current) {
      lastPositionRef.current.copy(camera.position);
      initialisedRef.current = true;
      return;
    }

    const dx = camera.position.x - lastPositionRef.current.x;
    const dz = camera.position.z - lastPositionRef.current.z;
    const horizontalDistance = Math.hypot(dx, dz);
    lastPositionRef.current.copy(camera.position);

    // Ignore teleports and airborne frames.
    const groundY = heightAt(camera.position.x, camera.position.z);
    const eyeAboveGround = camera.position.y - groundY;
    if (horizontalDistance > 1.5 || eyeAboveGround > 2.6 || eyeAboveGround < 0.4) return;

    travelledRef.current += horizontalDistance;
    if (travelledRef.current < stride) return;
    travelledRef.current = 0;

    const index = nextIndexRef.current;
    nextIndexRef.current = (nextIndexRef.current + 1) % count;

    const side = footSideRef.current;
    footSideRef.current = -side;

    const yaw = camera.rotation.y;
    const lateral = 0.13 * side;
    const px = camera.position.x + Math.cos(yaw) * lateral;
    const pz = camera.position.z - Math.sin(yaw) * lateral;
    const py = heightAt(px, pz);

    scratchPos.set(px, py + 0.014, pz);
    scratchQuat.setFromAxisAngle(scratchAxis, yaw + side * 0.075);
    const footprintScale = 0.94 + Math.random() * 0.1;
    scratchScale.set(footprintScale, 1, footprintScale);
    scratchMatrix.compose(scratchPos, scratchQuat, scratchScale);
    mesh.setMatrixAt(index, scratchMatrix);
    mesh.instanceMatrix.needsUpdate = true;

    // Local surface concavity selects a dark, saturated wet print in hollows and
    // a pale dust print on exposed high ground.
    const local = py;
    const around =
      (heightAt(px + 0.55, pz) +
        heightAt(px - 0.55, pz) +
        heightAt(px, pz + 0.55) +
        heightAt(px, pz - 0.55)) *
      0.25;
    const dampness = THREE.MathUtils.clamp((around - local) * 6.5, 0, 1);
    const tint = tintAttribute.array as Float32Array;
    tint[index * 3 + 0] = THREE.MathUtils.lerp(0.30, 0.58, dampness);
    tint[index * 3 + 1] = THREE.MathUtils.lerp(0.28, 0.54, dampness);
    tint[index * 3 + 2] = THREE.MathUtils.lerp(0.26, 0.50, dampness);
    tintAttribute.needsUpdate = true;

    birthRef.current[index] = now;
    fades[index] = 1;
    fadeAttribute.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, count]}
      frustumCulled={false}
      renderOrder={2}
      visible={enabled}
    />
  );
}
