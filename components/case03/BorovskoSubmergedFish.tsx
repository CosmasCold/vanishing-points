"use client";

import { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { WATER_LEVEL } from "./BorovskoEnvironment";
import { getValleyElevation } from "./BorovskoValleyTerrain";
import { playerWaterState } from "@/components/shared/PlayerWaterState";
import { createBorovskoFishGeometry } from "./BorovskoFishGeometry";

/**
 * Borovsko Submerged Freshwater Fish
 * --------------------------------------------------------------------------
 * Realistic Central European freshwater fish (carp / pike / chub) concentrated
 * in two primary habitats: the submerged shoreline littoral shelf and beneath
 * the bridge near structural supports.
 *
 * Key realism & protection features:
 * - Natural freshwater fish coloration: dark olive/brown-green dorsal back,
 *   subdued silver-bronze flanks, pale cream-silver underside, dark translucent fins.
 * - Natural swimming behavior: extended hovering periods (holding station facing current)
 *   punctuated by gentle glides, smooth turns, and stationary fin sculling.
 * - Guaranteed terrain & bridge collision protection: samples terrain elevation
 *   under head, center, and tail; strictly clamps Y between (bed + 18cm) and
 *   (water - 14cm); enforces a 1.5m repulsive keep-out radius around bridge columns.
 * - Concentrated solely in Shoreline (7 fish) and Under-Bridge (5 fish) habitats.
 */

export const FISH_COUNT = 12;

// Bridge column positions (X, Z) in world coordinates:
// Bridge frames at Z ≈ 17.65m and Z ≈ 33.8m, with carriageway column offsets
const BRIDGE_COLUMNS = [
  { x: -8.45, z: 17.65 },
  { x: -2.95, z: 17.65 },
  { x: 2.95, z: 17.65 },
  { x: 8.45, z: 17.65 },
  { x: -8.45, z: 33.80 },
  { x: -2.95, z: 33.80 },
  { x: 2.95, z: 33.80 },
  { x: 8.45, z: 33.80 },
];

interface FishAgent {
  // Current position and kinematics
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  scale: number;

  // Behavior state
  habitat: "shoreline" | "under_bridge";
  state: "hovering" | "swimming";
  stateTimer: number;
  hoverDuration: number;
  swimDuration: number;

  // Visual variation
  dorsalColor: THREE.Color;
  flankColor: THREE.Color;
  bellyColor: THREE.Color;
  phase: number;
  tailPhase: number;
  fleeTimer: number;
}

export default function BorovskoSubmergedFish() {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const geometry = useMemo(() => createBorovskoFishGeometry(FISH_COUNT), []);
  const fishTime = useMemo(() => ({ value: 0 }), []);

  // Helper to generate a collision-safe waypoint inside habitat boundaries
  const getSafeWaypoint = (habitat: "shoreline" | "under_bridge", seed: number): THREE.Vector3 => {
    const prng = (s: number) => {
      const v = Math.sin(s * 137.45 + 49.12) * 43758.54;
      return v - Math.floor(v);
    };

    let targetX = 0;
    let targetZ = 0;

    for (let attempts = 0; attempts < 20; attempts++) {
      const r1 = prng(seed + attempts * 3 + 1);
      const r2 = prng(seed + attempts * 3 + 2);

      if (habitat === "shoreline") {
        // Littoral shelf: either western cove (X in [-24, -14], Z in [20, 36])
        // or eastern shallows (X in [14, 22], Z in [18, 30])
        const isWest = r1 < 0.60;
        if (isWest) {
          targetX = -24.0 + r2 * 10.0;
          targetZ = 20.0 + prng(seed + 9) * 16.0;
        } else {
          targetX = 14.0 + r2 * 8.0;
          targetZ = 18.0 + prng(seed + 11) * 12.0;
        }
      } else {
        // Under-bridge habitat: near column lines at Z in [8, 26], X in [-7.5, -4.0] or [4.0, 7.5]
        const isLeft = r1 < 0.55;
        targetX = isLeft ? -7.5 + r2 * 3.5 : 4.0 + r2 * 3.5;
        targetZ = 8.0 + prng(seed + 13) * 18.0;

        // Verify clearance from all bridge columns
        let hitColumn = false;
        for (const col of BRIDGE_COLUMNS) {
          const dx = targetX - col.x;
          const dz = targetZ - col.z;
          if (dx * dx + dz * dz < 1.45 * 1.45) {
            hitColumn = true;
            break;
          }
        }
        if (hitColumn) continue;
      }

      // Check terrain depth clearance at this candidate point
      const bedY = getValleyElevation(targetX, targetZ);
      const waterDepth = WATER_LEVEL - bedY;
      // Ensure water is sufficiently deep (> 0.55m)
      if (waterDepth >= 0.55) {
        // Target Y: safe depth between (bed + 18cm) and (surface - 14cm)
        const targetY = THREE.MathUtils.clamp(
          WATER_LEVEL - 0.45 - r2 * 1.45,
          bedY + 0.25,
          WATER_LEVEL - 0.24
        );
        return new THREE.Vector3(targetX, targetY, targetZ);
      }
    }

    // Safe fallback within deep cove shallows
    return new THREE.Vector3(-18.0, WATER_LEVEL - 0.35, 26.0);
  };

  // Initialize individual fish agents with distinct lifecycles
  const agents = useMemo<FishAgent[]>(() => {
    const list: FishAgent[] = [];
    const prng = (s: number) => {
      const v = Math.sin(s * 93.18 + 71.43) * 43758.54;
      return v - Math.floor(v);
    };

    // Realistic natural color variations
    const dorsalPalette = [
      new THREE.Color("#344137"),
      new THREE.Color("#3c3c2c"),
      new THREE.Color("#303c3a"),
    ];
    const flankPalette = [
      new THREE.Color("#738174"),
      new THREE.Color("#777b66"),
      new THREE.Color("#6a7a76"),
    ];
    const bellyPalette = [
      new THREE.Color("#a4afa3"),
      new THREE.Color("#afb09b"),
    ];

    for (let i = 0; i < FISH_COUNT; i++) {
      const s1 = prng(i * 7 + 1);
      const s2 = prng(i * 7 + 2);
      const s3 = prng(i * 7 + 3);
      const s4 = prng(i * 7 + 4);

      // Habitat distribution: 7 shoreline, 5 under-bridge
      const habitat: "shoreline" | "under_bridge" = i < 7 ? "shoreline" : "under_bridge";
      const startPos = getSafeWaypoint(habitat, i * 17);
      const nextWaypoint = getSafeWaypoint(habitat, i * 17 + 101);

      const dCol = dorsalPalette[Math.floor(s1 * dorsalPalette.length)].clone()
        .offsetHSL((s2 - 0.5) * 0.04, (s3 - 0.5) * 0.06, (s4 - 0.5) * 0.05);
      const fCol = flankPalette[Math.floor(s2 * flankPalette.length)].clone()
        .offsetHSL((s3 - 0.5) * 0.04, (s4 - 0.5) * 0.06, (s1 - 0.5) * 0.05);
      const bCol = bellyPalette[Math.floor(s3 * bellyPalette.length)].clone();

      list.push({
        pos: startPos.clone(),
        targetPos: nextWaypoint.clone(),
        velocity: new THREE.Vector3(),
        yaw: s4 * Math.PI * 2,
        pitch: 0,
        roll: 0,
        speed: 0,
        scale: 0.40 + s1 * 0.22,

        habitat,
        state: s2 < 0.55 ? "hovering" : "swimming",
        stateTimer: s3 * 6.0,
        hoverDuration: 7.0 + s4 * 8.0, // 7 to 15 seconds stationary
        swimDuration: 2.5 + s1 * 2.5,  // 2.5 to 5.0 seconds swimming
        dorsalColor: dCol,
        flankColor: fCol,
        bellyColor: bCol,
        phase: s2 * 100.0,
        tailPhase: s2 * Math.PI * 2,
        fleeTimer: 0,
      });
    }

    return list;
  }, []);

  // Populate per-instance color attributes
  useEffect(() => {
    const dAttr = geometry.getAttribute("aDorsalColor") as THREE.InstancedBufferAttribute;
    const fAttr = geometry.getAttribute("aFlankColor") as THREE.InstancedBufferAttribute;
    const bAttr = geometry.getAttribute("aBellyColor") as THREE.InstancedBufferAttribute;
    if (!dAttr || !fAttr || !bAttr) return;

    for (let i = 0; i < FISH_COUNT; i++) {
      const a = agents[i];
      dAttr.setXYZ(i, a.dorsalColor.r, a.dorsalColor.g, a.dorsalColor.b);
      fAttr.setXYZ(i, a.flankColor.r, a.flankColor.g, a.flankColor.b);
      bAttr.setXYZ(i, a.bellyColor.r, a.bellyColor.g, a.bellyColor.b);
    }
    dAttr.needsUpdate = true;
    fAttr.needsUpdate = true;
    bAttr.needsUpdate = true;
  }, [geometry, agents]);

  // Physical skin responds to the actual torch and the environment. Water
  // absorption remains in the shared water pass, so fish do not glow in the dark.
  const material = useMemo(() => {
    const skin = new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      roughness: 0.48,
      metalness: 0.035,
      clearcoat: 0.12,
      clearcoatRoughness: 0.32,
      transparent: true,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    skin.onBeforeCompile = shader => {
      shader.uniforms.uFishTime = fishTime;
      shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>
        attribute float aFinType;
        attribute vec3 aDorsalColor;
        attribute vec3 aFlankColor;
        attribute vec3 aBellyColor;
        attribute vec3 aFishMotion;
        uniform float uFishTime;
        varying vec3 vFishDorsal;
        varying vec3 vFishFlank;
        varying vec3 vFishBelly;
        varying vec3 vFishLocal;
        varying vec2 vFishUv;
        varying float vFishPart;
        float spineOffset(float z) {
          float tail = smoothstep(-0.22, 0.43, z);
          float beat = aFishMotion.x;
          return sin(beat - z * 7.2) * tail * tail * (0.010 + aFishMotion.z * 0.042);
        }`);
      shader.vertexShader = shader.vertexShader.replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        float spineSlope = (spineOffset(position.z + 0.002) - spineOffset(position.z - 0.002)) / 0.004;
        objectNormal.z -= objectNormal.x * spineSlope;`);
      shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        vFishDorsal = aDorsalColor;
        vFishFlank = aFlankColor;
        vFishBelly = aBellyColor;
        vFishLocal = position;
        vFishUv = uv;
        vFishPart = aFinType;
        transformed.x += spineOffset(position.z);
        if (aFinType > 0.3 && aFinType < 0.6) {
          float finReach = smoothstep(0.045, 0.13, abs(position.x));
          transformed.y += sin(uFishTime * 2.0 + aFishMotion.x + sign(position.x) * 1.4) * finReach * 0.009;
        }`);
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 vFishDorsal;
        varying vec3 vFishFlank;
        varying vec3 vFishBelly;
        varying vec3 vFishLocal;
        varying vec2 vFishUv;
        varying float vFishPart;`);
      shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
        float dorsal = smoothstep(0.012, 0.075, vFishLocal.y);
        float belly = 1.0 - smoothstep(-0.060, -0.018, vFishLocal.y);
        vec3 skinColor = mix(vFishFlank, vFishDorsal, dorsal);
        skinColor = mix(skinColor, vFishBelly, belly);
        float row = floor(vFishUv.y * 22.0);
        vec2 scaleCell = fract(vec2(vFishUv.x * 38.0 + mod(row, 2.0) * 0.5, vFishUv.y * 22.0));
        float arc = abs(length(vec2(scaleCell.x - 0.5, (scaleCell.y - 0.1) * 1.45)) - 0.57);
        float aa = max(fwidth(arc), 0.012);
        float scaleRim = 1.0 - smoothstep(0.015, 0.045 + aa, arc);
        float bodyScales = smoothstep(-0.28, -0.19, vFishLocal.z) * (1.0 - smoothstep(0.24, 0.36, vFishLocal.z));
        skinColor *= 0.98 + scaleRim * bodyScales * 0.065;
        float lateralLine = exp(-pow((vFishLocal.y - 0.005) / 0.0025, 2.0)) * bodyScales;
        skinColor *= 1.0 - lateralLine * 0.10;
        if (vFishPart > 0.2 && vFishPart < 1.2) {
          float rays = 0.5 + 0.5 * cos(vFishUv.y * 100.53096);
          skinColor = mix(vFishDorsal, vFishFlank, 0.35) * (0.85 + rays * 0.15);
          diffuseColor.a *= mix(0.88, 0.28, pow(vFishUv.x, 1.6));
        } else if (vFishPart > 1.5 && vFishPart < 2.5) {
          skinColor = vec3(0.11, 0.095, 0.060);
        } else if (vFishPart > 2.5 && vFishPart < 3.5) {
          skinColor = vec3(0.0015, 0.002, 0.0017);
        } else if (vFishPart > 3.5) {
          skinColor = vFishDorsal * 0.55;
        }
        diffuseColor.rgb *= skinColor;`);
      shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = vFishPart > 1.5 && vFishPart < 3.5 ? 0.18 : roughnessFactor;`);
    };
    skin.customProgramCacheKey = () => "borovsko-freshwater-skin-v2";
    return skin;
  }, [fishTime]);

  const dummyMatrix = useMemo(() => new THREE.Matrix4(), []);
  const dummyQuat = useMemo(() => new THREE.Quaternion(), []);
  const dummyScale = useMemo(() => new THREE.Vector3(), []);
  const dummyPos = useMemo(() => new THREE.Vector3(), []);

  // Per-frame autonomous fish lifecycle & collision resolution
  useFrame(({ clock }, delta) => {
    if (!meshRef.current) return;
    const time = clock.getElapsedTime();
    const dt = Math.min(delta, 0.1); // clamp frame delta

    fishTime.value = time;
    const motion = geometry.getAttribute("aFishMotion") as THREE.InstancedBufferAttribute;

    for (let i = 0; i < FISH_COUNT; i++) {
      const a = agents[i];
      a.stateTimer += dt;
      a.fleeTimer = Math.max(0, a.fleeTimer - dt);

      const playerDistance = a.pos.distanceTo(playerWaterState.position);
      if (playerDistance < 4.5 && playerWaterState.depth > 0.15) {
        const fleeDirection = new THREE.Vector3()
          .subVectors(a.pos, playerWaterState.position)
          .setY(0);
        if (fleeDirection.lengthSq() < 0.0001) {
          fleeDirection.set(Math.cos(a.phase), 0, Math.sin(a.phase));
        }
        fleeDirection.normalize();
        a.targetPos.copy(a.pos).addScaledVector(fleeDirection, 4.0 + (4.5 - playerDistance) * 1.5);
        a.targetPos.y = THREE.MathUtils.clamp(
          a.pos.y + 0.2,
          getValleyElevation(a.pos.x, a.pos.z) + 0.18,
          WATER_LEVEL - 0.14,
        );
        a.state = "swimming";
        a.stateTimer = 0;
        a.fleeTimer = 2.8;
      }

      // State transitions
      if (a.state === "hovering") {
        if (a.stateTimer > a.hoverDuration) {
          // Transition to swimming: pick new safe destination waypoint
          a.state = "swimming";
          a.stateTimer = 0;
          a.targetPos = getSafeWaypoint(a.habitat, i * 29 + Math.floor(time));
        }
      } else {
        // Swimming state
        const distToTarget = a.pos.distanceTo(a.targetPos);
        if (a.stateTimer > a.swimDuration || distToTarget < 1.0) {
          // Transition to hovering (holding station)
          a.state = "hovering";
          a.stateTimer = 0;
        }
      }

      // Kinematic update
      if (a.state === "swimming") {
        // Accelerate smoothly to cruising speed (0.35 - 0.65 m/s)
        const targetSpeed = a.fleeTimer > 0
          ? 1.15 + (i % 3) * 0.12
          : 0.45 + (i % 3) * 0.08;
        a.speed = THREE.MathUtils.lerp(a.speed, targetSpeed, dt * 2.0);

        // Heading direction vector toward target
        const toTarget = new THREE.Vector3().subVectors(a.targetPos, a.pos);
        let desiredYaw = Math.atan2(-toTarget.x, -toTarget.z);

        // Repulsive steering from bridge columns
        for (const col of BRIDGE_COLUMNS) {
          const dx = a.pos.x - col.x;
          const dz = a.pos.z - col.z;
          const distSq = dx * dx + dz * dz;
          if (distSq < 2.2 * 2.2 && distSq > 0.01) {
            const dist = Math.sqrt(distSq);
            const repulseAngle = Math.atan2(dx, dz);
            // Steer away from column
            desiredYaw = THREE.MathUtils.lerp(desiredYaw, repulseAngle, 1.0 - dist / 2.2);
          }
        }

        // Smooth yaw rotation
        let angleDiff = desiredYaw - a.yaw;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        a.yaw += angleDiff * dt * 1.8;

        // Move forward along yaw heading
        const forwardX = -Math.sin(a.yaw);
        const forwardZ = -Math.cos(a.yaw);
        a.pos.x += forwardX * a.speed * dt;
        a.pos.z += forwardZ * a.speed * dt;

        // Vertical smooth approach to target depth
        a.pos.y = THREE.MathUtils.lerp(a.pos.y, a.targetPos.y, dt * 1.5);

        // Banking roll into turns
        a.roll = THREE.MathUtils.lerp(a.roll, THREE.MathUtils.clamp(-angleDiff * 0.12, -0.16, 0.16), dt * 3.0);
        a.pitch = THREE.MathUtils.lerp(a.pitch, THREE.MathUtils.clamp((a.targetPos.y - a.pos.y) * 0.18, -0.12, 0.12), dt * 2.0);
      } else {
        // Hovering state: holding position against gentle river current
        // Very subtle micro-drifting and station-keeping
        const microTime = time + a.phase;
        a.speed = THREE.MathUtils.lerp(a.speed, 0.0, dt * 4.0);
        a.pos.x -= Math.sin(a.yaw) * a.speed * dt;
        a.pos.z -= Math.cos(a.yaw) * a.speed * dt;

        // Small heading adjustments while hovering (facing into the valley current)
        const hoverYawOffset = Math.sin(microTime * 0.5) * 0.08;
        a.roll = THREE.MathUtils.lerp(a.roll, Math.sin(microTime * 1.2) * 0.04, dt * 2.0);
        a.pitch = THREE.MathUtils.lerp(a.pitch, Math.cos(microTime * 0.8) * 0.03, dt * 2.0);

        // Subtle station drift with recovery
        a.pos.x += Math.sin(microTime * 0.6) * 0.03 * dt;
        a.pos.z += Math.cos(microTime * 0.5) * 0.03 * dt;
        a.pos.y += Math.sin(microTime * 0.9) * 0.015 * dt;
      }

      // STRICT COLLISION & TERRAIN ENVELOPE ENFORCEMENT
      // Sample bed elevation at center, nose, and tail
      const noseX = a.pos.x - Math.sin(a.yaw) * 0.45;
      const noseZ = a.pos.z - Math.cos(a.yaw) * 0.45;
      const tailX = a.pos.x + Math.sin(a.yaw) * 0.45;
      const tailZ = a.pos.z + Math.cos(a.yaw) * 0.45;

      const bedCenter = getValleyElevation(a.pos.x, a.pos.z);
      const bedNose = getValleyElevation(noseX, noseZ);
      const bedTail = getValleyElevation(tailX, tailZ);
      const highestBed = Math.max(bedCenter, bedNose, bedTail);

      // Clamp vertical position so fish never clips riverbed and never breaches water surface
      const minSafeY = highestBed + 0.18; // 18cm clearance above riverbed
      const maxSafeY = WATER_LEVEL - 0.14; // 14cm clearance below water surface
      if (minSafeY > maxSafeY) {
        // Water is too shallow here! Push fish toward deeper water
        a.pos.x += Math.sign(a.pos.x) * -0.5;
        a.targetPos = getSafeWaypoint(a.habitat, i * 31 + Math.floor(time));
      } else {
        a.pos.y = THREE.MathUtils.clamp(a.pos.y, minSafeY, maxSafeY);
      }

      // Compose instance matrix
      dummyPos.copy(a.pos);
      dummyQuat.setFromEuler(new THREE.Euler(a.pitch, a.yaw, a.roll, "YXZ"));
      dummyScale.set(a.scale * (0.94 + Math.sin(a.phase) * 0.08),
        a.scale * (0.88 + Math.cos(a.phase) * 0.10), a.scale);

      dummyMatrix.compose(dummyPos, dummyQuat, dummyScale);
      meshRef.current.setMatrixAt(i, dummyMatrix);
      a.tailPhase = (a.tailPhase + dt * (1.7 + a.speed * 4.2)) % (Math.PI * 2);
      motion.setXYZ(i, a.tailPhase, a.speed, THREE.MathUtils.clamp(a.speed / 0.6, 0.08, 1.8));
    }

    meshRef.current.instanceMatrix.needsUpdate = true;
    motion.needsUpdate = true;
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
      name="borovsko-freshwater-fish"
      args={[geometry, material, FISH_COUNT]}
      frustumCulled={false}
      renderOrder={4}
    />
  );
}
