"use client";

import { useEffect, useMemo, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import { TerrainLocomotion, type TerrainWalkerHandle } from "../shared/TerrainLocomotion";
import { createEnvironmentAdapter } from "../shared/EnvironmentAdapter";
import { UNIFIED_LOCOMOTION } from "../shared/UnifiedLocomotion";
import FlashlightRig from "../shared/FlashlightRig";
import {
  NARA_BOUNDS,
  NARA_SPAWN,
  naraFloorHeight,
  resolveNaraCollision,
} from "./naraLayout";

export interface NaraDreamlandCameraProps {
  inputBlocked?: boolean;
  onReturnToArchive?: () => void;
  onPose?: (pose: { x: number; y: number; z: number; feetY: number; yaw: number }) => void;
  spawnPoint?: {
    position: [number, number, number];
    yaw: number;
    pitch?: number;
  } | null;
}

const EYE = UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING;

/** Case 11 adapter for the shared player controller. */
export default function NaraDreamlandCamera({
  inputBlocked = false,
  onReturnToArchive,
  onPose,
  spawnPoint,
}: NaraDreamlandCameraProps) {
  const { camera, gl, scene } = useThree();
  const walker = useRef<TerrainWalkerHandle | null>(null);

  const config = useMemo(() => {
    const spawn = spawnPoint?.position ?? NARA_SPAWN.position;
    return createEnvironmentAdapter({
      caseId: "case-11",
      spawn: {
        x: spawn[0],
        z: spawn[2],
        yaw: spawnPoint?.yaw ?? NARA_SPAWN.yaw,
        pitch: spawnPoint?.pitch ?? NARA_SPAWN.pitch,
      },
      floorHeight: (x, z, previous) => naraFloorHeight(x, z, previous),
      resolveCollision: (x, z, feetY) => resolveNaraCollision(x, z, feetY, 0.38),
      bounds: { ...NARA_BOUNDS, minY: -30 },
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
      camera,
      gl,
      scene,
    };
    (window as unknown as Record<string, unknown>).__naraCamera = api;
    return () => {
      delete (window as unknown as Record<string, unknown>).__naraCamera;
    };
  }, [camera, gl, scene]);

  return (
    <>
      <PerspectiveCamera
        makeDefault
        fov={58}
        near={0.08}
        far={1200}
        position={[NARA_SPAWN.position[0], NARA_SPAWN.position[1] + EYE, NARA_SPAWN.position[2]]}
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
