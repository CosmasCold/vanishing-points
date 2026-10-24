"use client";

import { PerspectiveCamera, useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import styles from "./ArchiveShell.module.css";
import { recordPhysicalInteraction } from "@/lib/investigation/physicalInteraction";
import { useGameStore } from "@/stores/gameStore";
import ArchiveCorridorNetwork from "./corridor/ArchiveCorridorNetwork";
import ArchivePostProcessing from "./ArchivePostProcessing";
import ArchiveEnvironmentProbe from "./ArchiveEnvironmentProbe";
import { getArchiveLampCookieTexture } from "./shaders/archiveLightCookies";
import { deepDisposeScene } from "@/lib/sceneDisposer";
import FirstPersonHands from "@/components/shared/FirstPersonHands";
import {
  ROOM_FLOOR_Y,
  ROOM_WIDTH,
  ROOM_HEIGHT,
  ROOM_DEPTH,
  DOOR_OPENING_WIDTH,
  DOOR_OPENING_HEIGHT,
  DOOR_OPENING_CENTER_X,
  FRONT_WALL_Z,
  BACK_WALL_Z,
  PLAYER_EYE_HEIGHT,
  PLAYER_CROUCH_EYE_HEIGHT,
  WALK_SPEED,
  CROUCH_SPEED,
  WALK_CYCLE_SPEED,
  WALK_BOB_VERTICAL,
  WALK_BOB_LATERAL,
  WALK_BOB_FORWARD,
  WALK_SWAY_PITCH,
  WALK_SWAY_ROLL,
  WALK_SWAY_YAW,
  CHAIR_SEAT_CUSHION_Y,
  ADULT_SEATED_TORSO_EYE_OFFSET,
  REALISTIC_SEATED_EYE_HEIGHT,
  ARCHIVE_CHAIR_CONFIGS,
  ARCHIVE_CHAIR_IDS,
  REPOSITORY_WIDTH,
  REPOSITORY_CENTER_Z,
  clearArchiveBakeCache,
  ARCHIVE_GLB_PATHS,
  optimizeArchivalMaterial,
} from "./room/ArchiveRoomShared";
import ArchiveArchitecture from "./room/ArchiveArchitecture";
import ArchiveCarrelZone from "./room/ArchiveCarrelZone";
import ArchiveRepositoryZone from "./room/ArchiveRepositoryZone";

export { clearArchiveBakeCache };

const RAYCAST_CENTER = new THREE.Vector2(0, 0);

// Lightweight pub/sub for interaction HUD prompts to prevent full 3D scene re-renders on hover
type InteractableCallback = (id: string | null) => void;
const interactableSubscribers = new Set<InteractableCallback>();
export function setGlobalInteractable(id: string | null) {
  interactableSubscribers.forEach((fn) => fn(id));
}

function useGlobalInteractable() {
  const [interactable, setInteractable] = useState<string | null>(null);
  useEffect(() => {
    interactableSubscribers.add(setInteractable);
    return () => {
      interactableSubscribers.delete(setInteractable);
    };
  }, []);
  return interactable;
}

function ArchiveHUDPrompt({
  deskLampOn: initialDeskLampOn = false,
  storageDrawerOpen,
  dossierRetrieved,
  doorOpen,
  corridorDoorOpen = true,
  isSeated,
}: {
  deskLampOn?: boolean;
  storageDrawerOpen: boolean;
  dossierRetrieved: boolean;
  doorOpen: boolean;
  corridorDoorOpen?: boolean;
  isSeated: boolean;
}) {
  const activeInteractable = useGlobalInteractable();
  const [lampOn, setLampOn] = useState(initialDeskLampOn);

  useEffect(() => {
    const handleToggle = (e: Event) => {
      const custom = e as CustomEvent<{ on?: boolean }>;
      if (typeof custom.detail?.on === "boolean") {
        setLampOn(custom.detail.on);
      } else {
        setLampOn((prev) => !prev);
      }
    };
    window.addEventListener("archive:toggle-lamp", handleToggle);
    return () => window.removeEventListener("archive:toggle-lamp", handleToggle);
  }, []);

  if (
    !(
      activeInteractable === "archive-door" ||
      activeInteractable === "repository-corridor-door" ||
      activeInteractable === "sublevel-archive-door" ||
      activeInteractable === "upper-archive-door" ||
      activeInteractable === "basement-vault-door" ||
      activeInteractable === "repository-uv-lamp" ||
      activeInteractable === "desk-lamp" ||
      activeInteractable === "field-case-storage" ||
      activeInteractable === "case-01-folder" ||
      activeInteractable === "archive-speaker" ||
      activeInteractable === "archive-map" ||
      activeInteractable === "archive-terminal" ||
      activeInteractable === "hallway-door" ||
      (activeInteractable && ARCHIVE_CHAIR_IDS.has(activeInteractable)) ||
      isSeated
    )
  ) {
    return null;
  }

  const promptText = isSeated
    ? activeInteractable === "desk-lamp"
      ? lampOn
        ? "SWITCH OFF DESK LAMP [CLICK]"
        : "TURN ON DESK LAMP [CLICK]"
      : activeInteractable === "case-01-folder"
      ? dossierRetrieved
        ? "EXAMINE CASE 01 DOSSIER [CLICK]"
        : "RETRIEVE DOSSIER: CASE 01 [CLICK]"
      : "STAND UP [CLICK]"
    : activeInteractable && ARCHIVE_CHAIR_IDS.has(activeInteractable)
    ? `SIT AT ${ARCHIVE_CHAIR_CONFIGS[activeInteractable]?.label ?? "DESK"} [CLICK]`
    : activeInteractable === "desk-lamp"
    ? lampOn
      ? "SWITCH OFF DESK LAMP [CLICK]"
      : "TURN ON DESK LAMP [CLICK]"
    : activeInteractable === "field-case-storage"
    ? storageDrawerOpen
      ? "CLOSE STORAGE COMPARTMENT [CLICK]"
      : "FIELD-CASE STORAGE [CLICK]"
    : activeInteractable === "case-01-folder"
    ? dossierRetrieved
      ? "EXAMINE CASE 01 DOSSIER [CLICK]"
      : "RETRIEVE DOSSIER: CASE 01 [CLICK]"
    : activeInteractable === "archive-speaker"
    ? "ARCHIVE SPEAKER [CLICK]"
    : activeInteractable === "archive-map"
    ? "CONSULT ARCHIVE WALL MAP [CLICK]"
    : activeInteractable === "archive-terminal"
    ? "ACCESS CARREL 7-B CRT TERMINAL [CLICK]"
    : activeInteractable === "archive-door"
    ? doorOpen
      ? "CLOSE REPOSITORY DOOR [CLICK]"
      : "OPEN REPOSITORY DOOR [CLICK]"
    : activeInteractable === "repository-corridor-door"
    ? corridorDoorOpen
      ? "CLOSE CORRIDOR DOORS [CLICK]"
      : "OPEN CORRIDOR DOORS [CLICK]"
    : activeInteractable === "sublevel-archive-door"
    ? "GROUND ARCHIVE LEVEL 0 · ACCESS RESTRICTED [LOCKED]"
    : activeInteractable === "upper-archive-door"
    ? "UPPER OBSERVATORY LEVEL 2 · LOCKED"
    : activeInteractable === "basement-vault-door"
    ? "SUB-BASEMENT ARCHIVAL VAULT · SECURED [LOCKED]"
    : activeInteractable === "repository-uv-lamp"
    ? "TOGGLE UV EXAMINATION LAMP [CLICK]"
    : activeInteractable === "hallway-door"
    ? "OPEN / CLOSE DOOR [CLICK]"
    : "Click to interact";

  return (
    <>
      <div
        data-testid="archive-hud-prompt"
        aria-hidden="true"
        style={{
          position: "absolute",
          left: "50%",
          top: "calc(50% + 22px)",
          transform: "translateX(-50%)",
          zIndex: 25,
          padding: "5px 8px",
          border: "1px solid rgba(220, 205, 170, 0.20)",
          background: "rgba(12, 10, 8, 0.58)",
          color: "rgba(235, 225, 205, 0.88)",
          fontSize: 10,
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        {promptText}
      </div>
      <div
        role="status"
        aria-live="polite"
        className="sr-only"
        style={{
          position: "absolute",
          width: "1px",
          height: "1px",
          padding: 0,
          margin: "-1px",
          overflow: "hidden",
          clip: "rect(0, 0, 0, 0)",
          whiteSpace: "nowrap",
          border: 0,
        }}
      >
        {promptText}
      </div>
    </>
  );
}

function ArchiveCamera({
  speedRef,
  onInteractableChange,
  onInteract,
  isSeated = false,
  seatedChairId = null,
  onStand,
  doorOpen = false,
  corridorDoorOpen = true,
  deskLampOn = false,
}: {
  speedRef: { current: number };
  onInteractableChange?: (id: string | null) => void;
  onInteract: (id: string) => void;
  isSeated?: boolean;
  seatedChairId?: string | null;
  onStand?: () => void;
  doorOpen?: boolean;
  corridorDoorOpen?: boolean;
  deskLampOn?: boolean;
}) {
  const cameraRef = useRef<THREE.PerspectiveCamera>(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const currentInteractableRef = useRef<string | null>(null);
  const interactRef = useRef(onInteract);
  const interactionClockRef = useRef(0);
  const interactableRootsRef = useRef<THREE.Object3D[]>([]);

  const isSeatedRef = useRef(isSeated);
  useEffect(() => {
    isSeatedRef.current = isSeated;
  }, [isSeated]);

  const seatedChairIdRef = useRef(seatedChairId);
  useEffect(() => {
    seatedChairIdRef.current = seatedChairId;
  }, [seatedChairId]);

  const doorOpenRef = useRef(doorOpen);
  useEffect(() => {
    doorOpenRef.current = doorOpen;
  }, [doorOpen]);

  const corridorDoorOpenRef = useRef(corridorDoorOpen);
  useEffect(() => {
    corridorDoorOpenRef.current = corridorDoorOpen;
  }, [corridorDoorOpen]);

  const deskLampOnRef = useRef(deskLampOn);
  useEffect(() => {
    deskLampOnRef.current = deskLampOn;
  }, [deskLampOn]);

  useEffect(() => {
    const handleToggle = (e: Event) => {
      const custom = e as CustomEvent<{ on?: boolean }>;
      deskLampOnRef.current =
        typeof custom.detail?.on === "boolean"
          ? custom.detail.on
          : !deskLampOnRef.current;
    };
    window.addEventListener("archive:toggle-lamp", handleToggle);
    return () => window.removeEventListener("archive:toggle-lamp", handleToggle);
  }, []);

  const inspectingRef = useRef(false);
  useEffect(() => {
    const handleInspectStart = () => { inspectingRef.current = true; };
    const handleInspectEnd = () => { inspectingRef.current = false; };
    window.addEventListener("archive:inspection-start" as any, handleInspectStart);
    window.addEventListener("archive:inspection-end" as any, handleInspectEnd);
    return () => {
      window.removeEventListener("archive:inspection-start" as any, handleInspectStart);
      window.removeEventListener("archive:inspection-end" as any, handleInspectEnd);
    };
  }, []);

  const onStandRef = useRef(onStand);
  useEffect(() => {
    onStandRef.current = onStand;
  }, [onStand]);

  // Transition state: 'sitting' | 'standing' | 'none'
  const transitionPhaseRef = useRef<"sitting" | "standing" | "none">("none");
  const transitionProgressRef = useRef(0);
  const transitionStartPosRef = useRef(new THREE.Vector3());
  const transitionTargetPosRef = useRef(new THREE.Vector3());
  const transitionStartYawRef = useRef(0);
  const transitionTargetYawRef = useRef(0);
  const transitionStartPitchRef = useRef(0);
  const transitionTargetPitchRef = useRef(0);

  const wasSeatedRef = useRef(false);
  const previousChairIdRef = useRef<string | null>(null);

  const keysRef = useRef<Record<string, boolean>>({});
  const yawRef = useRef(0.211);
  const pitchRef = useRef(-0.055);
  const mouseDeltaRef = useRef({ x: 0, y: 0 });
  const velocityRef = useRef(new THREE.Vector2(0, 0));
  const basePositionRef = useRef(new THREE.Vector3(0.9, PLAYER_EYE_HEIGHT, 4.2));
  const currentEyeHeightRef = useRef(PLAYER_EYE_HEIGHT);
  const stairFloorElevationRef = useRef(0.0);
  const walkPhaseRef = useRef(0);
  const bobIntensityRef = useRef(0);
  const isCrouchedRef = useRef(false);

  const lastYawRef = useRef(0.211);
  const yawVelocityRef = useRef(0);
  const headBankRollRef = useRef(0);
  const stairPitchBiasRef = useRef(0);
  const lastStairFloorElevationRef = useRef(0.0);

  useEffect(() => {
    const was = wasSeatedRef.current;
    if (isSeated && !was) {
      // Begin deliberate sitting transition
      const chairId = seatedChairIdRef.current || "archive-chair-7b";
      const config = ARCHIVE_CHAIR_CONFIGS[chairId] || ARCHIVE_CHAIR_CONFIGS["archive-chair-7b"];
      previousChairIdRef.current = chairId;

      transitionPhaseRef.current = "sitting";
      transitionProgressRef.current = 0;
      transitionStartPosRef.current.copy(basePositionRef.current);
      transitionTargetPosRef.current.set(...config.seatPos);

      transitionStartYawRef.current = yawRef.current;
      transitionTargetYawRef.current = config.facingYaw;

      transitionStartPitchRef.current = pitchRef.current;
      transitionTargetPitchRef.current = config.pitch;

      velocityRef.current.set(0, 0);
    } else if (!isSeated && was) {
      // Begin deliberate standing transition
      const chairId = previousChairIdRef.current || "archive-chair-7b";
      const config = ARCHIVE_CHAIR_CONFIGS[chairId] || ARCHIVE_CHAIR_CONFIGS["archive-chair-7b"];

      transitionPhaseRef.current = "standing";
      transitionProgressRef.current = 0;
      transitionStartPosRef.current.copy(basePositionRef.current);
      // Stand directly at chair position raised to standard standing eye height
      transitionTargetPosRef.current.set(config.seatPos[0], PLAYER_EYE_HEIGHT, config.seatPos[2]);

      transitionStartYawRef.current = yawRef.current;
      transitionTargetYawRef.current = yawRef.current;

      transitionStartPitchRef.current = pitchRef.current;
      transitionTargetPitchRef.current = 0.0;

      velocityRef.current.set(0, 0);
    }
    wasSeatedRef.current = isSeated;
  }, [isSeated]);

  useEffect(() => {
    interactRef.current = onInteract;
  }, [onInteract]);

  const { gl, scene } = useThree();

  const refreshInteractables = useCallback(() => {
    const roots: THREE.Object3D[] = [];
    scene.traverse((node) => {
      if (typeof node.userData.interactable === "string") {
        roots.push(node);
      }
    });
    interactableRootsRef.current = roots;
  }, [scene]);

  useEffect(() => {
    refreshInteractables();
    const t1 = setTimeout(refreshInteractables, 1000);
    const t2 = setTimeout(refreshInteractables, 2500);
    const t3 = setTimeout(refreshInteractables, 5000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [refreshInteractables]);


  useEffect(() => {
    (window as unknown as { __archiveScene?: unknown }).__archiveScene = scene;
    (window as unknown as { __archiveGl?: unknown }).__archiveGl = gl;
  }, [scene, gl]);

  useEffect(() => {
    (window as unknown as { __archiveCameraControls?: unknown }).__archiveCameraControls = {
      getPosition: () => ({
        x: basePositionRef.current.x,
        y: basePositionRef.current.y,
        z: basePositionRef.current.z,
      }),
      getYaw: () => yawRef.current,
      getPitch: () => pitchRef.current,
      getStairFloorElevation: () => stairFloorElevationRef.current,
      teleport: (x: number, y: number, z: number, yaw = 0, pitch = 0, floorY?: number) => {
        transitionPhaseRef.current = "none";
        transitionProgressRef.current = 0;
        currentEyeHeightRef.current = PLAYER_EYE_HEIGHT;
        const targetFloorY = floorY !== undefined ? floorY : (z > 19.20 ? y - PLAYER_EYE_HEIGHT : 0.0);
        stairFloorElevationRef.current = targetFloorY;
        basePositionRef.current.set(x, targetFloorY + PLAYER_EYE_HEIGHT, z);
        yawRef.current = yaw;
        pitchRef.current = pitch;
        velocityRef.current.set(0, 0);
        if (cameraRef.current) {
          cameraRef.current.position.set(x, targetFloorY + PLAYER_EYE_HEIGHT, z);
          cameraRef.current.rotation.y = yaw;
          cameraRef.current.rotation.x = pitch;
        }
      },
      setKeys: (keys: Record<string, boolean>) => {
        Object.assign(keysRef.current, keys);
      },
      getCurrentInteractable: () => currentInteractableRef.current,
    };
    return () => {
      delete (window as unknown as { __archiveCameraControls?: unknown }).__archiveCameraControls;
    };
  }, []);

  useEffect(() => {
    const keys = keysRef.current;
    const canvas = gl.domElement;

    const onMouseDown = (event: MouseEvent) => {
      if (event.button !== 0) return;

      // If in seated transition, suppress interactions
      if (transitionPhaseRef.current !== "none") {
        event.preventDefault();
        return;
      }

      const target = currentInteractableRef.current;
      if (target) {
        event.preventDefault();
        interactRef.current(target);
        if (document.pointerLockElement !== canvas) {
          void canvas.requestPointerLock();
        }
        return;
      }

      if (document.pointerLockElement === canvas) {
        if (isSeatedRef.current) {
          event.preventDefault();
          onStandRef.current?.();
        }
        return;
      }

      void canvas.requestPointerLock();
    };

    const onContextMenu = (event: MouseEvent) => {
      if (document.pointerLockElement === canvas) {
        event.preventDefault();
        document.exitPointerLock();
      }
    };

    const onMouseMove = (event: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return;
      mouseDeltaRef.current.x += event.movementX;
      mouseDeltaRef.current.y += event.movementY;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (isSeatedRef.current) {
        if (
          event.code === "KeyW" ||
          event.code === "KeyS" ||
          event.code === "KeyA" ||
          event.code === "KeyD" ||
          event.code === "Space"
        ) {
          event.preventDefault();
          keys[event.code] = false;
          velocityRef.current.set(0, 0);
          if (transitionPhaseRef.current === "none") {
            onStandRef.current?.();
          }
          return;
        }
      }
      if (transitionPhaseRef.current === "none") {
        keys[event.code] = true;
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      keys[event.code] = false;
    };

    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const clearKeys = () => {
      Object.keys(keys).forEach((key) => {
        keys[key] = false;
      });
    };

    window.addEventListener("blur", clearKeys);

    return () => {
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearKeys);

      if (document.pointerLockElement === canvas) {
        document.exitPointerLock();
      }
    };
  }, [gl]);

  useFrame((state, delta) => {
    const camera = cameraRef.current;
    if (!camera) return;

    const frameDelta = Math.min(delta, 0.05);
    const keys = keysRef.current;
    const basePos = basePositionRef.current;

    // 1. Dynamic Eye Adaptation (gl.toneMappingExposure) - restrained range for consistent contrast
    let targetExposure = 1.10;
    let exposureSpeed = 1.0;
    const inRepository = basePos.z >= 5.85 && basePos.x < 4.40;
    const inStairwell = basePos.x > 20.0 && basePos.z > 19.20;
    const inCarrel = basePos.z < 5.85 && basePos.x < 4.40;
    const lookingAtDesk = isSeatedRef.current || (basePos.z < 2.5 && Math.abs(yawRef.current) < 1.1);

    if (deskLampOnRef.current && lookingAtDesk) {
      targetExposure = 1.02;
      exposureSpeed = 1.4;
    } else if (inRepository) {
      targetExposure = 1.06;
      exposureSpeed = 1.2;
    } else if (inStairwell || (inCarrel && !deskLampOnRef.current)) {
      targetExposure = 1.16;
      exposureSpeed = 0.8;
    }

    gl.toneMappingExposure = THREE.MathUtils.damp(
      gl.toneMappingExposure,
      targetExposure,
      exposureSpeed,
      frameDelta
    );

    // 2. Velocity-Driven Micro-FOV & Focus Breathing
    let targetFov = 47.0;
    if (isSeatedRef.current || inspectingRef.current) {
      targetFov = 45.4; // -1.6 deg focus breathing
    } else if (isCrouchedRef.current) {
      targetFov = 45.8; // -1.2 deg crouch compression
    }

    if (Math.abs(camera.fov - targetFov) > 0.01) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6.0, frameDelta);
      camera.updateProjectionMatrix();
    }

    // 3. Angular Yaw Velocity, Head-Banking Counter-Roll & Cervical Neck Kinematics
    let deltaYaw = yawRef.current - lastYawRef.current;
    while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    lastYawRef.current = yawRef.current;
    const instYawVel = deltaYaw / Math.max(0.0001, frameDelta);
    yawVelocityRef.current = THREE.MathUtils.damp(yawVelocityRef.current, instYawVel, 12.0, frameDelta);
    const targetBankRoll = THREE.MathUtils.clamp(-yawVelocityRef.current * 0.0035, -0.0105, 0.0105);
    headBankRollRef.current = THREE.MathUtils.damp(headBankRollRef.current, targetBankRoll, 10.0, frameDelta);

    const curPitch = pitchRef.current;
    const cosPitch = Math.cos(curPitch);
    const sinPitch = Math.sin(curPitch);
    const neckLocalY = -0.08 * (1.0 - cosPitch) + 0.06 * sinPitch;
    const neckLocalZ = 0.08 * sinPitch - 0.06 * (1.0 - cosPitch);
    const curYaw = yawRef.current;
    const neckWorldX = -Math.sin(curYaw) * neckLocalZ;
    const neckWorldY = neckLocalY;
    const neckWorldZ = -Math.cos(curYaw) * neckLocalZ;

    const activeChairConfig =
      ARCHIVE_CHAIR_CONFIGS[seatedChairIdRef.current || previousChairIdRef.current || "archive-chair-7b"] ||
      ARCHIVE_CHAIR_CONFIGS["archive-chair-7b"];

    // Handle smooth transition phase (~0.75s duration)
    if (transitionPhaseRef.current !== "none") {
      const TRANSITION_DURATION = 0.75;
      transitionProgressRef.current = Math.min(
        1.0,
        transitionProgressRef.current + frameDelta / TRANSITION_DURATION,
      );
      // Smooth cubic ease: easeInOutCubic
      const p = transitionProgressRef.current;
      const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

      basePos.lerpVectors(transitionStartPosRef.current, transitionTargetPosRef.current, ease);

      // Interpolate angles along shortest arc
      const startYaw = transitionStartYawRef.current;
      let targetYaw = transitionTargetYawRef.current;
      while (targetYaw - startYaw > Math.PI) targetYaw -= Math.PI * 2;
      while (targetYaw - startYaw < -Math.PI) targetYaw += Math.PI * 2;
      yawRef.current = THREE.MathUtils.lerp(startYaw, targetYaw, ease);

      pitchRef.current = THREE.MathUtils.lerp(
        transitionStartPitchRef.current,
        transitionTargetPitchRef.current,
        ease,
      );

      velocityRef.current.set(0, 0);
      speedRef.current = 0;
      bobIntensityRef.current = 0;

      // Allow subtle mouse-look during transition without destabilizing
      const mouseDelta = mouseDeltaRef.current;
      if (mouseDelta.x !== 0 || mouseDelta.y !== 0) {
        yawRef.current -= mouseDelta.x * 0.0006;
        pitchRef.current -= mouseDelta.y * 0.0006;
        mouseDelta.x = 0;
        mouseDelta.y = 0;
      }

      camera.position.set(basePos.x, basePos.y, basePos.z);
      camera.rotation.order = "YXZ";
      camera.rotation.y = yawRef.current;
      camera.rotation.x = pitchRef.current;
      camera.rotation.z = 0;

      if (transitionProgressRef.current >= 1.0) {
        transitionPhaseRef.current = "none";
        transitionProgressRef.current = 0;
        basePos.copy(transitionTargetPosRef.current);
        if (!isSeatedRef.current) {
          currentEyeHeightRef.current = PLAYER_EYE_HEIGHT;
        }
      }
    } else if (isSeatedRef.current) {
      // Normal Seated State
      const mouseDelta = mouseDeltaRef.current;
      if (mouseDelta.x !== 0 || mouseDelta.y !== 0) {
        yawRef.current -= mouseDelta.x * 0.0022;
        pitchRef.current -= mouseDelta.y * 0.0022;
        mouseDelta.x = 0;
        mouseDelta.y = 0;

        const maxYawDelta = 1.35;
        yawRef.current = THREE.MathUtils.clamp(
          yawRef.current,
          activeChairConfig.facingYaw - maxYawDelta,
          activeChairConfig.facingYaw + maxYawDelta,
        );
        pitchRef.current = THREE.MathUtils.clamp(
          pitchRef.current,
          -0.85,
          0.85,
        );
      }

      basePos.x = THREE.MathUtils.damp(basePos.x, activeChairConfig.seatPos[0], 10, frameDelta);
      basePos.y = THREE.MathUtils.damp(basePos.y, activeChairConfig.seatPos[1], 10, frameDelta);
      basePos.z = THREE.MathUtils.damp(basePos.z, activeChairConfig.seatPos[2], 10, frameDelta);

      velocityRef.current.set(0, 0);
      speedRef.current = 0;
      bobIntensityRef.current = 0;

      const breathTime = typeof performance !== "undefined" ? performance.now() * 0.001 : Date.now() * 0.001;
      const breathPitch = Math.sin(breathTime * 0.95) * 0.0006;
      const breathRoll = Math.cos(breathTime * 0.82) * 0.0005;

      camera.position.set(
        basePos.x + neckWorldX,
        basePos.y + neckWorldY,
        basePos.z + neckWorldZ,
      );
      camera.rotation.order = "YXZ";
      camera.rotation.y = yawRef.current;
      camera.rotation.x = pitchRef.current + breathPitch;
      camera.rotation.z = breathRoll + headBankRollRef.current;
    } else {
      // Normal Standing / Walking State
      const mouseDelta = mouseDeltaRef.current;
      if (mouseDelta.x !== 0 || mouseDelta.y !== 0) {
        yawRef.current -= mouseDelta.x * 0.0022;
        pitchRef.current -= mouseDelta.y * 0.0022;
        mouseDelta.x = 0;
        mouseDelta.y = 0;

        const pitchLimit = THREE.MathUtils.degToRad(84);
        pitchRef.current = THREE.MathUtils.clamp(
          pitchRef.current,
          -pitchLimit,
          pitchLimit,
        );
      }

      const isHoldingCrouch = Boolean(keys.ShiftLeft || keys.ShiftRight || keys.ControlLeft || keys.ControlRight);
      isCrouchedRef.current = isHoldingCrouch;
      const targetEyeHeight = isHoldingCrouch ? PLAYER_CROUCH_EYE_HEIGHT : PLAYER_EYE_HEIGHT;
      currentEyeHeightRef.current = THREE.MathUtils.lerp(
        currentEyeHeightRef.current,
        targetEyeHeight,
        1 - Math.exp(-14 * frameDelta),
      );
      basePos.y = currentEyeHeightRef.current;

      const currentMoveSpeed = isHoldingCrouch ? CROUCH_SPEED : WALK_SPEED;
      const forward = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
      const strafe = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);

      let targetForward = forward;
      let targetStrafe = strafe;
      const inputLength = Math.hypot(targetForward, targetStrafe) || 1;
      targetForward /= inputLength;
      targetStrafe /= inputLength;

      const velocity = velocityRef.current;
      const acceleration = forward || strafe ? 16 : 20;
      const smoothing = 1 - Math.exp(-acceleration * frameDelta);

      velocity.x = THREE.MathUtils.lerp(
        velocity.x,
        targetStrafe * currentMoveSpeed,
        smoothing,
      );
      velocity.y = THREE.MathUtils.lerp(
        velocity.y,
        targetForward * currentMoveSpeed,
        smoothing,
      );

      if (!forward && !strafe && velocity.lengthSq() < 0.0004) {
        velocity.set(0, 0);
      }
      speedRef.current = velocity.length();

      if (velocity.lengthSq() > 0.000001) {
        const yaw = yawRef.current;
        const dx = (-Math.sin(yaw) * velocity.y + Math.cos(yaw) * velocity.x) * frameDelta;
        const dz = (-Math.cos(yaw) * velocity.y - Math.sin(yaw) * velocity.x) * frameDelta;

        const nextX = basePos.x + dx;
        const nextZ = basePos.z + dz;
        const doorOpen = doorOpenRef.current;
        const corridorDoorOpen = corridorDoorOpenRef.current;

        // 1. STAIRWELL SUB-ZONE (X around 21.64, Z >= 19.20 or actively on stairs)
        if (nextZ > 19.20 || Math.abs(stairFloorElevationRef.current) > 0.6) {
          const sX = nextX - 21.64;
          const sZ = nextZ - 19.20;

          const isNearLevel0 = Math.abs(stairFloorElevationRef.current - 0.0) < 0.6;
          const minZ = (isNearLevel0 && Math.abs(sX) <= 0.63) ? 19.0 : 19.38;

          let clampedX = THREE.MathUtils.clamp(nextX, 21.64 - 0.92, 21.64 + 0.92);
          let clampedZ = THREE.MathUtils.clamp(nextZ, minZ, 19.20 + 4.44);

          if (sZ > 1.22 && sZ < 3.42) {
            const currentSx = basePos.x - 21.64;
            if (currentSx < 0) {
              clampedX = THREE.MathUtils.clamp(nextX, 21.64 - 0.92, 21.64 - 0.22);
            } else {
              clampedX = THREE.MathUtils.clamp(nextX, 21.64 + 0.22, 21.64 + 0.92);
            }
          }

          if (stairFloorElevationRef.current > 3.0 && sX > 0.0) {
            clampedZ = Math.min(clampedZ, 19.20 + 1.20);
          }
          if (stairFloorElevationRef.current < -9.0 && sX < 0.0) {
            clampedZ = Math.min(clampedZ, 19.20 + 1.20);
          }

          basePos.x = clampedX;
          basePos.z = clampedZ;
        }
        // 2. CORRIDOR NETWORK & RECORDS ROOM (X >= 4.40 or entering from Repository)
        else if (basePos.x >= 4.40 || (nextX >= 4.40 && basePos.z >= 8.85 && basePos.z <= 11.55)) {
          // A. Transition West into Repository
          if (nextX < 4.40) {
            if (corridorDoorOpen && nextZ >= 8.85 && nextZ <= 11.55) {
              basePos.x = nextX;
              basePos.z = THREE.MathUtils.clamp(nextZ, 8.85, 11.55);
            } else {
              basePos.x = Math.max(nextX, 4.40);
              basePos.z = THREE.MathUtils.clamp(nextZ, 8.95, 11.45);
            }
          }
          // B. Records Room (Z <= 1.20)
          else if (basePos.z < 1.20 || nextZ < 1.20) {
            // Doorway between T-Junction and Records Room is at Z = 1.20, centered at X = 21.64 (width 1.26m)
            const isNearDoorwayX = Math.abs(nextX - 21.64) <= 0.58;

            if (nextZ >= 1.20) {
              // Exiting Records Room into T-Junction (+Z)
              if (isNearDoorwayX) {
                basePos.x = THREE.MathUtils.clamp(nextX, 20.68, 22.60);
                basePos.z = nextZ;
              } else {
                basePos.x = THREE.MathUtils.clamp(nextX, 18.40, 24.88);
                basePos.z = Math.min(nextZ, 1.15); // Hit room south wall
              }
            } else if (basePos.z >= 1.20 && nextZ < 1.20) {
              // Entering Records Room from T-Junction (-Z)
              if (isNearDoorwayX) {
                basePos.x = THREE.MathUtils.clamp(nextX, 18.40, 24.88);
                basePos.z = nextZ;
              } else {
                basePos.x = THREE.MathUtils.clamp(nextX, 20.68, 22.60);
                basePos.z = Math.max(nextZ, 1.22); // Hit T-junction north wall
              }
            } else {
              // Inside Records Room
              basePos.x = THREE.MathUtils.clamp(nextX, 18.40, 24.88);
              basePos.z = THREE.MathUtils.clamp(nextZ, -7.40, 1.20);
            }
          }
          // C. T-Junction & Main Corridor Network
          else {
            // Is player in the Main Corridor hallway Z-band?
            // The Main Corridor runs along Z in [8.95, 11.45] from X = 4.40 to X = 20.44 (where it meets the T-Junction).
            // Inside the intersection (X in [20.44, 22.60] and Z in [8.95, 11.45]), player can move freely both ways.
            const inHallwayZ = nextZ >= 8.95 && nextZ <= 11.45;

            if (nextX <= 20.44) {
              // Inside Main Corridor hallway
              basePos.x = THREE.MathUtils.clamp(nextX, 4.40, 20.44);
              basePos.z = THREE.MathUtils.clamp(nextZ, 8.95, 11.45);
            } else {
              // In T-Junction (X > 20.44)
              // If in the hallway Z-band, allow moving West into Main Corridor (down to 4.40) or East to T-Junction back wall (22.60)
              if (inHallwayZ) {
                basePos.x = THREE.MathUtils.clamp(nextX, 4.40, 22.60);
                basePos.z = THREE.MathUtils.clamp(nextZ, 8.95, 11.45);
              } else {
                // In North or South branch of T-Junction
                basePos.x = THREE.MathUtils.clamp(nextX, 20.68, 22.60);
                basePos.z = THREE.MathUtils.clamp(nextZ, 1.20, 19.20);
              }
            }
          }
        }
        // 3. REPOSITORY & CARREL 7-B (X < 4.40)
        else {
          // Inside Repository (Z >= 5.85)
          if (basePos.z >= 5.85 || nextZ >= 5.85) {
            // Check East doorway into Corridor
            if (nextX >= 4.20) {
              if (corridorDoorOpen && nextZ >= 8.85 && nextZ <= 11.55) {
                basePos.x = nextX;
                basePos.z = THREE.MathUtils.clamp(nextZ, 8.85, 11.55);
              } else {
                basePos.x = Math.min(nextX, 4.15);
                basePos.z = THREE.MathUtils.clamp(nextZ, 6.0, 13.5);
              }
            } else {
              const clampedX = THREE.MathUtils.clamp(nextX, -4.15, 4.15);
              let clampedZ = nextZ;

              // Check divider wall at Z = 6.0 into Carrel 7-B
              if (nextZ < 6.0) {
                if (doorOpen && Math.abs(nextX) <= 0.65) {
                  clampedZ = nextZ;
                } else {
                  clampedZ = Math.max(nextZ, 6.05);
                }
              } else {
                clampedZ = THREE.MathUtils.clamp(nextZ, 6.0, 13.5);
              }

              basePos.x = clampedX;
              basePos.z = clampedZ;
            }
          }
          // Inside Carrel 7-B (Z < 5.85)
          else {
            const clampedX = THREE.MathUtils.clamp(nextX, -3.15, 3.15);
            let clampedZ = nextZ;

            if (nextZ > 5.85) {
              if (doorOpen && Math.abs(nextX) <= 0.65) {
                clampedZ = nextZ;
              } else {
                clampedZ = Math.min(nextZ, 5.85);
              }
            } else {
              clampedZ = THREE.MathUtils.clamp(nextZ, -1.55, 5.85);
            }

            basePos.x = clampedX;
            basePos.z = clampedZ;
          }
        }
      }

      // Dynamic floor elevation resolution across five-level switchback stairwell:
      let floorElevation = 0;
      if (basePos.x > 20.0 && basePos.z > 19.20) {
        const stairLocalX = basePos.x - 21.64;
        const stairLocalZ = basePos.z - 19.20;
        const yCur = stairFloorElevationRef.current;

        let targetElev = yCur;

        if (stairLocalZ <= 1.20) {
          // Floor Landings (+3.20, 0.00, -3.20, -6.40, -9.60)
          const k = THREE.MathUtils.clamp(Math.round(yCur / -3.20), -1, 3);
          targetElev = -k * 3.20;
        } else if (stairLocalZ >= 3.44) {
          // Intermediate Landings (+1.60, -1.60, -4.80, -8.00)
          const m = THREE.MathUtils.clamp(Math.round((yCur - 1.60) / -3.20), 0, 3);
          targetElev = 1.60 - m * 3.20;
        } else {
          // Flight Run Zone (1.20 < stairLocalZ < 3.44)
          const u = THREE.MathUtils.clamp((stairLocalZ - 1.20) / 2.24, 0, 1);

          if (stairLocalX <= 0) {
            // Flight A (Left): connects Upper Floor Landing (u=0, yUpper) to Intermediate Landing (u=1, yUpper - 1.60)
            const k = THREE.MathUtils.clamp(Math.round(-(yCur + 0.80) / 3.20), -1, 2);
            const yUpper = -k * 3.20;
            targetElev = yUpper - u * 1.60;
          } else {
            // Flight B (Right): connects Intermediate Landing (u=1, yUpper - 1.60) to Lower Floor Landing (u=0, yUpper - 3.20)
            const k = THREE.MathUtils.clamp(Math.round(-(yCur + 2.40) / 3.20), -1, 2);
            const yUpper = -k * 3.20;
            targetElev = (yUpper - 3.20) + u * 1.60;
          }
        }

        // Continuous responsive tracking without lag
        stairFloorElevationRef.current = THREE.MathUtils.damp(stairFloorElevationRef.current, targetElev, 30.0, frameDelta);
        if (Math.abs(stairFloorElevationRef.current - targetElev) < 0.001) {
          stairFloorElevationRef.current = targetElev;
        }
        floorElevation = stairFloorElevationRef.current;
      } else {
        // Main hallway, T-junction, Records Room, or Repository (Floor level = 0.00)
        stairFloorElevationRef.current = THREE.MathUtils.damp(stairFloorElevationRef.current, 0.0, 30.0, frameDelta);
        if (Math.abs(stairFloorElevationRef.current) < 0.001) {
          stairFloorElevationRef.current = 0.0;
        }
        floorElevation = stairFloorElevationRef.current;
      }

      basePos.y = floorElevation + currentEyeHeightRef.current;

      const horizontalSpeed = Math.hypot(velocity.x, velocity.y);
      const isMoving = horizontalSpeed > 0.08;
      const targetIntensity = isMoving
        ? Math.min(1.0, horizontalSpeed / (isHoldingCrouch ? CROUCH_SPEED : WALK_SPEED)) * (isHoldingCrouch ? 0.45 : 1.0)
        : 0.0;

      const envelopeRate = isMoving ? 10.0 : 7.0;
      bobIntensityRef.current = THREE.MathUtils.lerp(
        bobIntensityRef.current,
        targetIntensity,
        1 - Math.exp(-envelopeRate * frameDelta),
      );
      if (!isMoving && bobIntensityRef.current < 0.0002) {
        bobIntensityRef.current = 0;
      }

      if (isMoving) {
        walkPhaseRef.current += horizontalSpeed * WALK_CYCLE_SPEED * frameDelta;
        if (walkPhaseRef.current > Math.PI * 2000) {
          walkPhaseRef.current %= (Math.PI * 2);
        }
      }

      const intensity = bobIntensityRef.current;
      let worldOffsetX = 0;
      let worldOffsetY = 0;
      let worldOffsetZ = 0;
      let swayPitch = 0;
      let swayRoll = 0;
      let swayYaw = 0;

      const breathTime = typeof performance !== "undefined" ? performance.now() * 0.001 : Date.now() * 0.001;
      const crouchDamping = isHoldingCrouch ? 0.45 : 1.0;
      // Smooth physiological breathing cadence that attenuates cleanly during active walking
      const breathFade = Math.max(0.0, 1.0 - intensity * 0.85) * crouchDamping;
      const breathPitch = Math.sin(breathTime * 0.95) * 0.0014 * breathFade;
      const breathRoll = Math.cos(breathTime * 0.82) * 0.0012 * breathFade;

      // Staircase pitch bias & vertical bob scale
      const inStairFlight = basePos.x > 20.0 && basePos.z > 20.40 && basePos.z < 22.64;
      const deltaElevation = floorElevation - lastStairFloorElevationRef.current;
      lastStairFloorElevationRef.current = floorElevation;
      const elevVelocity = deltaElevation / Math.max(0.0001, frameDelta);
      let targetStairPitch = 0.0;
      if (inStairFlight && Math.abs(elevVelocity) > 0.05) {
        // -1.4° (-0.0244 rad) when ascending, +1.2° (+0.0209 rad) when descending
        targetStairPitch = elevVelocity > 0 ? -0.0244 : 0.0209;
      }
      stairPitchBiasRef.current = THREE.MathUtils.damp(stairPitchBiasRef.current, targetStairPitch, 6.0, frameDelta);

      const verticalBobScale = inStairFlight ? 1.4 : 1.0;

      if (intensity > 0.0001) {
        const phase = walkPhaseRef.current;
        const localOffsetY = (Math.cos(phase * 2) - 1) * 0.5 * WALK_BOB_VERTICAL * intensity * verticalBobScale;
        const localOffsetX = Math.sin(phase) * WALK_BOB_LATERAL * intensity;
        const localOffsetZ = Math.sin(phase * 2) * WALK_BOB_FORWARD * intensity;

        swayPitch = Math.sin(phase * 2) * WALK_SWAY_PITCH * intensity;
        swayRoll = Math.cos(phase) * WALK_SWAY_ROLL * intensity;
        swayYaw = Math.sin(phase) * WALK_SWAY_YAW * intensity;

        const currentYaw = yawRef.current;
        worldOffsetX = Math.cos(currentYaw) * localOffsetX - Math.sin(currentYaw) * localOffsetZ;
        worldOffsetY = localOffsetY;
        worldOffsetZ = -Math.sin(currentYaw) * localOffsetX - Math.cos(currentYaw) * localOffsetZ;
      }

      camera.position.set(
        basePos.x + worldOffsetX + neckWorldX,
        basePos.y + worldOffsetY + neckWorldY,
        basePos.z + worldOffsetZ + neckWorldZ,
      );

      camera.rotation.order = "YXZ";
      camera.rotation.y = yawRef.current + swayYaw;
      camera.rotation.x = pitchRef.current + swayPitch + breathPitch + stairPitchBiasRef.current;
      camera.rotation.z = swayRoll + breathRoll + headBankRollRef.current;
    }

    interactionClockRef.current += delta;
    if (interactionClockRef.current >= 0.1) {
      interactionClockRef.current = 0;
      const raycaster = raycasterRef.current;
      raycaster.setFromCamera(RAYCAST_CENTER, camera);

      if (interactableRootsRef.current.length === 0) {
        refreshInteractables();
      }

      const hits = raycaster.intersectObjects(
        interactableRootsRef.current,
        true,
      );

      let nextTarget: string | null = null;
      for (const hit of hits) {
        if (hit.distance > 3.5) continue;
        let node: THREE.Object3D | null = hit.object;
        while (node) {
          const id = node.userData.interactable;
          if (typeof id === "string") {
            nextTarget = id;
            break;
          }
          node = node.parent;
        }
        if (nextTarget) break;
      }

      if (nextTarget !== currentInteractableRef.current) {
        currentInteractableRef.current = nextTarget;
        setGlobalInteractable(nextTarget);
        onInteractableChange?.(nextTarget);
      }
    }
  });

  return (
    <PerspectiveCamera
      ref={cameraRef}
      makeDefault
      fov={47}
      near={0.01}
      far={30}
      position={[0.9, PLAYER_EYE_HEIGHT, 4.2]}
    />
  );
}


function sanitizeScenePropMaterials(root: THREE.Object3D) {
  root.traverse((node) => {
    if (node instanceof THREE.Mesh && node.material) {
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      mats.forEach((m) => {
        if (!m || m.userData?.stElmoSanitized) return;
        if (!m.userData) m.userData = {};
        m.userData.stElmoSanitized = true;
        optimizeArchivalMaterial(m);
      });
    }
  });
}

function ArchiveCanvasDisposer() {
  const { scene, gl, camera } = useThree();
  const frameCountRef = useRef(0);

  useFrame(() => {
    if (frameCountRef.current === 0) {
      frameCountRef.current = 1;
      sanitizeScenePropMaterials(scene);
    }
  });

  useEffect(() => {
    (window as unknown as { __threeRenderer?: THREE.WebGLRenderer }).__threeRenderer = gl;
    (window as unknown as { __archiveScene?: THREE.Scene }).__archiveScene = scene;
    (window as unknown as { __archiveCamera?: THREE.Camera }).__archiveCamera = camera;

    sanitizeScenePropMaterials(scene);
    const timer = setTimeout(() => sanitizeScenePropMaterials(scene), 200);

    return () => {
      clearTimeout(timer);
      delete (window as unknown as { __threeRenderer?: THREE.WebGLRenderer }).__threeRenderer;
      delete (window as unknown as { __archiveScene?: THREE.Scene }).__archiveScene;
      delete (window as unknown as { __archiveCamera?: THREE.Camera }).__archiveCamera;
    };
  }, [gl, scene, camera]);

  useEffect(() => {
    return () => {
      if (useGameStore.getState().session.phase !== "archive") {
        clearArchiveBakeCache();
        deepDisposeScene(scene, gl, ARCHIVE_GLB_PATHS);
      }
    };
  }, [scene, gl]);

  return null;
}

function ArchiveShaderWarmup() {
  const { gl, scene, camera } = useThree();
  const frameCountRef = useRef(0);
  const lastObjectCountRef = useRef(-1);
  const stableCheckCountRef = useRef(0);
  const startedRef = useRef(false);

  useFrame(() => {
    if (startedRef.current) return;

    frameCountRef.current += 1;
    // Check scene stability only every 20 frames to keep the diagnostic cheap.
    if (frameCountRef.current % 20 !== 0) return;

    let objectCount = 0;
    scene.traverse(() => {
      objectCount += 1;
    });

    if (objectCount === lastObjectCountRef.current) {
      stableCheckCountRef.current += 1;
    } else {
      lastObjectCountRef.current = objectCount;
      stableCheckCountRef.current = 0;
    }

    // Give Suspense-loaded models time to mount, then wait for the scene graph
    // to stop changing before compiling the visible scene's material programs.
    if (frameCountRef.current < 120 || stableCheckCountRef.current < 3) return;

    startedRef.current = true;
    const startedAt = performance.now();
    const materials = new Set<THREE.Material>();

    scene.traverse((node) => {
      const renderable = node as THREE.Mesh | THREE.Line | THREE.Points;
      if (!(renderable as THREE.Mesh).isMesh && !(renderable as THREE.Line).isLine && !(renderable as THREE.Points).isPoints) {
        return;
      }
      const material = renderable.material;
      if (Array.isArray(material)) {
        material.forEach((entry) => materials.add(entry));
      } else if (material) {
        materials.add(material);
      }
    });

    console.info('[ARCHIVE-SHADER-WARMUP] Starting', {
      objects: objectCount,
      materials: materials.size,
    });

    void gl.compileAsync(scene, camera)
      .then(() => {
        console.info('[ARCHIVE-SHADER-WARMUP] Complete', {
          durationMs: Math.round(performance.now() - startedAt),
          objects: objectCount,
          materials: materials.size,
        });
      })
      .catch((error: unknown) => {
        console.warn('[ARCHIVE-SHADER-WARMUP] Failed', error);
      });
  });

  return null;
}


const dustCameraPosScratch = new THREE.Vector3();
const audioListenerDirScratch = new THREE.Vector3();

/* ============================================================
   ARCHIVE ATMOSPHERE DUST PARTICLES (SINGLE DRAW-CALL GPU POINTS)
   ============================================================ */
// Retained for the optional dust pass; not currently mounted in the archive scene.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function ArchiveAtmosphereDust({
  deskLampOn,
  speedRef,
}: {
  deskLampOn: boolean;
  speedRef: { current: number };
}) {
  const pointsRef = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    const count = 380;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const seeds = new Float32Array(count);
    const drifts = new Float32Array(count);

    for (let i = 0; i < count; i += 1) {
      const a = (i + 0.5) / count;
      const r1 = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const r2 = (Math.sin(i * 78.233) * 19341.113) % 1;
      const r3 = (Math.sin(i * 39.425) * 9182.171) % 1;
      const r4 = (Math.sin(i * 17.719) * 5412.773) % 1;

      const u1 = r1 < 0 ? r1 + 1 : r1;
      const u2 = r2 < 0 ? r2 + 1 : r2;
      const u3 = r3 < 0 ? r3 + 1 : r3;
      const u4 = r4 < 0 ? r4 + 1 : r4;

      positions[i * 3 + 0] = -3.8 + u1 * 7.6;
      positions[i * 3 + 1] = 0.4 + u2 * 2.8;
      positions[i * 3 + 2] = -3.2 + u3 * 9.0;

      sizes[i] = THREE.MathUtils.lerp(0.06, 0.11, u3);
      phases[i] = a * Math.PI * 2.0;
      seeds[i] = u4;
      drifts[i] = THREE.MathUtils.lerp(0.04, 0.12, u2);
    }

    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    buffer.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    buffer.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    buffer.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    buffer.setAttribute("aDrift", new THREE.BufferAttribute(drifts, 1));
    return buffer;
  }, []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uLampPos: { value: new THREE.Vector3(-1.05, 1.15, -0.62) },
          uLampOn: { value: 0.0 },
          uPlayerPos: { value: new THREE.Vector3(0, 1.7, 0) },
          uPlayerSpeed: { value: 0.0 },
        },
        vertexShader: `
          uniform float uTime;
          uniform vec3 uPlayerPos;
          uniform float uPlayerSpeed;
          attribute float aSize;
          attribute float aPhase;
          attribute float aSeed;
          attribute float aDrift;
          varying float vDustAlpha;
          varying vec3 vDustWorldPos;

          void main() {
            vec3 p = position;
            float t = uTime * aDrift;

            // Subtle air drift currents
            p.x += sin(t + aPhase * 1.6) * 0.14;
            p.y += sin(t * 0.65 + aPhase) * 0.08 - mod(uTime * 0.02 * aDrift, 2.8);
            p.z += cos(t * 0.8 + aPhase * 1.2) * 0.14;

            // Wrap bounds cleanly in archive interior
            if (p.x > 3.8) p.x = -3.8;
            if (p.x < -3.8) p.x = 3.8;
            if (p.y < 0.35) p.y = 3.2;
            if (p.y > 3.2) p.y = 0.35;
            if (p.z > 5.8) p.z = -3.2;
            if (p.z < -3.2) p.z = 5.8;

            // Player movement turbulence: lift settled particles near player when moving
            float distToPlayer = length(p.xz - uPlayerPos.xz);
            if (distToPlayer < 1.4 && uPlayerSpeed > 0.1) {
              float lift = (1.4 - distToPlayer) * 0.22 * min(1.0, uPlayerSpeed);
              p.y += lift * sin(t * 2.5 + aPhase);
            }

            vDustWorldPos = p;
            vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mvPosition;

            float sizeScale = 110.0 / max(1.0, -mvPosition.z);
            gl_PointSize = clamp(aSize * sizeScale, 2.5, 7.5);
            vDustAlpha = 0.35 + 0.35 * aSeed;
          }
        `,
        fragmentShader: `
          uniform vec3 uLampPos;
          uniform float uLampOn;
          varying float vDustAlpha;
          varying vec3 vDustWorldPos;

          void main() {
            vec2 centered = gl_PointCoord - vec2(0.5);
            float dist2 = dot(centered, centered);
            float soft = 1.0 - smoothstep(0.04, 0.25, dist2);
            if (soft <= 0.01) discard;

            // Banker's lamp illumination cone
            vec3 toLamp = vDustWorldPos - uLampPos;
            float distToLamp = length(toLamp);
            float lampCone = dot(normalize(toLamp), vec3(0.0, -1.0, 0.0));
            float lampBoost = 0.0;
            if (uLampOn > 0.5 && distToLamp < 2.5 && lampCone > 0.15) {
              lampBoost = smoothstep(2.5, 0.2, distToLamp) * smoothstep(0.15, 0.65, lampCone) * 2.8;
            }

            // Warm archival rag & paper fiber fleck tone
            vec3 dustColor = mix(vec3(0.85, 0.80, 0.72), vec3(1.0, 0.94, 0.76), min(1.0, lampBoost * 0.6));
            float alpha = soft * vDustAlpha * (0.35 + lampBoost * 0.85);

            gl_FragColor = vec4(dustColor, alpha);
          }
        `,
        toneMapped: false,
      }),
    [],
  );

  useFrame(({ clock, camera }) => {
    const points = pointsRef.current;
    if (!points) return;
    const mat = points.material;
    if (!(mat instanceof THREE.ShaderMaterial)) return;

    mat.uniforms.uTime.value = clock.elapsedTime;
    mat.uniforms.uLampOn.value = deskLampOn ? 1.0 : 0.0;
    camera.getWorldPosition(dustCameraPosScratch);
    mat.uniforms.uPlayerPos.value.copy(dustCameraPosScratch);
    mat.uniforms.uPlayerSpeed.value = speedRef.current;
    points.frustumCulled = false;
  });

  return (
    <points ref={pointsRef} geometry={geometry} material={material} renderOrder={3} />
  );
}

/* ============================================================
   ARCHIVE UNIFIED SPATIAL AUDIO SYSTEM
   - Single AudioContext shared across room ambience, clock, lamp & footsteps
   - Listener 3D orientation tracking Three.js Camera
   - HRTF Spatial Panner for Antique Mantel Clock ([0.0, 1.04, -0.62])
   - HRTF Spatial Panner for Banker's Lamp electrical hum ([-1.05, 1.15, -0.62])
   ============================================================ */
function ArchiveAudioSystem({
  deskLampOn = true,
  speedRef,
}: {
  deskLampOn?: boolean;
  speedRef: { current: number };
}) {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const nextClockTickRef = useRef<number>(0);
  const clockTickToggleRef = useRef<boolean>(false);
  const lampGainRef = useRef<GainNode | null>(null);

  // Footstep engine refs
  const lastStepTime = useRef(0);
  const nextStepInterval = useRef(720);
  const stepBuffersRef = useRef<AudioBuffer[]>([]);
  const stepFilterRef = useRef<BiquadFilterNode | null>(null);
  const stepGainRef = useRef<GainNode | null>(null);
  const stepIndexRef = useRef(0);
  const stairDelayRef = useRef<DelayNode | null>(null);

  const settlingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const AudioCtor =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;

    const ctx = new AudioCtor();
    audioCtxRef.current = ctx;

    // Room ambience audio elements
    const roomTone = new Audio("/audio/ambience/room-tone.mp3");
    roomTone.loop = true;
    roomTone.volume = 0.28;

    let unlocked = false;

    // 1. Spatial Panner for Antique Mantel Clock
    const clockPanner = ctx.createPanner();
    clockPanner.panningModel = "HRTF";
    clockPanner.distanceModel = "inverse";
    clockPanner.refDistance = 0.75;
    clockPanner.maxDistance = 6.0;
    clockPanner.rolloffFactor = 1.7;
    if (clockPanner.positionX) {
      clockPanner.positionX.setValueAtTime(0.0, ctx.currentTime);
      clockPanner.positionY.setValueAtTime(1.04, ctx.currentTime);
      clockPanner.positionZ.setValueAtTime(-0.62, ctx.currentTime);
    } else {
      (clockPanner as unknown as { setPosition: (x: number, y: number, z: number) => void }).setPosition(0.0, 1.04, -0.62);
    }
    clockPanner.connect(ctx.destination);

    // 2. Spatial Panner for Banker's Lamp 60Hz/120Hz Hum
    const lampPanner = ctx.createPanner();
    lampPanner.panningModel = "HRTF";
    lampPanner.distanceModel = "inverse";
    lampPanner.refDistance = 0.65;
    lampPanner.maxDistance = 4.5;
    lampPanner.rolloffFactor = 2.0;
    if (lampPanner.positionX) {
      lampPanner.positionX.setValueAtTime(-1.05, ctx.currentTime);
      lampPanner.positionY.setValueAtTime(1.15, ctx.currentTime);
      lampPanner.positionZ.setValueAtTime(-0.62, ctx.currentTime);
    } else {
      (lampPanner as unknown as { setPosition: (x: number, y: number, z: number) => void }).setPosition(-1.05, 1.15, -0.62);
    }

    const lampGain = ctx.createGain();
    lampGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    lampGainRef.current = lampGain;

    const osc60 = ctx.createOscillator();
    osc60.type = "sine";
    osc60.frequency.setValueAtTime(60, ctx.currentTime);

    const osc120 = ctx.createOscillator();
    osc120.type = "sine";
    osc120.frequency.setValueAtTime(120, ctx.currentTime);

    const lampOscGain = ctx.createGain();
    lampOscGain.gain.setValueAtTime(0.65, ctx.currentTime);

    const lampFilter = ctx.createBiquadFilter();
    lampFilter.type = "lowpass";
    lampFilter.frequency.setValueAtTime(240, ctx.currentTime);

    osc60.connect(lampFilter);
    osc120.connect(lampOscGain);
    lampOscGain.connect(lampFilter);
    lampFilter.connect(lampGain);
    lampGain.connect(lampPanner);
    lampPanner.connect(ctx.destination);

    osc60.start();
    osc120.start();

    // 3. Spatial Panner for Rain Window Wind Pressure ([0.0, 1.85, -1.55])
    const windowPanner = ctx.createPanner();
    windowPanner.panningModel = "HRTF";
    windowPanner.distanceModel = "inverse";
    windowPanner.refDistance = 0.9;
    windowPanner.maxDistance = 5.2;
    windowPanner.rolloffFactor = 1.8;
    if (windowPanner.positionX) {
      windowPanner.positionX.setValueAtTime(0.0, ctx.currentTime);
      windowPanner.positionY.setValueAtTime(1.85, ctx.currentTime);
      windowPanner.positionZ.setValueAtTime(-1.55, ctx.currentTime);
    } else {
      (windowPanner as unknown as { setPosition: (x: number, y: number, z: number) => void }).setPosition(0.0, 1.85, -1.55);
    }

    const windowFilter = ctx.createBiquadFilter();
    windowFilter.type = "lowpass";
    windowFilter.frequency.setValueAtTime(260, ctx.currentTime);

    const windowGain = ctx.createGain();
    windowGain.gain.setValueAtTime(0.038, ctx.currentTime);

    // Doorway Acoustic Occlusion (Low-Pass Filter Transition):
    // Door Closed: Set filter cutoff to 380 Hz (heavy wood/masonry muffling)
    // Door Open: Sweep filter cutoff smoothly to 16,000 Hz over 180ms
    const acousticDoorFilter = ctx.createBiquadFilter();
    acousticDoorFilter.type = "lowpass";
    acousticDoorFilter.frequency.setValueAtTime(380, ctx.currentTime);
    acousticDoorFilter.Q.setValueAtTime(0.7, ctx.currentTime);

    const winBufLen = Math.floor(ctx.sampleRate * 2.0);
    const winBuf = ctx.createBuffer(1, winBufLen, ctx.sampleRate);
    const winData = winBuf.getChannelData(0);
    for (let i = 0; i < winBufLen; i++) {
      winData[i] = (Math.random() * 2 - 1) * 0.05;
    }
    const winNoise = ctx.createBufferSource();
    winNoise.buffer = winBuf;
    winNoise.loop = true;
    winNoise.connect(windowFilter);
    windowFilter.connect(windowGain);
    windowGain.connect(windowPanner);
    windowPanner.connect(acousticDoorFilter);
    acousticDoorFilter.connect(ctx.destination);
    winNoise.start();

    // 4. Footstep Graph
    const stepFilter = ctx.createBiquadFilter();
    stepFilter.type = "lowpass";
    stepFilter.frequency.value = 760;
    stepFilter.Q.value = 0.3;

    const stepGain = ctx.createGain();
    stepGain.gain.value = 0.0001;

    stepFilter.connect(stepGain);
    stepGain.connect(ctx.destination);

    stepFilterRef.current = stepFilter;
    stepGainRef.current = stepGain;

    // 5. Stairwell Slapback Delay Node (0.045s delay, 0.20 feedback, 900Hz lowpass)
    const stairDelay = ctx.createDelay();
    stairDelay.delayTime.setValueAtTime(0.045, ctx.currentTime);
    const stairFeedback = ctx.createGain();
    stairFeedback.gain.setValueAtTime(0.20, ctx.currentTime);
    const stairFilter = ctx.createBiquadFilter();
    stairFilter.type = "lowpass";
    stairFilter.frequency.setValueAtTime(900, ctx.currentTime);

    stairDelay.connect(stairFilter);
    stairFilter.connect(stairFeedback);
    stairFeedback.connect(stairDelay);
    stairFilter.connect(ctx.destination);
    stairDelayRef.current = stairDelay;

    // Synthesize footstep impulse buffers
    const bufferCount = 6;
    const duration = 0.17;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffers: AudioBuffer[] = [];
    for (let bufferIndex = 0; bufferIndex < bufferCount; bufferIndex += 1) {
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const channel = buffer.getChannelData(0);
      const variation = 0.88 + Math.random() * 0.24;
      const bodyFreq = 95 + Math.random() * 30;
      const phase = Math.random() * Math.PI * 2;
      for (let i = 0; i < length; i += 1) {
        const time = i / ctx.sampleRate;
        const attack = Math.min(1, time / 0.012);
        const bodyDecay = Math.exp(-time * 25);
        const textureDecay = Math.exp(-time * 90);
        const softBody = Math.sin(2 * Math.PI * bodyFreq * time + phase) * bodyDecay * 0.34;
        const soleTexture = (Math.random() * 2 - 1) * textureDecay * 0.045;
        channel[i] = (softBody + soleTexture) * attack * variation;
      }
      buffers.push(buffer);
    }
    stepBuffersRef.current = buffers;

    // Periodic room settling creaks
    const scheduleSettling = () => {
      settlingTimerRef.current = window.setTimeout(() => {
        if (unlocked) {
          const source = new Audio("/audio/ambience/wood-creak.mp3");
          source.preload = "auto";
          source.volume = 0.035 + Math.random() * 0.02;
          source.playbackRate = 0.94 + Math.random() * 0.12;
          source.addEventListener("ended", () => source.remove(), { once: true });
          void source.play().catch(() => {});
        }
        scheduleSettling();
      }, 25000 + Math.random() * 40000);
    };

    const unlock = () => {
      if (unlocked) return;
      unlocked = true;
      if (ctx.state === "suspended") {
        void ctx.resume();
      }
      void roomTone.play().catch(() => {});
      scheduleSettling();
    };

    void roomTone
      .play()
      .then(() => {
        unlocked = true;
        scheduleSettling();
      })
      .catch(() => {});

    // Interaction sound synthesis
    const playSwitchClick = () => {
      if (ctx.state !== "running") return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1420, t);
      osc.frequency.exponentialRampToValueAtTime(320, t + 0.024);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.025);
    };

    const playUVToggle = () => {
      if (ctx.state !== "running") return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(360, t);
      osc.frequency.setValueAtTime(720, t + 0.035);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.085);
    };

    const playDrawerSlide = () => {
      if (ctx.state !== "running") return;
      const t = ctx.currentTime;
      const bufLen = Math.floor(ctx.sampleRate * 0.28);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const dat = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) dat[i] = (Math.random() * 2 - 1) * 0.05;
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filt = ctx.createBiquadFilter();
      filt.type = "bandpass";
      filt.frequency.setValueAtTime(320, t);
      filt.frequency.exponentialRampToValueAtTime(180, t + 0.26);
      filt.Q.value = 1.8;
      const gn = ctx.createGain();
      gn.gain.setValueAtTime(0.001, t);
      gn.gain.linearRampToValueAtTime(0.12, t + 0.04);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      noise.connect(filt);
      filt.connect(gn);
      gn.connect(ctx.destination);
      noise.start(t);
    };

    const playSpeakerRelay = () => {
      if (ctx.state !== "running") return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gn = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(820, t);
      osc.frequency.exponentialRampToValueAtTime(180, t + 0.018);
      gn.gain.setValueAtTime(0.12, t);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.018);
      osc.connect(gn);
      gn.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.02);
    };

    let isDoorOpen = false;
    const updateDoorAcoustics = (open: boolean) => {
      isDoorOpen = open;
      if (ctx.state !== "running") return;
      const t = ctx.currentTime;
      const targetFreq = open ? 16000 : 380;
      acousticDoorFilter.frequency.cancelScheduledValues(t);
      acousticDoorFilter.frequency.setValueAtTime(acousticDoorFilter.frequency.value, t);
      acousticDoorFilter.frequency.exponentialRampToValueAtTime(targetFreq, t + 0.180);
    };

    const handleDoor = () => {
      if (!unlocked) return;
      const source = new Audio("/audio/doors/door-creak.wav");
      source.preload = "auto";
      source.volume = 0.18 + Math.random() * 0.06;
      source.playbackRate = 0.96 + Math.random() * 0.08;
      source.addEventListener("ended", () => source.remove(), { once: true });
      void source.play().catch(() => {});
      updateDoorAcoustics(!isDoorOpen);
    };

    window.addEventListener("pointerdown", unlock, { passive: true, once: true });
    window.addEventListener("keydown", unlock, { once: true });
    window.addEventListener("archive:toggle-door", handleDoor);
    window.addEventListener("archive:toggle-corridor-door", handleDoor);
    window.addEventListener("archive:enter-corridor", () => updateDoorAcoustics(true));
    window.addEventListener("archive:exit-corridor", () => updateDoorAcoustics(false));
    window.addEventListener("archive:toggle-lamp", playSwitchClick);
    window.addEventListener("archive:toggle-storage", playDrawerSlide);
    window.addEventListener("archive:activate-speaker", playSpeakerRelay);
    window.addEventListener("repository:toggle-uv", playUVToggle);

    // Save clock panner for scheduled ticks
    (ctx as unknown as { __clockPanner?: PannerNode }).__clockPanner = clockPanner;

    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("archive:toggle-door", handleDoor);
      window.removeEventListener("archive:enter-corridor", handleDoor);
      window.removeEventListener("archive:exit-corridor", handleDoor);
      window.removeEventListener("archive:toggle-lamp", playSwitchClick);
      window.removeEventListener("archive:toggle-storage", playDrawerSlide);
      window.removeEventListener("archive:activate-speaker", playSpeakerRelay);
      window.removeEventListener("repository:toggle-uv", playUVToggle);
      if (settlingTimerRef.current !== null) {
        window.clearTimeout(settlingTimerRef.current);
      }
      try {
        winNoise.stop();
      } catch {}
      try {
        roomTone.pause();
        roomTone.currentTime = 0;
        roomTone.removeAttribute("src");
        roomTone.src = "";
        roomTone.load();
      } catch {}
      try {
        osc60.stop();
        osc120.stop();
      } catch {}
      void ctx.close().catch(() => {});
      audioCtxRef.current = null;
      lampGainRef.current = null;
      stepFilterRef.current = null;
      stepGainRef.current = null;
      stairDelayRef.current = null;
    };
  }, []);

  // Update Banker's Lamp hum volume
  useEffect(() => {
    let lampIsOn = deskLampOn;
    const updateHum = (on: boolean) => {
      lampIsOn = on;
      const ctx = audioCtxRef.current;
      const lampGain = lampGainRef.current;
      if (!ctx || !lampGain) return;
      const target = lampIsOn ? 0.024 : 0.00001;
      lampGain.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
    };

    updateHum(deskLampOn);

    const handleToggle = (e: Event) => {
      const custom = e as CustomEvent<{ on?: boolean }>;
      const nextOn =
        typeof custom.detail?.on === "boolean"
          ? custom.detail.on
          : !lampIsOn;
      updateHum(nextOn);
    };

    window.addEventListener("archive:toggle-lamp", handleToggle);
    return () => window.removeEventListener("archive:toggle-lamp", handleToggle);
  }, [deskLampOn]);

  // Frame update for listener orientation, clock tick scheduling & footsteps
  useFrame(({ camera }) => {
    const ctx = audioCtxRef.current;
    if (!ctx || ctx.state !== "running") return;

    // 1. Update 3D Audio Listener
    const listener = ctx.listener;
    if (listener.positionX) {
      listener.positionX.setValueAtTime(camera.position.x, ctx.currentTime);
      listener.positionY.setValueAtTime(camera.position.y, ctx.currentTime);
      listener.positionZ.setValueAtTime(camera.position.z, ctx.currentTime);
      camera.getWorldDirection(audioListenerDirScratch);
      listener.forwardX.setValueAtTime(audioListenerDirScratch.x, ctx.currentTime);
      listener.forwardY.setValueAtTime(audioListenerDirScratch.y, ctx.currentTime);
      listener.forwardZ.setValueAtTime(audioListenerDirScratch.z, ctx.currentTime);
      listener.upX.setValueAtTime(camera.up.x, ctx.currentTime);
      listener.upY.setValueAtTime(camera.up.y, ctx.currentTime);
      listener.upZ.setValueAtTime(camera.up.z, ctx.currentTime);
    } else if ("setPosition" in listener) {
      (listener as unknown as { setPosition: (x: number, y: number, z: number) => void }).setPosition(
        camera.position.x, camera.position.y, camera.position.z
      );
      camera.getWorldDirection(audioListenerDirScratch);
      (listener as unknown as { setOrientation: (x: number, y: number, z: number, xUp: number, yUp: number, zUp: number) => void }).setOrientation(
        audioListenerDirScratch.x, audioListenerDirScratch.y, audioListenerDirScratch.z,
        camera.up.x, camera.up.y, camera.up.z
      );
    }

    // 2. Scheduled Antique Mantel Clock Escapement Ticks (Cadence: 1.0s)
    const clockPanner = (ctx as unknown as { __clockPanner?: PannerNode }).__clockPanner;
    if (clockPanner && ctx.currentTime >= nextClockTickRef.current) {
      if (nextClockTickRef.current === 0) {
        nextClockTickRef.current = ctx.currentTime + 0.2;
      } else {
        const t = nextClockTickRef.current;
        const isTick = clockTickToggleRef.current;
        clockTickToggleRef.current = !isTick;
        nextClockTickRef.current = t + 0.5; // Tick-tock every 0.5s (1 Hz cycle)

        // Escapement strike transient (bandpass around 1800 Hz / 1550 Hz)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        osc.type = "sine";
        osc.frequency.setValueAtTime(isTick ? 1820 : 1540, t);
        osc.frequency.exponentialRampToValueAtTime(isTick ? 420 : 340, t + 0.014);

        filter.type = "bandpass";
        filter.frequency.setValueAtTime(isTick ? 1750 : 1480, t);
        filter.Q.value = 3.8;

        const tickLevel = isTick ? 0.048 : 0.038;
        gain.gain.setValueAtTime(tickLevel, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.016);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(clockPanner);

        osc.start(t);
        osc.stop(t + 0.018);
      }
    }

    // 3. Movement Footstep Impulses
    const speed = speedRef.current;
    if (speed < 0.08) return;

    const now = performance.now();
    if (now - lastStepTime.current < nextStepInterval.current) return;

    lastStepTime.current = now;
    const cadenceBase = THREE.MathUtils.clamp(700 - speed * 55, 590, 700);
    nextStepInterval.current = cadenceBase + (Math.random() * 190 - 95);

    const buffers = stepBuffersRef.current;
    const stepFilter = stepFilterRef.current;
    const stepGain = stepGainRef.current;
    if (buffers.length === 0 || !stepFilter || !stepGain) return;

    const buffer = buffers[stepIndexRef.current % buffers.length];
    stepIndexRef.current = (stepIndexRef.current + 1) % buffers.length;

    // Surface-differentiated acoustic response
    const camX = camera.position.x;
    const camZ = camera.position.z;
    const inCarrelRug = camX >= -1.6 && camX <= 1.6 && camZ >= -1.1 && camZ <= 1.4;
    const inCorridorRunner = camX >= 4.4 && camX <= 20.4 && camZ >= 9.5 && camZ <= 10.9;
    const onCarpet = inCarrelRug || inCorridorRunner;
    const inStairwell = camX > 20.0 && camZ > 19.20;

    let attackTime = 0.012;
    let stepLevel = 0.18 + Math.random() * 0.07;

    if (onCarpet) {
      stepFilter.frequency.setValueAtTime(260 + Math.random() * 60, ctx.currentTime);
      stepLevel *= 0.55;
      attackTime = 0.024;
    } else if (inStairwell) {
      stepFilter.frequency.setValueAtTime(1100 + Math.random() * 250, ctx.currentTime);
      stepLevel = 0.20 + Math.random() * 0.06;
      attackTime = 0.006;
    } else {
      // Hardwood
      stepFilter.frequency.setValueAtTime(650 + Math.random() * 200, ctx.currentTime);
      attackTime = 0.012;

      // ~12% chance of subtle high-passed (2200Hz) wood-creak chirp
      if (Math.random() < 0.12) {
        try {
          const creakOsc = ctx.createOscillator();
          const creakGain = ctx.createGain();
          const creakFilter = ctx.createBiquadFilter();
          creakOsc.type = "sawtooth";
          creakOsc.frequency.setValueAtTime(2150 + Math.random() * 200, ctx.currentTime);
          creakFilter.type = "highpass";
          creakFilter.frequency.setValueAtTime(2200, ctx.currentTime);
          creakGain.gain.setValueAtTime(0.0001, ctx.currentTime);
          creakGain.gain.exponentialRampToValueAtTime(0.018, ctx.currentTime + 0.008);
          creakGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.09);
          creakOsc.connect(creakFilter);
          creakFilter.connect(creakGain);
          creakGain.connect(ctx.destination);
          creakOsc.start(ctx.currentTime);
          creakOsc.stop(ctx.currentTime + 0.095);
        } catch {}
      }
    }

    stepGain.gain.cancelScheduledValues(ctx.currentTime);
    stepGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    stepGain.gain.exponentialRampToValueAtTime(stepLevel, ctx.currentTime + attackTime);
    stepGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(stepFilter);
    if (inStairwell && stairDelayRef.current) {
      source.connect(stairDelayRef.current);
    }
    source.start();
  });

  return null;
}

export default function ArchiveRoomBlockout() {
  const [doorOpen, setDoorOpen] = useState(false);
  const deskLampOnRef = useRef(true);
  const [storageDrawerOpen, setStorageDrawerOpen] = useState(false);
  const [speakerPlayed, setSpeakerPlayed] = useState(false);
  const [speakerSubtitle, setSpeakerSubtitle] = useState<string | null>(null);

  // Archive & Corridor Connection
  const [corridorDoorOpen, setCorridorDoorOpen] = useState(true);

  const caseProgress = useGameStore((s) => s.caseProgress);
  const [dossierRetrieved, setDossierRetrieved] = useState(() => {
    return Boolean(caseProgress["case-01"]?.opened && caseProgress["case-01"]?.travelInitiated);
  });

  const lampCookie = useMemo(() => getArchiveLampCookieTexture(), []);

  const triggerSpeakerMessage = useCallback(() => {
    window.dispatchEvent(new CustomEvent("archive:activate-speaker"));
    setSpeakerSubtitle('THE ARCHIVE [7-B] · "Investigator present."');
    window.setTimeout(() => {
      setSpeakerSubtitle('THE ARCHIVE [7-B] · "Case intake ready."');
    }, 1800);
    window.setTimeout(() => {
      setSpeakerSubtitle(null);
      setSpeakerPlayed(true);
    }, 4200);
  }, []);

  useEffect(() => {
    let timer: number | null = null;
    const handleLampToggle = (e: Event) => {
      const custom = e as CustomEvent<{ on?: boolean }>;
      const nextOn =
        typeof custom.detail?.on === "boolean"
          ? custom.detail.on
          : !deskLampOnRef.current;
      deskLampOnRef.current = nextOn;
      if (nextOn && !speakerPlayed) {
        if (timer) window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          triggerSpeakerMessage();
        }, 3400);
      }
    };
    window.addEventListener("archive:toggle-lamp", handleLampToggle);
    return () => {
      window.removeEventListener("archive:toggle-lamp", handleLampToggle);
      if (timer) window.clearTimeout(timer);
    };
  }, [speakerPlayed, triggerSpeakerMessage]);

  useEffect(() => {
    const handleDoor = () => setDoorOpen((prev) => !prev);
    const handleCorridorDoor = () => setCorridorDoorOpen((prev) => !prev);
    const handleStorage = () => setStorageDrawerOpen((prev) => !prev);
    const handleSpeaker = () => triggerSpeakerMessage();
    const handleRetrieve = () => setDossierRetrieved(true);

    window.addEventListener("archive:toggle-door", handleDoor);
    window.addEventListener("archive:toggle-corridor-door", handleCorridorDoor);
    window.addEventListener("archive:toggle-storage", handleStorage);
    window.addEventListener("archive:trigger-speaker", handleSpeaker);
    window.addEventListener("archive:retrieve-folder", handleRetrieve);

    return () => {
      window.removeEventListener("archive:toggle-door", handleDoor);
      window.removeEventListener("archive:toggle-corridor-door", handleCorridorDoor);
      window.removeEventListener("archive:toggle-storage", handleStorage);
      window.removeEventListener("archive:trigger-speaker", handleSpeaker);
      window.removeEventListener("archive:retrieve-folder", handleRetrieve);
    };
  }, [triggerSpeakerMessage]);

  const [seatedChairId, setSeatedChairId] = useState<string | null>(null);
  const isSeated = Boolean(seatedChairId);

  const activateInteractable = useCallback((id: string) => {
    if (ARCHIVE_CHAIR_IDS.has(id)) {
      setSeatedChairId((prev) => (prev === id ? null : id));
      return;
    }
    if (id === "archive-door") {
      window.dispatchEvent(new CustomEvent("archive:toggle-door"));
    }
    if (id === "repository-corridor-door") {
      setCorridorDoorOpen((prev) => !prev);
    }
    if (id === "sublevel-archive-door") {
      setSpeakerSubtitle("GROUND ARCHIVE LEVEL 0 · ACCESS RESTRICTED · CLEARANCE LEVEL 2 REQUIRED");
      window.setTimeout(() => {
        setSpeakerSubtitle((prev) =>
          prev === "GROUND ARCHIVE LEVEL 0 · ACCESS RESTRICTED · CLEARANCE LEVEL 2 REQUIRED" ? null : prev
        );
      }, 4000);
      return;
    }
    if (id === "upper-archive-door") {
      setSpeakerSubtitle("UPPER OBSERVATORY LEVEL 2 · LOCKED · OBSERVATORY KEY REQUIRED");
      window.setTimeout(() => {
        setSpeakerSubtitle((prev) =>
          prev === "UPPER OBSERVATORY LEVEL 2 · LOCKED · OBSERVATORY KEY REQUIRED" ? null : prev
        );
      }, 4000);
      return;
    }
    if (id === "basement-vault-door") {
      setSpeakerSubtitle("SUB-BASEMENT ARCHIVAL VAULT · SECURED · BIO-METRIC INTERLOCK ACTIVE");
      window.setTimeout(() => {
        setSpeakerSubtitle((prev) =>
          prev === "SUB-BASEMENT ARCHIVAL VAULT · SECURED · BIO-METRIC INTERLOCK ACTIVE" ? null : prev
        );
      }, 4000);
      return;
    }
    if (id === "repository-uv-lamp") {
      window.dispatchEvent(new CustomEvent("repository:toggle-uv"));
    }
    if (id === "desk-lamp") {
      window.dispatchEvent(new CustomEvent("archive:toggle-lamp"));
    }
    if (id === "field-case-storage") {
      window.dispatchEvent(new CustomEvent("archive:toggle-storage"));
    }
    if (id === "archive-speaker") {
      window.dispatchEvent(new CustomEvent("archive:trigger-speaker"));
    }
    if (id === "case-01-folder") {
      setDossierRetrieved(true);
      recordPhysicalInteraction("case-01-folder", "case-01");
      window.dispatchEvent(
        new CustomEvent("archive:inspection-start", { detail: { distance: 0.65 } })
      );
    }
    if (id === "archive-map") {
      recordPhysicalInteraction("archive-map", "case-01");
      useGameStore.getState().setEvidenceState("E-06", "OBSERVED");
      window.dispatchEvent(
        new CustomEvent("archive:inspection-start", { detail: { distance: 0.65 } })
      );
    }
    if (id === "archive-terminal") {
      recordPhysicalInteraction("archive-terminal", "case-01");
      useGameStore.getState().setEvidenceState("E-05", "OBSERVED");
      window.dispatchEvent(
        new CustomEvent("archive:inspection-start", { detail: { distance: 0.55 } })
      );
    }
    if (id === "carrel-plaque") {
      window.dispatchEvent(
        new CustomEvent("archive:inspection-start", { detail: { distance: 0.55 } })
      );
    }
  }, []);

  useEffect(() => {
    if (isSeated) {
      window.dispatchEvent(
        new CustomEvent("archive:inspection-start", { detail: { distance: 0.72 } })
      );
    } else {
      window.dispatchEvent(new CustomEvent("archive:inspection-end"));
    }
  }, [isSeated]);

  const movementSpeedFeedbackRef = useRef(0);

  useEffect(() => {
    (window as unknown as { __archiveRoom?: unknown }).__archiveRoom = {
      isSeated,
      seatedChairId,
      setSeatedChairId,
      setIsSeated: (val: boolean) => setSeatedChairId(val ? "archive-chair-7b" : null),
      doorOpen,
      setDoorOpen,
      corridorDoorOpen,
      setCorridorDoorOpen,
      get deskLampOn() {
        return deskLampOnRef.current;
      },
      setDeskLamp: (on: boolean) => {
        window.dispatchEvent(
          new CustomEvent("archive:toggle-lamp", { detail: { on } }),
        );
      },
      transitionToZone: (targetZone: "repository" | "corridor") => {
        const controls = (window as unknown as {
          __archiveCameraControls?: {
            teleport: (x: number, y: number, z: number, yaw?: number, pitch?: number) => void;
          };
        }).__archiveCameraControls;
        if (targetZone === "corridor") {
          controls?.teleport(5.8, PLAYER_EYE_HEIGHT, 10.2, -Math.PI / 2, 0);
        } else {
          controls?.teleport(3.6, PLAYER_EYE_HEIGHT, 10.2, Math.PI / 2, 0);
        }
      },
      startInspection: (distance = 0.72) =>
        window.dispatchEvent(new CustomEvent("archive:inspection-start", { detail: { distance } })),
      endInspection: () =>
        window.dispatchEvent(new CustomEvent("archive:inspection-end")),
    };
  }, [isSeated, seatedChairId, doorOpen, corridorDoorOpen]);

  return (
    <div className={styles.archiveRoomBlockout} aria-hidden="true">
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: 10,
          height: 10,
          transform: "translate(-50%, -50%)",
          zIndex: 25,
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 4,
            top: 0,
            width: 2,
            height: 10,
            background: "rgba(245, 238, 220, 0.9)",
            boxShadow: "0 0 3px rgba(0, 0, 0, 0.9)",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 4,
            width: 10,
            height: 2,
            background: "rgba(245, 238, 220, 0.9)",
            boxShadow: "0 0 3px rgba(0, 0, 0, 0.9)",
          }}
        />
      </div>

      <ArchiveHUDPrompt
        storageDrawerOpen={storageDrawerOpen}
        dossierRetrieved={dossierRetrieved}
        doorOpen={doorOpen}
        corridorDoorOpen={corridorDoorOpen}
        isSeated={isSeated}
      />

      {speakerSubtitle && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            left: "50%",
            bottom: 58,
            transform: "translateX(-50%)",
            zIndex: 26,
            padding: "7px 14px",
            border: "1px solid rgba(220, 205, 170, 0.25)",
            background: "rgba(10, 8, 6, 0.72)",
            color: "rgba(240, 232, 215, 0.95)",
            fontSize: 11,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            pointerEvents: "none",
            userSelect: "none",
            fontFamily: "monospace, sans-serif",
          }}
        >
          {speakerSubtitle}
        </div>
      )}

      <div
        style={{
          position: "absolute",
          left: 18,
          bottom: 18,
          zIndex: 20,
          padding: "8px 10px",
          border: "1px solid rgba(220, 205, 170, 0.22)",
          background: "rgba(12, 10, 8, 0.58)",
          color: "rgba(235, 225, 205, 1.05)",
          fontSize: 11,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        {isSeated
          ? "WASD or Click to stand up · Click interactables at desk"
          : "WASD to move · Shift to crouch · Click to look · Right-click to release · Esc also releases"}
      </div>

      <Canvas
        shadows={{ enabled: true, type: THREE.PCFShadowMap }}
        className={styles.archiveRoomCanvas}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.18,
        }}
        onCreated={({ gl }) => {
          gl.debug.checkShaderErrors = false;
          gl.setClearColor(new THREE.Color("#000000"), 1);
          gl.shadowMap.enabled = true;
          gl.shadowMap.type = THREE.PCFShadowMap;
          gl.shadowMap.autoUpdate = false;
          gl.shadowMap.needsUpdate = true;
        }}
        dpr={[1, 1.5]}
        frameloop="always"
      >
        <ArchiveCanvasDisposer />
        <ArchiveShaderWarmup />
        <ArchiveAudioSystem speedRef={movementSpeedFeedbackRef} />
        <ArchiveCamera
          speedRef={movementSpeedFeedbackRef}
          onInteract={activateInteractable}
          isSeated={isSeated}
          seatedChairId={seatedChairId}
          onStand={() => setSeatedChairId(null)}
          doorOpen={doorOpen}
          corridorDoorOpen={corridorDoorOpen}
        />
        <FirstPersonHands enabled={!isSeated} />
        <fog
          attach="fog"
          args={["#090b0e", 7.0, 22.0]}
        />

        {/* Gentle scene-wide fill: lifts wall, floor, and prop detail without adding shadow casters. */}
        <hemisphereLight
          name="archive-ambient-sky-fill"
          args={["#c2cedf", "#392d23", 0.42]}
        />
        <ambientLight
          name="archive-low-level-ambient-fill"
          color="#b7c4d6"
          intensity={0.14}
        />

        <Suspense fallback={null}>
          {/* Spatial Zone A: Architecture, Carrel 7-B, and Repository */}
          <ArchiveArchitecture
            doorOpen={doorOpen}
            corridorDoorOpen={corridorDoorOpen}
          />

          <ArchiveCarrelZone
            deskLampOn={deskLampOnRef.current}
            drawerOpen={storageDrawerOpen}
            caseRetrieved={dossierRetrieved}
          />

          <ArchiveRepositoryZone
            isSeated={isSeated}
            seatedChairId={seatedChairId}
            corridorDoorOpen={corridorDoorOpen}
          />

          {/* Spatial Zone B: Connected Institutional Corridor Network (Asynchronously streamed so Carrel 7-B loads instantly) */}
          <Suspense fallback={null}>
            <group
              name="archive-corridor-network-root"
              position={[REPOSITORY_WIDTH / 2 - 0.06, 0, REPOSITORY_CENTER_Z + 0.2]}
            >
              <ArchiveCorridorNetwork />
            </group>
          </Suspense>

          {/* Local environment reflection probe for Carrel 7-B and Repository (static single bake) */}
          <ArchiveEnvironmentProbe triggerKey={undefined} />

          {/* TEMP SHADER-WARMUP TEST: keep all scene geometry mounted, but hold post-processing off. */}
          {false && <ArchivePostProcessing />}

        </Suspense>
      </Canvas>
    </div>
  );
}



