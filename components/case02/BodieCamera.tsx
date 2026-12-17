"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { usePhysicalPresentation } from "../shared/PhysicalPresentation";
import { PhysicalTraversal } from "../shared/PhysicalTraversal";

import {
  UNIFIED_LOCOMOTION,
  DampedEyeHeight,
  BiomechanicalLocomotionSolver,
  advanceLocomotionVelocity,
  locomotionState,
  resolveLocomotionTarget,
} from "../shared/UnifiedLocomotion";
import { updateCameraWithKeystone } from "../shared/ArchitecturalKeystoneProjection";
import { FirstPersonCameraModel } from "@/lib/firstPersonCamera/FirstPersonCameraModel";
import { applyFirstPersonCamera } from "../shared/FirstPersonCameraRig";
import { inputManager } from "@/lib/input/InputManager";
import { resolvePosture } from "../shared/AdvancedLocomotion";
import { createPlayerFrame } from "@/lib/framework/traversal/PlayerSimulation";
import { resolveTraversalState } from "@/lib/framework/traversal/TraversalStateModel";
import { getTraversalManager } from "@/lib/framework/TraversalManager";
import { sidleRadiusFor } from "@/lib/physics/playerBodyProfile";

/** One reusable frame for the authoritative player record. */
const _playerFrame = createPlayerFrame();
import {
  getBodieGroundHeight,
  BODIE_BACKGROUND_BUILDING_BOUNDS,
  BODIE_RESIDENCE_POSITION,
  BODIE_ARRIVAL_POSITION,
  BODIE_SCHOOLHOUSE_POSITION,
  type BodieBuildingCollisionFootprint,
} from "./BodieEnvironment";

interface BodieCameraProps {
  onInteractableChange: (id: string | null) => void;
  onInteract: (id: string) => void;
  inputBlocked?: boolean;
  spawnPoint?: {
    position: [number, number, number];
    yaw: number;
    pitch?: number;
  } | null;
  onZoneChange?: (zone: string) => void;
}

const PLAYER_RADIUS = 0.38;
const PLAYER_EYE_HEIGHT = UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING;
const PLAYER_CROUCH_EYE_HEIGHT = UNIFIED_LOCOMOTION.EYE_HEIGHT_CROUCHING;
// Locomotion speeds adhere directly to the unified locomotion standard across scenes.
const WALK_SPEED = UNIFIED_LOCOMOTION.WALK_SPEED;
const RUN_SPEED = UNIFIED_LOCOMOTION.RUN_SPEED;
const CROUCH_SPEED = UNIFIED_LOCOMOTION.CROUCH_SPEED;

// Bodie bounding territory
// Bounds include the expanded map-derived town and eastern industrial buildings,
// with a margin so the player can reach the edges of every mapped structure.
const BOUNDARY_MIN_X = -235.0;
const BOUNDARY_MAX_X = 220.0;
const BOUNDARY_MIN_Z = -245.0;
const BOUNDARY_MAX_Z = 145.0;

// Background shell collision data is authored alongside the buildings so the
// collision footprint remains synchronized with the visible town fabric.


// Match the authored building footprints and rotations. The schoolhouse's local
// front door lies on local -X; its +90 degree world rotation puts that door on +Z.
const SCHOOL_COLLISION: BodieBuildingCollisionFootprint = {
  name: "Schoolhouse",
  centerX: BODIE_SCHOOLHOUSE_POSITION.x,
  centerZ: BODIE_SCHOOLHOUSE_POSITION.z,
  halfWidth: 4.3,
  halfDepth: 6.1,
  yaw: Math.PI / 2,
};
const RESIDENCE_COLLISION: BodieBuildingCollisionFootprint = {
  name: "J.S. Cain Residence",
  centerX: BODIE_RESIDENCE_POSITION.x,
  centerZ: BODIE_RESIDENCE_POSITION.z,
  halfWidth: 4.45,
  halfDepth: 3.85,
  yaw: 0,
};
const RESIDENCE_PORCH_COLLISION: BodieBuildingCollisionFootprint = {
  name: "J.S. Cain Residence Porch",
  centerX: BODIE_RESIDENCE_POSITION.x + 5.49,
  centerZ: BODIE_RESIDENCE_POSITION.z,
  halfWidth: 1.26,
  halfDepth: 3.85,
  yaw: 0,
};

function toFootprintLocal(x: number, z: number, footprint: BodieBuildingCollisionFootprint) {
  const dx = x - footprint.centerX;
  const dz = z - footprint.centerZ;
  const c = Math.cos(footprint.yaw);
  const s = Math.sin(footprint.yaw);
  return { x: c * dx - s * dz, z: s * dx + c * dz };
}

/** Signed distance from a point to an oriented footprint: negative while inside. */
function signedFootprintDistance(x: number, z: number, footprint: BodieBuildingCollisionFootprint) {
  const local = toFootprintLocal(x, z, footprint);
  const qx = Math.abs(local.x) - footprint.halfWidth;
  const qz = Math.abs(local.z) - footprint.halfDepth;
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qz, 0));
  const inside = Math.min(Math.max(qx, qz), 0);
  return outside + inside;
}

/**
 * Blocks entering a collider, but allows tangential motion or backing out if the
 * player was already touching/inside its margin. This prevents old-position or
 * floating-point errors from trapping the player against an invisible wall.
 */
function blocksFootprint(
  x: number,
  z: number,
  previousX: number,
  previousZ: number,
  footprint: BodieBuildingCollisionFootprint,
  radius = PLAYER_RADIUS,
) {
  const nextDistance = signedFootprintDistance(x, z, footprint);
  if (nextDistance >= radius) return false;
  const previousDistance = signedFootprintDistance(previousX, previousZ, footprint);
  if (previousDistance < radius && nextDistance >= previousDistance - 0.015) return false;
  return true;
}

function isInsideFootprintCore(x: number, z: number, footprint: BodieBuildingCollisionFootprint) {
  const local = toFootprintLocal(x, z, footprint);
  return Math.abs(local.x) < footprint.halfWidth - 0.34 && Math.abs(local.z) < footprint.halfDepth - 0.34;
}

function isAtSchoolhouseDoor(x: number, z: number) {
  const local = toFootprintLocal(x, z, SCHOOL_COLLISION);
  return local.x >= -5.2 && local.x <= -3.05 && Math.abs(local.z) <= 0.98;
}

function isAtResidenceDoor(x: number, z: number) {
  const local = toFootprintLocal(x, z, RESIDENCE_COLLISION);
  return local.x >= 3.05 && local.x <= 7.2 && Math.abs(local.z) <= 1.08;
}

function _touchesBackgroundBuilding(x: number, z: number, previousX: number, previousZ: number) {
  // Background bounds are authored as axis-aligned min/max rectangles in the
  // environment file, while the schoolhouse/residence use oriented footprints.
  // Support both shapes explicitly so a mismatched footprint representation
  // cannot produce invalid distances or accidentally trap the player.
  return BODIE_BACKGROUND_BUILDING_BOUNDS.some((rawFootprint) => {
    const footprint = rawFootprint as BodieBuildingCollisionFootprint & {
      minX?: number; maxX?: number; minZ?: number; maxZ?: number;
    };

    if (
      Number.isFinite(footprint.minX) && Number.isFinite(footprint.maxX) &&
      Number.isFinite(footprint.minZ) && Number.isFinite(footprint.maxZ)
    ) {
      const pad = PLAYER_RADIUS;
      const nextInside = x >= footprint.minX! - pad && x <= footprint.maxX! + pad &&
        z >= footprint.minZ! - pad && z <= footprint.maxZ! + pad;
      if (!nextInside) return false;
      const previousInside = previousX >= footprint.minX! - pad && previousX <= footprint.maxX! + pad &&
        previousZ >= footprint.minZ! - pad && previousZ <= footprint.maxZ! + pad;
      // Let the player escape an overlap inherited from spawn or an earlier layout.
      if (previousInside) {
        const previousDx = Math.max(footprint.minX! - previousX, 0, previousX - footprint.maxX!);
        const previousDz = Math.max(footprint.minZ! - previousZ, 0, previousZ - footprint.maxZ!);
        const nextDx = Math.max(footprint.minX! - x, 0, x - footprint.maxX!);
        const nextDz = Math.max(footprint.minZ! - z, 0, z - footprint.maxZ!);
        return Math.hypot(nextDx, nextDz) <= Math.hypot(previousDx, previousDz) + 0.015;
      }
      return true;
    }

    // Oriented footprint fallback for environments that export center/half-size data.
    if (
      Number.isFinite(footprint.centerX) && Number.isFinite(footprint.centerZ) &&
      Number.isFinite(footprint.halfWidth) && Number.isFinite(footprint.halfDepth) &&
      Number.isFinite(footprint.yaw)
    ) {
      return blocksFootprint(x, z, previousX, previousZ, footprint);
    }

    // Unknown collision data should not freeze locomotion. The visual building
    // remains present; only its unsupported collision record is ignored.
    return false;
  });
}

function canOccupyPosition(x: number, z: number, previousX: number, previousZ: number, radius = PLAYER_RADIUS) {
  if (x < BOUNDARY_MIN_X || x > BOUNDARY_MAX_X || z < BOUNDARY_MIN_Z || z > BOUNDARY_MAX_Z) return false;

  const wasInsideSchool = isInsideFootprintCore(previousX, previousZ, SCHOOL_COLLISION);
  if (blocksFootprint(x, z, previousX, previousZ, SCHOOL_COLLISION, radius) && !wasInsideSchool && !isAtSchoolhouseDoor(x, z)) return false;

  const wasInsideResidence = isInsideFootprintCore(previousX, previousZ, RESIDENCE_COLLISION);
  const atResidenceDoor = isAtResidenceDoor(x, z);
  if (blocksFootprint(x, z, previousX, previousZ, RESIDENCE_COLLISION, radius) && !wasInsideResidence && !atResidenceDoor) return false;
  if (blocksFootprint(x, z, previousX, previousZ, RESIDENCE_PORCH_COLLISION, radius) && !wasInsideResidence && !atResidenceDoor) return false;

  // Background building bounds are currently broad axis-aligned approximations of rotated
  // buildings. Do not let those approximate boxes block the player while the town is laid out;
  // keep precise collision for the Schoolhouse and Residence above.
  return true;
}

export default function BodieCamera({
  onInteractableChange,
  onInteract,
  inputBlocked = false,
  spawnPoint,
  onZoneChange,
}: BodieCameraProps) {
  const { camera, gl, scene } = useThree();
  usePhysicalPresentation();
  const physical = useRef(new PhysicalTraversal());
  const keysRef = useRef<Record<string, boolean>>({});
  // The player arrives south of town (positive Z) and should face north (-Z).
  const yawRef = useRef(spawnPoint ? spawnPoint.yaw : 0);
  const pitchRef = useRef(spawnPoint?.pitch ?? 0.0);
  const targetYawRef = useRef(yawRef.current);
  const targetPitchRef = useRef(pitchRef.current);
  const velocityRef = useRef(new THREE.Vector2(0, 0));
  const basePositionRef = useRef(
    new THREE.Vector3(
      spawnPoint?.position[0] ?? BODIE_ARRIVAL_POSITION.x,
      spawnPoint?.position[1] ?? PLAYER_EYE_HEIGHT,
      spawnPoint?.position[2] ?? (BODIE_ARRIVAL_POSITION.z - 2.5)
    )
  );
  const currentEyeHeightRef = useRef<number>(PLAYER_EYE_HEIGHT);
  const eyeSpringRef = useRef(new DampedEyeHeight(PLAYER_EYE_HEIGHT));
  const isSidlingRef = useRef(false);
  const isCrouchedRef = useRef(false);
  const crouchRequestedRef = useRef(false);
  const isCrawlingRef = useRef(false);
  const crawlToggledRef = useRef(false);
  const biomechanicalSolverRef = useRef(new BiomechanicalLocomotionSolver(yawRef.current));
  const fpCameraRef = useRef(new FirstPersonCameraModel());
  const currentInteractableRef = useRef<string | null>(null);
  const raycasterRef = useRef(new THREE.Raycaster());

  // Shared authoritative player record placement (Phase 8.1).
  useEffect(() => {
    getTraversalManager().player.enterWorld("case-02", {
      x: basePositionRef.current.x,
      z: basePositionRef.current.z,
      y: basePositionRef.current.y - PLAYER_EYE_HEIGHT,
      yaw: yawRef.current,
      pitch: pitchRef.current,
    });
  }, []);

  // Ensure strict 55° vertical FOV on mount
  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera;
    if (persp.isPerspectiveCamera && persp.fov !== 55) {
      persp.fov = 55;
      persp.updateProjectionMatrix();
    }
  }, [camera]);

  // Expose camera controls and live diagnostics to window
  useEffect(() => {
    (window as unknown as { __bodieCameraControls?: unknown }).__bodieCameraControls = {
      getPosition: () => ({
        x: basePositionRef.current.x,
        y: basePositionRef.current.y,
        z: basePositionRef.current.z,
      }),
      getCameraPosition: () => ({
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
      }),
      getYaw: () => yawRef.current,
      getPitch: () => pitchRef.current,
      getVelocity: () => ({
        x: velocityRef.current.x,
        y: velocityRef.current.y,
        speed: velocityRef.current.length(),
      }),
      getKeys: () => ({ ...keysRef.current }),
      isCrouched: () => isCrouchedRef.current,
      teleport: (x: number, y: number, z: number, yaw = 0, pitch = 0) => {
        basePositionRef.current.set(x, y, z);
        yawRef.current = yaw;
        pitchRef.current = pitch;
        velocityRef.current.set(0, 0);
        eyeSpringRef.current.reset(PLAYER_EYE_HEIGHT);
        currentEyeHeightRef.current = PLAYER_EYE_HEIGHT;
        isSidlingRef.current = false;
        biomechanicalSolverRef.current.reset(yaw);
      },
    };
    return () => {
      delete (window as unknown as { __bodieCameraControls?: unknown }).__bodieCameraControls;
    };
  }, [camera]);

  // Input Listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (inputBlocked || inputManager.getContext() !== "EXPLORATION") return;
      keysRef.current[e.code] = true;

      if (inputManager.settings.bindings.crouch.includes(e.code) && !e.repeat) {
        crouchRequestedRef.current = !crouchRequestedRef.current;
      }
      if (inputManager.settings.bindings.crawl.includes(e.code) && !e.repeat) {
        crawlToggledRef.current = !crawlToggledRef.current;
      }
      if (
        !e.repeat &&
        inputManager.settings.bindings.interact.includes(e.code) &&
        inputManager.canDispatchGameplayInteraction() &&
        currentInteractableRef.current
      ) {
        onInteract(currentInteractableRef.current);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (inputBlocked || document.pointerLockElement !== gl.domElement) return;

      const sens = inputManager.settings.mouseSensitivity;
      const pitchSign = inputManager.settings.invertY ? 1 : -1;
      targetYawRef.current -= e.movementX * sens;
      targetPitchRef.current += pitchSign * e.movementY * sens;

      targetPitchRef.current = Math.max(
        UNIFIED_LOCOMOTION.MIN_PITCH_RAD,
        Math.min(UNIFIED_LOCOMOTION.MAX_PITCH_RAD, targetPitchRef.current)
      );
    };

    const resetLocomotion = () => {
      keysRef.current = {};
      velocityRef.current.set(0, 0);
      biomechanicalSolverRef.current.reset(yawRef.current);
    };

    const handlePointerLockChange = () => {
      if (document.pointerLockElement !== gl.domElement) {
        resetLocomotion();
      }
    };
    const handleVisibilityChange = () => {
      if (document.hidden) resetLocomotion();
    };

    inputManager.attachCanvas(gl.domElement);
    inputManager.syncContextFromPointerLock();
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("blur", resetLocomotion);
    document.addEventListener("pointerlockchange", handlePointerLockChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      inputManager.attachCanvas(null);
      inputManager.clearAllInput();
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("blur", resetLocomotion);
      document.removeEventListener("pointerlockchange", handlePointerLockChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [inputBlocked, gl, onInteract]);

  const lastFrameTimeRef = useRef<number>(0);
  useEffect(() => {
    lastFrameTimeRef.current = performance.now();
  }, []);

  useFrame((_state, _delta) => {
    // Decouple locomotion integration from mutable shared clock delta to guarantee
    // true, steady frame delta regardless of other components calling clock methods.
    const now = performance.now();
    const rawDt = (now - lastFrameTimeRef.current) / 1000;
    lastFrameTimeRef.current = now;
    // Clamp dt to human-scale frame intervals [1ms, 50ms] to avoid spiral of death or hitch distortion
    const dt = THREE.MathUtils.clamp(rawDt, 0.001, 0.05);

    if (inputBlocked || !["EXPLORATION", "AWAITING_POINTER_LOCK"].includes(inputManager.getContext())) { velocityRef.current.set(0,0); return; }
    // Compute desired movement vector
    const moveX =
      (keysRef.current["KeyD"] || keysRef.current["ArrowRight"] ? 1 : 0) -
      (keysRef.current["KeyA"] || keysRef.current["ArrowLeft"] ? 1 : 0);
    const moveZ =
      (keysRef.current["KeyS"] || keysRef.current["ArrowDown"] ? 1 : 0) -
      (keysRef.current["KeyW"] || keysRef.current["ArrowUp"] ? 1 : 0);

    // Shared posture resolution (Phase 8.1): requested crouch/crawl through
    // the one standard. Bodie's probe has no headroom, so the posture is the
    // requested one; effective state is published below.
    const posture = resolvePosture({
      crouched: crouchRequestedRef.current,
      crawling: crawlToggledRef.current,
    });
    isCrawlingRef.current = posture === "crawl";
    isCrouchedRef.current = posture !== "stand";
    const isRunning = (keysRef.current["ShiftLeft"] || keysRef.current["ShiftRight"]) && !isCrouchedRef.current;
    // Smooth camera inertia for a heavier, cinematic feel
    yawRef.current = THREE.MathUtils.damp(yawRef.current, targetYawRef.current, 22.0, dt);
    pitchRef.current = THREE.MathUtils.damp(pitchRef.current, targetPitchRef.current, 24.0, dt);

    // Shared directional target: yaw-relative, spec speed caps, no sprint backward/lateral.
    // moveZ is +1 for S (backward), so negate to match forward-positive intent.
    const locomotionTarget = resolveLocomotionTarget(
      { forward: -moveZ, strafe: moveX, sprint: isRunning, crouch: isCrouchedRef.current, crawl: isCrawlingRef.current },
      yawRef.current,
    );
    const isMovingBackward = locomotionTarget.isMovingBackward;

    // Physical acceleration / braking / reversal in world space (x=worldX, y=worldZ)
    const worldVelocity = velocityRef.current;
    physical.current.prepareTarget(locomotionTarget, worldVelocity);
    advanceLocomotionVelocity(worldVelocity, locomotionTarget.targetVelocity, locomotionTarget.mode, dt, worldVelocity);

    const worldMove = new THREE.Vector3(worldVelocity.x * dt, 0, worldVelocity.y * dt);

    // Proposed new position in the expanded map-derived playable territory.
    const nextPos = basePositionRef.current.clone().add(worldMove);
    nextPos.x = THREE.MathUtils.clamp(nextPos.x, BOUNDARY_MIN_X, BOUNDARY_MAX_X);
    nextPos.z = THREE.MathUtils.clamp(nextPos.z, BOUNDARY_MIN_Z, BOUNDARY_MAX_Z);

    const oldX = basePositionRef.current.x;
    const oldZ = basePositionRef.current.z;
    const sidleRequested = inputManager.settings.bindings.sidle.some(code => keysRef.current[code]);
    const sidlingNow = sidleRequested || isSidlingRef.current;
    const collisionRadius = sidlingNow ? sidleRadiusFor(PLAYER_RADIUS) : PLAYER_RADIUS;

    const canOccupyFull = canOccupyPosition(nextPos.x, nextPos.z, oldX, oldZ, collisionRadius);

    // First try the full displacement. If it hits a wall, resolve each axis separately
    // so the player slides around visible corners instead of sticking to invisible AABBs.
    if (canOccupyFull) {
      basePositionRef.current.x = nextPos.x;
      basePositionRef.current.z = nextPos.z;
    } else {
      const canMoveX = canOccupyPosition(nextPos.x, oldZ, oldX, oldZ, collisionRadius);
      const resolvedX = canMoveX ? nextPos.x : oldX;
      const canMoveZ = canOccupyPosition(resolvedX, nextPos.z, oldX, oldZ, collisionRadius);
      basePositionRef.current.x = resolvedX;
      basePositionRef.current.z = canMoveZ ? nextPos.z : oldZ;
      // Collision is authoritative: drop velocity into the blocked axis so the
      // player slides along the wall instead of accumulating a stuck vector.
      if (!canMoveX) worldVelocity.x = 0;
      if (!canMoveZ) worldVelocity.y = 0;
    }

    // The visible terrain and locomotion use the same deterministic height field.
    const physicalStep = physical.current.update({
      caseId: "case-02", dt, x: basePositionRef.current.x, z: basePositionRef.current.z,
      feetY: basePositionRef.current.y - currentEyeHeightRef.current, yaw: yawRef.current,
      velocity: worldVelocity, target: locomotionTarget,
      traversalRequested: inputManager.settings.bindings.jumpOrAscend.some(code => keysRef.current[code]),
      sidleRequested,
      crawling: isCrawlingRef.current,
      probe: { sample: (x,z) => ({ height: getBodieGroundHeight(x,z), solid: true }),
        blocked: (x,z) => !canOccupyPosition(x,z,basePositionRef.current.x,basePositionRef.current.z,collisionRadius) },
    });
    const groundY = physicalStep.pose.y;
    basePositionRef.current.x = physicalStep.pose.x; basePositionRef.current.z = physicalStep.pose.z;
    const sidlingAfterStep = sidleRequested || physicalStep.state === "sidle" || physicalStep.state === "squeeze";
    isSidlingRef.current = sidlingAfterStep;

    // Shared authoritative player record (Phase 8.1).
    {
      const frame = _playerFrame;
      frame.worldId = "case-02";
      frame.pose.x = physicalStep.pose.x;
      frame.pose.y = physicalStep.pose.y;
      frame.pose.z = physicalStep.pose.z;
      frame.velocity.x = worldVelocity.x;
      frame.velocity.y = physicalStep.verticalVelocity;
      frame.velocity.z = worldVelocity.y;
      frame.yaw = yawRef.current;
      frame.pitch = pitchRef.current;
      frame.grounded = physicalStep.grounded;
      frame.crouched = isCrouchedRef.current;
      frame.state = resolveTraversalState({
        grounded: physicalStep.grounded,
          water: "dry",
        crouched: isCrouchedRef.current,
        crawling: physicalStep.state === "crawl",
        sidling: physicalStep.state === "sidle",
        squeezing: physicalStep.state === "squeeze",
        speed: worldVelocity.length(),
        verticalVelocity: physicalStep.verticalVelocity,
        landing: physicalStep.state === "landing",
        jumping: physicalStep.state === "jump",
        ledgeHang: physicalStep.state === "ledge_hang",
        stumbling: physicalStep.state === "stumble",
        wantsRun: locomotionTarget.mode === "run",
      });
      frame.support = "ground";
      frame.water.phase = "dry";
      frame.water.depth = 0;
      frame.water.surfaceY = 0;
      frame.water.submerged = false;
      getTraversalManager().applyFrame(frame);
    }

    // Damped stance transition with posture-specific settle time.
    const targetEyeHeight = isCrawlingRef.current
      ? UNIFIED_LOCOMOTION.EYE_HEIGHT_CRAWLING
      : isCrouchedRef.current
        ? PLAYER_CROUCH_EYE_HEIGHT
        : sidlingAfterStep
          ? UNIFIED_LOCOMOTION.EYE_HEIGHT_SIDLING
          : PLAYER_EYE_HEIGHT;
    currentEyeHeightRef.current = eyeSpringRef.current.update(targetEyeHeight, dt);

    basePositionRef.current.y = groundY + currentEyeHeightRef.current;

    // Solve biomechanical head bob & sway using UnifiedLocomotion solver
    const actualDisplacement = Math.hypot(basePositionRef.current.x - oldX, basePositionRef.current.z - oldZ);
    const horizontalSpeed = actualDisplacement / Math.max(dt, 0.001);
    
    const prevGroundY = (window as any).__lastBodieGroundY ?? groundY;
    (window as any).__lastBodieGroundY = groundY;
    const verticalVelocity = (groundY - prevGroundY) / Math.max(dt, 0.001);

    // Add momentum lean based on local sideways velocity (turning corners)
    const strafeMomentumRoll =
      (velocityRef.current.x * Math.cos(yawRef.current) -
        velocityRef.current.y * Math.sin(yawRef.current)) * 0.008;

    biomechanicalSolverRef.current.update(
      physicalStep.gaitActive ? actualDisplacement : 0,
      physicalStep.gaitActive ? horizontalSpeed : 0,
      yawRef.current,
      pitchRef.current,
      isCrouchedRef.current,
      dt,
      1.0,
      0.0,
      strafeMomentumRoll,
      verticalVelocity,
      isMovingBackward,
      locomotionTarget.localStrafe,
      locomotionTarget.localForward,
      locomotionTarget.mode === "run",
      locomotionState.cameraMotionStrength,
    );

    // Phase 8: the solver above still advances gait/audio state; the shared
    // FP model owns the camera (advanced state arrives via its state input).
    const fp = fpCameraRef.current.update({
      dt,
      speed: physicalStep.gaitActive ? horizontalSpeed : 0,
      verticalVelocity: physicalStep.verticalVelocity,
      grounded: physicalStep.grounded,
      lateralVelocity:
        velocityRef.current.x * Math.cos(yawRef.current) -
        velocityRef.current.y * Math.sin(yawRef.current),
      crouched: isCrouchedRef.current,
      state:
        physicalStep.state === "ledge_hang"
          ? "ledge-hang"
          : physicalStep.state === "landing"
            ? "land"
            : physicalStep.state === "falling"
              ? "fall"
              : physicalStep.state,
      yaw: yawRef.current,
      localStrafe: locomotionTarget.localStrafe,
      forwardSpeed: locomotionTarget.localForward * horizontalSpeed,
      impactVelocity: physicalStep.events.impactSpeed,
      motionStrength: locomotionState.cameraMotionStrength,
    });
    applyFirstPersonCamera(
      camera,
      basePositionRef.current.x,
      basePositionRef.current.y,
      basePositionRef.current.z,
      yawRef.current,
      pitchRef.current,
      fp,
      dt,
    );

    // Zone detection for performance HUD and audio atmosphere
    if (onZoneChange) {
      if (
        Math.abs(basePositionRef.current.x - BODIE_SCHOOLHOUSE_POSITION.x) < 4.9 &&
        Math.abs(basePositionRef.current.z - BODIE_SCHOOLHOUSE_POSITION.z) < 3.2
      ) {
        onZoneChange("Bodie Schoolhouse (Interior)");
      } else if (
        Math.abs(basePositionRef.current.x - BODIE_RESIDENCE_POSITION.x) < 3.6 &&
        Math.abs(basePositionRef.current.z - BODIE_RESIDENCE_POSITION.z) < 3.0
      ) {
        onZoneChange("J.S. Cain Residence (Evidence Interior)");
      } else if (basePositionRef.current.z > 20.0) {
        onZoneChange("Arrival Trail / South Road");
      } else {
        onZoneChange("Main Street / Eastern Slope");
      }
    }

    // Raycast forward for interactables
    raycasterRef.current.setFromCamera(new THREE.Vector2(0, 0), camera);
    const intersects = raycasterRef.current.intersectObjects(scene.children, true);
    let foundInteractable: string | null = null;

    for (const hit of intersects) {
      if (hit.distance > 3.0) break;
      let obj: THREE.Object3D | null = hit.object;
      while (obj) {
        if (obj.userData?.interactableId) {
          foundInteractable = obj.userData.interactableId;
          break;
        }
        obj = obj.parent;
      }
      if (foundInteractable) break;
    }

    if (foundInteractable !== currentInteractableRef.current) {
      currentInteractableRef.current = foundInteractable;
      onInteractableChange(foundInteractable);
    }
  });

  return null;
}



