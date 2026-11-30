"use client";

import { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { WATER_LEVEL } from "./BorovskoEnvironment";
import { emitWaterRipple } from "./BorovskoReservoirWater";
import { getValleyElevation, nearShorelineZ } from "./BorovskoValleyTerrain";
import { createElmLeafGeometry } from "./BorovskoLeafGeometry";
import { createElmLeafMaterial } from "./BorovskoLeafMaterial";
import { playerWaterState } from "@/components/shared/PlayerWaterState";

/**
 * Borovsko Falling Autumn Leaves
 * --------------------------------------------------------------------------
 * Realistic deciduous leaves (elm / beech) drifting from shoreline canopies
 * toward the woodland floor and reservoir shoreline in late October.
 *
 * Rendering and motion:
 * - Sculpted 3D deciduous leaf geometry with central midrib crease, stem, and natural curl.
 * - Double-sided rendering with physical lighting and fine vein shading.
 * - Smooth, continuous aerodynamic flight physics: gravity descent, wind drift,
 *   lateral aerodynamic flutter, rotational tumbling, and wind gusts.
 * - Continuous looping without teleporting or popping (smooth fade in at canopy,
 *   smooth fade out 15cm before ground/water surface).
 * - Restrained late-October palette: golden ochre, burnt orange, russet brown, olive bronze.
 * - Spawned directly from deciduous shoreline elm canopies along player paths.
 */

export const LEAF_COUNT = 65;


// Authentic late-October Czech foliage palette
const AUTUMN_PALETTE = [
  new THREE.Color("#9a783d"), // Weathered ochre
  new THREE.Color("#88713d"), // Dry golden brown
  new THREE.Color("#815238"), // Burnt umber
  new THREE.Color("#644936"), // Deep russet
  new THREE.Color("#70704c"), // Olive bronze
  new THREE.Color("#8a6346"), // Faded copper brown
];

interface LeafSimulationData {
  baseX: number;
  baseZ: number;
  canopyY: number;
  fallSpeed: number;
  flutterFreq: number;
  flutterAmp: number;
  tumbleSpeed: number;
  windDriftX: number;
  windDriftZ: number;
  scale: number;
  color: THREE.Color;
  phase: number;
  swayRadius: number;
  lastWaterImpactCycle: number;
}

interface RestingLeafData {
  position: THREE.Vector3;
  rotation: THREE.Euler;
  scale: number;
  color: THREE.Color;
  drift?: THREE.Vector3;
  phase?: number;
}

export default function BorovskoFallingLeaves() {
  const { camera } = useThree();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const groundMeshRef = useRef<THREE.InstancedMesh>(null);
  const bridgeMeshRef = useRef<THREE.InstancedMesh>(null);
  const waterMeshRef = useRef<THREE.InstancedMesh>(null);

  const geometry = useMemo(() => createElmLeafGeometry(), []);

  // Spawn data concentrated around deciduous shoreline elms
  const leafData = useMemo<LeafSimulationData[]>(() => {
    const list: LeafSimulationData[] = [];
    const prng = (seed: number) => {
      const v = Math.sin(seed * 73.159 + 29.841) * 43758.5453;
      return v - Math.floor(v);
    };

    for (let i = 0; i < LEAF_COUNT; i++) {
      const s1 = prng(i * 7 + 1);
      const s2 = prng(i * 7 + 2);
      const s3 = prng(i * 7 + 3);
      const s4 = prng(i * 7 + 4);
      const s5 = prng(i * 7 + 5);
      const s6 = prng(i * 7 + 6);
      const s7 = prng(i * 7 + 7);

      // Deciduous elm shoreline clusters:
      // Zone 1: Right at the bridge entrance / approach path (X: -16 to +12, Z: +32 to +58)
      // Zone 2: Shoreline littoral woodland (X: -42 to -14, Z: +20 to +48)
      // Zone 3: Eastern bank near bridge abutment (X: +8 to +32, Z: +18 to +44)
      let x = 0;
      let z = 0;

      if (i < 25) {
        // Zone 1: Bridge approach framing
        x = -14.0 + s1 * 26.0;
        z = 32.0 + s2 * 26.0;
      } else if (i < 48) {
        // Zone 2: Shoreline littoral woodland
        x = -42.0 + s1 * 26.0;
        const shoreZ = nearShorelineZ(x);
        z = shoreZ + 3.0 + s2 * 18.0;
      } else {
        // Zone 3: Eastern bank
        x = 10.0 + s1 * 22.0;
        z = 18.0 + s2 * 24.0;
      }

      const groundY = getValleyElevation(x, z);
      // Canopies of shoreline elms are ~5m to 9m above ground
      const canopyY = Math.max(WATER_LEVEL + 4.5, groundY + 4.8 + s3 * 4.2);

      const colorIdx = Math.floor(s4 * AUTUMN_PALETTE.length);
      const baseColor = AUTUMN_PALETTE[colorIdx];
      const leafColor = baseColor.clone().offsetHSL((s5 - 0.5) * 0.05, (s6 - 0.5) * 0.08, (s7 - 0.5) * 0.08);

      list.push({
        baseX: x,
        baseZ: z,
        canopyY,
        fallSpeed: 0.65 + s2 * 0.45, // 0.65 - 1.10 m/s believable terminal fall velocity
        flutterFreq: 2.4 + s3 * 1.6,
        flutterAmp: 0.55 + s4 * 0.50,
        tumbleSpeed: 1.2 + s5 * 1.8,
        // Prevailing morning wind from ESE (112°) toward WNW (-X, +Z):
        windDriftX: -0.45 - s6 * 0.35,
        windDriftZ: 0.18 + s7 * 0.25,
        scale: 0.95 + s1 * 0.35,
        color: leafColor,
        phase: s3 * 120.0,
        swayRadius: 0.6 + s4 * 0.8,
        lastWaterImpactCycle: -1,
      });
    }

    return list;
  }, []);

  const restingLeaves = useMemo(() => {
    const prng = (seed: number) => {
      const value = Math.sin(seed * 73.159 + 29.841) * 43758.5453;
      return value - Math.floor(value);
    };
    const makeColor = (seed: number) => AUTUMN_PALETTE[Math.floor(prng(seed) * AUTUMN_PALETTE.length)]
      .clone()
      .offsetHSL((prng(seed + 1) - 0.5) * 0.04, (prng(seed + 2) - 0.5) * 0.06, (prng(seed + 3) - 0.5) * 0.06);

    const ground: RestingLeafData[] = [];
    const bridge: RestingLeafData[] = [];
    const water: RestingLeafData[] = [];

    for (let i = 0; i < 34; i++) {
      const x = -34 + prng(i * 5 + 1) * 54;
      const z = 20 + prng(i * 5 + 2) * 38;
      const groundY = getValleyElevation(x, z);
      ground.push({
        position: new THREE.Vector3(x, groundY + 0.075, z),
        rotation: new THREE.Euler(Math.PI / 2, prng(i * 5 + 3) * Math.PI, 0),
        scale: 0.72 + prng(i * 5 + 5) * 0.28,
        color: makeColor(i * 5 + 6),
      });
    }

    for (let i = 0; i < 20; i++) {
      const x = (prng(i * 7 + 11) < 0.5 ? -1 : 1) * (1.2 + prng(i * 7 + 12) * 8.4);
      const z = 18 + prng(i * 7 + 13) * 30;
      bridge.push({
        position: new THREE.Vector3(x, -4.65, z),
        rotation: new THREE.Euler(Math.PI / 2, prng(i * 7 + 14) * Math.PI, 0),
        scale: 0.65 + prng(i * 7 + 16) * 0.22,
        color: makeColor(i * 7 + 17),
      });
    }

    for (let i = 0; i < 18; i++) {
      const angle = prng(i * 9 + 21) * Math.PI * 2;
      const radius = 5 + Math.sqrt(prng(i * 9 + 22)) * 48;
      water.push({
        position: new THREE.Vector3(
          Math.cos(angle) * radius * 0.42 + (prng(i * 9 + 23) - 0.5) * 8,
          WATER_LEVEL + 0.04,
          -10 - Math.sin(angle) * radius,
        ),
        rotation: new THREE.Euler(Math.PI / 2, prng(i * 9 + 24) * Math.PI, 0),
        scale: 0.62 + prng(i * 9 + 25) * 0.22,
        color: makeColor(i * 9 + 26),
        drift: new THREE.Vector3(
          (prng(i * 9 + 27) - 0.5) * 0.018,
          0,
          (prng(i * 9 + 28) - 0.5) * 0.018,
        ),
        phase: prng(i * 9 + 29) * Math.PI * 2,
      });
    }

    return { ground, bridge, water };
  }, []);

  const restingGeometry = useMemo(() => geometry.clone(), [geometry]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    leafData.forEach((leaf, i) => mesh.setColorAt(i, leaf.color));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [leafData]);

  useEffect(() => {
    const populate = (mesh: THREE.InstancedMesh | null, leaves: RestingLeafData[]) => {
      if (!mesh) return;
      const matrix = new THREE.Matrix4();

      leaves.forEach((leaf, index) => {
        matrix.compose(leaf.position, new THREE.Quaternion().setFromEuler(leaf.rotation), new THREE.Vector3(leaf.scale, leaf.scale, leaf.scale));
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, leaf.color);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    populate(groundMeshRef.current, restingLeaves.ground);
    populate(bridgeMeshRef.current, restingLeaves.bridge);
    populate(waterMeshRef.current, restingLeaves.water);
  }, [restingLeaves]);

  const material = useMemo(() => createElmLeafMaterial(), []);

  const dummyMatrix = useMemo(() => new THREE.Matrix4(), []);
  const dummyQuat = useMemo(() => new THREE.Quaternion(), []);
  const dummyScale = useMemo(() => new THREE.Vector3(), []);
  const dummyPos = useMemo(() => new THREE.Vector3(), []);

  // Per-frame physics simulation
  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const isUnderwater =
      camera.position.y < -6.20 ||
      playerWaterState.underwater ||
      playerWaterState.swimming;
    if (waterMeshRef.current) waterMeshRef.current.visible = !isUnderwater;
    if (meshRef.current) meshRef.current.visible = !isUnderwater;
    if (isUnderwater) return;
    const time = clock.getElapsedTime();



    for (let i = 0; i < LEAF_COUNT; i++) {
      const data = leafData[i];
      const localT = time + data.phase;

      // Landing floor: higher of actual terrain height or reservoir water level
      const approxX = data.baseX + data.windDriftX * 3.0;
      const approxZ = data.baseZ + data.windDriftZ * 3.0;
      const groundY = getValleyElevation(approxX, approxZ);
      const floorY = Math.max(WATER_LEVEL + 0.08, groundY + 0.06);

      const totalDrop = data.canopyY - floorY;
      if (totalDrop <= 0.4) {
        dummyMatrix.makeScale(0, 0, 0);
        meshRef.current.setMatrixAt(i, dummyMatrix);
        continue;
      }

      const cycleDuration = totalDrop / data.fallSpeed;
      // Continuous normalized cycle progress: 0 (canopy) -> 1 (landing floor)
      const cycleProgress = (localT % cycleDuration) / cycleDuration;
      const cycleIndex = Math.floor(localT / cycleDuration);

      // Vertical descent with subtle wind-gust updraft lift
      const valleyGust = Math.max(0.0, Math.sin(time * 0.42 + data.baseX * 0.04) - 0.25) * 0.65;
      const curY = data.canopyY - cycleProgress * totalDrop + Math.sin(localT * 1.8) * 0.12 + valleyGust * 0.25;

      // Continuous horizontal drift over the cycle (no modulo mid-air jumps)
      const driftDist = cycleProgress * totalDrop;
      const curX = data.baseX + (driftDist * 0.6) * Math.sign(data.windDriftX) + Math.sin(localT * data.flutterFreq) * data.swayRadius;
      const curZ = data.baseZ + (driftDist * 0.4) * Math.sign(data.windDriftZ) + Math.cos(localT * data.flutterFreq * 0.85) * (data.swayRadius * 0.7);

      if (floorY <= WATER_LEVEL + 0.12 && cycleIndex !== data.lastWaterImpactCycle && curY <= WATER_LEVEL + 0.16) {
        data.lastWaterImpactCycle = cycleIndex;
        emitWaterRipple(curX, curZ, time, {
          strength: 0.07 + data.scale * 0.04,
          speed: 0.72,
          wavelength: 0.18,
          lifetime: 2.2,
          direction: -(data.scale * 13.7 + cycleIndex * 7.1),
        });
      }

      // Proximity fade: vanishes smoothly 15cm before touching water or ground
      const distAboveFloor = curY - floorY;
      const proximityFade = THREE.MathUtils.clamp(distAboveFloor / 0.45, 0.0, 1.0);
      // Canopy spawn fade: emerges smoothly over 50cm after leaving canopy
      const spawnFade = THREE.MathUtils.clamp((data.canopyY - curY) / 0.55, 0.0, 1.0);
      const visibilityScale = proximityFade * spawnFade * data.scale;

      if (visibilityScale <= 0.01) {
        dummyMatrix.makeScale(0, 0, 0);
        meshRef.current.setMatrixAt(i, dummyMatrix);
        continue;
      }

      // 3D Aerodynamic tumbling & rotational flutter:
      // Somersaulting pitch + rocking roll + fluttering yaw
      const pitch = localT * data.tumbleSpeed + Math.sin(localT * data.flutterFreq) * 0.75;
      const roll = Math.cos(localT * data.flutterFreq * 1.1) * 0.95;
      const yaw = Math.sin(localT * 0.65) * 1.2 + localT * 0.35;

      dummyPos.set(curX, Math.max(floorY + 0.02, curY), curZ);
      dummyQuat.setFromEuler(new THREE.Euler(pitch, yaw, roll, "YXZ"));
      dummyScale.set(visibilityScale, visibilityScale, visibilityScale);

      dummyMatrix.compose(dummyPos, dummyQuat, dummyScale);
      meshRef.current.setMatrixAt(i, dummyMatrix);
    }

    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  useFrame(({ clock }) => {
    if (!waterMeshRef.current) return;
    const time = clock.getElapsedTime();
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    restingLeaves.water.forEach((leaf, index) => {
      const drift = leaf.drift ?? new THREE.Vector3();
      const position = leaf.position.clone().addScaledVector(drift, time);
      position.y = WATER_LEVEL + 0.04 + Math.sin(time * 0.18 + (leaf.phase ?? 0)) * 0.006;
      quaternion.setFromEuler(leaf.rotation);
      quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(time * 0.12 + (leaf.phase ?? 0)) * 0.08));
      scale.set(leaf.scale, leaf.scale, leaf.scale);
      matrix.compose(position, quaternion, scale);
      waterMeshRef.current?.setMatrixAt(index, matrix);
    });
    waterMeshRef.current.instanceMatrix.needsUpdate = true;
  });

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      geometry.dispose();
      restingGeometry.dispose();
      material.dispose();
    };
  }, [geometry, restingGeometry, material]);

  return (
    <>
      <instancedMesh ref={meshRef} args={[geometry, material, LEAF_COUNT]} frustumCulled={false} renderOrder={10} />
      <instancedMesh ref={groundMeshRef} args={[restingGeometry, material, restingLeaves.ground.length]} frustumCulled={false} renderOrder={10} />
      <instancedMesh ref={bridgeMeshRef} args={[restingGeometry, material, restingLeaves.bridge.length]} frustumCulled={false} renderOrder={10} />
      <instancedMesh ref={waterMeshRef} args={[restingGeometry, material, restingLeaves.water.length]} frustumCulled={false} renderOrder={10} />
    </>
  );
}
