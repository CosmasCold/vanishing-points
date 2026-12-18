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
  KAMEN_LAMP_POSITION,
  KAMEN_SPAWN,
  kamenFloorHeight,
  resolveKamenCollision,
} from "./kamenLayout";

export interface KamenCameraProps {
  inputBlocked?: boolean;
  onReturnToArchive?: () => void;
  onPose?: (pose: { x: number; y: number; z: number; feetY: number; yaw: number }) => void;
  spawnPoint?: {
    position: [number, number, number];
    yaw: number;
    pitch?: number;
  } | null;
}

const _probe = new THREE.Vector3();
const EYE = UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING;

/** Case 12 adapter for the shared player controller. */
export default function KamenCamera({
  inputBlocked = false,
  onReturnToArchive,
  onPose,
  spawnPoint,
}: KamenCameraProps) {
  const { camera, gl, scene } = useThree();
  const walker = useRef<TerrainWalkerHandle | null>(null);

  const config = useMemo(() => {
    const spawn = spawnPoint?.position ?? KAMEN_SPAWN.position;
    return createEnvironmentAdapter({
      caseId: "case-12",
      spawn: {
        x: spawn[0],
        z: spawn[2],
        yaw: spawnPoint?.yaw ?? KAMEN_SPAWN.yaw,
        pitch: spawnPoint?.pitch ?? KAMEN_SPAWN.pitch,
      },
      floorHeight: (x, z, previous) => kamenFloorHeight(x, z, previous),
      resolveCollision: (x, z, feetY) => {
        const r = resolveKamenCollision(x, z, feetY, 0.36);
        _probe.set(r.x, 0, r.z);
        return { x: r.x, z: r.z };
      },
      bounds: { minX: -220, maxX: 220, minZ: -430, maxZ: 330, minY: -30 },
      onInteract: ({ x, z }) => {
        const d = Math.hypot(x - KAMEN_LAMP_POSITION[0], z - KAMEN_LAMP_POSITION[2]);
        if (d < 4.5 && onReturnToArchive) {
          if (document.pointerLockElement) document.exitPointerLock?.();
          onReturnToArchive();
        }
      },
    });
  }, [spawnPoint, onReturnToArchive]);

  useEffect(() => {
    const api = {
      teleport: (x: number, y: number, z: number, yRot = 0, pRot = 0, floorOverride?: number) => {
        walker.current?.setPose(x, z, yRot, pRot, 0, floorOverride ?? y - EYE);
      },
      getPosition: () => walker.current?.getPose(),
      getPose: () => walker.current?.getPose(),
      floorHeight: kamenFloorHeight,
      camera,
      gl,
      scene,
    };
    (window as unknown as Record<string, unknown>).__kamenCamera = api;
    return () => {
      delete (window as unknown as Record<string, unknown>).__kamenCamera;
    };
  }, [camera, gl, scene]);

  return (
    <>
      <PerspectiveCamera
        makeDefault
        fov={58}
        near={0.08}
        far={1200}
        position={[KAMEN_SPAWN.position[0], KAMEN_SPAWN.position[1] + EYE, KAMEN_SPAWN.position[2]]}
      />
      <TerrainLocomotion
        config={config}
        blocked={inputBlocked}
        diagnosticRef={walker}
        onPose={(x, z, yaw, _pitch, floor) => onPose?.({ x, y: floor + EYE, z, feetY: floor, yaw })}
      />
      <FlashlightRig waterInteraction={false} />
    </>
  );
}
