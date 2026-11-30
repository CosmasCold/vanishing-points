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
  KALYRA_SPAWN,
  kalyraFloorHeight,
  resolveKalyraCollision,
} from "./kalyraLayout";

export interface KalyraCameraProps {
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

/** Case 15 adapter for the shared player controller. */
export default function KalyraCamera({
  inputBlocked = false,
  onReturnToArchive,
  onPose,
  spawnPoint,
}: KalyraCameraProps) {
  const { camera, gl, scene } = useThree();
  const walker = useRef<TerrainWalkerHandle | null>(null);

  const config = useMemo(() => {
    const spawn = spawnPoint?.position ?? KALYRA_SPAWN.position;
    return createEnvironmentAdapter({
      caseId: "case-15",
      spawn: {
        x: spawn[0],
        z: spawn[2],
        yaw: spawnPoint?.yaw ?? KALYRA_SPAWN.yaw,
        pitch: spawnPoint?.pitch ?? KALYRA_SPAWN.pitch,
      },
      // The layout resolves storeys from the current eye height.
      floorHeight: (x, z, previous) => kalyraFloorHeight(x, z, (previous ?? 0) + EYE),
      resolveCollision: (x, z, feetY) => {
        _probe.set(x, 0, z);
        resolveKalyraCollision(_probe, 0.38, feetY);
        return { x: _probe.x, z: _probe.z };
      },
      bounds: { minX: -120, maxX: 140, minZ: -90, maxZ: 200, minY: -25 },
      onInteract: () => onReturnToArchive?.(),
    });
  }, [spawnPoint, onReturnToArchive]);

  useEffect(() => {
    const api = {
      teleport: (x: number, y: number, z: number, yRot = 0, pRot = 0, floorOverride?: number) => {
        walker.current?.setPose(x, z, yRot, pRot, 0, floorOverride ?? y - EYE);
      },
      getPosition: () => walker.current?.getPose(),
      getPose: () => walker.current?.getPose(),
      floorHeight: kalyraFloorHeight,
      camera,
      gl,
      scene,
    };
    (window as unknown as Record<string, unknown>).__kalyraCamera = api;
    return () => {
      delete (window as unknown as Record<string, unknown>).__kalyraCamera;
    };
  }, [camera, gl, scene]);

  return (
    <>
      <PerspectiveCamera
        makeDefault
        fov={55}
        near={0.08}
        far={1200}
        position={[KALYRA_SPAWN.position[0], KALYRA_SPAWN.position[1], KALYRA_SPAWN.position[2]]}
      />
      <TerrainLocomotion
        config={config}
        blocked={inputBlocked}
        diagnosticRef={walker}
        onPose={(x, z, yaw, _pitch, floor) => onPose?.({ x, y: floor + EYE, z, feetY: floor, yaw })}
      />
      <FlashlightRig />
    </>
  );
}
