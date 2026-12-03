"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { usePhysicalPresentation } from "./PhysicalPresentation";
import {
  BiomechanicalLocomotionSolver,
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
import { updateCameraWithKeystone } from "./ArchitecturalKeystoneProjection";
import {
  createTerrainSurfaceSampler,
  terrainPositionBlocked,
  type TerrainClimbConfig,
  type TerrainWalkerConfig,
} from "./terrainCollision";
import { ladderDecision } from "@/lib/physics/traversalStandard";
import { traversalSurfaces } from "@/lib/physics/surfaceClassification";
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
    vx: 0,
    vz: 0,
    eye: config.standingEyeHeight ?? U.EYE_HEIGHT_STANDING,
    elevation: 0,
    floor: config.height(config.spawn.x, config.spawn.z),
    /** Feet elevation. Follows the ground while grounded and gravity while falling. */
    y: config.height(config.spawn.x, config.spawn.z),
  });
  const solver = useRef(new BiomechanicalLocomotionSolver(config.spawn.yaw));
  const advanced = useRef(new AdvancedLocomotionController());
  // Shared physical surface sampler for this environment (collider metadata,
  // authored regions and mesh-level lookup). Pooled: no per-frame allocation.
  const surfaceSampler = useMemo(() => createTerrainSurfaceSampler(config), [config]);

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
      return terrainPositionBlocked(x, z, d.config, 0.34, feetY ?? d.feetY + 0.6);
    },
    surface: (x, z, feetY) => surfaceSampler(x, z, feetY),
  });

  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera;
    if (persp.isPerspectiveCamera && persp.fov !== 55) {
      persp.fov = 55;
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
              height: Math.abs(c.topY - (atTop && !atBase ? exitY : c.baseY)),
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
        -U.MAX_PITCH_RAD,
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
          camera.position.set(x, floorH + 1.7, z);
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
    if (swim.current.active && isSwimmingMode(mode) === false && mode !== "dry") {
      // Left the deep band but still wading: hand control back to the walker.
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
      p.pitch = THREE.MathUtils.damp(p.pitch, p.targetPitch, 24, d);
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
      camera.position.set(p.x, p.y + 1.35, p.z);
      updateCameraWithKeystone(camera as THREE.PerspectiveCamera, p.yaw, p.pitch, 0, undefined, d);
      onPoseRef.current?.(p.x, p.z, p.yaw, p.pitch, p.floor);
      updateCondition(d, { speed: rate });
      return;
    }

    p.yaw = THREE.MathUtils.damp(p.yaw, p.targetYaw, 22, d);
    p.pitch = THREE.MathUtils.damp(p.pitch, p.targetPitch, 24, d);
    const wantCrouch = p.crouched || anyDown("crouch");
    let crouch = wantCrouch;
    if (!wantCrouch && cfg.canStand) {
      crouch = !cfg.canStand(p.x, p.z, p.floor);
    }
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
      { forward: f, strafe: s, sprint: sprintKey, crouch },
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
      const substeps = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vz) * d / 0.2));
      for (let i = 0; i < substeps; i++) {
        const x = p.x + p.vx * d / substeps;
        const z = p.z + p.vz * d / substeps;
        if (!terrainPositionBlocked(x, p.z, cfg, 0.32, p.y)) p.x = x;
        if (!terrainPositionBlocked(p.x, z, cfg, 0.32, p.y)) p.z = z;
      }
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
      const o = solver.current.update(
        0,
        0,
        p.yaw,
        p.pitch,
        crouch,
        d,
        0.18,
        0,
        0,
        swim.current.vertical,
        false,
        s,
        f,
        false,
        locomotionState.cameraMotionStrength,
        0.8,
      );
      camera.position.set(
        p.x + o.worldOffsetX + o.neckWorldX,
        p.y + p.eye + o.worldOffsetY + o.neckWorldY + p.elevation,
        p.z + o.worldOffsetZ + o.neckWorldZ,
      );
      updateCameraWithKeystone(
        camera as THREE.PerspectiveCamera,
        p.yaw + o.swayYaw,
        p.pitch + o.swayPitch,
        o.swayRoll + o.headBankRoll,
        undefined,
        d,
      );
      onPoseRef.current?.(p.x, p.z, p.yaw, p.pitch, p.floor);
      return;
    }

    // ---- Land / air advanced locomotion ------------------------------------
    probeData.current.config = cfg;
    probeData.current.x = p.x;
    probeData.current.z = p.z;
    probeData.current.feetY = p.y;
    probeData.current.floor = p.floor;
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
      sprinting: sprintKey,
      sidleRequested: anyDown("sidle"),
      traversalRequested: anyDown("jumpOrAscend"),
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
    const maxStep = cfg.maxStep ?? Infinity;
    for (let i = 0; i < n; i++) {
      const x = p.x + totalDx / n,
        z = p.z + totalDz / n;
      const xHeight = cfg.height(x, p.z, p.floor),
        xRise = xHeight - p.y;
      // Up-steps are capped; walking off a ledge is always allowed (falling is
      // handled by the advanced controller, not by an invisible barrier).
      if (xRise <= maxStep && !terrainPositionBlocked(x, p.z, cfg, 0.32, xHeight)) {
        p.x = x;
        p.floor = xHeight;
      }
      const zHeight = cfg.height(p.x, z, p.floor),
        zRise = zHeight - p.y;
      if (zRise <= maxStep && !terrainPositionBlocked(p.x, z, cfg, 0.32, zHeight)) {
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
        camera.position.set(c.x, climbState.current.y + 1.35, c.z);
        updateCameraWithKeystone(camera as THREE.PerspectiveCamera, c.faceYaw, p.pitch, 0, undefined, d);
        onPoseRef.current?.(p.x, p.z, p.yaw, p.pitch, p.floor);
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
    const targetEye =
      crouch
        ? (cfg.crouchingEyeHeight ?? U.EYE_HEIGHT_CROUCHING)
        : (cfg.standingEyeHeight ?? U.EYE_HEIGHT_STANDING);
    const eyeDiff = targetEye - p.eye;
    if (Math.abs(eyeDiff) > 0.0001) {
      const standEye = cfg.standingEyeHeight ?? U.EYE_HEIGHT_STANDING;
      const crouchEye = cfg.crouchingEyeHeight ?? U.EYE_HEIGHT_CROUCHING;
      const eyeRange = Math.abs(standEye - crouchEye);
      const duration = eyeDiff < 0 ? 0.32 : 0.38; // stand->crouch 0.32s, crouch->stand 0.38s
      const eyeSpeed = eyeRange / Math.max(0.001, duration);
      const step = eyeSpeed * d;
      p.eye += Math.sign(eyeDiff) * Math.min(Math.abs(eyeDiff), step);
    } else {
      p.eye = targetEye;
    }
    const _localSpeed = gaitActive ? Math.hypot(p.vx, p.vz) : 0;
    const o = solver.current.update(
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
    const lateralX = Math.cos(p.yaw) * adv.offsets.lateral;
    const lateralZ = -Math.sin(p.yaw) * adv.offsets.lateral;
    camera.position.set(
      p.x + o.worldOffsetX + o.neckWorldX + lateralX,
      p.y + p.eye + o.worldOffsetY + o.neckWorldY + p.elevation + adv.offsets.y,
      p.z + o.worldOffsetZ + o.neckWorldZ + lateralZ,
    );
    updateCameraWithKeystone(
      camera as THREE.PerspectiveCamera,
      p.yaw + o.swayYaw + adv.offsets.yaw,
      p.pitch + o.swayPitch + adv.offsets.pitch,
      o.swayRoll + o.headBankRoll + adv.offsets.roll,
      undefined,
      d,
    );
    onPoseRef.current?.(p.x, p.z, p.yaw, p.pitch, p.floor);
  });

  // Development-only traversal visualisation (F7, off by default). Compiles out
  // of production builds and does no work until enabled.
  if (process.env.NODE_ENV !== "production") {
    return (
      <TraversalDebugOverlay
        probe={probe.current}
        getPose={() => ({ x: body.current.x, z: body.current.z, feetY: body.current.y, yaw: body.current.yaw })}
      />
    );
  }
  return null;
}
