"use client";

import { useEffect, useMemo, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import { TerrainLocomotion, type TerrainWalkerHandle } from "../shared/TerrainLocomotion";
import { createEnvironmentAdapter } from "../shared/EnvironmentAdapter";
import { UNIFIED_LOCOMOTION } from "../shared/UnifiedLocomotion";
import FlashlightRig from "../shared/FlashlightRig";
import {
  FALKENRUH_SPAWN,
  falkenruhFloorHeight,
  resolveFalkenruhCollision,
} from "./falkenruhLayout";

export interface FalkenruhCameraProps {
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

/** Case 02 adapter for the shared player controller. */
export default function FalkenruhCamera({
  inputBlocked = false,
  onReturnToArchive,
  onPose,
  spawnPoint,
}: FalkenruhCameraProps) {
  const { camera, gl, scene } = useThree();
  const walker = useRef<TerrainWalkerHandle | null>(null);

  const config = useMemo(() => {
    const spawn = spawnPoint?.position ?? FALKENRUH_SPAWN.position;
    return createEnvironmentAdapter({
      caseId: "case-02",
      spawn: {
        x: spawn[0],
        z: spawn[2],
        yaw: spawnPoint?.yaw ?? FALKENRUH_SPAWN.yaw,
        pitch: spawnPoint?.pitch ?? FALKENRUH_SPAWN.pitch,
      },
      // The layout selects storeys from the current body height.
      floorHeight: (x, z, previous) => falkenruhFloorHeight(x, z, (previous ?? 0) + EYE),
      resolveCollision: (x, z, feetY) => {
        const [rx, rz] = resolveFalkenruhCollision(x, z, 0.38, feetY);
        return { x: rx, z: rz };
      },
      bounds: { minX: -140, maxX: 140, minZ: -40, maxZ: 220, minY: -20 },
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
    (window as unknown as Record<string, unknown>).__falkenruhCamera = api;
    return () => {
      delete (window as unknown as Record<string, unknown>).__falkenruhCamera;
    };
  }, [camera, gl, scene]);

  return (
    <>
      <PerspectiveCamera
        makeDefault
        fov={55}
        near={0.08}
        far={1200}
        position={[FALKENRUH_SPAWN.position[0], FALKENRUH_SPAWN.position[1], FALKENRUH_SPAWN.position[2]]}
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
