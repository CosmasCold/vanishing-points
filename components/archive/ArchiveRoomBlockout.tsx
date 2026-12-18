"use client";

import { PerspectiveCamera } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import React, { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import * as THREE from "three";

import styles from "./ArchiveShell.module.css";
import { archiveInteractionRegistry } from "./room/ArchiveInteractionRegistry";
import { recordPhysicalInteraction } from "@/lib/investigation/physicalInteraction";
import { useGameStore } from "@/stores/gameStore";
import { NARRATIVE_FLAGS } from "@/data/narrativeTypes";
import ArchiveCorridorNetwork from "./corridor/ArchiveCorridorNetwork";
import { FlashlightRig } from '../shared/FlashlightRig';
import { UvLampModel } from '../shared/equipment/UvLampModel';
import { TimingCalibratorModel } from '../shared/equipment/TimingCalibratorModel';
import { FieldEquipment3D } from '../shared/equipment/HydrophoneKitModel';
import { ArchiveTerminalCamera, archiveChairMotion, type ArchiveTerminalFocus } from './room/ArchiveInteractionMotion';
import ArchivePostProcessing from "./ArchivePostProcessing";
import ArchiveEnvironmentProbe from "./ArchiveEnvironmentProbe";
import { deepDisposeScene } from "@/lib/sceneDisposer";
import { pruneEnvironmentAssets, retainEnvironmentAsset } from "@/lib/engine/engineLifecycle";
import { ArchivePerfCollector } from "./diagnostics/ArchivePerfCollector";
import ArchiveRenderDiagnostics from "./diagnostics/ArchiveRenderDiagnostics";
import { TraversalSurfaceLayer } from "@/components/shared/traversal/TraversalAuthoring";
import { ARCHIVE_TRAVERSAL_REGIONS } from "@/lib/archive/archiveTraversalSurfaces";
import ArchivePerfOverlay from "./diagnostics/ArchivePerfOverlay";
import { ArchiveSteadyStateRecorder, ArchiveSteadyStateRecorderOverlay } from "./diagnostics/ArchiveSteadyStateRecorder";
import { InvestigatorSurfaceAudio } from "@/components/shared/InvestigatorSurfaceAudio";
import { updateCameraWithKeystone, getCameraViewDirection } from "@/components/shared/ArchitecturalKeystoneProjection";
import { FirstPersonCameraModel } from "@/lib/firstPersonCamera/FirstPersonCameraModel";
import { applyFirstPersonCamera } from "@/components/shared/FirstPersonCameraRig";
import {
  BiomechanicalLocomotionSolver,
  DampedEyeHeight,
  advanceLocomotionVelocity,
  emitLocomotionScrape,
  installLocomotionAbortHandlers,
  locomotionState,
  resolveLocomotionTarget,
  UNIFIED_LOCOMOTION,
} from "@/components/shared/UnifiedLocomotion";
import { AdvancedLocomotionController, resolvePosture } from "@/components/shared/AdvancedLocomotion";
import { createPlayerFrame } from "@/lib/framework/traversal/PlayerSimulation";
import { resolveTraversalState } from "@/lib/framework/traversal/TraversalStateModel";
import { getTraversalManager } from "@/lib/framework/TraversalManager";

/** One reusable frame for the authoritative player record. */
const _playerFrame = createPlayerFrame();
import { createArchiveLocomotionProbe } from "@/lib/archive/archiveLocomotionProbe";
import { TraversalDebugOverlay } from "@/components/shared/traversal/TraversalDebugOverlay";
import { sampleTraversalSurface } from "@/lib/physics/surfaceClassification";
import { inputManager } from "@/lib/input/InputManager";
import {
  PLAYER_EYE_HEIGHT,
  PLAYER_CROUCH_EYE_HEIGHT,
  WALK_SPEED,
  CROUCH_SPEED,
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
import { ArchiveRadiator } from "./room/ArchiveRadiator";
import { CarrelIndirectLighting, RepositoryIndirectLighting } from "./room/ArchiveIndirectLighting";
import { ARCHIVE_COOL_AMBIENT_COLOR, ARCHIVE_COOL_AMBIENT_INTENSITY } from "./corridor/ArchiveCorridorMaterials";
import { createArchiveZoneCullingState, updateArchiveZoneCulling } from "./room/ArchiveZoneCulling";
import ArchivePrecompileWarmup from "./room/ArchivePrecompileWarmup";
import { archiveLifecycle } from "./room/ArchiveLifecycleStore";
import { applyShadowOptimization, refreshRegisteredShadowLights, releaseShadowOptimization, triggerShadowUpdate } from "@/hooks/useShadowOptimization";
import { ArchiveInteractionRaycast } from "./ArchiveInteractionRaycast";
import ArchiveInitialRenderGate from "./room/ArchiveInitialRenderGate";
import { installArchiveLocalShadows } from "./room/ArchiveLocalShadows";
import { ARCHIVE_DEPARTMENT_ROOMS, resolveArchiveDepartmentMovement } from "@/lib/archive/archiveDepartmentLayout";
import {
  ARCHIVE_FLOOR2_ORIGIN,
  isArchiveFloor2Position,
  resolveArchiveFloor2Movement,
} from "@/lib/archive/archiveFloor2Layout";
import {
  ARCHIVE_FLOOR4_ORIGIN,
  isArchiveFloor4Position,
  resolveArchiveFloor4Movement,
} from "@/lib/archive/archiveFloor4Layout";
import { BASEMENT_DOORS, isArchiveBasementPosition, resolveArchiveBasementMovement } from "@/lib/archive/archiveBasementLayout";
import {
  ARCHIVE_FLOOR1_ORIGIN,
  isArchiveFloor1Position,
  resolveArchiveFloor1Movement,
} from "@/lib/archive/archiveFloor1Layout";

const ArchiveFloor2 = dynamic(() => import("./ArchiveFloor2"), { ssr: false });
const ArchiveFloor1 = dynamic(() => import("./ArchiveFloor1"), { ssr: false });
const ArchiveFloor4 = dynamic(() => import("./ArchiveFloor4"), { ssr: false });
const ArchiveBasement = dynamic(() => import("./ArchiveBasement"), { ssr: false });

import { STOREY_RISE, LANDING_DEPTH, FLIGHT_RUN, SHAFT_CLEAR_LENGTH, archiveStairElevation } from '@/lib/archive/archiveStairwellLayout';

export { clearArchiveBakeCache };

// Idle camera motion is suppressed cleanly at its source (UnifiedLocomotion and seated/standing camera calculations)
export const DEBUG_FREEZE_BREATH_ANGLES = false;
export const DEBUG_FREEZE_IDLE_CAMERA_MOTION = false;

/**
 * Overhead clearance test for the Archive walkable volume. Repository
 * shelving, carrels, doors and stair soffits are all full-height obstructions
 * already resolved by the inline zone clamps, so there is no geometry an
 * investigator can stand beneath. Kept as a hook so the standing test stays
 * explicit and centralized with the other cases.
 */
const archiveCanStandAt = (_x: number, _z: number) => true;
const EMPTY_ARCHIVE_DOORS = new Set<string>();
/** Below the Basement B plate (elevation -12): the shared controller's last
 *  resort boundary guard, never a gameplay surface. */
const ARCHIVE_ESCAPE_FLOOR = -3 * STOREY_RISE - 2.9;

/**
 * Gameplay input unlocks when the loading screen hands the scene over.
 *
 * `__archiveReady` is the *visual* completion signal: it waits for the
 * reflection probe's six cube faces and the post-processing validation frames.
 * Those are polish, and on a slow device (or a throttled tab) they can take a
 * long time or stall outright. Gating keyboard, pointer-lock and interaction on
 * them means a stalled warmup silently disables every control, so input unlocks
 * on the shader warmup that actually ends the loading screen instead.
 */
const archiveInputReady = () => {
  if (typeof window === "undefined") return false;
  if ((window as unknown as { __archiveReady?: boolean }).__archiveReady) return true;
  return archiveLifecycle.isWarmupComplete();
};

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
  westCorridorDoorOpen = true,
  isSeated,
}: {
  deskLampOn?: boolean;
  storageDrawerOpen: boolean;
  dossierRetrieved: boolean;
  doorOpen: boolean;
  corridorDoorOpen?: boolean;
  westCorridorDoorOpen?: boolean;
  isSeated: boolean;
}) {
  const activeInteractable = useGlobalInteractable();
  const [lampOn, setLampOn] = useState(initialDeskLampOn);
  const [, setBindingsVersion] = useState(0);

  useEffect(() => inputManager.subscribe(() => setBindingsVersion((v) => v + 1)), []);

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

  const [, setHallwayDoorsVersion] = useState(0);
  useEffect(() => {
    const handleDoor = () => setHallwayDoorsVersion((v) => v + 1);
    window.addEventListener("archive:hallway-door-changed", handleDoor);
    return () => {
      window.removeEventListener("archive:hallway-door-changed", handleDoor);
    };
  }, []);

  const floor2EntranceOpen =
    typeof window !== "undefined" &&
    Boolean(
      (window as unknown as { __archiveOpenDoors?: Set<string> }).__archiveOpenDoors?.has(
        "FLOOR 2 ENTRANCE",
      ),
    );

  if (
    !(
      activeInteractable === "archive-door" ||
      activeInteractable === "repository-corridor-door" ||
      activeInteractable === "repository-west-corridor-door" ||
      activeInteractable === "sublevel-archive-door" ||
      activeInteractable === "upper-archive-door" ||
      activeInteractable === "basement-vault-door" ||
      activeInteractable === "hallway-door:basement-vault-door" ||
      BASEMENT_DOORS.some((d) => d.id === activeInteractable) ||
      activeInteractable === "repository-uv-lamp" ||
      activeInteractable === "repository-desk-lamp" ||
      activeInteractable === "desk-lamp" ||
      activeInteractable === "field-case-storage" ||
      activeInteractable === "case-01-folder" ||
      activeInteractable === "archive-map" ||
      activeInteractable === "archive-terminal" ||
      activeInteractable === "archive-records-terminal" ||
      activeInteractable === "carrel-schopenhauer-portrait" ||
      activeInteractable === "repository-reel-station" ||
      activeInteractable === "floor1-director-desk" ||
      activeInteractable === "floor4-telescope" ||
      activeInteractable === "archive-expedition-register" ||
      activeInteractable === "archive-computer-access" ||
      activeInteractable === "hallway-door" ||
      activeInteractable?.startsWith("hallway-door") ||
      (activeInteractable && ARCHIVE_CHAIR_IDS.has(activeInteractable)) ||
      isSeated
    )
  ) {
    return null;
  }

  const rawPromptText = activeInteractable === "archive-expedition-register"
    ? "CONSULT EXPEDITION REGISTER [CLICK]"
    : activeInteractable === "repository-desk-lamp"
    ? "TOGGLE EXAMINATION DESK LAMP [CLICK]"
    : isSeated
    ? activeInteractable === "desk-lamp"
      ? lampOn
        ? "SWITCH OFF DESK LAMP [CLICK]"
        : "TURN ON DESK LAMP [CLICK]"
      : activeInteractable === "case-01-folder"
      ? dossierRetrieved
        ? "EXAMINE CASE 01 DOSSIER [CLICK]"
        : "RETRIEVE DOSSIER: CASE 01 [CLICK]"
      : activeInteractable === "archive-terminal"
      ? "ACCESS CARREL 7-B CRT TERMINAL [CLICK]"
      : activeInteractable === "archive-records-terminal"
      ? "A.R.I.S. RECORDS TERMINAL [CLICK]"
      : activeInteractable === "field-case-storage"
      ? storageDrawerOpen
        ? "CLOSE STORAGE COMPARTMENT [CLICK]"
        : "FIELD-CASE STORAGE [CLICK]"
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
    : activeInteractable === "archive-map"
    ? "CONSULT ARCHIVE WALL MAP [CLICK]"
    : activeInteractable === "archive-terminal"
    ? "ACCESS CARREL 7-B CRT TERMINAL [CLICK]"
    : activeInteractable === "archive-records-terminal"
    ? "A.R.I.S. RECORDS TERMINAL [CLICK]"
    : activeInteractable === "archive-door"
    ? doorOpen
      ? "CLOSE REPOSITORY DOOR [CLICK]"
      : "OPEN REPOSITORY DOOR [CLICK]"
    : activeInteractable === "repository-corridor-door"
    ? corridorDoorOpen
      ? "CLOSE CORRIDOR DOORS [CLICK]"
      : "OPEN CORRIDOR DOORS [CLICK]"
    : activeInteractable === "repository-west-corridor-door"
    ? westCorridorDoorOpen
      ? "CLOSE WEST CORRIDOR DOORS [CLICK]"
      : "OPEN WEST CORRIDOR DOORS [CLICK]"
    : activeInteractable === "sublevel-archive-door"
    ? floor2EntranceOpen
      ? "CLOSE FLOOR 2 ENTRANCE [CLICK]"
      : "OPEN FLOOR 2 · GENERAL ARCHIVES [CLICK]"
    : activeInteractable === "upper-archive-door"
    ? "FLOOR 4 · OBSERVATORY & ATTIC · LOCKED"
    : activeInteractable === "basement-vault-door" || activeInteractable === "hallway-door:basement-vault-door"
    ? "BASEMENT B · SERVICE ENTRANCE [CLICK]"
    : BASEMENT_DOORS.some(d => d.id === activeInteractable)
    ? `${BASEMENT_DOORS.find(d => d.id === activeInteractable)!.label} · ${BASEMENT_DOORS.find(d => d.id === activeInteractable)!.locked && !(activeInteractable === "b-door-sealed" && useGameStore.getState().narrativeTools.includes("vault-b90")) ? "LOCKED" : "OPEN / CLOSE [CLICK]"}`
    : activeInteractable === "carrel-schopenhauer-portrait"
    ? "INSPECT SCHOPENHAUER PORTRAIT [CLICK]"
    : activeInteractable === "repository-reel-station"
    ? "APPROACH RECEPTION RADIO [CLICK]"
    : activeInteractable === "floor1-director-desk"
    ? "INSPECT DIRECTOR'S DESK [CLICK]"
    : activeInteractable === "floor4-telescope"
    ? "USE EQUATORIAL TELESCOPE [CLICK]"
    : activeInteractable === "archive-computer-access"
    ? "SECURE COMPUTING FACILITY · CLEARANCE REQUIRED [CLICK]"
    : activeInteractable === "repository-uv-lamp"
    ? "TOGGLE UV EXAMINATION LAMP [CLICK]"
    : activeInteractable?.startsWith("hallway-door")
    ? (() => {
        const rawKey = activeInteractable.includes(":")
          ? activeInteractable.slice(activeInteractable.indexOf(":") + 1)
          : "";
        const wing = rawKey.startsWith("west/") ? "west" : "east";
        const doorCode = rawKey.startsWith("west/") ? rawKey.slice("west/".length) : rawKey;
        const label = ARCHIVE_DEPARTMENT_ROOMS[wing].find((room) => room.doorKey === doorCode)?.label ?? doorCode;
        const isOpen = (window as unknown as { __archiveOpenDoors?: Set<string> }).__archiveOpenDoors?.has(rawKey);
        return `${isOpen ? "CLOSE" : "OPEN"} DOOR ${label ? `[${label}]` : ""}`.trim() + " [CLICK]";
      })()
    : "Click to interact";

  // Prompts always reflect the currently configured interaction binding.
  const promptText = rawPromptText.replace(/\[CLICK\]/g, `[${inputManager.bindingLabel("interact") || "E"}]`);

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
  westCorridorDoorOpen = true,
  deskLampOn = false,
  openDoorsRef,
}: {
  speedRef: { current: number };
  onInteractableChange?: (id: string | null) => void;
  onInteract: (id: string) => void;
  isSeated?: boolean;
  seatedChairId?: string | null;
  onStand?: () => void;
  doorOpen?: boolean;
  corridorDoorOpen?: boolean;
  westCorridorDoorOpen?: boolean;
  deskLampOn?: boolean;
  openDoorsRef?: React.MutableRefObject<Set<string>>;
}) {
  const cameraRef = useRef<THREE.PerspectiveCamera>(null);
  const interactionRayRef = useRef(new ArchiveInteractionRaycast());
  const currentInteractableRef = useRef<string | null>(null);
  const currentInteractableNodeRef = useRef<THREE.Object3D | null>(null);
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

  const westCorridorDoorOpenRef = useRef(westCorridorDoorOpen);
  useEffect(() => {
    westCorridorDoorOpenRef.current = westCorridorDoorOpen;
  }, [westCorridorDoorOpen]);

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
    const handleInspectStart = (event: Event) => {
      inspectingRef.current = (event as CustomEvent<{lockInput?:boolean}>).detail?.lockInput !== false;
    };
    const handleInspectEnd = () => { inspectingRef.current = false; };
    window.addEventListener("archive:inspection-start", handleInspectStart);
    window.addEventListener("archive:inspection-end", handleInspectEnd);
    return () => {
      window.removeEventListener("archive:inspection-start", handleInspectStart);
      window.removeEventListener("archive:inspection-end", handleInspectEnd);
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
  const transitionCameraOffsetRef = useRef(new THREE.Vector3());
  const transitionLookRef = useRef(new THREE.Vector2());
  const terminalCamera = useMemo(()=>new ArchiveTerminalCamera(),[]);

  const wasSeatedRef = useRef(false);
  const previousChairIdRef = useRef<string | null>(null);

  const keysRef = useRef<Record<string, boolean>>({});
  const yawRef = useRef(0.211);
  const pitchRef = useRef(-0.055);
  const mouseDeltaRef = useRef({ x: 0, y: 0 });
  const velocityRef = useRef(new THREE.Vector2(0, 0));
  const basePositionRef = useRef(new THREE.Vector3(0.9, PLAYER_EYE_HEIGHT, 4.2));
  const currentEyeHeightRef = useRef<number>(PLAYER_EYE_HEIGHT);
  const stairFloorElevationRef = useRef(0.0);
  const isCrouchedRef = useRef(false);
  const isCrawlingRef = useRef(false);
  const crawlToggledRef = useRef(false);
  const biomechanicalSolverRef = useRef(new BiomechanicalLocomotionSolver(0.211));
  const fpCameraRef = useRef(new FirstPersonCameraModel());
  const eyeSpringRef = useRef(new DampedEyeHeight(PLAYER_EYE_HEIGHT));
  // Shared physical traversal: the Archive supplies support/wall answers from
  // its own surveyed floor and the controller decides about footing. Vertical
  // integration stays with the Archive's floor resolver (see the probe module).
  const advancedLocomotionRef = useRef(new AdvancedLocomotionController());
  // The Archive resolves one authoritative floor elevation per frame (floor
  // plates and the ramped switchback); the probe and the controller read it.
  const archiveProbeRef = useRef(
    createArchiveLocomotionProbe(() => stairFloorElevationRef.current, () => openDoorsRef?.current ?? EMPTY_ARCHIVE_DOORS),
  );
  const archiveSurfaceRef = useRef((x: number, z: number, feetY: number) =>
    sampleTraversalSurface(x, z, feetY),
  );
  // Shared authoritative player record placement (Phase 8.1).
  useEffect(() => {
    getTraversalManager().player.enterWorld("archive", {
      x: 0.9,
      z: 4.2,
      y: 0,
      yaw: 0.211,
      pitch: -0.055,
    });
  }, []);
  const breathTimeRef = useRef(0);

  // Last known finite pose. A single non-finite value anywhere in the rig
  // (mouse delta, spring state, locomotion offset) makes every world matrix and
  // projection non-finite, which frustum-culls the entire scene: the composer
  // keeps running over an empty frame while post-processing warps its stale
  // history. Repairs are reported so the source stays visible in diagnostics.
  const lastFinitePoseRef = useRef({
    x: 0.9, y: PLAYER_EYE_HEIGHT, z: 4.2,
    yaw: 0.211, pitch: -0.055,
    aspect: 0,
    baseX: 0.9, baseY: PLAYER_EYE_HEIGHT, baseZ: 4.2,
  });

  // Apply the authored Carrel 7-B opening pose before the first WebGL paint.
  // The frame loop also owns this pose after mount, but waiting for useFrame
  // leaves the default camera rotation visible for one frame on a fresh load.
  useLayoutEffect(() => {
    const camera = cameraRef.current;
    if (!camera) return;
    camera.position.set(0.9, PLAYER_EYE_HEIGHT, 4.2);
    updateCameraWithKeystone(camera, 0.211, -0.055, 0);
    camera.updateProjectionMatrix();
  }, []);

  const stairPitchBiasRef = useRef(0);
  const lastStairFloorElevationRef = useRef(0.0);
  const zoneCullingRef = useMemo(() => createArchiveZoneCullingState(), []);

  useEffect(() => {
    const was = wasSeatedRef.current;
    if (isSeated !== was) {
      transitionLookRef.current.set(0,0);
      transitionCameraOffsetRef.current.copy(cameraRef.current?.position ?? basePositionRef.current).sub(basePositionRef.current);
    }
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

  useEffect(()=>{
    const focus=(event:Event)=>{
      if(!cameraRef.current)return;
      terminalCamera.begin(cameraRef.current,(event as CustomEvent<ArchiveTerminalFocus>).detail,
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      velocityRef.current.set(0,0);mouseDeltaRef.current.x=mouseDeltaRef.current.y=0;
      Object.keys(keysRef.current).forEach(key=>{keysRef.current[key]=false;});
    };
    const exit=()=>{
      if(!cameraRef.current||terminalCamera.phase==='idle'){
        window.dispatchEvent(new CustomEvent('archive:terminal-closed'));
        return;
      }
      terminalCamera.leave(cameraRef.current);
    };
    window.addEventListener('archive:terminal-focus',focus);window.addEventListener('archive:terminal-exit',exit);
    return ()=>{window.removeEventListener('archive:terminal-focus',focus);window.removeEventListener('archive:terminal-exit',exit);};
  },[terminalCamera]);

  useEffect(() => {
    interactRef.current = onInteract;
  }, [onInteract]);

  const { gl, scene } = useThree();

  const refreshInteractables = useCallback(() => {
    interactableRootsRef.current = archiveInteractionRegistry.getRoots(scene, true);
  }, [scene]);

  useEffect(() => {
    refreshInteractables();
    const t1 = setTimeout(refreshInteractables, 500);
    const t2 = setTimeout(refreshInteractables, 1500);
    const t3 = setTimeout(refreshInteractables, 3000);
    const t4 = setTimeout(refreshInteractables, 6000);
    const interval = setInterval(refreshInteractables, 2000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearInterval(interval);
      archiveInteractionRegistry.clear();
    };
  }, [refreshInteractables]);


  useEffect(() => {
    (window as unknown as { THREE?: unknown }).THREE = THREE;
    (window as unknown as { __archiveScene?: unknown }).__archiveScene = scene;
    (window as unknown as { __archiveGl?: unknown }).__archiveGl = gl;
    return () => {
      const debug = window as unknown as { __archiveGl?: unknown; __archiveScene?: unknown };
      if (debug.__archiveGl === gl) delete debug.__archiveGl;
      if (debug.__archiveScene === scene) delete debug.__archiveScene;
    };
  }, [scene, gl]);

  useEffect(() => {
    (window as unknown as { __archiveCameraControls?: unknown }).__archiveCameraControls = {
      getPosition: () => ({
        x: basePositionRef.current.x,
        y: basePositionRef.current.y,
        z: basePositionRef.current.z,
      }),
      getCameraPosition: () => ({
        x: cameraRef.current?.position.x ?? basePositionRef.current.x,
        y: cameraRef.current?.position.y ?? basePositionRef.current.y,
        z: cameraRef.current?.position.z ?? basePositionRef.current.z,
      }),
      getCamera: () => cameraRef.current,
      getYaw: () => yawRef.current,
      getPitch: () => pitchRef.current,
      getInteractionState: () => ({
        seated: isSeatedRef.current,
        inspecting: inspectingRef.current,
        transition: transitionPhaseRef.current,
        terminal: terminalCamera.phase,
      }),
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
        biomechanicalSolverRef.current.reset(yaw);
        advancedLocomotionRef.current.reset(x, z, targetFloorY, yaw);
        if (cameraRef.current) {
          cameraRef.current.position.set(x, targetFloorY + PLAYER_EYE_HEIGHT, z);
          updateCameraWithKeystone(cameraRef.current, yaw, pitch, 0);
        }
      },
      setKeys: (keys: Record<string, boolean>) => {
        Object.assign(keysRef.current, keys);
      },
      getCurrentInteractable: () => currentInteractableRef.current,
      getVelocity: () => ({ x: velocityRef.current.x, y: velocityRef.current.y }),
      isMoving: () => velocityRef.current.lengthSq() > 0.001,
      isSprinting: () => inputManager.isDown("run"),
      isCrouched: () => inputManager.isDown("crouch") || inputManager.isDown("crouchToggle"),
    };
    return () => {
      delete (window as unknown as { __archiveCameraControls?: unknown }).__archiveCameraControls;
    };
  }, [terminalCamera]);

  useEffect(() => {
    const keys = keysRef.current;
    const canvas = gl.domElement;
    inputManager.attachCanvas(canvas);
    inputManager.syncContextFromPointerLock();

    const onMouseDown = (event: MouseEvent) => {
      // Do not capture pointer or trigger interactions before the loading screen
      // has handed over (see archiveInputReady).
      if (!archiveInputReady()) {
        return;
      }
      if (event.button !== 0) return;

      // If click target is not the canvas (e.g. DOM overlay, button, HUD), do not intercept
      if (event.target !== canvas && !canvas.contains(event.target as Node)) {
        return;
      }

      const ctx = inputManager.getContext();
      const uiOpen =
        ctx === "TERMINAL" ||
        ctx === "SURVEY" ||
        ctx === "DOSSIER" ||
        ctx === "INVENTORY" ||
        ctx === "EQUIPMENT" ||
        ctx === "PAUSED" ||
        ctx === "SETTINGS" ||
        inspectingRef.current ||
        document.querySelector(".archiveInspectionModal") !== null ||
        document.querySelector(".archiveInspectionRoot") !== null;

      // If a UI context owns input, clicks on the 3D canvas must not resume or interact.
      if (uiOpen) {
        return;
      }

      // If in seated transition, suppress interactions
      if (transitionPhaseRef.current !== "none") {
        event.preventDefault();
        return;
      }

      // Pointer-lock acquisition gesture: ONLY acquire lock. Never dispatch gameplay
      // interaction during this gesture, even if the crosshair is over a terminal.
      if (document.pointerLockElement !== canvas) {
        event.preventDefault();
        inputManager.requestGameplayPointerLock(canvas);
        return;
      }

      // Pointer is locked and gameplay context is active: dispatch interaction.
      const target = currentInteractableRef.current;
      const targetNode = currentInteractableNodeRef.current;
      if (target && inputManager.canDispatchGameplayInteraction()) {
        event.preventDefault();
        if (typeof targetNode?.userData?.onInteract === "function") {
          targetNode.userData.onInteract();
        } else {
          interactRef.current(target);
        }
        return;
      }

      if (isSeatedRef.current) {
        event.preventDefault();
        onStandRef.current?.();
      }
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
      // Do not accept movement input before the loading screen has handed over.
      // Keys are still released so nothing arrives held after the handover.
      if (!archiveInputReady()) {
        keys[event.code] = false;
        return;
      }
      if (
        inspectingRef.current ||
        document.querySelector(".archiveInspectionModal") !== null ||
        document.querySelector(".archiveInspectionRoot") !== null
      ) {
        return;
      }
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
      if (
        inputManager.settings.bindings.interact.includes(event.code) &&
        !event.repeat &&
        inputManager.canDispatchGameplayInteraction()
      ) {
        const target = currentInteractableRef.current;
        const targetNode = currentInteractableNodeRef.current;
        if (target) {
          event.preventDefault();
          if (typeof targetNode?.userData?.onInteract === "function") {
            targetNode.userData.onInteract();
          } else {
            interactRef.current(target);
          }
          return;
        }
      }
      if (!event.repeat && inputManager.settings.bindings.crawl.includes(event.code)) {
        crawlToggledRef.current = !crawlToggledRef.current;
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

    // Focus loss, tab hides and pointer-lock loss drop all held input and zero
    // the shared movement state so nothing keeps walking after a menu.
    const releaseLocomotion = installLocomotionAbortHandlers({
      clearInput: () => {
        Object.keys(keys).forEach((key) => {
          keys[key] = false;
        });
      },
      velocity: velocityRef.current,
      solver: biomechanicalSolverRef.current,
      yaw: () => yawRef.current,
    });

    return () => {
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      releaseLocomotion();
      inputManager.attachCanvas(null);
      inputManager.clearAllInput();

      if (document.pointerLockElement === canvas) {
        document.exitPointerLock();
      }
    };
  }, [gl]);

  useFrame((state, delta) => {
    const camera = cameraRef.current;
    if (!camera) return;

    const frameDelta = Math.min(delta, 0.05);
    breathTimeRef.current += frameDelta;
    const keys = keysRef.current;
    const basePos = basePositionRef.current;
    const terminalStatus=terminalCamera.update(camera,delta);
    if(terminalStatus!=='idle') {
      velocityRef.current.set(0,0);mouseDeltaRef.current.x=mouseDeltaRef.current.y=0;
      if(terminalStatus==='closed') {
        window.dispatchEvent(new CustomEvent('archive:terminal-closed'));
        window.dispatchEvent(new CustomEvent(isSeatedRef.current?'archive:inspection-start':'archive:inspection-end',
          isSeatedRef.current?{detail:{distance:.72,lockInput:false}}:undefined));
      }
      return;
    }

    // 1. Dynamic Eye Adaptation (gl.toneMappingExposure) - restrained range for consistent contrast
    let targetExposure = 1.10;
    let exposureSpeed = 1.0;
    const inRepository = basePos.z >= 5.85 && basePos.x >= -4.40 && basePos.x < 4.40;
    const inStairwell = basePos.x > 20.0 && basePos.z > 19.20;
    const inCarrel = basePos.z < 5.85 && basePos.x > -3.5 && basePos.x < 4.40;
    const lookingAtDesk = isSeatedRef.current || (basePos.z < 2.5 && Math.abs(yawRef.current) < 1.1);

    const warmingUp = Boolean((window as unknown as { __archiveWarmingUp?: boolean }).__archiveWarmingUp);

    if (deskLampOnRef.current && lookingAtDesk) {
      targetExposure = 1.02;
      exposureSpeed = 1.4;
    } else if (inRepository) {
      targetExposure = 1.06;
      exposureSpeed = 1.2;
    } else if (inStairwell) {
      // The stairwell is intentionally the darkest space in the Archive. Eye
      // adaptation must not raise exposure to cancel its reduced practicals.
      targetExposure = 1.0;
      exposureSpeed = 0.8;
    } else if (inCarrel && !deskLampOnRef.current) {
      targetExposure = 1.16;
      exposureSpeed = 0.8;
    }

    gl.toneMappingExposure = THREE.MathUtils.damp(
      gl.toneMappingExposure,
      targetExposure,
      exposureSpeed,
      frameDelta
    );

    // 2. Velocity-Driven Micro-FOV & Focus Breathing. Phase 8: the
    // standing/walking branch owns FOV via the shared FP model (target =
    // current there); seated/transition branches keep the 58-degree base.
    const targetFov =
      transitionPhaseRef.current === "none" && !isSeatedRef.current ? camera.fov : 58.0;

    if (Math.abs(camera.fov - targetFov) > 0.01) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6.0, frameDelta);
      camera.updateProjectionMatrix();
    }

    // NOTE: the former cervical neck-kinematic offsets (pitch-dependent
    // Y/Z dive up to ~13 cm at full pitch) were removed: they silently
    // lowered the camera and pulled it back toward the collar opening in
    // seated/transition views. Eye placement is owned by the shared
    // first-person model + eye anchor (normal branch) and the seated eye
    // height itself (seated branch) — pitch must never translate the eye.

    const activeChairConfig =
      ARCHIVE_CHAIR_CONFIGS[seatedChairIdRef.current || previousChairIdRef.current || "archive-chair-7b"] ||
      ARCHIVE_CHAIR_CONFIGS["archive-chair-7b"];

    // Weight transfer and a C2-continuous head path, with exact chair endpoints.
    if (transitionPhaseRef.current !== "none") {
      const standing = transitionPhaseRef.current === 'standing';
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const approach = Math.hypot(transitionTargetPosRef.current.x-transitionStartPosRef.current.x,
        transitionTargetPosRef.current.z-transitionStartPosRef.current.z);
      const TRANSITION_DURATION = reduced ? .6 : standing ? 1.1 : 1.25+Math.min(.75,approach*.25);
      transitionProgressRef.current = Math.min(
        1.0,
        transitionProgressRef.current + Math.max(0, delta) / TRANSITION_DURATION,
      );
      const p = transitionProgressRef.current;
      const motion = archiveChairMotion(p,standing,reduced);
      const ease = motion.orientation;

      basePos.lerpVectors(transitionStartPosRef.current, transitionTargetPosRef.current, motion.horizontal);
      basePos.y=THREE.MathUtils.lerp(transitionStartPosRef.current.y,transitionTargetPosRef.current.y,motion.vertical);
      basePos.x-=Math.sin(transitionTargetYawRef.current)*motion.lean;
      basePos.z-=Math.cos(transitionTargetYawRef.current)*motion.lean;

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
      pitchRef.current+=motion.nod;

      velocityRef.current.set(0, 0);
      speedRef.current = 0;
      biomechanicalSolverRef.current.reset(yawRef.current);
      // A scripted sit/stand move is not footing: keep the physical controller
      // neutral so it can never debit stability for a chair transition.
      advancedLocomotionRef.current.reset(basePos.x, basePos.z, stairFloorElevationRef.current, yawRef.current);

      // Allow subtle mouse-look during transition without destabilizing
      const mouseDelta = mouseDeltaRef.current;
      if (mouseDelta.x !== 0 || mouseDelta.y !== 0) {
        transitionLookRef.current.x=THREE.MathUtils.clamp(transitionLookRef.current.x-mouseDelta.x*.0006,-.25,.25);
        transitionLookRef.current.y=THREE.MathUtils.clamp(transitionLookRef.current.y-mouseDelta.y*.0006,-.15,.15);
        mouseDelta.x = 0;
        mouseDelta.y = 0;
      }

      yawRef.current+=transitionLookRef.current.x;pitchRef.current+=transitionLookRef.current.y;
      const startOffset=transitionCameraOffsetRef.current;
      camera.position.set(basePos.x+THREE.MathUtils.lerp(startOffset.x,0,ease),
        basePos.y+THREE.MathUtils.lerp(startOffset.y,0,ease),
        basePos.z+THREE.MathUtils.lerp(startOffset.z,0,ease));
      updateCameraWithKeystone(camera, yawRef.current, pitchRef.current, motion.roll, undefined, frameDelta);

      if (transitionProgressRef.current >= 1.0) {
        transitionPhaseRef.current = "none";
        transitionProgressRef.current = 0;
        basePos.copy(transitionTargetPosRef.current);
        if(isSeatedRef.current)yawRef.current=activeChairConfig.facingYaw+
          THREE.MathUtils.euclideanModulo(yawRef.current-activeChairConfig.facingYaw+Math.PI,2*Math.PI)-Math.PI;
        if (!isSeatedRef.current) {
          currentEyeHeightRef.current = PLAYER_EYE_HEIGHT;
        }
      }
    } else if (isSeatedRef.current) {
      // Normal Seated State
      const mouseDelta = mouseDeltaRef.current;
      if (mouseDelta.x !== 0 || mouseDelta.y !== 0) {
        const sens = inputManager.settings.mouseSensitivity;
        const pitchSign = inputManager.settings.invertY ? 1 : -1;
        yawRef.current -= mouseDelta.x * sens;
        pitchRef.current += pitchSign * mouseDelta.y * sens;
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
      biomechanicalSolverRef.current.reset(yawRef.current);
      advancedLocomotionRef.current.reset(basePos.x, basePos.z, stairFloorElevationRef.current, yawRef.current);

      // Idle rest breathing suppressed at source so camera is completely motionless when seated
      camera.position.set(basePos.x, basePos.y, basePos.z);
      updateCameraWithKeystone(
        camera,
        yawRef.current,
        pitchRef.current,
        0,
        undefined,
        frameDelta,
        0,
      );
    } else {
      // Normal Standing / Walking State
      const mouseDelta = mouseDeltaRef.current;
      if (mouseDelta.x !== 0 || mouseDelta.y !== 0) {
        const sens = inputManager.settings.mouseSensitivity;
        const pitchSign = inputManager.settings.invertY ? 1 : -1;
        yawRef.current -= mouseDelta.x * sens;
        pitchRef.current += pitchSign * mouseDelta.y * sens;
        mouseDelta.x = 0;
        mouseDelta.y = 0;

        pitchRef.current = THREE.MathUtils.clamp(
          pitchRef.current,
          UNIFIED_LOCOMOTION.MIN_PITCH_RAD,
          UNIFIED_LOCOMOTION.MAX_PITCH_RAD,
        );
      }

      // InputManager owns the key state and context gate. The local keysRef is
      // retained only for backwards-compatible diagnostics/telemetry; using it
      // for locomotion allowed stale movement to survive a terminal, survey or
      // pointer-lock transition.
      const isShift = inputManager.isDown("run");
      const wantCrouch = inputManager.isDown("crouch") || inputManager.isDown("crouchToggle");
      let isHoldingCrouch = wantCrouch;
      if (!wantCrouch) {
        isHoldingCrouch = !archiveCanStandAt(basePos.x, basePos.z);
      }
      // Shared posture resolution (Phase 8.1): the Archive probe has no
      // headroom answer (canStand is the surveyed boolean above), so the
      // resolved posture is the requested one.
      const posture = resolvePosture({ crouched: isHoldingCrouch, crawling: crawlToggledRef.current });
      const isCrawling = posture === "crawl";
      isHoldingCrouch = posture !== "stand";
      isCrouchedRef.current = isHoldingCrouch;
      isCrawlingRef.current = isCrawling;
      const sidleRequested = inputManager.isDown("sidle");
      const sidlingNow =
        sidleRequested ||
        advancedLocomotionRef.current.state === "sidle" ||
        advancedLocomotionRef.current.state === "squeeze";
      const targetEyeHeight = isCrawling
        ? UNIFIED_LOCOMOTION.EYE_HEIGHT_CRAWLING
        : isHoldingCrouch
          ? PLAYER_CROUCH_EYE_HEIGHT
          : sidlingNow
            ? UNIFIED_LOCOMOTION.EYE_HEIGHT_SIDLING
            : PLAYER_EYE_HEIGHT;
      currentEyeHeightRef.current = eyeSpringRef.current.update(targetEyeHeight, frameDelta);
      basePos.y = currentEyeHeightRef.current;

      const forward = Number(inputManager.isDown("moveForward")) - Number(inputManager.isDown("moveBackward"));
      const strafe = Number(inputManager.isDown("moveRight")) - Number(inputManager.isDown("moveLeft"));
      const inputLength = Math.hypot(forward, strafe);
      const normForward = inputLength > 1 ? forward / inputLength : forward;
      const normStrafe = inputLength > 1 ? strafe / inputLength : strafe;

      // Shared directional target: yaw-relative, spec speed caps, no sprint backward/lateral
      const locomotionTarget = resolveLocomotionTarget(
        { forward: normForward, strafe: normStrafe, sprint: isShift, crouch: isHoldingCrouch, crawl: isCrawling },
        yawRef.current,
      );
      const isMovingBackward = locomotionTarget.isMovingBackward;

      const velocity = velocityRef.current;
      // Shared traversal standard: footing, narrow support, sidle and surface
      // traction are decided by the one controller every environment uses. The
      // Archive answers its probe from its own surveyed floor, keeps its
      // collision cascade and floor resolver authoritative, and routes the
      // controller's corrective displacement through that same collision path.
      const advanced = advancedLocomotionRef.current.update({
        dt: frameDelta,
        x: basePos.x,
        z: basePos.z,
        feetY: stairFloorElevationRef.current,
        yaw: yawRef.current,
        desiredVelocity: locomotionTarget.targetVelocity,
        velocity,
        localForward: locomotionTarget.localForward,
        localStrafe: locomotionTarget.localStrafe,
        crouched: isHoldingCrouch,
        crawling: isCrawling,
        sprinting: locomotionTarget.mode === "run",
        sidleRequested,
        traversalRequested: false,
        probe: archiveProbeRef.current,
        surface: archiveSurfaceRef.current,
        motionStrength: locomotionState.cameraMotionStrength,
        escapeFloor: ARCHIVE_ESCAPE_FLOOR,
      });
      if (advanced.events.stumble) {
        emitLocomotionScrape(Math.max(0.5, velocity.length()), isHoldingCrouch);
      }
      advanceLocomotionVelocity(velocity, advanced.targetVelocity, locomotionTarget.mode, frameDelta, velocity);
      speedRef.current = velocity.length();

      let actualDisplacement = 0;
      if (velocity.lengthSq() > 0.000001 || advanced.correction.lengthSq() > 0.000001) {
        const startX = basePos.x;
        const startZ = basePos.z;
        const yaw = yawRef.current;
        const dx = velocity.x * frameDelta + advanced.correction.x;
        const dz = velocity.y * frameDelta + advanced.correction.y;

        const nextX = basePos.x + dx;
        const nextZ = basePos.z + dz;
        const doorOpen = doorOpenRef.current;
        const corridorDoorOpen = corridorDoorOpenRef.current;
        const westCorridorDoorOpen = westCorridorDoorOpenRef.current;
        const openDoors = openDoorsRef?.current ?? EMPTY_ARCHIVE_DOORS;
        const inFloor4Context =
          stairFloorElevationRef.current > ARCHIVE_FLOOR4_ORIGIN.elevation - 0.6 || basePos.y > ARCHIVE_FLOOR4_ORIGIN.elevation - 0.2;
        const inBasementContext = stairFloorElevationRef.current < -11.4 || basePos.y < -9.8;
        const basementMovement = inBasementContext ? resolveArchiveBasementMovement({
          current: { x: basePos.x, z: basePos.z }, next: { x: nextX, z: nextZ }, openDoors,
          sealedUnlocked: useGameStore.getState().narrativeTools.includes("vault-b90"),
        }) : undefined;
        const inFloor1Context = !inBasementContext &&
          (stairFloorElevationRef.current < ARCHIVE_FLOOR1_ORIGIN.elevation + 0.6 || basePos.y < ARCHIVE_FLOOR1_ORIGIN.elevation + 2.2);
        const floor4Movement = inFloor4Context
          ? resolveArchiveFloor4Movement({
              current: { x: basePos.x, z: basePos.z },
              next: { x: nextX, z: nextZ },
              openDoors,
            })
          : undefined;
        const floor1Movement = inFloor1Context
          ? resolveArchiveFloor1Movement({
              current: { x: basePos.x, z: basePos.z },
              next: { x: nextX, z: nextZ },
              openDoors,
            })
          : undefined;
        const inFloor2Context =
          (stairFloorElevationRef.current < ARCHIVE_FLOOR2_ORIGIN.elevation + 0.6 && stairFloorElevationRef.current > ARCHIVE_FLOOR1_ORIGIN.elevation + 0.6) ||
          (basePos.y < ARCHIVE_FLOOR2_ORIGIN.elevation + 2.2 && basePos.y > ARCHIVE_FLOOR1_ORIGIN.elevation + 2.2);
        const floor2Movement = inFloor2Context
          ? resolveArchiveFloor2Movement({
              current: { x: basePos.x, z: basePos.z },
              next: { x: nextX, z: nextZ },
              openDoors,
            })
          : undefined;
        const departmentMovement =
          resolveArchiveDepartmentMovement({
            current: { x: basePos.x, z: basePos.z },
            next: { x: nextX, z: nextZ },
            wing: "east",
            openDoors,
          }) ??
          resolveArchiveDepartmentMovement({
            current: { x: basePos.x, z: basePos.z },
            next: { x: nextX, z: nextZ },
            wing: "west",
            openDoors,
          });

        // 1. STAIRWELL SUB-ZONE (X around 21.64, Z >= 19.20 or actively on stairs)
        const inStairDoorX = Math.abs(nextX - 21.64) <= 0.63;
        const isStairDoorOpen = openDoorsRef?.current ? openDoorsRef.current.has("STAIRWELL") : false;
        if (basementMovement) {
          basePos.x = basementMovement.x;
          basePos.z = basementMovement.z;
        } else if (floor4Movement) {
          basePos.x = floor4Movement.x;
          basePos.z = floor4Movement.z;
        } else if (floor1Movement) {
          basePos.x = floor1Movement.x;
          basePos.z = floor1Movement.z;
        } else if (floor2Movement) {
          basePos.x = floor2Movement.x;
          basePos.z = floor2Movement.z;
        } else if (departmentMovement) {
          basePos.x = departmentMovement.x;
          basePos.z = departmentMovement.z;
        } else if (basePos.z > 19.20 || Math.abs(stairFloorElevationRef.current) > 0.6 || (nextZ > 19.20 && inStairDoorX && isStairDoorOpen)) {
          const sX = nextX - 21.64;
          const sZ = nextZ - 19.20;

          const isNearLevel0 = Math.abs(stairFloorElevationRef.current - 0.0) < 0.6;
          const minZ = (isNearLevel0 && inStairDoorX && isStairDoorOpen) ? 19.0 : 19.22;

          let clampedX = THREE.MathUtils.clamp(nextX, 21.64 - 0.92, 21.64 + 0.92);
          let clampedZ = THREE.MathUtils.clamp(nextZ, minZ, 19.20 + SHAFT_CLEAR_LENGTH - 0.20);

          if (sZ > LANDING_DEPTH + 0.02 && sZ < LANDING_DEPTH + FLIGHT_RUN - 0.02) {
            const currentSx = basePos.x - 21.64;
            if (currentSx < 0) {
              clampedX = THREE.MathUtils.clamp(nextX, 21.64 - 0.92, 21.64 - 0.22);
            } else {
              clampedX = THREE.MathUtils.clamp(nextX, 21.64 + 0.22, 21.64 + 0.92);
            }
          }

          if (stairFloorElevationRef.current > STOREY_RISE - 0.2 && sX > 0.0) {
            clampedZ = Math.min(clampedZ, 19.20 + 1.20);
          }
          if (stairFloorElevationRef.current < -3 * STOREY_RISE + 0.6 && sX < 0.0) {
            clampedZ = Math.min(clampedZ, 19.20 + 1.20);
          }

          basePos.x = clampedX;
          basePos.z = clampedZ;
        }
        // 2. CORRIDOR NETWORK & RECORDS ROOM (X >= 4.15 or entering doorway from Repository)
        else if (basePos.x >= 4.15 || (nextX >= 4.15 && basePos.z >= 8.85 && basePos.z <= 11.55)) {
          // A. Transition West into Repository / East doorway threshold
          if (nextX < 4.40) {
            if (corridorDoorOpen && nextZ >= 8.85 && nextZ <= 11.55) {
              basePos.x = nextX;
              basePos.z = THREE.MathUtils.clamp(nextZ, 8.85, 11.55);
            } else {
              basePos.x = basePos.x >= 4.275 ? Math.max(nextX, 4.40) : Math.min(nextX, 4.15);
              basePos.z = THREE.MathUtils.clamp(nextZ, 8.95, 11.45);
            }
          }
          // B. Records Room (Z <= 1.20; 10.8m x 28.8m chamber centered at X=21.64, Z=-13.20)
          else if (basePos.z < 1.20 || nextZ < 1.20) {
            // Doorway between T-Junction and Records Room is at Z = 1.20, centered at X = 21.64 (width 1.26m)
            const isNearDoorwayX = Math.abs(nextX - 21.64) <= 0.63;
            const isRecordsDoorOpen = openDoorsRef?.current ? openDoorsRef.current.has("RECORDS ROOM") : false;
            const recMinX = 17.35;
            const recMaxX = 25.93;
            const recMinZ = -26.45;

            if (nextZ >= 1.20) {
              // Exiting Records Room into T-Junction (+Z)
              if (isNearDoorwayX && isRecordsDoorOpen) {
                basePos.x = THREE.MathUtils.clamp(nextX, 20.68, 22.60);
                basePos.z = nextZ;
              } else {
                basePos.x = THREE.MathUtils.clamp(nextX, recMinX, recMaxX);
                basePos.z = Math.min(nextZ, 1.15); // Hit room south wall or closed door
              }
            } else if (basePos.z >= 1.20 && nextZ < 1.20) {
              // Entering Records Room from T-Junction (-Z)
              if (isNearDoorwayX && isRecordsDoorOpen) {
                basePos.x = THREE.MathUtils.clamp(nextX, recMinX, recMaxX);
                basePos.z = nextZ;
              } else {
                basePos.x = THREE.MathUtils.clamp(nextX, 20.68, 22.60);
                basePos.z = Math.max(nextZ, 1.22); // Hit T-junction north wall or closed door
              }
            } else {
              // Inside Records Room: walkable perimeter + AABB collision against central shelving blocks & workstation
              let rx = THREE.MathUtils.clamp(nextX, recMinX, recMaxX);
              let rz = THREE.MathUtils.clamp(nextZ, recMinZ, 1.20);
              const rPad = 0.28;
              const obstacles: [number, number, number, number][] = [
                // West-Central double shelving blocks (Z_world = Z_local - 13.20)
                [21.64 - 2.49 - rPad, 21.64 - 1.09 + rPad, -25.74 - rPad, -20.86 + rPad],
                [21.64 - 2.49 - rPad, 21.64 - 1.09 + rPad, -18.94 - rPad, -14.06 + rPad],
                [21.64 - 2.49 - rPad, 21.64 - 1.09 + rPad, -12.14 - rPad, -7.26 + rPad],
                // East-Central double shelving blocks
                [21.64 + 1.09 - rPad, 21.64 + 2.49 + rPad, -25.74 - rPad, -20.86 + rPad],
                [21.64 + 1.09 - rPad, 21.64 + 2.49 + rPad, -18.94 - rPad, -14.06 + rPad],
                [21.64 + 1.09 - rPad, 21.64 + 2.49 + rPad, -12.14 - rPad, -7.26 + rPad],
                // Carrel-style archive workstation (desk + chair at Z_local = 11.4 -> Z_world = -1.80)
                [21.64 - 1.20 - rPad, 21.64 + 1.30 + rPad, -2.70 - rPad, -0.80 + rPad],
              ];
              for (const [minX, maxX, minZ, maxZ] of obstacles) {
                if (rx > minX && rx < maxX && rz > minZ && rz < maxZ) {
                  const dxLeft = rx - minX;
                  const dxRight = maxX - rx;
                  const dzBack = rz - minZ;
                  const dzFront = maxZ - rz;
                  const m = Math.min(dxLeft, dxRight, dzBack, dzFront);
                  if (m === dxLeft) rx = minX;
                  else if (m === dxRight) rx = maxX;
                  else if (m === dzBack) rz = minZ;
                  else rz = maxZ;
                }
              }
              basePos.x = rx;
              basePos.z = rz;
            }
          }
          // C. T-Junction & Main Corridor Network
          else {
            const inHallwayZ = nextZ >= 8.95 && nextZ <= 11.45;

            if (nextX <= 20.44) {
              // Inside Main Corridor hallway
              let openNorthDoorway = false;
              let northDoorwayCenterX = 0;
              let openSouthDoorway = false;
              let southDoorwayCenterX = 0;

              if (openDoorsRef?.current) {
                if (openDoorsRef.current.has("CARREL 8-A") && Math.abs(nextX - 7.84) <= 0.58) {
                  openNorthDoorway = true;
                  northDoorwayCenterX = 7.84;
                } else if (openDoorsRef.current.has("CATALOGUING") && Math.abs(nextX - 12.84) <= 0.58) {
                  openNorthDoorway = true;
                  northDoorwayCenterX = 12.84;
                } else if (openDoorsRef.current.has("CONSERVATION") && Math.abs(nextX - 17.84) <= 0.58) {
                  openNorthDoorway = true;
                  northDoorwayCenterX = 17.84;
                }

                if (openDoorsRef.current.has("CARREL 8-B") && Math.abs(nextX - 8.84) <= 0.58) {
                  openSouthDoorway = true;
                  southDoorwayCenterX = 8.84;
                } else if (openDoorsRef.current.has("INSPECTION 2") && Math.abs(nextX - 13.84) <= 0.58) {
                  openSouthDoorway = true;
                  southDoorwayCenterX = 13.84;
                } else if (openDoorsRef.current.has("STORAGE WING") && Math.abs(nextX - 18.34) <= 0.58) {
                  openSouthDoorway = true;
                  southDoorwayCenterX = 18.34;
                }
              }

              if (openNorthDoorway && nextZ > 11.45) {
                basePos.x = THREE.MathUtils.clamp(nextX, northDoorwayCenterX - 0.35, northDoorwayCenterX + 0.35);
                basePos.z = THREE.MathUtils.clamp(nextZ, 8.95, 12.15);
              } else if (openSouthDoorway && nextZ < 8.95) {
                basePos.x = THREE.MathUtils.clamp(nextX, southDoorwayCenterX - 0.35, southDoorwayCenterX + 0.35);
                basePos.z = THREE.MathUtils.clamp(nextZ, 8.25, 11.45);
              } else {
                basePos.x = THREE.MathUtils.clamp(nextX, 4.40, 20.44);
                basePos.z = THREE.MathUtils.clamp(nextZ, 8.95, 11.45);
              }
            } else {
              // In T-Junction (X > 20.44)
              if (inHallwayZ) {
                basePos.x = THREE.MathUtils.clamp(nextX, 4.40, 22.60);
                basePos.z = THREE.MathUtils.clamp(nextZ, 8.95, 11.45);
              } else {
                // In North or South branch of T-Junction
                let minTJunctionX = 20.68;
                if (openDoorsRef?.current) {
                  if (openDoorsRef.current.has("RECORDS ANNEX") && Math.abs(nextZ - 15.2) <= 0.55) {
                    minTJunctionX = 19.85;
                  } else if (openDoorsRef.current.has("FILE VAULT") && Math.abs(nextZ - 5.2) <= 0.55) {
                    minTJunctionX = 19.85;
                  }
                }
                basePos.x = THREE.MathUtils.clamp(nextX, minTJunctionX, 22.60);
                const isStairDoorOpen = openDoorsRef?.current ? openDoorsRef.current.has("STAIRWELL") : false;
                const maxTJunctionZ = isStairDoorOpen ? 19.20 : 19.18;
                basePos.z = THREE.MathUtils.clamp(nextZ, 1.20, maxTJunctionZ);
              }
            }
          }
        }
        // 2B. WEST CORRIDOR NETWORK (X <= -4.15 or entering west doorway from Repository)
        else if (basePos.x <= -4.15 || (nextX <= -4.15 && nextZ >= 8.45 && nextZ <= 11.15)) {
          // Map world coordinates into East-equivalent local space via 180-degree rotation
          // around (0, REPOSITORY_CENTER_Z): eqX = -worldX, eqZ = 20.0 - worldZ.
          const eqCurX = -basePos.x;
          const eqNextX = -nextX;
          const eqNextZ = 20.0 - nextZ;

          let resEqX = eqNextX;
          let resEqZ = eqNextZ;

          if (eqNextX < 4.40) {
            if (westCorridorDoorOpen && eqNextZ >= 8.85 && eqNextZ <= 11.55) {
              resEqX = eqNextX;
              resEqZ = THREE.MathUtils.clamp(eqNextZ, 8.85, 11.55);
            } else {
              resEqX = eqCurX >= 4.275 ? Math.max(eqNextX, 4.40) : Math.min(eqNextX, 4.15);
              resEqZ = THREE.MathUtils.clamp(eqNextZ, 8.95, 11.45);
            }
          } else {
            const inHallwayZ = eqNextZ >= 8.95 && eqNextZ <= 11.45;
            if (eqNextX <= 20.44) {
              let openNorthDoorway = false;
              let northDoorwayCenterX = 0;
              let openSouthDoorway = false;
              let southDoorwayCenterX = 0;

              if (openDoorsRef?.current) {
                if (openDoorsRef.current.has("west/CARREL 8-A") && Math.abs(eqNextX - 7.84) <= 0.58) {
                  openNorthDoorway = true;
                  northDoorwayCenterX = 7.84;
                } else if (openDoorsRef.current.has("west/CATALOGUING") && Math.abs(eqNextX - 12.84) <= 0.58) {
                  openNorthDoorway = true;
                  northDoorwayCenterX = 12.84;
                } else if (openDoorsRef.current.has("west/CONSERVATION") && Math.abs(eqNextX - 17.84) <= 0.58) {
                  openNorthDoorway = true;
                  northDoorwayCenterX = 17.84;
                }

                if (openDoorsRef.current.has("west/CARREL 8-B") && Math.abs(eqNextX - 8.84) <= 0.58) {
                  openSouthDoorway = true;
                  southDoorwayCenterX = 8.84;
                } else if (openDoorsRef.current.has("west/INSPECTION 2") && Math.abs(eqNextX - 13.84) <= 0.58) {
                  openSouthDoorway = true;
                  southDoorwayCenterX = 13.84;
                } else if (openDoorsRef.current.has("west/STORAGE WING") && Math.abs(eqNextX - 18.34) <= 0.58) {
                  openSouthDoorway = true;
                  southDoorwayCenterX = 18.34;
                }
              }

              if (openNorthDoorway && eqNextZ > 11.45) {
                resEqX = THREE.MathUtils.clamp(eqNextX, northDoorwayCenterX - 0.35, northDoorwayCenterX + 0.35);
                resEqZ = THREE.MathUtils.clamp(eqNextZ, 8.95, 12.15);
              } else if (openSouthDoorway && eqNextZ < 8.95) {
                resEqX = THREE.MathUtils.clamp(eqNextX, southDoorwayCenterX - 0.35, southDoorwayCenterX + 0.35);
                resEqZ = THREE.MathUtils.clamp(eqNextZ, 8.25, 11.45);
              } else {
                resEqX = THREE.MathUtils.clamp(eqNextX, 4.40, 20.44);
                resEqZ = THREE.MathUtils.clamp(eqNextZ, 8.95, 11.45);
              }
            } else {
              if (inHallwayZ) {
                resEqX = THREE.MathUtils.clamp(eqNextX, 4.40, 22.60);
                resEqZ = THREE.MathUtils.clamp(eqNextZ, 8.95, 11.45);
              } else {
                let minTJunctionX = 20.68;
                if (openDoorsRef?.current) {
                  if (openDoorsRef.current.has("west/RECORDS ANNEX") && Math.abs(eqNextZ - 15.2) <= 0.55) {
                    minTJunctionX = 19.85;
                  } else if (openDoorsRef.current.has("west/FILE VAULT") && Math.abs(eqNextZ - 5.2) <= 0.55) {
                    minTJunctionX = 19.85;
                  }
                }
                resEqX = THREE.MathUtils.clamp(eqNextX, minTJunctionX, 22.60);
                resEqZ = THREE.MathUtils.clamp(eqNextZ, 1.20, 19.18);
              }
            }
          }

          basePos.x = -resEqX;
          basePos.z = 20.0 - resEqZ;
        }
        // 3. REPOSITORY & CARREL 7-B (-4.15 < X < 4.15)
        else {
          // Select the side of the divider from the current position, before
          // resolving movement. Classifying by nextZ bypassed the closed-door
          // test and pushed a player approaching from the carrel to Z=6.05.
          // The wall is at Z=6; 5.85 is the carrel-side collision clearance.
          if (basePos.z >= 6.0) {
            const inEastDoorZ = nextZ >= 8.85 && nextZ <= 11.55;
            const inWestDoorZ = nextZ >= 8.45 && nextZ <= 11.15;
            let clampedX: number;
            if (nextX > 4.15) {
              if (corridorDoorOpen && inEastDoorZ) {
                clampedX = nextX;
              } else {
                clampedX = 4.15;
              }
            } else if (nextX < -4.15) {
              if (westCorridorDoorOpen && inWestDoorZ) {
                clampedX = nextX;
              } else {
                clampedX = -4.15;
              }
            } else {
              clampedX = THREE.MathUtils.clamp(nextX, -4.15, 4.15);
            }

            let clampedZ = nextZ;

            // Check divider wall at Z = 6.0 into Carrel 7-B
            if (nextZ < 6.05) {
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

        actualDisplacement = Math.hypot(basePos.x - startX, basePos.z - startZ);
        // Collision is authoritative: if the zone clamps killed the requested
        // motion, drop the velocity component pushing into geometry so the
        // player slides instead of accumulating a stuck velocity vector.
        const movedX = basePos.x - startX;
        const movedZ = basePos.z - startZ;
        const movedLen = Math.hypot(movedX, movedZ);
        const requestedLen = Math.hypot(dx, dz);
        if (requestedLen > 0.0001 && movedLen < requestedLen * 0.15) {
          if (movedLen > 0.00001) {
            const dot = (velocity.x * movedX + velocity.y * movedZ) / (movedLen * movedLen);
            velocity.x = movedX * dot;
            velocity.y = movedZ * dot;
          } else {
            velocity.set(0, 0);
          }
        }
      }

      // Dynamic floor elevation resolution across five-level switchback stairwell:
      let floorElevation = 0;
      if ((stairFloorElevationRef.current < -11.4 || basePos.y < -9.8) && isArchiveBasementPosition(basePos.x, basePos.z, 0.28)) {
        floorElevation = -12;
        stairFloorElevationRef.current = floorElevation;
      } else if (
        (stairFloorElevationRef.current > ARCHIVE_FLOOR4_ORIGIN.elevation - 0.6 || basePos.y > ARCHIVE_FLOOR4_ORIGIN.elevation - 0.2) &&
        isArchiveFloor4Position(basePos.x, basePos.z)
      ) {
        floorElevation = ARCHIVE_FLOOR4_ORIGIN.elevation;
        stairFloorElevationRef.current = floorElevation;
      } else if (
        stairFloorElevationRef.current > -10 && basePos.y > -9.8 &&
        (stairFloorElevationRef.current < ARCHIVE_FLOOR1_ORIGIN.elevation + 0.6 || basePos.y < ARCHIVE_FLOOR1_ORIGIN.elevation + 2.2) &&
        isArchiveFloor1Position(basePos.x, basePos.z)
      ) {
        floorElevation = ARCHIVE_FLOOR1_ORIGIN.elevation;
        stairFloorElevationRef.current = floorElevation;
      } else if (
        stairFloorElevationRef.current > -6 && basePos.y > -5.8 &&
        (stairFloorElevationRef.current < ARCHIVE_FLOOR2_ORIGIN.elevation + 0.6 || basePos.y < ARCHIVE_FLOOR2_ORIGIN.elevation + 2.2) &&
        isArchiveFloor2Position(basePos.x, basePos.z)
      ) {
        floorElevation = ARCHIVE_FLOOR2_ORIGIN.elevation;
        stairFloorElevationRef.current = floorElevation;
      } else if (basePos.x > 20.0 && basePos.z > 19.20) {
        const stairLocalX = basePos.x - 21.64;
        const stairLocalZ = basePos.z - 19.20;
        const yCur = stairFloorElevationRef.current;

        const targetElev = archiveStairElevation(stairLocalX, stairLocalZ, yCur);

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

      // Staircase pitch bias & vertical bob scale
      const inStairFlight = basePos.x > 20.0 && basePos.z > 19.20 + LANDING_DEPTH && basePos.z < 19.20 + LANDING_DEPTH + FLIGHT_RUN;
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

      // Local-space lateral velocity converted from world velocity for momentum lean
      const strafeMomentumRoll =
        (velocity.x * Math.cos(yawRef.current) - velocity.y * Math.sin(yawRef.current)) * 0.008;

      biomechanicalSolverRef.current.update(
        actualDisplacement,
        horizontalSpeed,
        yawRef.current,
        pitchRef.current,
        isHoldingCrouch,
        frameDelta,
        verticalBobScale,
        0.0,
        strafeMomentumRoll, // Roll into corners
        elevVelocity,       // Pitch into stairs
        isMovingBackward,   // Shorten stride when backing up
        locomotionTarget.localStrafe,
        locomotionTarget.localForward,
        locomotionTarget.mode === "run",
        locomotionState.cameraMotionStrength,
      );

      // Phase 8: the shared FP model owns walking sway/bob, breathing,
      // sidle/balance/stumble/landing presentation in this branch. The
      // solver call above still advances gait phase + footstep audio;
      // stair pitch bias remains Archive presentation layered on top.
      const fp = fpCameraRef.current.update({
        dt: frameDelta,
        speed: horizontalSpeed,
        verticalVelocity: advanced.verticalVelocity,
        grounded: advanced.grounded,
        lateralVelocity:
          velocity.x * Math.cos(yawRef.current) - velocity.y * Math.sin(yawRef.current),
        crouched: isHoldingCrouch,
        state:
          advanced.state === "ledge_hang"
            ? "ledge-hang"
            : advanced.state === "landing"
              ? "land"
              : advanced.state === "falling"
                ? "fall"
                : advanced.state,
        yaw: yawRef.current,
        localStrafe: locomotionTarget.localStrafe,
        forwardSpeed: locomotionTarget.localForward * horizontalSpeed,
        impactVelocity: advanced.events.impactSpeed,
        motionStrength: locomotionState.cameraMotionStrength,
      });
      applyFirstPersonCamera(
        camera,
        basePos.x,
        basePos.y,
        basePos.z,
        yawRef.current,
        pitchRef.current,
        fp,
        frameDelta,
        { pitch: stairPitchBiasRef.current * locomotionState.cameraMotionStrength },
      );

      // Shared authoritative player record (Phase 8.1): same frame every
      // environment publishes. Seated/transition branches above do not
      // publish locomotion frames.
      {
        const frame = _playerFrame;
        frame.worldId = "archive";
        frame.pose.x = basePos.x;
        frame.pose.y = stairFloorElevationRef.current;
        frame.pose.z = basePos.z;
        frame.velocity.x = velocityRef.current.x;
        frame.velocity.y = advanced.verticalVelocity;
        frame.velocity.z = velocityRef.current.y;
        frame.yaw = yawRef.current;
        frame.pitch = pitchRef.current;
        frame.grounded = advanced.grounded;
        frame.crouched = isHoldingCrouch;
        frame.state = resolveTraversalState({
          grounded: advanced.grounded,
          water: "dry",
          crouched: isHoldingCrouch,
          crawling: advanced.state === "crawl",
          sidling: advanced.state === "sidle",
          squeezing: advanced.state === "squeeze",
          speed: velocityRef.current.length(),
          verticalVelocity: advanced.verticalVelocity,
          landing: advanced.state === "landing",
          jumping: advanced.state === "jump",
          ledgeHang: advanced.state === "ledge_hang",
          stumbling: advanced.state === "stumble",
          wantsRun: locomotionTarget.mode === "run",
        });
        frame.support = "ground";
        frame.water.phase = "dry";
        frame.water.depth = 0;
        frame.water.surfaceY = 0;
        frame.water.submerged = false;
        getTraversalManager().applyFrame(frame);
      }
    }

    // A non-finite pose silently culls every object in the scene while the
    // composer keeps compositing, so it must not be allowed to persist.
    const pose = lastFinitePoseRef.current;
    const camPos = camera.position;
    const isFinite = (v: number) => Number.isFinite(v);
    const matrixFinite = (matrix: THREE.Matrix4) => {
      const e = matrix.elements;
      for (let i = 0; i < 16; i++) if (!isFinite(e[i])) return false;
      return true;
    };
    const poseFinite =
      isFinite(camPos.x) && isFinite(camPos.y) && isFinite(camPos.z) &&
      isFinite(camera.quaternion.x) && isFinite(camera.quaternion.y) &&
      isFinite(camera.quaternion.z) && isFinite(camera.quaternion.w) &&
      isFinite(camera.fov) && isFinite(camera.aspect) && camera.aspect > 0 &&
      isFinite(yawRef.current) && isFinite(pitchRef.current) &&
      isFinite(basePositionRef.current.x) && isFinite(basePositionRef.current.y) &&
      isFinite(basePositionRef.current.z) &&
      matrixFinite(camera.projectionMatrix) && matrixFinite(camera.matrixWorld);
    if (!poseFinite) {
      const reduced = (v: number, fallback: number) => (isFinite(v) ? v : fallback);
      yawRef.current = reduced(yawRef.current, pose.yaw);
      pitchRef.current = reduced(pitchRef.current, pose.pitch);
      basePositionRef.current.set(
        reduced(basePositionRef.current.x, pose.baseX),
        reduced(basePositionRef.current.y, pose.baseY),
        reduced(basePositionRef.current.z, pose.baseZ),
      );
      velocityRef.current.set(0, 0);
      advancedLocomotionRef.current.reset(
        basePositionRef.current.x,
        basePositionRef.current.z,
        stairFloorElevationRef.current,
        yawRef.current,
      );
      camera.position.set(pose.x, pose.y, pose.z);
      camera.fov = 58;
      if (!isFinite(camera.aspect) || camera.aspect <= 0) {
        camera.aspect = pose.aspect > 0 ? pose.aspect : 16 / 9;
      }
      camera.updateProjectionMatrix();
      updateCameraWithKeystone(camera, yawRef.current, pitchRef.current, 0);
      if (!matrixFinite(camera.projectionMatrix)) camera.updateProjectionMatrix();
      if (process.env.NODE_ENV !== "production") {
        console.warn("[ArchiveCamera] repaired a non-finite camera state", {
          position: { x: camPos.x, y: camPos.y, z: camPos.z },
          fov: camera.fov, aspect: camera.aspect,
          yaw: yawRef.current, pitch: pitchRef.current,
        });
        window.dispatchEvent(new CustomEvent("archive:camera-invalid"));
      }
    } else {
      pose.x = camPos.x; pose.y = camPos.y; pose.z = camPos.z;
      pose.yaw = yawRef.current; pose.pitch = pitchRef.current;
      pose.aspect = camera.aspect;
      pose.baseX = basePositionRef.current.x;
      pose.baseY = basePositionRef.current.y;
      pose.baseZ = basePositionRef.current.z;
    }

    // Authoritative portal & zone visibility culling must run strictly AFTER
    // camera position/orientation is updated, using current-frame matrices.
    // Keep authored visibility controlled strictly by hierarchical portals during
    // warmup & probe capture so off-floor storeys don't inflate cube-map/initial draws.
    const cullingWarmingUp = !archiveLifecycle.isWarmupComplete();
    const cullingPos =
      transitionPhaseRef.current !== "none" || isSeatedRef.current
        ? camera.position
        : basePositionRef.current;
    updateArchiveZoneCulling({
      scene,
      camera,
      basePos: cullingPos,
      warmingUp: cullingWarmingUp,
      doorOpen: doorOpenRef.current,
      corridorDoorOpen: corridorDoorOpenRef.current,
      westCorridorDoorOpen: westCorridorDoorOpenRef.current,
      openDoors: openDoorsRef?.current,
      culling: zoneCullingRef,
    });

    interactionClockRef.current += delta;
    if (interactionClockRef.current >= 0.1) {
      interactionClockRef.current = 0;
      let roots = archiveInteractionRegistry.getRoots(scene);
      if (roots.length === 0) {
        roots = archiveInteractionRegistry.getRoots(scene, true);
      }
      interactableRootsRef.current = roots;
      const hits = interactionRayRef.current.intersect(camera, roots);

      let nextTarget: string | null = null;
      let nextTargetNode: THREE.Object3D | null = null;
      for (const hit of hits) {
        if (hit.distance > 3.5) continue;
        let node: THREE.Object3D | null = hit.object;
        while (node) {
          const id = node.userData.interactable;
          if (typeof id === "string") {
            nextTarget = id;
            nextTargetNode = node;
            break;
          }
          node = node.parent;
        }
        if (nextTarget) break;
      }

      currentInteractableNodeRef.current = nextTargetNode;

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
      fov={58}
      near={0.01}
      far={30}
      position={[0.9, PLAYER_EYE_HEIGHT, 4.2]}
    />
  );
}


/**
 * F7 traversal visualisation for the hub.
 *
 * The Archive's locomotion rig owns its pose, so the overlay reads the same
 * pose and floor elevation the shared controller is fed through the public
 * camera-controls bridge. Nothing is sampled while the overlay is off.
 */
function ArchiveTraversalDebug() {
  const probe = useMemo(
    () => createArchiveLocomotionProbe(() => archiveControls()?.getStairFloorElevation() ?? 0),
    [],
  );
  return (
    <TraversalDebugOverlay
      probe={probe}
      getPose={() => {
        const api = archiveControls();
        const p = api?.getPosition();
        return {
          x: p?.x ?? 0,
          z: p?.z ?? 0,
          feetY: api?.getStairFloorElevation() ?? 0,
          yaw: api?.getYaw() ?? 0,
        };
      }}
    />
  );
}

type ArchiveControlsBridge = {
  getPosition: () => { x: number; y: number; z: number };
  getStairFloorElevation: () => number;
  getYaw: () => number;
};

function archiveControls(): ArchiveControlsBridge | undefined {
  return (window as unknown as { __archiveCameraControls?: ArchiveControlsBridge }).__archiveCameraControls;
}

function ArchiveCanvasDisposer() {
  const { scene, gl, camera } = useThree();
  useLayoutEffect(() => installArchiveLocalShadows(scene, gl), [scene, gl]);

  useEffect(() => {
    applyShadowOptimization(gl, scene);
    (window as unknown as { __threeRenderer?: THREE.WebGLRenderer }).__threeRenderer = gl;
    (window as unknown as { __archiveScene?: THREE.Scene }).__archiveScene = scene;
    (window as unknown as { __archiveCamera?: THREE.Camera }).__archiveCamera = camera;
    (window as unknown as { __archiveThree?: typeof THREE }).__archiveThree = THREE;


    return () => {
      releaseShadowOptimization(gl);
      const debug = window as unknown as {
        __threeRenderer?: THREE.WebGLRenderer; __archiveScene?: THREE.Scene; __archiveCamera?: THREE.Camera;
      };
      if (debug.__threeRenderer === gl) delete debug.__threeRenderer;
      if (debug.__archiveScene === scene) delete debug.__archiveScene;
      if (debug.__archiveCamera === camera) delete debug.__archiveCamera;
      const debugThree = window as unknown as { __archiveThree?: typeof THREE };
      if (debugThree.__archiveThree === THREE) delete debugThree.__archiveThree;
    };
  }, [gl, scene, camera]);

  useEffect(() => {
    for (const path of ARCHIVE_GLB_PATHS) retainEnvironmentAsset("archive", path);
    return () => {
      if (useGameStore.getState().session.phase !== "archive") {
        window.setTimeout(() => {
          clearArchiveBakeCache();
          pruneEnvironmentAssets("archive");
          deepDisposeScene(scene, gl, ARCHIVE_GLB_PATHS, "archive");
        }, 50);
      }
    };
  }, [scene, gl]);

  return null;
}

function StoreyMountShadowRefresh() {
  const { gl, scene } = useThree();
  useEffect(() => {
    refreshRegisteredShadowLights(scene);
    triggerShadowUpdate(gl);
  }, [gl, scene]);
  return null;
}

function ArchiveStoreyLoader({
  openDoorsRef,
}: {
  openDoorsRef: React.MutableRefObject<Set<string>>;
}) {
  const { camera, gl, scene } = useThree();
  const [mounted, setMounted] = useState({
    floor4: false,
    floor2: false,
    floor1: false,
    basement: false,
  });
  const checkAccumRef = useRef(0.2);

  useFrame((_, delta) => {
    checkAccumRef.current += delta;
    if (checkAccumRef.current < 0.2) return;
    checkAccumRef.current = 0;

    const { x, y, z } = camera.position;
    const inStairApproach = x > 17.5 && z > 15.5;
    const nextFloor4 = y > 2.2 || (inStairApproach && y > 1.85);
    const nextFloor2 = (inStairApproach && y > -6.5 && y < 2.6) || (y < -0.3 && y > -7.5);
    const nextFloor1 = y < -3.2 && y > -11.5;
    const nextBasement = y < -7.2;

    setMounted((prev) => {
      if (
        prev.floor4 === nextFloor4 &&
        prev.floor2 === nextFloor2 &&
        prev.floor1 === nextFloor1 &&
        prev.basement === nextBasement
      ) {
        return prev;
      }
      if (
        (!prev.floor4 && nextFloor4) ||
        (!prev.floor2 && nextFloor2) ||
        (!prev.floor1 && nextFloor1) ||
        (!prev.basement && nextBasement)
      ) {
        refreshRegisteredShadowLights(scene);
        triggerShadowUpdate(gl);
      }
      return {
        floor4: nextFloor4,
        floor2: nextFloor2,
        floor1: nextFloor1,
        basement: nextBasement,
      };
    });
  });

  return (
    <>
      {mounted.floor2 && (
        <Suspense fallback={null}>
          <group name="archive-floor2-zone-root">
            <ArchiveFloor2 openDoors={openDoorsRef.current} />
            <StoreyMountShadowRefresh />
          </group>
        </Suspense>
      )}
      {mounted.floor1 && (
        <Suspense fallback={null}>
          <group name="archive-floor1-zone-root">
            <ArchiveFloor1 openDoors={openDoorsRef.current} />
            <StoreyMountShadowRefresh />
          </group>
        </Suspense>
      )}
      {mounted.basement && (
        <Suspense fallback={null}>
          <group name="archive-basement-zone-root">
            <ArchiveBasement openDoors={openDoorsRef.current} />
            <StoreyMountShadowRefresh />
          </group>
        </Suspense>
      )}
      {mounted.floor4 && (
        <Suspense fallback={null}>
          <group name="archive-floor4-zone-root">
            <ArchiveFloor4 openDoors={openDoorsRef.current} />
            <StoreyMountShadowRefresh />
          </group>
        </Suspense>
      )}
    </>
  );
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
  deskLampOn = false,
  speedRef,
}: {
  deskLampOn?: boolean;
  speedRef: { current: number };
}) {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const clockPannerRef = useRef<PannerNode | null>(null);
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
  const lastAudioCamPosRef = useRef(new THREE.Vector3(-999, -999, -999));
  const lastAudioCamDirRef = useRef(new THREE.Vector3(0, 0, 0));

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
    clockPannerRef.current = clockPanner;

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

    const upperWeatherPanner = ctx.createPanner();
    upperWeatherPanner.panningModel = "HRTF";
    upperWeatherPanner.distanceModel = "inverse";
    upperWeatherPanner.refDistance = 4;
    upperWeatherPanner.maxDistance = 20;
    upperWeatherPanner.rolloffFactor = 1.3;
    if (upperWeatherPanner.positionX) {
      upperWeatherPanner.positionX.setValueAtTime(21.64, ctx.currentTime);
      upperWeatherPanner.positionY.setValueAtTime(8.2, ctx.currentTime);
      upperWeatherPanner.positionZ.setValueAtTime(13.5, ctx.currentTime);
    } else {
      (upperWeatherPanner as unknown as { setPosition: (x: number, y: number, z: number) => void })
        .setPosition(21.64, 8.2, 13.5);
    }
    const upperWeatherFilter = ctx.createBiquadFilter();
    upperWeatherFilter.type = "lowpass";
    upperWeatherFilter.frequency.setValueAtTime(1500, ctx.currentTime);
    const upperWeatherGain = ctx.createGain();
    upperWeatherGain.gain.setValueAtTime(0.018, ctx.currentTime);
    const upperWeatherBuffer = ctx.createBuffer(
      1,
      Math.floor(ctx.sampleRate * 2),
      ctx.sampleRate,
    );
    const upperWeatherData = upperWeatherBuffer.getChannelData(0);
    for (let index = 0; index < upperWeatherData.length; index += 1) {
      upperWeatherData[index] = (Math.random() * 2 - 1) * 0.035;
    }
    const upperWeatherNoise = ctx.createBufferSource();
    upperWeatherNoise.buffer = upperWeatherBuffer;
    upperWeatherNoise.loop = true;
    upperWeatherNoise.connect(upperWeatherFilter);
    upperWeatherFilter.connect(upperWeatherGain);
    upperWeatherGain.connect(upperWeatherPanner);
    upperWeatherPanner.connect(ctx.destination);
    upperWeatherNoise.start();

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
      osc.onended = () => { try { osc.disconnect(); gain.disconnect(); } catch {} };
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
      osc.onended = () => { try { osc.disconnect(); gain.disconnect(); } catch {} };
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
      noise.onended = () => { try { noise.disconnect(); filt.disconnect(); gn.disconnect(); } catch {} };
      noise.start(t);
      noise.stop(t + 0.30);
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

    const enterCorridor = () => updateDoorAcoustics(true);
    const exitCorridor = () => updateDoorAcoustics(false);

    window.addEventListener("pointerdown", unlock, { passive: true, once: true });
    window.addEventListener("keydown", unlock, { once: true });
    window.addEventListener("archive:toggle-door", handleDoor);
    window.addEventListener("archive:toggle-corridor-door", handleDoor);
    window.addEventListener("archive:hallway-door-changed", handleDoor);
    window.addEventListener("archive:enter-corridor", enterCorridor);
    window.addEventListener("archive:exit-corridor", exitCorridor);
    window.addEventListener("archive:toggle-lamp", playSwitchClick);
    window.addEventListener("archive:toggle-storage", playDrawerSlide);
    window.addEventListener("repository:toggle-uv", playUVToggle);

    // Save clock panner for scheduled ticks
    (ctx as unknown as { __clockPanner?: PannerNode }).__clockPanner = clockPanner;

    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("archive:toggle-door", handleDoor);
      window.removeEventListener("archive:toggle-corridor-door", handleDoor);
      window.removeEventListener("archive:hallway-door-changed", handleDoor);
      window.removeEventListener("archive:enter-corridor", enterCorridor);
      window.removeEventListener("archive:exit-corridor", exitCorridor);
      window.removeEventListener("archive:toggle-lamp", playSwitchClick);
      window.removeEventListener("archive:toggle-storage", playDrawerSlide);
      window.removeEventListener("repository:toggle-uv", playUVToggle);
      if (settlingTimerRef.current !== null) {
        window.clearTimeout(settlingTimerRef.current);
      }
      try {
        winNoise.stop();
        winNoise.disconnect();
      } catch {}
      try {
        upperWeatherNoise.stop();
        upperWeatherNoise.disconnect();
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
        osc60.disconnect();
      } catch {}
      try {
        osc120.stop();
        osc120.disconnect();
      } catch {}

      // Explicitly disconnect all web audio nodes to prevent detached Blink graph leaks
      try { clockPanner.disconnect(); } catch {}
      try { lampPanner.disconnect(); } catch {}
      try { lampGain.disconnect(); } catch {}
      try { lampOscGain.disconnect(); } catch {}
      try { lampFilter.disconnect(); } catch {}
      try { windowPanner.disconnect(); } catch {}
      try { windowFilter.disconnect(); } catch {}
      try { windowGain.disconnect(); } catch {}
      try { acousticDoorFilter.disconnect(); } catch {}
      try { upperWeatherPanner.disconnect(); } catch {}
      try { upperWeatherFilter.disconnect(); } catch {}
      try { upperWeatherGain.disconnect(); } catch {}
      try { stepFilter.disconnect(); } catch {}
      try { stepGain.disconnect(); } catch {}
      try { stairDelay.disconnect(); } catch {}
      try { stairFeedback.disconnect(); } catch {}
      try { stairFilter.disconnect(); } catch {}

      if (ctx.state !== "closed") {
        void ctx.close().catch(() => {});
      }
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

    // 1. Update 3D Audio Listener (only when position or direction changes significantly)
    getCameraViewDirection(camera, audioListenerDirScratch);
    const posChanged = camera.position.distanceToSquared(lastAudioCamPosRef.current) > 0.0001;
    const dirChanged = audioListenerDirScratch.dot(lastAudioCamDirRef.current) < 0.9998;

    if (posChanged || dirChanged) {
      lastAudioCamPosRef.current.copy(camera.position);
      lastAudioCamDirRef.current.copy(audioListenerDirScratch);

      const listener = ctx.listener;
      if (listener.positionX) {
        listener.positionX.setValueAtTime(camera.position.x, ctx.currentTime);
        listener.positionY.setValueAtTime(camera.position.y, ctx.currentTime);
        listener.positionZ.setValueAtTime(camera.position.z, ctx.currentTime);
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
        (listener as unknown as { setOrientation: (x: number, y: number, z: number, xUp: number, yUp: number, zUp: number) => void }).setOrientation(
          audioListenerDirScratch.x, audioListenerDirScratch.y, audioListenerDirScratch.z,
          camera.up.x, camera.up.y, camera.up.z
        );
      }
    }

    // 2. Scheduled Antique Mantel Clock Escapement Ticks (Cadence: 1.0s)
    const clockPanner = clockPannerRef.current;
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

        osc.onended = () => {
          try {
            osc.disconnect();
            filter.disconnect();
            gain.disconnect();
          } catch {}
        };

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
    source.onended = () => {
      try { source.disconnect(); } catch {}
    };
    source.start();
  });

  return null;
}

export default function ArchiveRoomBlockout() {
  const [doorOpen, setDoorOpen] = useState(false);
  const deskLampOnRef = useRef(false);
  const [storageDrawerOpen, setStorageDrawerOpen] = useState(false);
  const [archiveNotice, setArchiveNotice] = useState<string | null>(null);

  // Archive & Corridor Connection
  const [corridorDoorOpen, setCorridorDoorOpen] = useState(true);
  const [westCorridorDoorOpen, setWestCorridorDoorOpen] = useState(true);

  useEffect(() => {
    let timeoutId: number | undefined;
    const showAccessNotice = () => {
      const notice = "SECURE COMPUTING FACILITY · REINFORCED GLASS · CLEARANCE REQUIRED";
      setArchiveNotice(notice);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        setArchiveNotice((current) => current === notice ? null : current);
      }, 3200);
    };
    window.addEventListener("archive:computer-access-denied", showAccessNotice);
    return () => {
      window.removeEventListener("archive:computer-access-denied", showAccessNotice);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, []);

  const caseProgress = useGameStore((s) => s.caseProgress);
  const [dossierRetrieved, setDossierRetrieved] = useState(() => {
    return Boolean(caseProgress["case-01"]?.opened && caseProgress["case-01"]?.travelInitiated);
  });

  useEffect(() => {
    const handleLampToggle = (e: Event) => {
      const custom = e as CustomEvent<{ on?: boolean }>;
      const nextOn =
        typeof custom.detail?.on === "boolean"
          ? custom.detail.on
          : !deskLampOnRef.current;
      deskLampOnRef.current = nextOn;
    };
    window.addEventListener("archive:toggle-lamp", handleLampToggle);
    return () => {
      window.removeEventListener("archive:toggle-lamp", handleLampToggle);
    };
  }, []);

  useEffect(() => {
    const handleDoor = () => {
      setDoorOpen((prev) => !prev);
    };
    const handleCorridorDoor = () => {
      setCorridorDoorOpen((prev) => !prev);
    };
    const handleStorage = () => setStorageDrawerOpen((prev) => !prev);
    const handleRetrieve = () => setDossierRetrieved(true);

    window.addEventListener("archive:toggle-door", handleDoor);
    window.addEventListener("archive:toggle-corridor-door", handleCorridorDoor);
    window.addEventListener("archive:toggle-storage", handleStorage);
    window.addEventListener("archive:retrieve-folder", handleRetrieve);

    return () => {
      window.removeEventListener("archive:toggle-door", handleDoor);
      window.removeEventListener("archive:toggle-corridor-door", handleCorridorDoor);
      window.removeEventListener("archive:toggle-storage", handleStorage);
      window.removeEventListener("archive:retrieve-folder", handleRetrieve);
    };
  }, []);

  const [seatedChairId, setSeatedChairId] = useState<string | null>(null);
  const isSeated = Boolean(seatedChairId);

  const openDoorsRef = useRef<Set<string>>(
    new Set(
      BASEMENT_DOORS.filter((d) => !d.locked && d.id !== "basement-vault-door").map((d) => d.key),
    ),
  );
  const [, setOpenDoorsTick] = useState(0);
  const lastDoorToggleTimeRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    (window as unknown as { __archiveOpenDoors?: Set<string> }).__archiveOpenDoors = openDoorsRef.current;

    // Refresh shadow map once scene finishes warmup & lifecycle readiness
    const unsub = archiveLifecycle.subscribe(() => {
      if (archiveLifecycle.getSnapshot().stage === "ready") {
        triggerShadowUpdate();
      }
    });
    return unsub;
  }, []);

  const toggleHallwayDoor = useCallback((label?: string) => {
    const sealedUnlocked = label === "b-door-sealed" && useGameStore.getState().narrativeTools.includes("vault-b90");
    if (!label || BASEMENT_DOORS.some(d => d.key === label && d.locked && !sealedUnlocked)) return;
    const now = performance.now();
    const lastTime = lastDoorToggleTimeRef.current.get(label) ?? 0;
    if (now - lastTime < 300) {
      return;
    }
    lastDoorToggleTimeRef.current.set(label, now);

    const currentlyOpen = openDoorsRef.current.has(label);
    const nextOpen = !currentlyOpen;
    if (nextOpen) {
      openDoorsRef.current.add(label);
    } else {
      openDoorsRef.current.delete(label);
    }
    setOpenDoorsTick((t) => t + 1);

    window.dispatchEvent(
      new CustomEvent("archive:hallway-door-changed", {
        detail: { label, isOpen: nextOpen },
      })
    );
  }, []);

  useEffect(() => {
    const handleToggleHallwayDoor = (e: Event) => {
      const custom = e as CustomEvent<{ label?: string }>;
      if (custom.detail?.label) {
        toggleHallwayDoor(custom.detail.label);
      }
    };
    window.addEventListener("archive:toggle-hallway-door", handleToggleHallwayDoor);
    return () => {
      window.removeEventListener("archive:toggle-hallway-door", handleToggleHallwayDoor);
    };
  }, [toggleHallwayDoor]);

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
    if (id === "repository-west-corridor-door") {
      setWestCorridorDoorOpen((prev) => !prev);
    }
    if (id.startsWith("hallway-door")) {
      const label = id.includes(":") ? id.slice(id.indexOf(":") + 1) : undefined;
      toggleHallwayDoor(label);
      return;
    }
    if (id === "sublevel-archive-door") {
      toggleHallwayDoor("FLOOR 2 ENTRANCE");
      return;
    }
    if (id === "upper-archive-door") {
      setArchiveNotice("FLOOR 4 · OBSERVATORY & ATTIC · LOCKED · OBSERVATORY KEY REQUIRED");
      window.setTimeout(() => {
        setArchiveNotice((prev) =>
          prev === "FLOOR 4 · OBSERVATORY & ATTIC · LOCKED · OBSERVATORY KEY REQUIRED" ? null : prev
        );
      }, 4000);
      return;
    }
    if (id === "basement-vault-door" || id === "hallway-door:basement-vault-door") {
      toggleHallwayDoor("basement-vault-door");
      return;
    }
    const basementDoor = BASEMENT_DOORS.find((d) => d.id === id);
    if (basementDoor && !basementDoor.locked) {
      toggleHallwayDoor(basementDoor.key);
      return;
    }
    if (id === "floor4-roof-hatch") {
      setArchiveNotice("ROOF ACCESS · LOCKED · MAINTENANCE CLEARANCE REQUIRED");
      window.setTimeout(() => {
        setArchiveNotice((prev) =>
          prev === "ROOF ACCESS · LOCKED · MAINTENANCE CLEARANCE REQUIRED" ? null : prev
        );
      }, 4000);
      return;
    }
    if (id === "repository-uv-lamp") {
      window.dispatchEvent(new CustomEvent("repository:toggle-uv"));
    }
    if (id === "repository-desk-lamp") {
      window.dispatchEvent(new CustomEvent("repository:toggle-desk-lamp"));
    }
    if (id === "desk-lamp") {
      window.dispatchEvent(new CustomEvent("archive:toggle-lamp"));
    }
    if (id === "field-case-storage") {
      window.dispatchEvent(new CustomEvent("archive:toggle-storage"));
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
      // Prologue beat: opening Carrel 7-B's CRT is the first terminal access.
      useGameStore.getState().unlockNarrativeFlag(NARRATIVE_FLAGS.carrelCrtAccessed);
      window.dispatchEvent(new CustomEvent("archive:terminal-open", { detail: { terminalId: "archive-carrel-7b" } }));
    }
    if (id === "carrel-schopenhauer-portrait") {
      useGameStore.getState().unlockNarrativeFlag(NARRATIVE_FLAGS.schopenhauerInspected);
    }
    if (id === "repository-reel-station") {
      useGameStore.getState().unlockNarrativeFlag(NARRATIVE_FLAGS.receptionRadioApproached);
    }
    if (id === "floor1-director-desk") {
      // Progressive inspection: first pass notes the desk itself, a return
      // pass reads Kemp's tucked memo in the drawer.
      const deskState = useGameStore.getState();
      if (!deskState.narrativeUnlocks.includes(NARRATIVE_FLAGS.directorDeskInspected)) {
        deskState.unlockNarrativeFlag(NARRATIVE_FLAGS.directorDeskInspected);
      } else {
        deskState.unlockNarrativeFlag(NARRATIVE_FLAGS.kempMemoRead);
      }
    }
    if (id === "floor4-telescope") {
      // The final traverse is only runnable once the Observatory key is held.
      if (useGameStore.getState().narrativeTools.includes("observatory")) {
        useGameStore.getState().unlockNarrativeFlag(NARRATIVE_FLAGS.finalTraverseRun);
      }
    }
    if (id === "archive-records-terminal") {
      // The records-room machine is its own instrument: it is not evidence in
      // case 01 and it must never open the carrel workstation.
      window.dispatchEvent(new CustomEvent("archive:terminal-open", { detail: { terminalId: "archive-records-room" } }));
    }
    if (id === "carrel-plaque") {
      window.dispatchEvent(
        new CustomEvent("archive:inspection-start", { detail: { distance: 0.55 } })
      );
    }
  }, [toggleHallwayDoor]);

  useEffect(() => {
    if (isSeated) {
      window.dispatchEvent(
        new CustomEvent("archive:inspection-start", { detail: { distance: 0.72, lockInput: false } })
      );
    } else {
      window.dispatchEvent(new CustomEvent("archive:inspection-end"));
    }
  }, [isSeated]);

  const movementSpeedFeedbackRef = useRef(0);

  useEffect(() => {
    const roomControls = {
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
    const debug = window as unknown as { __archiveRoom?: unknown };
    debug.__archiveRoom = roomControls;
    return () => {
      if (debug.__archiveRoom === roomControls) delete debug.__archiveRoom;
    };
  }, [isSeated, seatedChairId, doorOpen, corridorDoorOpen]);

  return (
    <div className={styles.archiveRoomBlockout} aria-hidden="true">
      <div
        data-archive-crosshair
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
        westCorridorDoorOpen={westCorridorDoorOpen}
        isSeated={isSeated}
      />

      {archiveNotice && (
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
          {archiveNotice}
        </div>
      )}

      <div
        data-archive-navigation-hint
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
          ? "WASD or Click to stand up · Click interactables at desk · F flashlight"
          : "WASD to move · Shift to sprint · C or Ctrl to crouch · Click to look · Right-click to release · Esc also releases · F flashlight"}
      </div>

      {/* Persistent Archive Live Performance HUD (Top-Left) */}
      <ArchivePerfOverlay />
      <ArchiveSteadyStateRecorderOverlay />

      <Canvas
        camera={{ fov: 58, near: 0.01, far: 30 }}
        shadows={{ enabled: true, type: THREE.PCFShadowMap }}
        className={styles.archiveRoomCanvas}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.NoToneMapping,
          toneMappingExposure: 1.0,
        }}
        onCreated={({ gl, scene }) => {
          gl.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
          gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
          gl.setClearColor(new THREE.Color("#000000"), 1);
          gl.toneMapping = THREE.NoToneMapping;
          applyShadowOptimization(gl, scene);
        }}
        dpr={[1, 1.5]}
        frameloop="always"
      >
        <ArchiveCanvasDisposer />
        <ArchiveInitialRenderGate />
        <ArchivePerfCollector />
        <ArchiveRenderDiagnostics />
        <ArchiveSteadyStateRecorder />
        {/* Physical surface metadata for the hub: parquet repository, carpeted
            reading rooms, stone stair treads and records chamber. Classification
            only — collision and movement stay exactly as authored. */}
        <TraversalSurfaceLayer regions={ARCHIVE_TRAVERSAL_REGIONS} />
        {/* Development-only F7 traversal visualisation, the same overlay every
            case uses. Compiled out of production and inert until toggled. */}
        {process.env.NODE_ENV !== "production" ? <ArchiveTraversalDebug /> : null}
        {/* Subtle parquet/stone heel layer on top of the archive ambience. */}
        <InvestigatorSurfaceAudio scene="archive" volume={0.35} />
        <ArchiveAudioSystem speedRef={movementSpeedFeedbackRef} />
        <ArchiveCamera
          speedRef={movementSpeedFeedbackRef}
          onInteract={activateInteractable}
          isSeated={isSeated}
          seatedChairId={seatedChairId}
          onStand={() => setSeatedChairId(null)}
          doorOpen={doorOpen}
          corridorDoorOpen={corridorDoorOpen}
          westCorridorDoorOpen={westCorridorDoorOpen}
          openDoorsRef={openDoorsRef}
        />
        <fog
          attach="fog"
          args={["#090b0e", 7.0, 22.0]}
        />

        {/* Warm underside bounce gently lifts ceilings; the sky/floor-facing fill
            and direct practical lighting retain their approved balance. */}
        <hemisphereLight
          name="archive-ambient-sky-fill"
          args={["#e3d3ae", "#4b3e2d", 0.18]}
        />
        <ambientLight
          name="archive-low-level-ambient-fill"
          color="#e1cd9f"
          intensity={0.062}
        />
        <ambientLight
          name="archive-cool-readability-ambient"
          color={ARCHIVE_COOL_AMBIENT_COLOR}
          intensity={ARCHIVE_COOL_AMBIENT_INTENSITY}
        />

        <Suspense fallback={null}>
          {/* Spatial Zone A: Architecture, Carrel 7-B, and Repository */}
          <group name="archive-architecture-root">
            <ArchiveArchitecture
              doorOpen={doorOpen}
              corridorDoorOpen={corridorDoorOpen}
            />
          </group>

          <group name="archive-carrel-zone-root">
            <ArchiveCarrelZone
              deskLampOn={deskLampOnRef.current}
              drawerOpen={storageDrawerOpen}
              caseRetrieved={dossierRetrieved}
            />
          </group>

          {/* Historic heating layout: placed beneath the carrel window, on clear
              corridor wall spans, and at the repository/stair transitions. */}
          <group name="archive-indirect-lighting">
            <CarrelIndirectLighting deskLampOn={deskLampOnRef.current} />
          </group>

          <group name="archive-radiator-layout">
            <group name="archive-radiator-carrel">
              {/* East wall. The back of the sections clears the 51 mm chair-rail
                  projection (face 3.32 - 0.051) by 28 mm, so the cast iron stands
                  proud of the dado on its floor-connected risers instead of being
                  buried in the plaster. */}
              <ArchiveRadiator position={[3.13, 0, 4.50]} rotationY={Math.PI / 2} />
            </group>
            <group name="archive-radiator-repository">
              <ArchiveRadiator position={[2.92, 0, 13.76]} />
            </group>
            <group name="archive-radiator-corridor">
              <ArchiveRadiator position={[6.18, 0, 11.47]} />
              <ArchiveRadiator position={[11.24, 0, 11.47]} />
              <ArchiveRadiator position={[15.64, 0, 8.93]} rotationY={Math.PI} />
            </group>
            <group name="archive-radiator-tjunction">
              <ArchiveRadiator position={[20.62, 0, 3.05]} rotationY={Math.PI / 2} />
              <ArchiveRadiator position={[20.62, 0, 17.12]} rotationY={Math.PI / 2} />
            </group>
            <group name="archive-radiator-records">
              <ArchiveRadiator position={[18.22, 0, -5.45]} rotationY={Math.PI / 2} />
            </group>
            <group name="archive-radiator-stairwell">
              <ArchiveRadiator position={[22.52, 0, 22.9]} rotationY={Math.PI / 2} excludeCoolAmbient />
            </group>
            <group name="archive-radiator-west-corridor">
              <ArchiveRadiator position={[-6.18, 0, 8.53]} rotationY={Math.PI} />
              <ArchiveRadiator position={[-11.24, 0, 8.53]} rotationY={Math.PI} />
              <ArchiveRadiator position={[-15.64, 0, 11.07]} />
            </group>
            <group name="archive-radiator-west-tjunction">
              <ArchiveRadiator position={[-20.62, 0, 16.95]} rotationY={-Math.PI / 2} />
              <ArchiveRadiator position={[-20.62, 0, 2.88]} rotationY={-Math.PI / 2} />
            </group>
          </group>

          <RepositoryIndirectLighting />

          <Suspense fallback={null}>
            <group name="archive-repository-zone-root">
              <ArchiveRepositoryZone
                isSeated={isSeated}
                seatedChairId={seatedChairId}
                corridorDoorOpen={corridorDoorOpen}
                westCorridorDoorOpen={westCorridorDoorOpen}
              />
            </group>
          </Suspense>

          {/* Local environment reflection probe for Carrel 7-B and Repository (static single bake) */}
          <ArchiveEnvironmentProbe triggerKey={undefined} />

          {/* Unified Archive Post-Processing: N8AO contact grounding, restrained bloom, ACESFilmic tonemapping */}
          <ArchivePostProcessing />

          {/* Initial Precompile Warmup: Progressive, frame-budgeted shader compilation */}
          {/* Spatial Zone B: Connected Institutional Corridor Network */}
          <Suspense fallback={null}>
            <group
              name="archive-corridor-network-root"
              position={[REPOSITORY_WIDTH / 2 - 0.06, 0, REPOSITORY_CENTER_Z + 0.2]}
            >
              <ArchiveCorridorNetwork />
            </group>
          </Suspense>

          {/* Spatial Zone C: Opposing (West) Institutional Corridor Wing */}
          <Suspense fallback={null}>
            <group
              name="archive-west-corridor-network-root"
              position={[-REPOSITORY_WIDTH / 2 + 0.06, 0, REPOSITORY_CENTER_Z - 0.2]}
              rotation={[0, Math.PI, 0]}
            >
              <ArchiveCorridorNetwork wing="west" />
            </group>
          </Suspense>

          <ArchiveStoreyLoader openDoorsRef={openDoorsRef} />

          <FlashlightRig enabled={false} intensity={480} bounceIntensity={2.4} waterInteraction={false} archive />
          <UvLampModel />
          <TimingCalibratorModel />
          <FieldEquipment3D />
          <ArchivePrecompileWarmup />
        </Suspense>
      </Canvas>
    </div>
  );
}
