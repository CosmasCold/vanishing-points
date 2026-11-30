"use client";

import { useEffect, useMemo, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import { TerrainLocomotion, type TerrainWalkerHandle } from "../shared/TerrainLocomotion";
import { createEnvironmentAdapter } from "../shared/EnvironmentAdapter";
import { UNIFIED_LOCOMOTION } from "../shared/UnifiedLocomotion";
import FlashlightRig from "../shared/FlashlightRig";
import {
  VEYRSK_LAMP_POSITION,
  VEYRSK_SPAWN,
  veyrskFloorHeight,
  resolveVeyrskCollision,
} from "./veyrskLayout";

export interface VeyrskCameraProps {
  inputBlocked?: boolean;
  onReturnToArchive?: () => void;
  onPose?: (pose: { x: number; y: number; z: number; feetY: number; yaw: number }) => void;
  onInteract?: () => void;
  spawnPoint?: {
    position: [number, number, number];
    yaw: number;
    pitch?: number;
  } | null;
}

const _probe = new THREE.Vector3();
const EYE = UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING;

/**
 * Case 13 adapter for the shared player controller. Movement, acceleration,
 * crouch, gait, sidling, balancing, falling, landing and pointer lock are all
 * owned by TerrainLocomotion; this file only declares Veyrsk's geometry.
 */
export default function VeyrskCamera({
  inputBlocked = false,
  onReturnToArchive,
  onPose,
  onInteract,
  spawnPoint,
}: VeyrskCameraProps) {
  const { camera, gl, scene } = useThree();
  const walker = useRef<TerrainWalkerHandle | null>(null);

  const config = useMemo(() => {
    const spawn = spawnPoint?.position ?? [
      VEYRSK_SPAWN.position[0],
      veyrskFloorHeight(VEYRSK_SPAWN.position[0], VEYRSK_SPAWN.position[2]) + EYE,
      VEYRSK_SPAWN.position[2],
    ];
    return createEnvironmentAdapter({
      caseId: "case-13",
      spawn: {
        x: spawn[0],
        z: spawn[2],
        yaw: spawnPoint?.yaw ?? VEYRSK_SPAWN.yaw,
        pitch: spawnPoint?.pitch ?? VEYRSK_SPAWN.pitch,
      },
      // The layout distinguishes storeys by the current body height.
      floorHeight: (x, z, previous) => veyrskFloorHeight(x, z, (previous ?? 0) + EYE),
      resolveCollision: (x, z, feetY) => {
        _probe.set(x, 0, z);
        resolveVeyrskCollision(_probe, 0.32, feetY);
        return { x: _probe.x, z: _probe.z };
      },
      bounds: { minX: -80, maxX: 80, minZ: -170, maxZ: 240, minY: -20 },
      onInteract: ({ x, z }) => {
        const distLamp = Math.hypot(x - VEYRSK_LAMP_POSITION[0], z - VEYRSK_LAMP_POSITION[2]);
        if (distLamp < 5.0) {
          if (document.pointerLockElement) document.exitPointerLock?.();
          onReturnToArchive?.();
        } else {
          onInteract?.();
        }
      },
    });
  }, [spawnPoint, onReturnToArchive, onInteract]);

  // Development / performance telemetry bridge (unchanged call shape).
  useEffect(() => {
    const api = {
      teleport: (x: number, y: number, z: number, yRot = 0, pRot = 0, floorOverride?: number) => {
        walker.current?.setPose(x, z, yRot, pRot, 0, floorOverride ?? y - EYE);
      },
      getPosition: () => walker.current?.getPose(),
      getPose: () => walker.current?.getPose(),
      camera,
      gl,
      scene,
      stats: () => ({
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        programs: gl.info.programs ? gl.info.programs.length : -1,
        position: camera.position.toArray(),
        pose: walker.current?.getPose(),
      }),
    };
    (window as unknown as Record<string, unknown>).__veyrskCamera = api;
    return () => {
      delete (window as unknown as Record<string, unknown>).__veyrskCamera;
    };
  }, [camera, gl, scene]);

  return (
    <>
      <PerspectiveCamera
        makeDefault
        fov={55}
        near={0.08}
        far={1200}
        position={[VEYRSK_SPAWN.position[0], VEYRSK_SPAWN.position[1], VEYRSK_SPAWN.position[2]]}
      />
      <TerrainLocomotion
        config={config}
        blocked={inputBlocked}
        diagnosticRef={walker}
        onPose={(x, z, yaw, pitch, floor) =>
          onPose?.({
            x,
            y: floor + EYE,
            z,
            feetY: floor,
            yaw,
            pitch,
          } as { x: number; y: number; z: number; feetY: number; yaw: number })
        }
      />
      <FlashlightRig />
    </>
  );
}
