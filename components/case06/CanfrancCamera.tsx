"use client";

import { useEffect, useMemo, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import { TerrainLocomotion, type TerrainWalkerHandle } from "../shared/TerrainLocomotion";
import { createEnvironmentAdapter } from "../shared/EnvironmentAdapter";
import { UNIFIED_LOCOMOTION } from "../shared/UnifiedLocomotion";
import FlashlightRig from "../shared/FlashlightRig";
import { canfrancBlocked } from "./canfrancCollision";
import { canfrancFloorHeight } from "./canfrancSpatialPlan";
import { CANFRANC_TRAVERSAL_SURFACES } from "./canfrancTraversalSurfaces";

export interface CanfrancCameraProps {
  inputBlocked?: boolean;
  spawnPoint?: {
    position: [number, number, number];
    yaw: number;
    pitch?: number;
  } | null;
}

const EYE = UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING;

/** Case 06 adapter for the shared player controller. */
export default function CanfrancCamera({
  inputBlocked = false,
  spawnPoint = {
    position: [-20.0, EYE, 8.0],
    yaw: -Math.PI / 2, // Facing east toward monumental station entrance
    pitch: 0.0,
  },
}: CanfrancCameraProps) {
  const { camera, gl, scene } = useThree();
  const walker = useRef<TerrainWalkerHandle | null>(null);

  const config = useMemo(() => {
    const spawn = spawnPoint?.position ?? [-20, EYE, 8];
    return createEnvironmentAdapter({
      caseId: "case-06",
      spawn: {
        x: spawn[0],
        z: spawn[2],
        yaw: spawnPoint?.yaw ?? -Math.PI / 2,
        pitch: spawnPoint?.pitch ?? 0,
      },
      floorHeight: (x, z, previous) => canfrancFloorHeight(x, z, previous),
      blocked: (x, z, feetY) => canfrancBlocked(x, z, 0.32, feetY),
      bounds: { minX: -29.0, maxX: 39.5, minZ: -125.0, maxZ: 125.0, minY: -20 },
      surfaces: CANFRANC_TRAVERSAL_SURFACES,
    });
  }, [spawnPoint]);

  // Photography bridge used by the case's capture tooling.
  useEffect(() => {
    const api = {
      teleport: (x: number, y: number, z: number, yRot = 0, pRot = 0) => {
        walker.current?.setPose(x, z, yRot, pRot, 0, y - EYE);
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
        programs: gl.info.programs?.length ?? 0,
        position: camera.position.toArray(),
        fov: (camera as THREE.PerspectiveCamera).fov,
      }),
      capture: () => {
        gl.render(scene, camera);
        return gl.domElement.toDataURL("image/png");
      },
      photo: (position: [number, number, number], target: [number, number, number], fov = 58) => {
        const inspection = new THREE.PerspectiveCamera(
          fov,
          gl.domElement.width / gl.domElement.height,
          0.08,
          240,
        );
        inspection.position.fromArray(position);
        inspection.lookAt(...target);
        inspection.updateMatrixWorld();
        gl.render(scene, inspection);
        return gl.domElement.toDataURL("image/png");
      },
    };
    (window as unknown as Record<string, unknown>).__canfrancCamera = api;
    return () => {
      delete (window as unknown as Record<string, unknown>).__canfrancCamera;
    };
  }, [camera, gl, scene]);

  return (
    <>
      <PerspectiveCamera makeDefault fov={58} near={0.08} far={240} />
      <TerrainLocomotion config={config} blocked={inputBlocked} diagnosticRef={walker} />
      <FlashlightRig
        enabled={true}
        waterInteraction={false}
        color={0xffeedd}
        intensity={720}
        distance={55}
        penumbra={0.92}
        decay={2.0}
        shadowDistance={36}
        useLensCookie={true}
        castShadow={true}
      />
    </>
  );
}
