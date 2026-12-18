"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import { usePhysicalPresentation } from "../shared/PhysicalPresentation";
import { PhysicalTraversal } from "../shared/PhysicalTraversal";

import {
  BiomechanicalLocomotionSolver,
  DampedEyeHeight,
  UNIFIED_LOCOMOTION,
  advanceLocomotionVelocity,
  locomotionState,
  resolveLocomotionTarget,
} from "../shared/UnifiedLocomotion";

const _vallVel2 = new THREE.Vector2();
import { updateCameraWithKeystone } from "../shared/ArchitecturalKeystoneProjection";
import { FirstPersonCameraModel } from "@/lib/firstPersonCamera/FirstPersonCameraModel";
import { applyFirstPersonCamera } from "../shared/FirstPersonCameraRig";
import FlashlightRig from "../shared/FlashlightRig";
import {
  SECRET_INTERACTABLES,
  VALLENCOURT_LAMP_POSITION,
  VALLENCOURT_LOCOMOTION,
  VALLENCOURT_SPAWN,
  resolveVallencourtCollision,
  vallencourtFloorHeight,
  type VallencourtSecretId,
} from "./vallencourtLayout";
import { VALLENCOURT_ANCHORS, type VallencourtInvestigationAnchor } from "./VallencourtPropsAndAnchors";
import { inputManager } from "@/lib/input/InputManager";
import { resolvePosture } from "../shared/AdvancedLocomotion";
import { createPlayerFrame } from "@/lib/framework/traversal/PlayerSimulation";
import { resolveTraversalState } from "@/lib/framework/traversal/TraversalStateModel";
import { getTraversalManager } from "@/lib/framework/TraversalManager";
import { sidleRadiusFor } from "@/lib/physics/playerBodyProfile";

/** One reusable frame for the authoritative player record. */
const _playerFrame = createPlayerFrame();

export interface VallencourtInteractionHint {
  kind: "return" | "secret" | "anchor" | "locked";
  text: string;
}

export interface VallencourtCameraProps {
  inputBlocked?: boolean;
  openSecrets: ReadonlySet<VallencourtSecretId>;
  onToggleSecret: (id: VallencourtSecretId) => void;
  onSelectAnchor: (anchor: VallencourtInvestigationAnchor) => void;
  onReturnToArchive?: () => void;
  onLookModeChange?: (mode: "locked" | "fallback" | "idle") => void;
  onInteractionHint?: (hint: VallencourtInteractionHint | null) => void;
  onPose?: (pose: { x: number; y: number; z: number; feetY: number; yaw: number }) => void;
  playerPoseRef: React.MutableRefObject<{ x: number; y: number; z: number; feetY: number; yaw: number }>;
}

export default function VallencourtCamera({
  inputBlocked = false,
  openSecrets,
  onToggleSecret,
  onSelectAnchor,
  onReturnToArchive,
  onLookModeChange,
  onInteractionHint,
  onPose,
  playerPoseRef,
}: VallencourtCameraProps) {
  const { camera, gl, scene } = useThree();
  usePhysicalPresentation();
  const physical = useRef(new PhysicalTraversal());
  const crawlToggledRef = useRef(false);
  const keys = useRef<Record<string, boolean>>({});
  const solver = useRef(new BiomechanicalLocomotionSolver());
  const fpCamera = useRef(new FirstPersonCameraModel());
  const eyeSpring = useRef(new DampedEyeHeight(UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING));
  const isSidlingRef = useRef(false);

  const initX = VALLENCOURT_SPAWN.position[0];
  const initZ = VALLENCOURT_SPAWN.position[2];
  const initFeet = vallencourtFloorHeight(initX, initZ, 0);
  const pos = useRef(new THREE.Vector3(initX, initFeet + UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING, initZ));
  const feetY = useRef(initFeet);
  const yaw = useRef<number>(VALLENCOURT_SPAWN.yaw);
  const pitch = useRef<number>(VALLENCOURT_SPAWN.pitch);
  const velocity = useRef(new THREE.Vector3());

  // Shared authoritative player record placement (Phase 8.1).
  useEffect(() => {
    getTraversalManager().player.enterWorld("case-08", {
      x: initX,
      z: initZ,
      y: initFeet,
      yaw: VALLENCOURT_SPAWN.yaw,
      pitch: VALLENCOURT_SPAWN.pitch,
    });
  }, []);
  const openSecretsRef = useRef(openSecrets);
  openSecretsRef.current = openSecrets;

  const fallbackLookRef = useRef(false);
  const lastMouseRef = useRef<{ x: number; y: number } | null>(null);
  const hintKeyRef = useRef("");
  const lastPoseEmitRef = useRef(0);

  // Diagnostic bridge for automated verification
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
        const FY = floorOverride ?? vallencourtFloorHeight(x, z, y, openSecretsRef.current);
        feetY.current = FY;
        pos.current.set(x, FY + UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING, z);
        yaw.current = yRot;
        pitch.current = pRot;
        velocity.current.set(0, 0, 0);
        eyeSpring.current.reset(UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING);
        isSidlingRef.current = false;
        playerPoseRef.current = { x, y: pos.current.y, z, feetY: FY, yaw: yRot };
      },
      /** Render one frame off the animation loop and return it as a PNG data URL. */
      snapshot: (width = 1280, height = 720) => {
        gl.setRenderTarget(null);
        camera.updateMatrixWorld(true);
        gl.render(scene, camera);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d")?.drawImage(gl.domElement, 0, 0, width, height);
        return canvas.toDataURL("image/png");
      },
      stats: () => ({
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
      }),
    };
    const w = window as unknown as { vallencourtCamera?: typeof api };
    w.vallencourtCamera = api;
    return () => {
      delete w.vallencourtCamera;
    };
  }, [camera, gl, scene, playerPoseRef]);

  useEffect(() => {
    const pickNearest = () => {
      const px = pos.current.x;
      const py = pos.current.y;
      const pz = pos.current.z;

      // 1. Gatehouse Victorian Return Lamp
      const dLamp = Math.hypot(px - VALLENCOURT_LAMP_POSITION[0], pz - VALLENCOURT_LAMP_POSITION[2]);
      if (dLamp < 3.6 && Math.abs(feetY.current) < 2.0) {
        return { kind: "return" as const, text: "[E] Return to Archive via Gatehouse Lantern" };
      }

      // 2. Nearest Investigation Anchor (prioritize close direct physical reading!)
      let bestAnchor: VallencourtInvestigationAnchor | null = null;
      let bestAnchorDist = 2.65;
      for (const a of VALLENCOURT_ANCHORS) {
        const d = Math.hypot(px - a.position[0], py - a.position[1], pz - a.position[2]);
        if (d < bestAnchorDist) {
          bestAnchorDist = d;
          bestAnchor = a;
        }
      }
      if (bestAnchor) {
        return { kind: "anchor" as const, anchor: bestAnchor, text: `[E] Inspect · ${bestAnchor.label}` };
      }

      // 3. Nearest Interactive Secret Panel / Hatch / Bolt
      for (const s of SECRET_INTERACTABLES) {
        const d = Math.hypot(px - s.position[0], py - s.position[1], pz - s.position[2]);
        if (d < 2.75) {
          if (openSecretsRef.current.has(s.id)) {
            return { kind: "secret" as const, secret: s, text: `[E] Close · ${s.label}` };
          }
          if (s.requireEastSideToUnlock && px < s.position[0]) {
            return {
              kind: "locked" as const,
              secret: s,
              text: s.lockedFromOtherSideText ?? "Barred from the far side.",
            };
          }
          return { kind: "secret" as const, secret: s, text: s.closedHint };
        }
      }
      return null;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (inputBlocked || inputManager.getContext() !== "EXPLORATION") return;
      keys.current[e.code] = true;
      if (!e.repeat && inputManager.settings.bindings.crawl.includes(e.code)) {
        crawlToggledRef.current = !crawlToggledRef.current;
      }

      if (
        !e.repeat &&
        inputManager.canDispatchGameplayInteraction() &&
        inputManager.settings.bindings.interact.includes(e.code)
      ) {
        const hit = pickNearest();
        if (!hit) return;
        if (hit.kind === "return") onReturnToArchive?.();
        else if (hit.kind === "anchor") onSelectAnchor(hit.anchor);
        else if (hit.kind === "secret") onToggleSecret(hit.secret.id);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
    };

    const applyLook = (dx: number, dy: number) => {
      const sens = inputManager.settings.mouseSensitivity;
      const pitchSign = inputManager.settings.invertY ? 1 : -1;
      yaw.current -= dx * sens;
      pitch.current = Math.max(
        UNIFIED_LOCOMOTION.MIN_PITCH_RAD,
        Math.min(UNIFIED_LOCOMOTION.MAX_PITCH_RAD, pitch.current + pitchSign * dy * sens),
      );
    };

    const onMouseMove = (e: MouseEvent) => {
      if (inputBlocked) return;
      if (document.pointerLockElement === gl.domElement) {
        applyLook(e.movementX, e.movementY);
        return;
      }
      if (fallbackLookRef.current) {
        if (lastMouseRef.current) {
          applyLook(e.clientX - lastMouseRef.current.x, e.clientY - lastMouseRef.current.y);
        }
        lastMouseRef.current = { x: e.clientX, y: e.clientY };
      }
    };

    const onPointerLockError = () => {
      fallbackLookRef.current = true;
      onLookModeChange?.("fallback");
    };

    const resetLocomotion = () => {
      keys.current = {};
      velocity.current.set(0, 0, 0);
      solver.current.reset(yaw.current);
    };
    const onPointerLockChange = () => {
      if (document.pointerLockElement === gl.domElement) {
        fallbackLookRef.current = false;
        onLookModeChange?.("locked");
      } else {
        resetLocomotion();
        if (!fallbackLookRef.current) onLookModeChange?.("idle");
      }
    };
    const onVisibilityChange = () => {
      if (document.hidden) resetLocomotion();
    };
    const onWindowBlur = () => resetLocomotion();

    const onClick = (e: MouseEvent) => {
      if (inputBlocked) return;
      lastMouseRef.current = { x: e.clientX, y: e.clientY };
      if (document.pointerLockElement !== gl.domElement) {
        // Pointer-lock acquisition only; interacts are dispatched from the E key.
        inputManager.requestGameplayPointerLock(gl.domElement);
      }
    };

    inputManager.attachCanvas(gl.domElement);
    inputManager.syncContextFromPointerLock();

    const interval = window.setInterval(() => {
      const hit = pickNearest();
      const key = hit ? `${hit.kind}:${hit.text}` : "";
      if (key !== hintKeyRef.current) {
        hintKeyRef.current = key;
        onInteractionHint?.(hit ? { kind: hit.kind, text: hit.text } : null);
      }
    }, 140);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("mousemove", onMouseMove);
    document.addEventListener("pointerlockerror", onPointerLockError);
    document.addEventListener("pointerlockchange", onPointerLockChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onWindowBlur);
    gl.domElement.addEventListener("click", onClick);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("blur", onWindowBlur);
      document.removeEventListener("pointerlockerror", onPointerLockError);
      document.removeEventListener("pointerlockchange", onPointerLockChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      gl.domElement.removeEventListener("click", onClick);
      inputManager.attachCanvas(null);
      inputManager.clearAllInput();
    };
  }, [inputBlocked, gl.domElement, onReturnToArchive, onSelectAnchor, onToggleSecret, onLookModeChange, onInteractionHint]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (inputBlocked || !["EXPLORATION", "AWAITING_POINTER_LOCK"].includes(inputManager.getContext())) { velocity.current.set(0,0,0); return; }
    const forward = inputBlocked ? 0 : (keys.current["KeyW"] ? 1 : 0) - (keys.current["KeyS"] ? 1 : 0);
    const strafe = inputBlocked ? 0 : (keys.current["KeyD"] ? 1 : 0) - (keys.current["KeyA"] ? 1 : 0);
    const sprint = !inputBlocked && (!!keys.current["ShiftLeft"] || !!keys.current["ShiftRight"]);
    const crouchRequested = !inputBlocked && (!!keys.current["KeyC"] || !!keys.current["ControlLeft"]);
    // Shared posture resolution (Phase 8.1): crouch keys + crawl toggle
    // through the one standard; no headroom probe here, so requested posture.
    const posture = resolvePosture({ crouched: crouchRequested, crawling: crawlToggledRef.current });
    const isCrawling = posture === "crawl";
    const crouch = posture !== "stand";

    // Shared directional target: yaw-relative, spec speed caps, no sprint backward/lateral
    const vallTarget = resolveLocomotionTarget(
      { forward, strafe, sprint, crouch, crawl: isCrawling },
      yaw.current,
    );
    const vallVel = _vallVel2.set(velocity.current.x, velocity.current.z);
    physical.current.prepareTarget(vallTarget, vallVel);
    advanceLocomotionVelocity(vallVel, vallTarget.targetVelocity, vallTarget.mode, dt, vallVel);
    velocity.current.set(vallVel.x, 0, vallVel.y);

    const prevX = pos.current.x;
    const prevZ = pos.current.z;
    const nextX = prevX + velocity.current.x * dt;
    const nextZ = prevZ + velocity.current.z * dt;

    const sidleRequested = inputManager.settings.bindings.sidle.some(code => keys.current[code]);
    const sidlingNow = sidleRequested || isSidlingRef.current;
    const collisionRadius = sidlingNow
      ? sidleRadiusFor(VALLENCOURT_LOCOMOTION.radius)
      : VALLENCOURT_LOCOMOTION.radius;
    const [colX, colZ] = resolveVallencourtCollision(
      nextX,
      nextZ,
      collisionRadius,
      feetY.current,
      openSecretsRef.current,
    );
    pos.current.x = colX;
    pos.current.z = colZ;


    const physicalStep = physical.current.update({
      caseId: "case-08", dt, x: colX, z: colZ, feetY: feetY.current, yaw: yaw.current,
      velocity: vallVel, target: vallTarget,
      traversalRequested: inputManager.settings.bindings.jumpOrAscend.some(code => keys.current[code]),
      sidleRequested,
      crawling: isCrawling,
      probe: {
        sample: (x, z) => ({ height: vallencourtFloorHeight(x, z, feetY.current, openSecretsRef.current), solid: true }),
        blocked: (x, z) => { const [rx, rz] = resolveVallencourtCollision(x, z, collisionRadius, feetY.current, openSecretsRef.current); return Math.hypot(rx-x, rz-z) > 0.02; },
      },
    });
    feetY.current = physicalStep.pose.y;
    velocity.current.set(vallVel.x, 0, vallVel.y);
    pos.current.x = physicalStep.pose.x; pos.current.z = physicalStep.pose.z;
    pos.current.y += feetY.current - physicalStep.previousFeetY;
    const sidlingAfterStep = sidleRequested || physicalStep.state === "sidle" || physicalStep.state === "squeeze";
    isSidlingRef.current = sidlingAfterStep;

    // Shared authoritative player record (Phase 8.1).
    {
      const frame = _playerFrame;
      frame.worldId = "case-08";
      frame.pose.x = physicalStep.pose.x;
      frame.pose.y = physicalStep.pose.y;
      frame.pose.z = physicalStep.pose.z;
      frame.velocity.x = vallVel.x;
      frame.velocity.y = physicalStep.verticalVelocity;
      frame.velocity.z = vallVel.y;
      frame.yaw = yaw.current;
      frame.pitch = pitch.current;
      frame.grounded = physicalStep.grounded;
      frame.crouched = crouch;
      frame.state = resolveTraversalState({
        grounded: physicalStep.grounded,
          water: "dry",
        crouched: crouch,
        crawling: physicalStep.state === "crawl",
        sidling: physicalStep.state === "sidle",
        squeezing: physicalStep.state === "squeeze",
        speed: vallVel.length(),
        verticalVelocity: physicalStep.verticalVelocity,
        landing: physicalStep.state === "landing",
        jumping: physicalStep.state === "jump",
        ledgeHang: physicalStep.state === "ledge_hang",
        stumbling: physicalStep.state === "stumble",
        wantsRun: vallTarget.mode === "run",
      });
      frame.support = "ground";
      frame.water.phase = "dry";
      frame.water.depth = 0;
      frame.water.surfaceY = 0;
      frame.water.submerged = false;
      getTraversalManager().applyFrame(frame);
    }

    const eyeTarget = isCrawling
      ? UNIFIED_LOCOMOTION.EYE_HEIGHT_CRAWLING
      : crouch
        ? UNIFIED_LOCOMOTION.EYE_HEIGHT_CROUCHING
        : sidlingAfterStep
          ? UNIFIED_LOCOMOTION.EYE_HEIGHT_SIDLING
          : UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING;
    pos.current.y = feetY.current + eyeSpring.current.update(eyeTarget, dt);

    const actualDisp = Math.hypot(colX - prevX, colZ - prevZ);
    // Collision is authoritative: strip velocity pushed into a wall so the
    // player slides instead of accumulating a stuck vector.
    if (actualDisp < Math.hypot(velocity.current.x, velocity.current.z) * dt * 0.15) {
      if (actualDisp < 0.00001) {
        velocity.current.set(0, 0, 0);
      } else {
        const dot =
          (velocity.current.x * (colX - prevX) + velocity.current.z * (colZ - prevZ)) /
          (actualDisp * actualDisp);
        velocity.current.set((colX - prevX) * dot, 0, (colZ - prevZ) * dot);
      }
    }
    const hSpeed = Math.hypot(velocity.current.x, velocity.current.z);
    solver.current.update(
      physicalStep.gaitActive ? actualDisp : 0,
      physicalStep.gaitActive ? hSpeed : 0,
      yaw.current,
      pitch.current,
      crouch,
      dt,
      1.0,
      0.0,
      0.0,
      0.0,
      vallTarget.isMovingBackward,
      vallTarget.localStrafe,
      vallTarget.localForward,
      vallTarget.mode === "run",
      locomotionState.cameraMotionStrength,
    );

    // Phase 8: solver above still advances gait/audio state; FP model owns camera.
    const fp = fpCamera.current.update({
      dt,
      speed: physicalStep.gaitActive ? hSpeed : 0,
      verticalVelocity: physicalStep.verticalVelocity,
      grounded: physicalStep.grounded,
      lateralVelocity:
        velocity.current.x * Math.cos(yaw.current) - velocity.current.z * Math.sin(yaw.current),
      crouched: crouch,
      state:
        physicalStep.state === "ledge_hang"
          ? "ledge-hang"
          : physicalStep.state === "landing"
            ? "land"
            : physicalStep.state === "falling"
              ? "fall"
              : physicalStep.state,
      yaw: yaw.current,
      localStrafe: vallTarget.localStrafe,
      forwardSpeed: vallTarget.localForward * hSpeed,
      impactVelocity: physicalStep.events.impactSpeed,
      motionStrength: locomotionState.cameraMotionStrength,
    });
    applyFirstPersonCamera(camera, pos.current.x, pos.current.y, pos.current.z, yaw.current, pitch.current, fp, dt);

    playerPoseRef.current = {
      x: pos.current.x,
      y: pos.current.y,
      z: pos.current.z,
      feetY: feetY.current,
      yaw: yaw.current,
    };

    const now = performance.now();
    if (onPose && now - lastPoseEmitRef.current > 240) {
      lastPoseEmitRef.current = now;
      onPose(playerPoseRef.current);
    }
  });

  return (
    <>
      <PerspectiveCamera makeDefault fov={58} near={0.08} far={900} />
      <FlashlightRig
        enabled={true}
        color="#e8dec6"
        intensity={18.5}
        distance={36}
        angle={0.54}
        penumbra={0.62}
        bounceColor="#c7baa2"
        bounceIntensity={2.6}
        obstacleRootName="vallencourt-gameplay-colliders"
        waterInteraction={false}
      />
    </>
  );
}
