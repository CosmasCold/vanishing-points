"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { usePhysicalPresentation } from "./PhysicalPresentation";
import {
  BiomechanicalLocomotionSolver,
  DampedEyeHeight,
  UNIFIED_LOCOMOTION as U,
  advanceLocomotionVelocity,
  emitLocomotionScrape,
  locomotionState,
  resolveLocomotionTarget,
  type ResolvedLocomotionTarget,
} from "./UnifiedLocomotion";
import {
  ADVANCED_LOCOMOTION,
  AdvancedLocomotionController,
  resolvePosture,
  type BodyPosture,
  type LocomotionProbe,
} from "./AdvancedLocomotion";
import {
  WATER_LOCOMOTION,
  isSwimmingMode,
  resolveWaterMode,
  wadingSpeedScale,
  type WaterMode,
  type WaterSample,
} from "./WaterLocomotion";
import { emitLocomotionEvent, type LandingSurface } from "./LocomotionEvents";
import { getCondition } from "@/lib/expedition/condition";
import {
  recordTravel,
  updateCondition,
  updateWaterCondition,
} from "@/lib/expedition/manager";
import { inputManager } from "@/lib/input/InputManager";

const _terrainVel = new THREE.Vector2();
const _terrainVelB = new THREE.Vector2();
import { FirstPersonCameraModel } from "@/lib/firstPersonCamera/FirstPersonCameraModel";
import { applyFirstPersonCamera } from "./FirstPersonCameraRig";

/** Map advanced-controller/water states onto the FP model vocabulary. */
function fpCameraState(advState: string, crouched: boolean, depth: number): string {
  switch (advState) {
    case "ledge_hang":
      return "ledge-hang";
    case "landing":
      return "land";
    case "falling":
      return "fall";
    case "balance":
    case "edge_unstable":
      return "balance";
    default:
      break;
  }
  if (depth > 0.02 && advState !== "sidle" && advState !== "ledge-hang") return "wade";
  if (advState === "crouch" || crouched) return "crouch";
  return advState;
}

import { updateCameraWithKeystone } from "./ArchitecturalKeystoneProjection";
import {
  createTerrainSurfaceSampler,
  resolveTerrainMovement,
  terrainPositionBlocked,
  type TerrainClimbConfig,
  type TerrainWalkerConfig,
} from "./terrainCollision";
import { INVESTIGATOR_BODY, getTraversalStandard, ladderDecision } from "@/lib/physics/traversalStandard";
import { getPlayerBodyProfile, getPlayerBodyProfileForCrouch } from "@/lib/physics/playerBodyProfile";
import type { PlayerPosture } from "@/lib/physics/playerBodyProfile";
import { traversalSurfaces } from "@/lib/physics/surfaceClassification";
import {
  createPlayerFrame,
  type PlayerSupport,
} from "@/lib/framework/traversal/PlayerSimulation";
import { getTraversalManager } from "@/lib/framework/TraversalManager";
import {
  resolveTraversalState,
  waterPhaseOf,
  type TraversalStateId,
  type TraversalWaterPhase,
} from "@/lib/framework/traversal/TraversalStateModel";
import { TraversalDebugOverlay } from "./traversal/TraversalDebugOverlay";

/** Shared terrain adapter for the existing unified gait / camera architecture.
 * Axis sliding + 20cm substeps prevent tunnelling at low frame rates. */
export interface TerrainWalkerHandle {
  setPose: (
    x: number,
    z: number,
    yaw: number,
    pitch?: number,
    elevation?: number,
    floor?: number,
  ) => void;
  getPose: () => {
    x: number;
    y: number;
    z: number;
    feetY: number;
    yaw: number;
    pitch: number;
    floor: number;
    crouched: boolean;
    water: WaterMode;
    depth: number;
    state: string;
    grounded: boolean;
    speed: number;
  };
}

/** Reusable water sample: no per-frame allocation. */
const _waterSample: WaterSample = { inWater: false, surfaceY: 0, depth: 0 };

/** One reusable frame for the authoritative player record. */
const _playerFrame = createPlayerFrame();

/**
 * Publish this frame's physical outcome to the shared player record.
 * The record is framework-owned and outlives visual sections; this call only
 * copies numbers into it. It never changes the controller's own behaviour.
 */
function publishPlayerFrame(input: {
  config: TerrainWalkerConfig;
  body: {
    x: number; y: number; z: number; yaw: number; pitch: number;
    crouched: boolean; vx: number; vz: number;
  };
  state: TraversalStateId;
  grounded: boolean;
  verticalVelocity: number;
  waterPhase: TraversalWaterPhase;
  waterDepth: number;
  waterSurfaceY: number;
  submerged: boolean;
  support: PlayerSupport;
  bodyProfile?: PlayerPosture;
}): void {
  const frame = _playerFrame;
  frame.worldId = input.config.caseId ?? "terrain";
  frame.pose.x = input.body.x;
  frame.pose.y = input.body.y;
  frame.pose.z = input.body.z;
  frame.velocity.x = input.body.vx;
  frame.velocity.y = input.verticalVelocity;
  frame.velocity.z = input.body.vz;
  frame.yaw = input.body.yaw;
  frame.pitch = input.body.pitch;
  frame.grounded = input.grounded;
  frame.crouched = input.body.crouched;
  frame.bodyProfile = input.bodyProfile ?? (input.body.crouched ? "crouched" : "standing");
  frame.state = input.state;
  frame.support = input.support;
  frame.water.phase = input.waterPhase;
  frame.water.depth = input.waterDepth;
  frame.water.surfaceY = input.waterSurfaceY;
  frame.water.submerged = input.submerged;
  getTraversalManager().applyFrame(frame);
}

export function TerrainLocomotion({
  config,
  blocked = false,
  onPose,
  onUse,
  diagnosticRef,
}: {
  config: TerrainWalkerConfig;
  blocked?: boolean;
  onPose?: (
    x: number,
    z: number,
    yaw: number,
    pitch: number,
    floor: number,
  ) => void;
  onUse?: () => void;
  diagnosticRef?: React.RefObject<TerrainWalkerHandle | null>;
}) {
  usePhysicalPresentation();
  const { camera, gl } = useThree();
  const keys = useRef(new Set<string>());
  const climb = useRef<TerrainClimbConfig | undefined>(config.climb);
  climb.current = config.climb;
  const climbState = useRef({ active: false, y: 0 });
  const body = useRef({
    x: config.spawn.x,
    z: config.spawn.z,
    yaw: config.spawn.yaw,
    pitch: config.spawn.pitch ?? 0,
    targetYaw: config.spawn.yaw,
    targetPitch: config.spawn.pitch ?? 0,
    crouched: false,
    crawling: false,
    vx: 0,
    vz: 0,
    eye: config.standingEyeHeight ?? U.EYE_HEIGHT_STANDING,
    elevation: 0,
    floor: config.height(config.spawn.x, config.spawn.z),
    /** Feet elevation. Follows the ground while grounded and gravity while falling. */
    y: config.height(config.spawn.x, config.spawn.z),
  });
  const solver = useRef(new BiomechanicalLocomotionSolver(config.spawn.yaw));
  // Phase 8 shared first-person camera model (all branches below).
  const fpCamera = useRef(new FirstPersonCameraModel());
  const eyeSpring = useRef(
    new DampedEyeHeight(config.standingEyeHeight ?? U.EYE_HEIGHT_STANDING),
  );
  const lastAirVy = useRef(0);
  const lastClimbY = useRef(0);
  const advanced = useRef(new AdvancedLocomotionController());
  // Shared physical surface sampler for this environment (collider metadata,
  // authored regions and mesh-level lookup). Pooled: no per-frame allocation.
  const surfaceSampler = useMemo(() => createTerrainSurfaceSampler(config), [config]);

  // The authoritative player record belongs to the framework, not to this
  // component: a remount (world travel, StrictMode) or a streamed-section
  // reload must not move the player. Same case keeps the record; a different
  // case is placed at its spawn by enterWorld.
  useEffect(() => {
    getTraversalManager().player.enterWorld(config.caseId ?? "terrain", {
      x: config.spawn.x,
      z: config.spawn.z,
      y: body.current.y,
      yaw: config.spawn.yaw,
      pitch: config.spawn.pitch ?? 0,
    });
  }, [config.caseId, config.spawn.x, config.spawn.z, config.spawn.yaw, config.spawn.pitch]);

  // Terrain-region surface metadata is shared with the probe, the debug overlay
  // and the survey hazard layer through the one traversal surface registry.
  useEffect(() => {
    const regions = config.surfaces ?? [];
    if (regions.length === 0) return;
    const prefix = `${config.caseId ?? "terrain"}:`;
    const owned = regions.map((region) => ({ ...region, id: region.id.startsWith(prefix) ? region.id : prefix + region.id }));
    owned.forEach((region) => traversalSurfaces.register(region));
    return () => owned.forEach((region) => traversalSurfaces.unregister(region.id));
  }, [config.caseId, config.surfaces]);
  const blockedRef = useRef(blocked);
  blockedRef.current = blocked;
  const useRefLatest = useRef(onUse);
  useRefLatest.current = onUse;
  // One-frame marker so a dispatched interaction appears in the authoritative
  // record. It never changes movement; it only reports what just happened.
  const interactionPulse = useRef(false);
  const configRef = useRef(config);
  configRef.current = config;
  const onPoseRef = useRef(onPose);
  onPoseRef.current = onPose;

  // Shared swim state (Borovsko's tuned integrator, generalised).
  const swim = useRef({ active: false, vertical: 0, mode: "dry" as WaterMode, depth: 0 });

  // Expedition telemetry is accumulated locally and flushed on an interval so
  // persistence is event-driven rather than per frame.
  const travel = useRef({ pending: 0, lastFlush: 0, lastSurvey: -1 });

  // One stable probe object: the case collision functions own the answers, the
  // controller only samples them. No allocations, raycasts or scene traversal.
  const probeData = useRef({
    config,
    x: config.spawn.x,
    z: config.spawn.z,
    feetY: body.current.y,
    floor: body.current.floor,
    crouched: false,
    bodyProfile: getPlayerBodyProfile("standing"),
  });
  const probe = useRef<LocomotionProbe>({
    sample: (x, z) => {
      const d = probeData.current;
      const h = d.config.height(x, z, d.floor);
      const b = d.config.bounds;
      const inside = x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
      // Support means "there is ground here". Occupancy is deliberately not
      // consulted: environments whose occupancy keeps the player inside their
      // surfaces would otherwise read as a bottomless gap at every ledge.
      return { height: Number.isFinite(h) ? h : -Infinity, solid: inside && Number.isFinite(h) };
    },
    blocked: (x, z, feetY) => {
      const d = probeData.current;
      // Waist-height body test by default; the shared probe may ask at another
      // feet height (verifying a standable top or a blocked landing).
      const profile = d.bodyProfile;
      return terrainPositionBlocked(x, z, d.config, profile.radius, feetY ?? d.feetY + 0.6, profile.height);
    },
    surface: (x, z, feetY) => surfaceSampler(x, z, feetY),
  });

  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera;
    if (persp.isPerspectiveCamera && persp.fov !== 58) {
      persp.fov = 58;
      persp.updateProjectionMatrix();
    }
    // Dropping input must also drop residual velocity and gait state, otherwise
    // the investigator keeps sliding after a menu or focus change.
    const clear = () => {
      keys.current.clear();
      const p = body.current;
      p.vx = 0;
      p.vz = 0;
      solver.current.reset(p.yaw);
      // UI suspension freezes the current fall, hang or swim. Only travel and
      // explicit teleports reset physical state; resuming must keep momentum.
    };
    const onLockChange = () => {
      if (document.pointerLockElement !== gl.domElement) clear();
    };
    const down = (e: KeyboardEvent) => {
      if (blockedRef.current) return;
      if (inputManager.getContext() !== "EXPLORATION") return;
      if (!inputManager.isGameplayBindingCode(e.code)) return;
      e.preventDefault();
      keys.current.add(e.code);
      // Crouch is one shared action: held in "hold" mode, toggled in "toggle"
      // mode. Both the crouch key and the toggle key drive it.
      if (
        inputManager.settings.crouchMode === "toggle" &&
        (inputManager.settings.bindings.crouch.includes(e.code) ||
          inputManager.settings.bindings.crouchToggle.includes(e.code)) &&
        !e.repeat
      )
        body.current.crouched = !body.current.crouched;
      // Crawl is its own toggle on the shared crawl action (KeyX default).
      if (inputManager.settings.bindings.crawl.includes(e.code) && !e.repeat)
        body.current.crawling = !body.current.crawling;
      if (inputManager.settings.bindings.interact.includes(e.code) && !e.repeat) {
        if (!inputManager.canDispatchGameplayInteraction()) return;
        const c = climb.current;
        const p = body.current;
        const exitY = c?.exit.y ?? c?.topY ?? 0;
        const atBase = c ? Math.abs(p.floor - c.baseY) < 1.3 : false;
        const atTop = c ? Math.abs(p.floor - exitY) < 1.1 || Math.abs(p.floor - c.topY) < 1.1 : false;
        // Shared ladder standard: the authored ladder must be a physically
        // climbable height with usable rungs. Proximity is the interaction range
        // below, which is the same for every case.
        const mountVerdict = c
          ? ladderDecision({
              height: Math.abs(c.topY - c.baseY),
              suitability: 0.8,
              distance: 0,
            })
          : null;
        if (
          c &&
          mountVerdict?.ok &&
          !climbState.current.active &&
          Math.hypot(p.x - c.x, p.z - c.z) < 1.9 &&
          (atBase || atTop)
        ) {
          climbState.current.active = true;
          climbState.current.y = atTop && !atBase ? c.topY - 0.25 : c.baseY + 0.35;
          p.x = c.x;
          p.z = c.z;
          p.vx = 0;
          p.vz = 0;
          p.yaw = c.faceYaw;
          p.targetYaw = c.faceYaw;
          keys.current.clear();
          return;
        }
        configRef.current.onInteract?.({
          x: p.x,
          z: p.z,
          feetY: p.y,
          yaw: p.yaw,
          pitch: p.pitch,
        });
        useRefLatest.current?.();
        interactionPulse.current = true;
      }
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    const mouse = (e: MouseEvent) => {
      if (document.pointerLockElement !== gl.domElement || blockedRef.current)
        return;
      const sens = inputManager.settings.mouseSensitivity;
      const pitchSign = inputManager.settings.invertY ? 1 : -1;
      body.current.targetYaw -= e.movementX * sens;
      body.current.targetPitch = THREE.MathUtils.clamp(
        body.current.targetPitch + pitchSign * e.movementY * sens,
        U.MIN_PITCH_RAD,
        U.MAX_PITCH_RAD,
      );
    };
    const lock = () => {
      if (blockedRef.current) return;
      const ctx = inputManager.getContext();
      // Only exploration / resume contexts may acquire pointer lock from a canvas click.
      if (ctx !== "EXPLORATION" && ctx !== "AWAITING_POINTER_LOCK" && ctx !== "LOADING" && ctx !== "TRANSITION")
        return;
      inputManager.requestGameplayPointerLock(gl.domElement);
    };
    inputManager.attachCanvas(gl.domElement);
    if (inputManager.getContext() === "LOADING" || inputManager.getContext() === "TRANSITION") {
      inputManager.syncContextFromPointerLock();
    }
    const unsubInput = inputManager.subscribe(() => {
      if (inputManager.getContext() !== "EXPLORATION") clear();
    });
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    document.addEventListener("pointerlockchange", onLockChange);
    document.addEventListener("mousemove", mouse);
    gl.domElement.addEventListener("click", lock);
    if (diagnosticRef)
      diagnosticRef.current = {
        setPose: (x, z, yaw, pitch = 0, elevation = 0, floor) => {
          const floorH = config.height(x, z, floor);
          Object.assign(body.current, {
            x,
            z,
            yaw,
            pitch,
            targetYaw: yaw,
            targetPitch: pitch,
            elevation,
            vx: 0,
            vz: 0,
            floor: floorH,
            y: floorH,
          });
          const standEye = config.standingEyeHeight ?? U.EYE_HEIGHT_STANDING;
          body.current.eye = standEye;
          eyeSpring.current.reset(standEye);
          camera.position.set(x, floorH + standEye, z);
          solver.current.reset(yaw);
          advanced.current.reset(x, z, floorH, yaw);
          swim.current.active = false;
          swim.current.vertical = 0;
          clear();
        },
        getPose: () => {
          const p = body.current;
          return {
            x: p.x,
            y: p.y + p.eye,
            z: p.z,
            feetY: p.y,
            yaw: p.yaw,
            pitch: p.pitch,
            floor: p.floor,
            crouched: p.crouched,
            water: swim.current.mode,
            depth: swim.current.depth,
            state: advanced.current.state,
            grounded: advanced.current.grounded,
            speed: Math.hypot(p.vx, p.vz),
          };
        },
      };
    return () => {
      delete camera.userData.investigatorCrouched;
      clear();
      unsubInput();
      inputManager.attachCanvas(null);
      inputManager.clearAllInput();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      document.removeEventListener("pointerlockchange", onLockChange);
      document.removeEventListener("mousemove", mouse);
      gl.domElement.removeEventListener("click", lock);
      if (diagnosticRef) diagnosticRef.current = null;
      if (document.pointerLockElement === gl.domElement)
        document.exitPointerLock();
    };
  }, [camera, config, diagnosticRef, gl]);

  useFrame((_, dtRaw) => {
    const d = Math.min(dtRaw, 0.05);
    const p = body.current;
    const k = keys.current;
    const cfg = configRef.current;
    const bindings = inputManager.settings.bindings;
    const anyDown = (action: keyof typeof bindings) =>
      bindings[action].some((code) => k.has(code));
    if (blocked) { k.clear(); p.vx = 0; p.vz = 0; return; }
    if (inputManager.getContext() !== "EXPLORATION") return;
    const interacting = interactionPulse.current;
    interactionPulse.current = false;

    // Shared physical condition: injuries reduce pace, forbid running and add a
    // restrained gait asymmetry. There is no separate injured controller.
    const condition = getCondition();

    // ---- Water classification (shared) -------------------------------------
    let mode: WaterMode = "dry";
    let depth = 0;
    let bedY = p.y;
    if (cfg.water) {
      depth = Math.max(0, cfg.water.depthAt(p.x, p.z));
      _waterSample.inWater = depth > 0.02;
      _waterSample.surfaceY = cfg.water.surfaceY;
      _waterSample.depth = depth;
      bedY = cfg.height(p.x, p.z, p.floor);
      mode = resolveWaterMode({
        sample: _waterSample,
        feetY: p.y,
        eyeY: p.y + p.eye,
        swimming: swim.current.active,
      });
      cfg.water.onSample?.({ mode, depth, feetY: p.y, eyeY: p.y + p.eye });
    }
    if (swim.current.active && isSwimmingMode(mode) === false) {
      // Left the deep band (wading or dry): hand control back to the walker.
      // The swim float bounds feetY against the bed, so over a rising bed
      // the feet can end up BELOW the bed surface at the handover. The land
      // solver's landing test requires ground <= feetY, which then never
      // fires and the body falls through the terrain until the escape
      // recovery teleports it back (demonstrated at Goli Otok's quay bar
      // and Borovsko-pattern shallows). Clamp to the bed and re-ground.
      if (p.y < bedY) {
        p.y = bedY;
        p.floor = bedY;
        advanced.current.reset(p.x, p.z, p.y, p.yaw);
      }
      swim.current.active = false;
    }
    const swimming = isSwimmingMode(mode);
    if (swimming && !swim.current.active) {
      if (advanced.current.state === "falling" && cfg.water) {
        emitLocomotionEvent({
          kind: "landing", caseId: cfg.caseId ?? "unknown",
          x: p.x, y: p.y, z: p.z,
          fallStartY: advanced.current.fallStartY,
          fallDistance: Math.max(0, advanced.current.fallStartY - cfg.water.surfaceY),
          fallDuration: advanced.current.fallDuration,
          impactSpeed: Math.abs(advanced.current.verticalVelocity),
          surface: "water", waterDepth: depth,
          safeX: p.x, safeY: p.floor, safeZ: p.z,
        });
      }
      // Entered the water: reset land state so no fall/landing plays underwater.
      advanced.current.reset(p.x, p.z, p.y, p.yaw);
      swim.current.vertical = 0;
    }
    swim.current.active = swimming;
    swim.current.mode = mode;
    swim.current.depth = depth;

    // Hold-to-crouch is driven by the shared binding; toggle is edge-driven above.
    if (inputManager.settings.crouchMode === "hold") {
      p.crouched = anyDown("crouchToggle") || anyDown("crouch");
    }

    const c = climb.current;
    if (c && climbState.current.active) {
      const st = climbState.current;
      const rate = (c.speed ?? 0.6) * condition.speedScale;
      if (anyDown("moveForward")) st.y += rate * d;
      else if (anyDown("moveBackward")) st.y -= rate * d;
      p.vx = 0;
      p.vz = 0;
      p.x = c.x;
      p.z = c.z;
      p.yaw = THREE.MathUtils.damp(p.yaw, c.faceYaw, 18, d);
      p.targetYaw = c.faceYaw;
      p.pitch = THREE.MathUtils.damp(p.pitch, p.targetPitch, 32, d);
      p.floor = st.y;
      p.y = st.y;
      if (st.y >= c.topY) {
        st.active = false;
        p.x = c.exit.x;
        p.z = c.exit.z;
        p.floor = c.exit.y ?? c.topY;
        p.y = p.floor;
        k.delete("KeyW");
        solver.current.reset(p.yaw);
        advanced.current.reset(p.x, p.z, p.y, p.yaw);
      } else if (st.y <= c.baseY) {
        st.active = false;
        p.floor = c.baseY;
        p.y = c.baseY;
        k.delete("KeyS");
        solver.current.reset(p.yaw);
        advanced.current.reset(p.x, p.z, p.y, p.yaw);
      }
      const climbRate = d > 0 ? (st.y - lastClimbY.current) / d : 0;
      lastClimbY.current = st.y;
      const fp = fpCamera.current.update({
        dt: d,
        speed: Math.abs(climbRate),
        verticalVelocity: climbRate,
        grounded: true,
        crouched: false,
        state: "ladder",
        yaw: p.yaw,
        motionStrength: locomotionState.cameraMotionStrength,
      });
      applyFirstPersonCamera(camera, p.x, p.y + U.EYE_HEIGHT_STANDING, p.z, p.yaw, p.pitch, fp, d);
      onPoseRef.current?.(p.x, p.z, p.yaw, p.pitch, p.floor);
      updateCondition(d, { speed: rate });
      publishPlayerFrame({
        config: cfg,
        body: p,
        state: "ladder",
        grounded: true,
        verticalVelocity: 0,
        waterPhase: "dry",
        waterDepth: 0,
        waterSurfaceY: cfg.water?.surfaceY ?? 0,
        submerged: false,
        support: "ladder",
      });
      return;
    }

    // Phase 10.8.2: look response tightened (yaw 22 -> 32, pitch 24 -> 32).
    // The damp still removes pointer jitter; settling is 70 ms to 90% instead
    // of 100 ms, so the view no longer trails a horizontal turn.
    p.yaw = THREE.MathUtils.damp(p.yaw, p.targetYaw, 32, d);
    p.pitch = THREE.MathUtils.damp(p.pitch, p.targetPitch, 24, d);
    const wantCrouch = p.crouched || anyDown("crouch");
    const standingProfile = getPlayerBodyProfile("standing");
    const canStand =
      cfg.canStand ??
      ((x: number, z: number, feetY: number) =>
        !cfg.colliders.some(
          (c) =>
            x > c.minX &&
            x < c.maxX &&
            z > c.minZ &&
            z < c.maxZ &&
            typeof c.maxY === "number" &&
            c.maxY > feetY + 0.1 &&
            c.maxY < feetY + standingProfile.standingClearance,
        ));
    let crouch = wantCrouch;
    if (!wantCrouch && canStand) {
      crouch = !canStand(p.x, p.z, p.floor);
    }
    // Shared posture resolution: measured headroom from the same colliders
    // canStand scans, resolved by the one standard (never per-case). A crawl
    // request the space cannot admit falls back to crouch; a ceiling below
    // crouch clearance forces the crawl posture even unrequested.
    let measuredHeadroom = Infinity;
    for (const c of cfg.colliders) {
      if (
        typeof c.maxY === "number" &&
        p.x > c.minX && p.x < c.maxX && p.z > c.minZ && p.z < c.maxZ &&
        c.maxY > p.floor + 0.1
      ) {
        measuredHeadroom = Math.min(measuredHeadroom, c.maxY - p.floor);
      }
    }
    const posture: BodyPosture = resolvePosture({
      crouched: crouch,
      crawling: p.crawling,
      headroom: measuredHeadroom,
    });
    const crawlingNow = posture === "crawl";
    crouch = posture !== "stand";
    camera.userData.investigatorCrouched = crouch;

    let f = Number(anyDown("moveForward")) - Number(anyDown("moveBackward"));
    let s = Number(anyDown("moveRight")) - Number(anyDown("moveLeft"));
    const rawLen = Math.hypot(f, s);
    if (rawLen > 1) {
      f /= rawLen;
      s /= rawLen;
    }

    const sprintKey = anyDown("run") && condition.canRun;
    const target: ResolvedLocomotionTarget = resolveLocomotionTarget(
      { forward: f, strafe: s, sprint: sprintKey, crouch, crawl: crawlingNow },
      p.yaw,
      undefined,
      cfg.speedOverrides,
    );

    // ---- Water locomotion ---------------------------------------------------
    if (swimming) {
      // Shared swim paces; the case may scale them but never re-implements them.
      const pace =
        WATER_LOCOMOTION.swimSpeed * (cfg.water?.speedScale ?? 1) * condition.speedScale;
      const len = Math.hypot(f, s);
      const wantSpeed = len > 0.0001 ? pace : 0;
      const dirX = len > 0.0001 ? s / len : 0;
      const dirZ = len > 0.0001 ? f / len : 0;
      const wx = (-Math.sin(p.yaw) * dirZ + Math.cos(p.yaw) * dirX) * wantSpeed;
      const wz = (-Math.cos(p.yaw) * dirZ - Math.sin(p.yaw) * dirX) * wantSpeed;
      const blend = 1 - Math.exp(-WATER_LOCOMOTION.swimAcceleration * 1.45 * d);
      p.vx += (wx - p.vx) * blend;
      p.vz += (wz - p.vz) * blend;

      const rise = anyDown("jumpOrAscend");
      const dive = anyDown("crouch");
      const verticalInput = (rise ? 1 : 0) - (dive ? 1 : 0);
      const immersion = (cfg.water?.surfaceY ?? 0) + WATER_LOCOMOTION.surfaceFloatOffset - (p.y + p.eye);
      const buoyant = Math.max(-0.4, immersion * WATER_LOCOMOTION.buoyancyGain);
      swim.current.vertical = THREE.MathUtils.lerp(
        swim.current.vertical,
        verticalInput * WATER_LOCOMOTION.swimVerticalRate + buoyant,
        1 - Math.exp(-2.8 * d),
      );
      const surface = cfg.water?.surfaceY ?? p.y;
      const targetY = THREE.MathUtils.clamp(
        p.y + swim.current.vertical * d,
        Math.min(bedY, surface - p.eye),
        surface + WATER_LOCOMOTION.surfaceFloatOffset - p.eye,
      );
      p.y = THREE.MathUtils.lerp(p.y, targetY, 1 - Math.exp(-4.8 * d));
      const swimX = p.x, swimZ = p.z;
      const bodyProfile = crouch ? getPlayerBodyProfile("crouched") : getPlayerBodyProfile("standing");
      const resolved = resolveTerrainMovement(
        p.x,
        p.z,
        p.vx * d,
        p.vz * d,
        cfg,
        bodyProfile.radius,
        p.y,
        bodyProfile.height,
        0.2,
      );
      p.x = resolved.x;
      p.z = resolved.z;
      bedY = cfg.height(p.x, p.z, p.floor);
      depth = Math.max(0, cfg.water?.depthAt(p.x, p.z) ?? 0);
      p.floor = bedY;
      recordTravel(Math.hypot(p.x - swimX, p.z - swimZ), { x: p.x, y: p.floor, z: p.z, floor: p.floor });
      // Shared breath / cold-water / drowning model.
      const waterInfo = {
        submerged: p.y + p.eye <= surface + 0.02,
        inWater: depth > 0.02,
        swimming: true,
        coldWater: (cfg.water?.temperatureC ?? 20) < 14,
        speed: Math.hypot(p.vx, p.vz),
        pose: { caseId: cfg.caseId ?? "unknown", x: p.x, y: p.y, z: p.z, floor: p.floor },
        airwayY: p.y + p.eye,
        surfaceY: surface,
      };
      updateWaterCondition(d, waterInfo);
      locomotionState.state = "walk";
      locomotionState.grounded = false;
      locomotionState.verticalSpeed = swim.current.vertical;
      locomotionState.stability = 1;
      // The solver still advances gait/audio state; the FP model owns the camera.
      solver.current.update(
        0, 0, p.yaw, p.pitch, crouch, d, 0.18, 0, 0,
        swim.current.vertical, false, s, f, false,
        locomotionState.cameraMotionStrength, 0.8,
      );
      const swimPhase: TraversalWaterPhase = waterPhaseOf(
        swim.current.mode === "underwater" ? "underwater" : "surface-swim",
      );
      const fp = fpCamera.current.update({
        dt: d,
        speed: Math.hypot(p.vx, p.vz),
        verticalVelocity: swim.current.vertical,
        grounded: false,
        crouched: crouch,
        state: swimPhase === "dive" ? "dive" : "swim-surface",
        yaw: p.yaw,
        localStrafe: s,
        forwardSpeed: f * Math.hypot(p.vx, p.vz),
        motionStrength: locomotionState.cameraMotionStrength,
      });
      applyFirstPersonCamera(camera, p.x, p.y + p.eye + p.elevation, p.z, p.yaw, p.pitch, fp, d);
      onPoseRef.current?.(p.x, p.z, p.yaw, p.pitch, p.floor);
      // Swim/dive is a first-class traversal state, not "walk" (phase above).
      publishPlayerFrame({
        config: cfg,
        body: p,
        state: resolveTraversalState({
          grounded: false,
          water: swimPhase,
          crouched: crouch,
          speed: Math.hypot(p.vx, p.vz),
          verticalVelocity: swim.current.vertical,
        }),
        grounded: false,
        verticalVelocity: swim.current.vertical,
        waterPhase: swimPhase,
        waterDepth: depth,
        waterSurfaceY: cfg.water?.surfaceY ?? 0,
        submerged: swimPhase === "dive",
        support: "water",
      });
      return;
    }

    // ---- Land / air advanced locomotion ------------------------------------
    probeData.current.config = cfg;
    probeData.current.x = p.x;
    probeData.current.z = p.z;
    probeData.current.feetY = p.y;
    probeData.current.floor = p.floor;
    probeData.current.crouched = crouch;
    const sidleRequested = anyDown("sidle");
    const sidlingBeforeStep = sidleRequested || advanced.current.state === "sidle" || advanced.current.state === "squeeze";
    probeData.current.bodyProfile = crouch
      ? getPlayerBodyProfile("crouched")
      : sidlingBeforeStep
        ? getPlayerBodyProfile("sidling")
        : getPlayerBodyProfile("standing");
    const wadeScale = depth > 0.02 ? wadingSpeedScale(depth) : 1;
    if (wadeScale !== 1) target.targetVelocity.multiplyScalar(wadeScale);
    const adv = advanced.current.update({
      dt: d,
      x: p.x,
      z: p.z,
      feetY: p.y,
      yaw: p.yaw,
      desiredVelocity: target.targetVelocity,
      velocity: _terrainVel.set(p.vx, p.vz),
      localForward: target.localForward,
      localStrafe: target.localStrafe,
      crouched: crouch,
      crawling: crawlingNow,
      sprinting: sprintKey,
      sidleRequested,
      traversalRequested: anyDown("jumpOrAscend"),
      jumpRequested: anyDown("jumpOrAscend"),
      probe: probe.current,
      surface: surfaceSampler,
      wetness: cfg.wetness?.(),
      motionStrength: locomotionState.cameraMotionStrength,
      escapeFloor: cfg.bounds.minY,
    });
    if (adv.events.stumble) {
      emitLocomotionScrape(Math.max(0.5, Math.hypot(p.vx, p.vz)), crouch);
    }
    if (adv.events.landing === "heavy" || adv.events.landing === "severe") {
      emitLocomotionScrape(Math.max(1.2, adv.events.impactSpeed * 0.4), crouch);
    }
    if (adv.events.fallStarted) {
      emitLocomotionEvent({
        kind: "fall-start",
        caseId: cfg.caseId ?? "unknown",
        x: p.x,
        y: p.y,
        z: p.z,
        fallStartY: p.y,
        fallDistance: 0,
        fallDuration: 0,
        impactSpeed: 0,
        surface: "unknown",
        safeX: p.x,
        safeY: p.y,
        safeZ: p.z,
      });
    }
    if (adv.events.landing !== "none" && adv.events.landing !== "step" && adv.events.impactSpeed > 0) {
      const surface: LandingSurface = depth > 0.02 && cfg.water && adv.feetY <= cfg.water.surfaceY + 0.02
        ? "water" : "ground";
      const fallDistance = Math.max(0, adv.fallStartY - adv.feetY);
      emitLocomotionEvent({
        kind: adv.events.landing === "severe" ? "severe-impact" : adv.events.landing === "heavy" ? "heavy-impact" : "landing",
        caseId: cfg.caseId ?? "unknown",
        x: p.x,
        y: adv.feetY,
        z: p.z,
        fallStartY: adv.fallStartY,
        fallDistance,
        fallDuration: adv.fallDuration,
        impactSpeed: adv.events.impactSpeed,
        surface,
        surfaceSoftness: adv.events.softness,
        waterDepth: surface === "water" ? depth : undefined,
        safeX: p.x,
        safeY: adv.feetY,
        safeZ: p.z,
      });
    }
    if (adv.grab) {
      // Collision-safe reposition supplied by the controller (ledge grab or a
      // verified mantle onto walkable ground).
      p.x = adv.grab.x;
      p.z = adv.grab.z;
      p.y = adv.grab.y;
      p.floor = adv.grab.y;
      p.vx = 0;
      p.vz = 0;
      if (adv.state !== "ledge_hang") {
        p.crouched = false;
        solver.current.reset(p.yaw);
      }
    }
    const recovered = adv.recovery !== null;
    if (recovered && adv.recovery) {
      emitLocomotionEvent({
        kind: "world-boundary",
        caseId: cfg.caseId ?? "unknown",
        x: p.x,
        y: p.y,
        z: p.z,
        fallStartY: adv.recovery.feetY,
        fallDistance: Math.abs(p.y - adv.recovery.feetY),
        fallDuration: adv.fallDuration,
        impactSpeed: Math.abs(adv.verticalVelocity),
        surface: "unknown",
        safeX: adv.recovery.x,
        safeY: adv.recovery.feetY,
        safeZ: adv.recovery.z,
      });
      p.x = adv.recovery.x;
      p.z = adv.recovery.z;
      p.y = adv.recovery.feetY;
      p.floor = p.y;
      p.vx = 0;
      p.vz = 0;
      swim.current.vertical = 0;
      solver.current.reset(p.yaw);
      advanced.current.reset(p.x, p.z, p.y, p.yaw);
    }

    const desiredV = _terrainVel.set(adv.targetVelocity.x, adv.targetVelocity.y);
    const vel = _terrainVelB.set(p.vx, p.vz);
    if (adv.grounded) {
      advanceLocomotionVelocity(vel, desiredV, target.mode, d, vel, 1);
    } else {
      // Airborne: preserve horizontal momentum, steer at 15% authority.
      const curSpeed = Math.hypot(p.vx, p.vz);
      const dirLen = Math.hypot(desiredV.x, desiredV.y);
      if (dirLen > 0.01) {
        desiredV.set((desiredV.x / dirLen) * curSpeed, (desiredV.y / dirLen) * curSpeed);
      } else {
        desiredV.set(p.vx, p.vz);
      }
      advanceLocomotionVelocity(
        vel,
        desiredV,
        "walk",
        d,
        vel,
        ADVANCED_LOCOMOTION.AIR_CONTROL_SCALE,
      );
    }
    p.vx = vel.x;
    p.vz = vel.y;
    const waterInfo = {
      speed: Math.hypot(p.vx, p.vz), swimming: false,
      inWater: mode !== "dry", submerged: mode !== "dry" && p.y + p.eye <= (cfg.water?.surfaceY ?? -Infinity),
      coldWater: (cfg.water?.temperatureC ?? 20) < 14,
      pose: { caseId: cfg.caseId ?? "unknown", x: p.x, y: p.y, z: p.z, floor: p.floor },
      airwayY: p.y + p.eye,
      surfaceY: cfg.water?.surfaceY,
    };
    updateWaterCondition(d, waterInfo);

    const ox = p.x,
      oz = p.z,
      startY = p.y;
    const totalDx = p.vx * d + adv.correction.x;
    const totalDz = p.vz * d + adv.correction.y;
    const n = Math.max(1, Math.ceil(Math.hypot(totalDx, totalDz) / 0.2));
    const sharedLimits = getTraversalStandard();
    const maxStep = Math.min(cfg.maxStep ?? sharedLimits.step.maxRise, sharedLimits.step.maxRise);
    const sidlingNow = adv.state === "sidle" || adv.state === "squeeze";
    for (let i = 0; i < n; i++) {
      const x = p.x + totalDx / n,
        z = p.z + totalDz / n;
      const xHeight = cfg.height(x, p.z, p.floor),
        xRise = xHeight - p.y;
      // Up-steps are capped; walking off a ledge is always allowed (falling is
      // handled by the advanced controller, not by an invisible barrier).
      const bodyProfile = crouch
        ? getPlayerBodyProfile("crouched")
        : sidlingNow
          ? getPlayerBodyProfile("sidling")
          : getPlayerBodyProfile("standing");
      // A crawling body collides at crawl height, so genuinely crawl-sized
      // gaps are passable exactly when the shared posture is crawl.
      const bodyHeight = crawlingNow ? INVESTIGATOR_BODY.crawlHeight : bodyProfile.height;
      const collisionRadius = bodyProfile.radius;
      if (xRise <= maxStep && !terrainPositionBlocked(x, p.z, cfg, collisionRadius, xHeight, bodyHeight)) {
        p.x = x;
        p.floor = xHeight;
      }
      const zHeight = cfg.height(p.x, z, p.floor),
        zRise = zHeight - p.y;
      if (zRise <= maxStep && !terrainPositionBlocked(p.x, z, cfg, collisionRadius, zHeight, bodyHeight)) {
        p.z = z;
        p.floor = zHeight;
      }
    }
    if (adv.grounded) {
      // Follow ground across ordinary steps; leave p.y alone across real drops so
      // the controller can hand it to gravity on the next sample.
      const h = cfg.height(p.x, p.z, p.floor);
      p.floor = h;
      const stepLimit = Math.min(cfg.maxDrop ?? 0.45, ADVANCED_LOCOMOTION.FALL_DROP);
      if (Math.abs(h - p.y) <= stepLimit + 0.0001) p.y = h;
    } else if (!recovered) {
      p.y = adv.feetY;
    }
    if (c) {
      const dx = c.x - p.x;
      const dz = c.z - p.z;
      const dist = Math.hypot(dx, dz);
      const facing = (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / (dist || 1);
      const exitY = c.exit.y ?? c.topY;
      const atBase = Math.abs(p.floor - c.baseY) < 1.0;
      const atTop = Math.abs(p.floor - exitY) < 0.85 || Math.abs(p.floor - c.topY) < 0.85;
      // The ladder itself must be a climbable height with usable rungs; the
      // attach radius below is this case's proximity rule.
      const ladderOk = ladderDecision({
        height: Math.abs(c.topY - (atBase ? c.baseY : exitY)),
        suitability: 0.8,
        distance: 0,
      }).ok;
      if (
        ladderOk &&
        f > 0 &&
        dist < (c.attachRadius ?? 0.95) &&
        (atBase ? facing > 0.3 : true) &&
        (atBase || atTop)
      ) {
        climbState.current.active = true;
        climbState.current.y = atTop && !atBase ? c.topY - 0.25 : c.baseY + 0.35;
        p.x = c.x;
        p.z = c.z;
        p.vx = 0;
        p.vz = 0;
        p.yaw = c.faceYaw;
        p.targetYaw = c.faceYaw;
        solver.current.reset(c.faceYaw);
        advanced.current.reset(p.x, p.z, climbState.current.y, c.faceYaw);
        p.y = climbState.current.y;
        p.floor = climbState.current.y;
        lastClimbY.current = climbState.current.y;
        const fp = fpCamera.current.update({
          dt: d,
          speed: 0,
          verticalVelocity: 0,
          grounded: true,
          crouched: false,
          state: "ladder",
          yaw: c.faceYaw,
          motionStrength: locomotionState.cameraMotionStrength,
        });
        applyFirstPersonCamera(camera, c.x, climbState.current.y + U.EYE_HEIGHT_STANDING, c.z, c.faceYaw, p.pitch, fp, d);
        onPoseRef.current?.(p.x, p.z, p.yaw, p.pitch, p.floor);
        // Attaching to the ladder is a traversal state change this frame, not
        // only on the next one: otherwise the record lags one frame behind.
        publishPlayerFrame({
          config: cfg,
          body: p,
          state: "ladder",
          grounded: true,
          verticalVelocity: 0,
          waterPhase: "dry",
          waterDepth: 0,
          waterSurfaceY: cfg.water?.surfaceY ?? 0,
          submerged: false,
          support: "ladder",
        });
        return;
      }
    }
    const gaitActive = adv.gaitActive && adv.grounded;
    const displacement = gaitActive ? Math.hypot(p.x - ox, p.z - oz) : 0;
    if (displacement > 0.0001) {
      travel.current.pending += displacement;
      const now = performance.now();
      if (now - travel.current.lastFlush > 400) {
        travel.current.lastFlush = now;
        const pending = travel.current.pending;
        travel.current.pending = 0;
        recordTravel(pending, { x: p.x, y: p.floor, z: p.z, floor: p.floor });
      }
    }
    const ground = p.y;
    const verticalVelocity = (ground - startY) / Math.max(d, 0.001);
    const sidlingState = adv.state === "sidle" || adv.state === "squeeze";
    const targetEye = crawlingNow
      ? U.EYE_HEIGHT_CRAWLING
      : crouch
        ? (cfg.crouchingEyeHeight ?? U.EYE_HEIGHT_CROUCHING)
        : sidlingState
          ? U.EYE_HEIGHT_SIDLING
          : (cfg.standingEyeHeight ?? U.EYE_HEIGHT_STANDING);
    p.eye = eyeSpring.current.update(targetEye, d);
    const _localSpeed = gaitActive ? Math.hypot(p.vx, p.vz) : 0;
    solver.current.update(
      displacement,
      _localSpeed,
      p.yaw,
      p.pitch,
      crouch,
      d,
      adv.verticalBobScale * (depth > 0.02 ? 0.6 : 1),
      0,
      (p.vx * Math.cos(p.yaw) - p.vz * Math.sin(p.yaw)) * 0.008,
      verticalVelocity,
      target.isMovingBackward,
      target.localStrafe,
      target.localForward,
      target.mode === "run",
      locomotionState.cameraMotionStrength,
      adv.stepLengthScale,
    );
    locomotionState.state = adv.state;
    locomotionState.stability = adv.stability;
    locomotionState.grounded = adv.grounded;
    locomotionState.verticalSpeed = adv.verticalVelocity;
    // Phase 8: the shared first-person model owns every camera offset now.
    // The biomechanical solver above still runs (gait phase / footstep
    // audio / locomotionState) but its sway/bob terms are no longer applied.
    if (!adv.grounded) lastAirVy.current = adv.verticalVelocity;
    const fp = fpCamera.current.update({
      dt: d,
      speed: Math.hypot(p.vx, p.vz),
      verticalVelocity: adv.verticalVelocity,
      grounded: adv.grounded,
      lateralVelocity: p.vx * Math.cos(p.yaw) - p.vz * Math.sin(p.yaw),
      crouched: crouch,
      state: fpCameraState(adv.state, crouch, depth),
      yaw: p.yaw,
      localStrafe: target.localStrafe,
      forwardSpeed: p.vx * Math.sin(p.yaw) - p.vz * Math.cos(p.yaw),
      impactVelocity: adv.events.impactSpeed > 0 ? adv.events.impactSpeed : lastAirVy.current,
      focusing: interacting,
      motionStrength: locomotionState.cameraMotionStrength,
    });
    applyFirstPersonCamera(camera, p.x, p.y + p.eye + p.elevation, p.z, p.yaw, p.pitch, fp, d);
    onPoseRef.current?.(p.x, p.z, p.yaw, p.pitch, p.floor);

    // One authoritative state for the whole game: the advanced controller's
    // reaction states (stumble/land/ledge) and the shared water phase are
    // merged here, never named independently by two systems.
    const landPhase: TraversalWaterPhase = waterPhaseOf(mode);
    publishPlayerFrame({
      config: cfg,
      body: p,
      state: resolveTraversalState({
        grounded: adv.grounded,
        water: landPhase,
        crouched: crouch,
        crawling: adv.state === "crawl",
        sidling: adv.state === "sidle",
        squeezing: adv.state === "squeeze",
        speed: Math.hypot(p.vx, p.vz),
        verticalVelocity: adv.verticalVelocity,
        landing: adv.state === "landing",
        jumping: adv.state === "jump",
        ledgeHang: adv.state === "ledge_hang",
        stumbling: adv.state === "stumble",
        interacting,
        wantsRun: target.mode === "run",
      }),
      grounded: adv.grounded,
      verticalVelocity: adv.verticalVelocity,
      waterPhase: landPhase,
      waterDepth: depth,
      waterSurfaceY: cfg.water?.surfaceY ?? 0,
      submerged: landPhase === "wading" && p.y + p.eye <= (cfg.water?.surfaceY ?? -Infinity),
      support: landPhase === "wading" ? "water" : "ground",
    });
  });

  // Development-only traversal visualisation (F7, off by default). Compiles out
  // of production builds and does no work until enabled.
  return (
    <>
      {process.env.NODE_ENV !== "production" && (
        <TraversalDebugOverlay
          probe={probe.current}
          getPose={() => ({ x: body.current.x, z: body.current.z, feetY: body.current.y, yaw: body.current.yaw })}
        />
      )}
    </>
  );
}
