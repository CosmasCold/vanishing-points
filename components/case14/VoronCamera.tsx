"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import { usePhysicalPresentation } from "../shared/PhysicalPresentation";
import { PhysicalTraversal } from "../shared/PhysicalTraversal";

import {
  UNIFIED_LOCOMOTION,
  DampedEyeHeight,
  BiomechanicalLocomotionSolver,
  advanceLocomotionVelocity,
  installLocomotionAbortHandlers,
  locomotionState,
  resolveLocomotionTarget,
} from "../shared/UnifiedLocomotion";

const _voronVel2 = new THREE.Vector2();
const VORON_PLAYER_RADIUS = 0.34;
const VORON_SIDLE_RADIUS = sidleRadiusFor(VORON_PLAYER_RADIUS);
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
import FlashlightRig from "../shared/FlashlightRig";
import {
  VORON_LAMP_POSITION,
  VORON_GATE,
  VORON_SERVICE_GATE,
  VORON_SPAWN,
  voronFloorHeight,
  resolveVoronCollision,
  voronRegionName,
} from "./voronLayout";

export interface VoronCameraProps {
  inputBlocked?: boolean;
  onReturnToArchive?: () => void;
  wicketOpen?: boolean;
  onToggleWicket?: () => void;
  serviceGateOpen?: boolean;
  onToggleServiceGate?: () => void;
  onLookModeChange?: (mode: "idle" | "locked" | "fallback") => void;
  onPose?: (pose: { x: number; y: number; z: number; feetY: number; yaw: number; region: string }) => void;
  spawnPoint?: { position: [number, number, number]; yaw: number; pitch?: number } | null;
}

export default function VoronCamera({
  inputBlocked = false,
  onReturnToArchive,
  wicketOpen = false,
  onToggleWicket,
  serviceGateOpen = true,
  onToggleServiceGate,
  onLookModeChange,
  onPose,
  spawnPoint = {
    position: [VORON_SPAWN.position[0], UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING, VORON_SPAWN.position[2]],
    yaw: VORON_SPAWN.yaw,
    pitch: VORON_SPAWN.pitch,
  },
}: VoronCameraProps) {
  const lastPosePublish = useRef(0);
  const { camera, gl, scene } = useThree();
  usePhysicalPresentation();
  const physical = useRef(new PhysicalTraversal());
  const crawlToggledRef = useRef(false);
  const keys = useRef<Record<string, boolean>>({});
  const solver = useRef(new BiomechanicalLocomotionSolver());
  const fpCamera = useRef(new FirstPersonCameraModel());
  const eyeSpring = useRef(new DampedEyeHeight(UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING));
  const isSidlingRef = useRef(false);

  const initPos = spawnPoint?.position ?? [0, UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING, 238];
  const pos = useRef(new THREE.Vector3(initPos[0], initPos[1], initPos[2]));
  const feetY = useRef(voronFloorHeight(initPos[0], initPos[2], 0.5));
  const yaw = useRef(spawnPoint?.yaw ?? 0);
  const pitch = useRef(spawnPoint?.pitch ?? 0.02);
  const velocity = useRef(new THREE.Vector3());

  // Shared authoritative player record placement (Phase 8.1).
  useEffect(() => {
    getTraversalManager().player.enterWorld("case-14", {
      x: initPos[0],
      z: initPos[2],
      y: feetY.current,
      yaw: yaw.current,
      pitch: pitch.current,
    });
  }, []);

  // Focus / pointer-lock loss must not leave stored movement input running.
  useEffect(() =>
    installLocomotionAbortHandlers({
      clearInput: () => {
        Object.keys(keys.current).forEach((key) => {
          keys.current[key] = false;
        });
      },
      velocity: velocity.current,
      solver: solver.current,
      yaw: () => yaw.current,
    }),
  );

  useEffect(() => {
    const api = {
      pos,
      feetY,
      yaw,
      pitch,
      camera,
      gl,
      scene,
      teleport: (x: number, y: number, z: number, yRot = 0, pRot = 0, floorOverride?: number) => {
        pos.current.set(x, y, z);
        feetY.current = floorOverride ?? voronFloorHeight(x, z, y);
        yaw.current = yRot;
        pitch.current = pRot;
        velocity.current.set(0, 0, 0);
        eyeSpring.current.reset(
          Math.max(
            UNIFIED_LOCOMOTION.EYE_HEIGHT_CRAWLING,
            Math.min(UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING, y - feetY.current),
          ),
        );
        isSidlingRef.current = false;
      },
      photo: (p: [number, number, number], target: [number, number, number], fov = 58) => {
        const cam = new THREE.PerspectiveCamera(fov, 1440 / 900, 0.08, 1600);
        cam.position.set(p[0], p[1], p[2]);
        if (Math.abs(p[0] - target[0]) < 0.01 && Math.abs(p[2] - target[2]) < 0.01) cam.up.set(0, 0, -1);
        cam.lookAt(target[0], target[1], target[2]);
        cam.updateMatrixWorld(true);
        gl.render(scene, cam);
        return gl.domElement.toDataURL("image/png");
      },
      stats: () => ({
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        programs: gl.info.programs ? gl.info.programs.length : -1,
        position: [pos.current.x, pos.current.y, pos.current.z],
        feetY: feetY.current,
        region: voronRegionName(pos.current.x, pos.current.z, feetY.current),
        fov: (camera as THREE.PerspectiveCamera).fov,
      }),
      floorHeight: voronFloorHeight,
      resolveCollision: resolveVoronCollision,
    };
    (window as unknown as Record<string, unknown>).__voronCamera = api;
    return () => {
      delete (window as unknown as Record<string, unknown>).__voronCamera;
    };
  }, [camera, gl, scene]);

  useEffect(() => {
    const dom = gl.domElement;
    let wasLocked = document.pointerLockElement === dom;
    let fallbackLook = false;
    let previousMouse: { x: number; y: number } | null = null;

    const onPointerDown = (e: PointerEvent) => {
      if (inputBlocked || e.button !== 0) return;
      fallbackLook = true;
      previousMouse = { x: e.clientX, y: e.clientY };
      dom.focus({ preventScroll: true });
      onLookModeChange?.("fallback");
      if (document.pointerLockElement !== dom) {
        try {
          inputManager.requestGameplayPointerLock(dom);
        } catch {
          // Browser-controlled tabs may reject pointer lock; canvas mouse look remains active.
        }
      }
    };
    const onLockChange = () => {
      const isLocked = document.pointerLockElement === dom;
      if (wasLocked && !isLocked) fallbackLook = false;
      wasLocked = isLocked;
      previousMouse = null;
      onLookModeChange?.(isLocked ? "locked" : "idle");
    };
    const onPointerLockError = () => {
      if (fallbackLook) onLookModeChange?.("fallback");
    };
    const onWindowPointerDown = (e: PointerEvent) => {
      if (e.target === dom) return;
      fallbackLook = false;
      previousMouse = null;
      if (document.pointerLockElement !== dom) onLookModeChange?.("idle");
    };
    const onMouseMove = (e: MouseEvent) => {
      if (inputBlocked) return;
      let dx = 0;
      let dy = 0;
      if (document.pointerLockElement === dom) {
        dx = e.movementX;
        dy = e.movementY;
      } else if (fallbackLook) {
        if (previousMouse) {
          dx = e.movementX || e.clientX - previousMouse.x;
          dy = e.movementY || e.clientY - previousMouse.y;
        }
        previousMouse = { x: e.clientX, y: e.clientY };
      } else {
        previousMouse = null;
        return;
      }
      const sens = inputManager.settings.mouseSensitivity;
      const pitchSign = inputManager.settings.invertY ? 1 : -1;
      yaw.current -= dx * sens;
      pitch.current += pitchSign * dy * sens;
      pitch.current = Math.max(UNIFIED_LOCOMOTION.MIN_PITCH_RAD, Math.min(UNIFIED_LOCOMOTION.MAX_PITCH_RAD, pitch.current));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (inputManager.getContext() === "EXPLORATION") keys.current[e.code] = true;
      if (!e.repeat && inputManager.getContext() === "EXPLORATION" && inputManager.settings.bindings.crawl.includes(e.code)) {
        crawlToggledRef.current = !crawlToggledRef.current;
      }
      if (e.code === "Escape") {
        fallbackLook = false;
        onLookModeChange?.("idle");
      }
      if (
        !e.repeat &&
        !inputBlocked &&
        inputManager.settings.bindings.interact.includes(e.code) &&
        inputManager.canDispatchGameplayInteraction()
      ) {
        const serviceDistance = Math.hypot(pos.current.x - (VORON_SERVICE_GATE.x0 + VORON_SERVICE_GATE.x1) / 2,
          pos.current.z - VORON_SERVICE_GATE.z);
        if (serviceDistance < 5.2) {
          onToggleServiceGate?.();
          return;
        }
        const wicketDistance = Math.hypot(pos.current.x - 6.7, pos.current.z - VORON_GATE.z);
        if (wicketDistance < 2.6) {
          onToggleWicket?.();
          return;
        }
      }
      if (
        !e.repeat &&
        !inputBlocked &&
        inputManager.settings.bindings.interact.includes(e.code) &&
        inputManager.canDispatchGameplayInteraction() &&
        onReturnToArchive
      ) {
        const dist = Math.hypot(pos.current.x - VORON_LAMP_POSITION[0], pos.current.z - VORON_LAMP_POSITION[2]);
        if (dist < 6.0) {
          if (document.pointerLockElement === dom) document.exitPointerLock?.();
          onReturnToArchive();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
    };

    dom.tabIndex = 0;
    inputManager.attachCanvas(dom);
    inputManager.syncContextFromPointerLock();
    dom.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointerlockchange", onLockChange);
    document.addEventListener("pointerlockerror", onPointerLockError);
    window.addEventListener("pointerdown", onWindowPointerDown, true);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      dom.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerlockchange", onLockChange);
      document.removeEventListener("pointerlockerror", onPointerLockError);
      window.removeEventListener("pointerdown", onWindowPointerDown, true);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      inputManager.attachCanvas(null);
      inputManager.clearAllInput();
    };
  }, [gl, inputBlocked, onReturnToArchive, onToggleWicket, onToggleServiceGate, onLookModeChange]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (inputBlocked || !["EXPLORATION", "AWAITING_POINTER_LOCK"].includes(inputManager.getContext())) { velocity.current.set(0,0,0); return; }
    // A suspended session (menu, survey, dossier) must not keep gliding.
    if (inputBlocked) velocity.current.set(0, 0, 0);
    const isRunning = Boolean(keys.current.ShiftLeft || keys.current.ShiftRight);
    const crouchRequested = Boolean(keys.current.ControlLeft || keys.current.KeyC);
    // Shared posture resolution (Phase 8.1): crouch keys + crawl toggle
    // through the one standard; no headroom probe here, so requested posture.
    const posture = resolvePosture({ crouched: crouchRequested, crawling: crawlToggledRef.current });
    const isCrawling = posture === "crawl";
    const isCrouching = posture !== "stand";

    let mx = 0;
    let mz = 0;
    if (!inputBlocked) {
      if (keys.current.KeyW || keys.current.ArrowUp) mz -= 1;
      if (keys.current.KeyS || keys.current.ArrowDown) mz += 1;
      if (keys.current.KeyA || keys.current.ArrowLeft) mx -= 1;
      if (keys.current.KeyD || keys.current.ArrowRight) mx += 1;
    }

    // Shared directional target: yaw-relative, spec speed caps, no sprint backward/lateral
    const voronTarget = resolveLocomotionTarget(
      { forward: -mz, strafe: mx, sprint: isRunning, crouch: isCrouching, crawl: isCrawling },
      yaw.current,
    );
    const voronVel = _voronVel2.set(velocity.current.x, velocity.current.z);
    physical.current.prepareTarget(voronTarget, voronVel);
    advanceLocomotionVelocity(voronVel, voronTarget.targetVelocity, voronTarget.mode, dt, voronVel);
    velocity.current.set(voronVel.x, 0, voronVel.y);

    const prevX = pos.current.x;
    const prevZ = pos.current.z;
    const sidleRequested = inputManager.settings.bindings.sidle.some(code => keys.current[code]);
    const sidlingNow = sidleRequested || isSidlingRef.current;
    const collisionRadius = sidlingNow ? VORON_SIDLE_RADIUS : VORON_PLAYER_RADIUS;
    pos.current.x += velocity.current.x * dt;
    pos.current.z += velocity.current.z * dt;
    resolveVoronCollision(pos.current, collisionRadius, feetY.current, wicketOpen, serviceGateOpen);

    const physicalStep = physical.current.update({
      caseId: "case-14", dt, x: pos.current.x, z: pos.current.z, feetY: feetY.current, yaw: yaw.current,
      velocity: voronVel, target: voronTarget,
      traversalRequested: inputManager.settings.bindings.jumpOrAscend.some(code => keys.current[code]),
      sidleRequested,
      crawling: isCrawling,
      probe: {
        sample: (x, z) => ({ height: voronFloorHeight(x, z, feetY.current), solid: true }),
        blocked: (x, z) => { const p = new THREE.Vector3(x, 0, z); resolveVoronCollision(p, collisionRadius, feetY.current, wicketOpen, serviceGateOpen); return Math.hypot(p.x-x, p.z-z) > 0.02; },
      },
    });
    feetY.current = physicalStep.pose.y;
    velocity.current.set(voronVel.x, 0, voronVel.y);
    pos.current.x = physicalStep.pose.x; pos.current.z = physicalStep.pose.z;
    pos.current.y += feetY.current - physicalStep.previousFeetY;
    const sidlingAfterStep = sidleRequested || physicalStep.state === "sidle" || physicalStep.state === "squeeze";
    isSidlingRef.current = sidlingAfterStep;

    // Shared authoritative player record (Phase 8.1).
    {
      const frame = _playerFrame;
      frame.worldId = "case-14";
      frame.pose.x = physicalStep.pose.x;
      frame.pose.y = physicalStep.pose.y;
      frame.pose.z = physicalStep.pose.z;
      frame.velocity.x = voronVel.x;
      frame.velocity.y = physicalStep.verticalVelocity;
      frame.velocity.z = voronVel.y;
      frame.yaw = yaw.current;
      frame.pitch = pitch.current;
      frame.grounded = physicalStep.grounded;
      frame.crouched = isCrouching;
      frame.state = resolveTraversalState({
        grounded: physicalStep.grounded,
          water: "dry",
        crouched: isCrouching,
        crawling: physicalStep.state === "crawl",
        sidling: physicalStep.state === "sidle",
        squeezing: physicalStep.state === "squeeze",
        speed: voronVel.length(),
        verticalVelocity: physicalStep.verticalVelocity,
        landing: physicalStep.state === "landing",
        jumping: physicalStep.state === "jump",
        ledgeHang: physicalStep.state === "ledge_hang",
        stumbling: physicalStep.state === "stumble",
        wantsRun: voronTarget.mode === "run",
      });
      frame.support = "ground";
      frame.water.phase = "dry";
      frame.water.depth = 0;
      frame.water.surfaceY = 0;
      frame.water.submerged = false;
      getTraversalManager().applyFrame(frame);
    }

    const eye = isCrawling
      ? UNIFIED_LOCOMOTION.EYE_HEIGHT_CRAWLING
      : isCrouching
        ? UNIFIED_LOCOMOTION.EYE_HEIGHT_CROUCHING
        : sidlingAfterStep
          ? UNIFIED_LOCOMOTION.EYE_HEIGHT_SIDLING
          : UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING;
    pos.current.y = feetY.current + eyeSpring.current.update(eye, dt);

    const horizontalSpeed = Math.hypot(velocity.current.x, velocity.current.z);
    // Collision-resolved travel drives gait, bob and footsteps
    const displacement = Math.hypot(pos.current.x - prevX, pos.current.z - prevZ);
    const voronIntended = horizontalSpeed * dt;
    if (voronIntended > 0.00001 && displacement < voronIntended * 0.15) {
      if (displacement < 0.00001) {
        velocity.current.set(0, 0, 0);
      } else {
        const dot =
          (velocity.current.x * (pos.current.x - prevX) +
            velocity.current.z * (pos.current.z - prevZ)) /
          (displacement * displacement);
        velocity.current.set(
          (pos.current.x - prevX) * dot,
          0,
          (pos.current.z - prevZ) * dot,
        );
      }
    }
    solver.current.update(
      physicalStep.gaitActive ? displacement : 0,
      physicalStep.gaitActive ? horizontalSpeed : 0,
      yaw.current,
      pitch.current,
      isCrouching,
      dt,
      1.0,
      0.0,
      0.0,
      0.0,
      voronTarget.isMovingBackward,
      voronTarget.localStrafe,
      voronTarget.localForward,
      voronTarget.mode === "run",
      locomotionState.cameraMotionStrength,
    );

    // Phase 8: solver above still advances gait/audio state; FP model owns camera.
    const fp = fpCamera.current.update({
      dt,
      speed: physicalStep.gaitActive ? horizontalSpeed : 0,
      verticalVelocity: physicalStep.verticalVelocity,
      grounded: physicalStep.grounded,
      lateralVelocity:
        velocity.current.x * Math.cos(yaw.current) - velocity.current.z * Math.sin(yaw.current),
      crouched: isCrouching,
      state:
        physicalStep.state === "ledge_hang"
          ? "ledge-hang"
          : physicalStep.state === "landing"
            ? "land"
            : physicalStep.state === "falling"
              ? "fall"
              : physicalStep.state,
      yaw: yaw.current,
      localStrafe: voronTarget.localStrafe,
      forwardSpeed: voronTarget.localForward * horizontalSpeed,
      impactVelocity: physicalStep.events.impactSpeed,
      motionStrength: locomotionState.cameraMotionStrength,
    });
    applyFirstPersonCamera(camera, pos.current.x, pos.current.y, pos.current.z, yaw.current, pitch.current, fp, dt);

    // Survey state is UI data; reconciling the shell on every render frame is wasteful.
    if (onPose && performance.now() - lastPosePublish.current >= 100) {
      lastPosePublish.current = performance.now();
      onPose({
        x: pos.current.x,
        y: pos.current.y,
        z: pos.current.z,
        feetY: feetY.current,
        yaw: yaw.current,
        region: voronRegionName(pos.current.x, pos.current.z, feetY.current),
      });
    }


  });

  return (
    <>
      <PerspectiveCamera makeDefault fov={58} near={0.08} far={1600} position={initPos} />
      <FlashlightRig waterInteraction={false} />
    </>
  );
}
