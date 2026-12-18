"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import { TerrainLocomotion, type TerrainWalkerHandle } from "../shared/TerrainLocomotion";
import { createEnvironmentAdapter } from "../shared/EnvironmentAdapter";
import { UNIFIED_LOCOMOTION } from "../shared/UnifiedLocomotion";
import FlashlightRig from "../shared/FlashlightRig";
import { getSharedInteractionManager } from "@/lib/framework/InteractionManager";
import {
  FALKENRUH_SPAWN,
  falkenruhFloorHeight,
  resolveFalkenruhCollision,
} from "./falkenruhLayout";

export interface FalkenruhCameraProps {
  inputBlocked?: boolean;
  onReturnToArchive?: () => void;
  onInteractableChange?: (id: string | null) => void;
  onPose?: (pose: { x: number; y: number; z: number; feetY: number; yaw: number }) => void;
  spawnPoint?: {
    position: [number, number, number];
    yaw: number;
    pitch?: number;
  } | null;
}

const EYE = UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING;

const CENTER_SCREEN_UV = new THREE.Vector2(0, 0);
const FOCUS_RANGE_METERS = 3.5;
const FOCUS_THROTTLE_SECONDS = 0.1;
const FOCUS_RECOLLECT_SECONDS = 1.5;

function collectFalkenruhInteractableMeshes(scene: THREE.Scene): THREE.Object3D[] {
  const result: THREE.Object3D[] = [];
  scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    let cursor: THREE.Object3D | null = node;
    while (cursor) {
      if (typeof cursor.userData.interactable === "string") {
        result.push(node);
        break;
      }
      cursor = cursor.parent;
    }
  });
  return result;
}

/**
 * Centre-screen focus tracker (Phase 6.1). Same pattern as StElmoCamera:
 * collect anchor meshes once (they are tagged with `userData.interactable`
 * in FalkenruhInvestigationAnchors), raycast from screen centre at a
 * throttled rate, walk ancestors for the id. Reporting only — E-key
 * dispatch still goes through TerrainLocomotion's existing interact path
 * into the shared InteractionManager, and InputManager remains the only
 * input authority, so no second input/raycast authority is introduced.
 */
function FalkenruhFocusTracker({
  blocked,
  onInteractableChange,
  focusedRef,
}: {
  blocked: boolean;
  onInteractableChange?: (id: string | null) => void;
  focusedRef: React.MutableRefObject<string | null>;
}) {
  const { camera, scene } = useThree();
  const meshesRef = useRef<THREE.Object3D[]>([]);
  const raycasterRef = useRef(new THREE.Raycaster());
  const clockRef = useRef(0);
  const recollectRef = useRef(0);
  const callbackRef = useRef(onInteractableChange);
  callbackRef.current = onInteractableChange;
  const report = (id: string | null) => {
    if (focusedRef.current === id) return;
    focusedRef.current = id;
    callbackRef.current?.(id);
  };

  useEffect(() => {
    meshesRef.current = collectFalkenruhInteractableMeshes(scene);
    const timers = [window.setTimeout(() => {
      meshesRef.current = collectFalkenruhInteractableMeshes(scene);
    }, 300), window.setTimeout(() => {
      meshesRef.current = collectFalkenruhInteractableMeshes(scene);
    }, 1200)];
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      report(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  useFrame((_, delta) => {
    clockRef.current += delta;
    recollectRef.current += delta;
    if (recollectRef.current >= FOCUS_RECOLLECT_SECONDS || meshesRef.current.length === 0) {
      recollectRef.current = 0;
      meshesRef.current = collectFalkenruhInteractableMeshes(scene);
    }
    if (clockRef.current < FOCUS_THROTTLE_SECONDS) return;
    clockRef.current = 0;
    if (blocked) {
      report(null);
      return;
    }
    camera.updateMatrixWorld();
    const raycaster = raycasterRef.current;
    raycaster.setFromCamera(CENTER_SCREEN_UV, camera);
    const hits = raycaster.intersectObjects(meshesRef.current, false);
    let next: string | null = null;
    for (const hit of hits) {
      if (hit.distance > FOCUS_RANGE_METERS) continue;
      let node: THREE.Object3D | null = hit.object;
      while (node) {
        const id = node.userData.interactable;
        if (typeof id === "string") {
          next = id;
          break;
        }
        node = node.parent;
      }
      if (next) break;
    }
    report(next);
  });
  return null;
}

/** Case 02 adapter for the shared player controller. */
export default function FalkenruhCamera({
  inputBlocked = false,
  onReturnToArchive,
  onInteractableChange,
  onPose,
  spawnPoint,
}: FalkenruhCameraProps) {
  const { camera, gl, scene } = useThree();
  const walker = useRef<TerrainWalkerHandle | null>(null);

  const focusedRef = useRef<string | null>(null);
  // TerrainLocomotion already owns the E-key path (bindings.interact +
  // canDispatchGameplayInteraction gate) and calls this adapter callback;
  // route it to the shared manager's focused dispatch instead of returning
  // to the Archive unconditionally. With no focused target this is a no-op;
  // the return lamp is itself a registered target (anchor-arrival-lamp).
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
      onInteract: () => {
        getSharedInteractionManager().dispatchFocused();
      },
    });
  }, [spawnPoint]);

  useEffect(() => {
    const api = {
      teleport: (x: number, y: number, z: number, yRot = 0, pRot = 0, floorOverride?: number) => {
        walker.current?.setPose(x, z, yRot, pRot, 0, floorOverride ?? y - EYE);
      },
      getPosition: () => walker.current?.getPose(),
      getPose: () => walker.current?.getPose(),
      getFocusedInteractable: () => focusedRef.current,
      getFocusedTargetId: () => getSharedInteractionManager().getFocusedTargetId(),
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
        fov={58}
        near={0.08}
        far={1200}
        position={[FALKENRUH_SPAWN.position[0], FALKENRUH_SPAWN.position[1], FALKENRUH_SPAWN.position[2]]}
      />
      <FalkenruhFocusTracker blocked={inputBlocked} onInteractableChange={onInteractableChange} focusedRef={focusedRef} />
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
