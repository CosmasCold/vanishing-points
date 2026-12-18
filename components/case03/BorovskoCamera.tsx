"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { usePhysicalPresentation } from "../shared/PhysicalPresentation";
import { useThree, useFrame } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import {
  BiomechanicalLocomotionSolver,
  DampedEyeHeight,
  advanceLocomotionVelocity,
  installLocomotionAbortHandlers,
  locomotionState,
  resolveLocomotionTarget,
  UNIFIED_LOCOMOTION,
} from "@/components/shared/UnifiedLocomotion";
import { resolvePosture } from "../shared/AdvancedLocomotion";
import { updateCameraWithKeystone } from "@/components/shared/ArchitecturalKeystoneProjection";
import { FirstPersonCameraModel } from "@/lib/firstPersonCamera/FirstPersonCameraModel";
import { applyFirstPersonCamera } from "@/components/shared/FirstPersonCameraRig";
import { emitWaterRipple } from "./BorovskoReservoirWater";
import {
  getValleyElevation,
  getLandSignedDistance,
  WATER_LEVEL,
  BRIDGE_Y_OFFSET,
  ROAD_DECK_Y,
  borovskoTreeColliders,
} from "./BorovskoValleyTerrain";
import { getWadingProfile, isMovingTowardShallowerWater, WADING_DEPTHS } from "./BorovskoWading";
import { inputManager } from "@/lib/input/InputManager";
import {
  WATER_LOCOMOTION,
  isSwimmingMode,
  resolveWaterMode,
  sampleWater,
} from "@/components/shared/WaterLocomotion";
import { sampleBorovskoWaterVolume } from "./BorovskoWaterVolume";
import { playerWaterState } from "@/components/shared/PlayerWaterState";
import { drowningPresentation } from "./BorovskoDrowningState";
import { getTraversalManager } from "@/lib/framework/TraversalManager";
import {
  createPlayerFrame,
} from "@/lib/framework/traversal/PlayerSimulation";
import {
  resolveTraversalState,
  type TraversalWaterPhase,
} from "@/lib/framework/traversal/TraversalStateModel";
import { BOROVSKO_SPAWN, BOROVSKO_TRAVERSAL } from "./BorovskoTraversalAdapter";

import { PhysicalTraversal } from "../shared/PhysicalTraversal";
import { getCondition, setBreathForDiagnostics } from "@/lib/expedition/condition";
import { getExpeditionSettings } from "@/lib/expedition/settings";
import { updateWaterCondition, recordTravel } from "@/lib/expedition/manager";
import { sidleRadiusFor } from "@/lib/physics/playerBodyProfile";

/** One reusable frame for the authoritative player record. */
const _playerFrame = createPlayerFrame();

const BRIDGE_START_Z = 50.0;
const BRIDGE_LENGTH = 213.2;
const BRIDGE_END_Z = BRIDGE_START_Z - BRIDGE_LENGTH; // -163.2
const PLAYER_RADIUS = 0.40;
const SIDLE_RADIUS = sidleRadiusFor(PLAYER_RADIUS);
const BRIDGE_DECK_HALF_WIDTH = 10.60;
const BRIDGE_ROAD_Y = ROAD_DECK_Y; // -4.69m (-4.8 + 0.11)
const WORLD_MIN_Z = -280;

function resolveStaticCollision(
  current: THREE.Vector3,
  candidate: THREE.Vector3,
  playerFeetY: number,
  isSupportedByBridge: boolean,
  swimming: boolean,
  playerRadius: number = PLAYER_RADIUS,
) {
  // 1. Bridge Supports: solid cylinder columns when player is beneath bridge deck elevation
  if (playerFeetY < BRIDGE_ROAD_Y) {
    const supportSpacing = (BRIDGE_START_Z - BRIDGE_END_Z - 100) / 7;
    for (let index = 0; index <= 7; index++) {
      const supportZ = BRIDGE_START_Z - index * supportSpacing;
      for (const supportX of [-8.45, -2.95, 2.95, 8.45]) {
        const dx = candidate.x - supportX;
        const dz = candidate.z - supportZ;
        const distance = Math.hypot(dx, dz);
        const minimumDistance = playerRadius + 0.65;
        if (distance < minimumDistance && distance > 0.0001) {
          candidate.x = supportX + (dx / distance) * minimumDistance;
          candidate.z = supportZ + (dz / distance) * minimumDistance;
        }
      }
    }
  }

  // 2. Bridge Railings: only block lateral movement when physically standing on the bridge deck
  if (
    isSupportedByBridge &&
    playerFeetY >= BRIDGE_ROAD_Y - 0.35 &&
    playerFeetY <= BRIDGE_ROAD_Y + 1.30 &&
    candidate.z >= BRIDGE_END_Z &&
    candidate.z <= BRIDGE_START_Z
  ) {
    candidate.x = THREE.MathUtils.clamp(
      candidate.x,
      -BRIDGE_DECK_HALF_WIDTH + playerRadius,
      BRIDGE_DECK_HALF_WIDTH - playerRadius,
    );
  }

  // 3. Tree Colliders
  for (const tree of borovskoTreeColliders) {
    const dx = candidate.x - tree.x;
    const dz = candidate.z - tree.z;
    if (Math.abs(dx) > 3.0 || Math.abs(dz) > 3.0) continue;
    const minimumDistance = playerRadius + tree.radius;
    const distanceSquared = dx * dx + dz * dz;
    if (distanceSquared >= minimumDistance * minimumDistance) continue;
    const distance = Math.sqrt(distanceSquared);
    if (distance > 0.0001) {
      candidate.x = tree.x + (dx / distance) * minimumDistance;
      candidate.z = tree.z + (dz / distance) * minimumDistance;
    } else {
      candidate.x = current.x;
      candidate.z = current.z;
    }
  }

  // 4. Near approach lamp post
  const lampDx = candidate.x + 8;
  const lampDz = candidate.z - 58;
  const lampDistance = Math.hypot(lampDx, lampDz);
  if (lampDistance < 0.72) {
    const safeDistance = 0.72;
    if (lampDistance > 0.0001) {
      candidate.x = -8 + (lampDx / lampDistance) * safeDistance;
      candidate.z = 58 + (lampDz / lampDistance) * safeDistance;
    } else {
      candidate.x = current.x;
      candidate.z = current.z;
    }
  }

  return candidate;
}

export default function BorovskoCamera() {
  usePhysicalPresentation();
  const physical = useRef(new PhysicalTraversal());
  const cameraRef = useRef<THREE.PerspectiveCamera>(null);
  const { gl } = useThree();
  const solver = useRef(new BiomechanicalLocomotionSolver(0));
  const fpCamera = useRef(new FirstPersonCameraModel());

  const keys = useRef<Record<string, boolean>>({});
  const yaw = useRef(Math.PI / 5);
  const pitch = useRef(0);
  const mouseDelta = useRef({ x: 0, y: 0 });

  const basePos = useRef(new THREE.Vector3(-4, UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING + BRIDGE_ROAD_Y, 55));
  const velocity = useRef(new THREE.Vector2());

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
  const waterDepth = useRef(0);
  const distanceSinceWaterRipple = useRef(0);
  const waterRippleCooldown = useRef(0);
  const waterBand = useRef<ReturnType<typeof getWadingProfile>["band"]>("dry");
  const rippleFoot = useRef(0);
  const swimming = useRef(false);
  const drowningTimer = useRef(0);
  const oxygenRef = useRef(45);
  const wasUnderwaterRef = useRef(false);
  const swimVerticalVelocity = useRef(0);
  const swimPhase = useRef(0);
  const bodyEyeHeight = useRef(UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING);
  const eyeSpring = useRef(new DampedEyeHeight(UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING));
  const isSidlingRef = useRef(false);
  const crawlToggledRef = useRef(false);
  const lastLandState = useRef("");
  const submersionDuration = useRef(0);
  const resolvedPosition = useRef(new THREE.Vector3());
  const verticalVelocity = useRef(0);
  const isGrounded = useRef(true);
  const reducedDrowningMotion = useRef(false);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => { reducedDrowningMotion.current = preference.matches; };
    update(); preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "development" && !new URLSearchParams(window.location.search).has("renderDiagnostics")) return;
    const controls = {
      getPosition: () => ({ x: basePos.current.x, y: basePos.current.y, z: basePos.current.z }),
      getYaw: () => yaw.current,
      getPitch: () => pitch.current,
      getWaterState: () => ({oxygen:playerWaterState.oxygen,underwater:playerWaterState.underwater,
        drowning:playerWaterState.drowning,elapsed:playerWaterState.drowningElapsed,runoff:playerWaterState.runoff}),
      setKeys: (next: Record<string, boolean>) => Object.assign(keys.current, next),
      setOxygen: (seconds: number) => {
        setBreathForDiagnostics(seconds);
        oxygenRef.current = THREE.MathUtils.clamp(seconds, 0, playerWaterState.oxygenDuration);
        playerWaterState.oxygen = oxygenRef.current;
        if (oxygenRef.current > 0) {
          drowningTimer.current = 0;
          playerWaterState.drowning = false;
          playerWaterState.drowningElapsed = 0;
        }
      },
      teleport: (x: number, y: number, z: number, nextYaw = 0, nextPitch = 0) => {
        basePos.current.set(x, y, z); yaw.current = nextYaw; pitch.current = nextPitch;
        velocity.current.set(0, 0); mouseDelta.current.x = mouseDelta.current.y = 0;
        eyeSpring.current.reset(UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING);
        bodyEyeHeight.current = UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING;
        isSidlingRef.current = false;
        solver.current.reset(nextYaw);
        physical.current.reset();
      },
    };
    const target = window as typeof window & { __borovskoCameraControls?: typeof controls };
    target.__borovskoCameraControls = controls;
    return () => { if (target.__borovskoCameraControls === controls) delete target.__borovskoCameraControls; };
  }, []);

  useEffect(() => {
    const canvas = gl.domElement;
    inputManager.attachCanvas(canvas);
    inputManager.syncContextFromPointerLock();

    const onKeyDown = (e: KeyboardEvent) => {
      // Interface contexts never move the swimmer or toggle gameplay state.
      if (inputManager.getContext() !== "EXPLORATION") return;
      keys.current[e.code] = true;
      if (inputManager.settings.bindings.crawl.includes(e.code) && !e.repeat) {
        crawlToggledRef.current = !crawlToggledRef.current;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
    };
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0 && document.pointerLockElement !== canvas) {
        inputManager.requestGameplayPointerLock(canvas);
      }
    };
    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement === canvas) {
        mouseDelta.current.x += e.movementX;
        mouseDelta.current.y += e.movementY;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      inputManager.attachCanvas(null);
      inputManager.clearAllInput();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      playerWaterState.swimming = false;
      playerWaterState.underwater = false;
      playerWaterState.underwaterBlend = 0;
      playerWaterState.submersionDepth = 0;
      playerWaterState.submersionDuration = 0;
      playerWaterState.runoff = 0;
      playerWaterState.drowning = false;
      playerWaterState.drowningElapsed = 0;
    };
  }, [gl]);

  // The authoritative player record and this case's traversal descriptor are
  // framework-owned. Entering case-03 places the body at its spawn once; a
  // remount or a visual section transition keeps the record untouched.
  const lastPublishedState = useRef<string>("");
  useEffect(() => {
    const traversal = getTraversalManager();
    traversal.registerEnvironment(BOROVSKO_TRAVERSAL);
    getTraversalManager().player.enterWorld("case-03", {
      x: BOROVSKO_SPAWN.x,
      z: BOROVSKO_SPAWN.z,
      y: getValleyElevation(BOROVSKO_SPAWN.x, BOROVSKO_SPAWN.z),
      yaw: BOROVSKO_SPAWN.yaw,
      pitch: 0,
    });
    traversal.publishDiagnostics();
    return () => {
      traversal.unregisterEnvironment("case-03");
    };
  }, []);

  useFrame((state, delta) => {
    const camera = cameraRef.current;
    if (!camera) return;
    if (inputManager.getContext() !== "EXPLORATION") {
      velocity.current.set(0,0);
      camera.position.copy(basePos.current);
      updateCameraWithKeystone(camera,yaw.current,pitch.current,0,undefined,Math.min(delta,0.05));
      return;
    }

    const dt = Math.min(delta, 0.05);
    const settings = getExpeditionSettings();
    const condition = getCondition();
    oxygenRef.current = condition.breath * settings.breathHoldSeconds;
    drowningTimer.current = Math.max(0, condition.submersionSeconds - settings.breathHoldSeconds);
    playerWaterState.oxygenDuration = settings.breathHoldSeconds;
    const drowning = drowningPresentation(oxygenRef.current, playerWaterState.underwater, drowningTimer.current);

    const currentProfile = getWadingProfile(waterDepth.current);
    const lookSensitivity = inputManager.settings.mouseSensitivity;
    const pitchSign = inputManager.settings.invertY ? 1 : -1;
    yaw.current -= mouseDelta.current.x * lookSensitivity * currentProfile.turnScale * drowning.control;
    pitch.current += pitchSign * mouseDelta.current.y * lookSensitivity * drowning.control;
    pitch.current = THREE.MathUtils.clamp(
      pitch.current,
      UNIFIED_LOCOMOTION.MIN_PITCH_RAD,
      UNIFIED_LOCOMOTION.MAX_PITCH_RAD,
    );
    mouseDelta.current.x = 0;
    mouseDelta.current.y = 0;

    const action = (name: keyof typeof inputManager.settings.bindings) => inputManager.settings.bindings[name].some(code => keys.current[code]);
    const sidleRequested = action("sidle");
    const sidlingNow = sidleRequested || isSidlingRef.current;
    const collisionRadius = sidlingNow ? SIDLE_RADIUS : PLAYER_RADIUS;
    const forward = Number(action("moveForward")) - Number(action("moveBackward"));
    const strafe = Number(action("moveRight")) - Number(action("moveLeft"));
    const crouchRequested = action("crouch") || action("crouchToggle");
    // Shared posture resolution (Phase 8.1). Diving stays bound to the
    // crouch keys themselves; crawl is the separate toggle above.
    const posture = resolvePosture({ crouched: crouchRequested, crawling: crawlToggledRef.current });
    const isCrawling = posture === "crawl";
    const isCrouched = posture !== "stand";
    const wantsDive = crouchRequested;
    const wantsRise = action("jumpOrAscend");

    const currentFeetY = basePos.current.y - bodyEyeHeight.current;
    // Shared human eye heights across standing, crouch, crawl and sidle.
    const targetEyeHeight = isCrawling
      ? UNIFIED_LOCOMOTION.EYE_HEIGHT_CRAWLING
      : isCrouched
        ? UNIFIED_LOCOMOTION.EYE_HEIGHT_CROUCHING
        : sidlingNow
          ? UNIFIED_LOCOMOTION.EYE_HEIGHT_SIDLING
          : UNIFIED_LOCOMOTION.EYE_HEIGHT_STANDING;
    bodyEyeHeight.current = eyeSpring.current.update(targetEyeHeight, dt);
    const eyeHeight = bodyEyeHeight.current;
    basePos.current.y = currentFeetY + eyeHeight;

    const currentInBridgeSpan =
      basePos.current.z >= BRIDGE_END_Z &&
      basePos.current.z <= BRIDGE_START_Z &&
      Math.abs(basePos.current.x) <= BRIDGE_DECK_HALF_WIDTH;
    const currentOnBridge = currentInBridgeSpan && currentFeetY >= BRIDGE_ROAD_Y - 0.35;

    const currentTerrainY = getValleyElevation(basePos.current.x, basePos.current.z);
    const currentLand = getLandSignedDistance(basePos.current.x, basePos.current.z);
    // The shared water sample owns depth/mode classification; this case still owns
    // its valley bed, surface level, collision and presentation.
    const waterSample = sampleWater(
      currentLand.bank === "water" ? { surfaceY: WATER_LEVEL, bedY: currentTerrainY } : null,
    );
    const currentWaterDepth = waterSample.depth;
    const currentCanSwim = !currentOnBridge && currentLand.bank === "water" && currentWaterDepth > WADING_DEPTHS.maximum;
    const waterMode = resolveWaterMode({
      sample: waterSample,
      feetY: currentFeetY,
      eyeY: basePos.current.y,
      swimming: swimming.current,
      canSwim: currentCanSwim,
    });

    let shouldSwim = isSwimmingMode(waterMode);
    swimming.current = shouldSwim;
    playerWaterState.swimming = shouldSwim;

    const currentSpeedVal = velocity.current.length();
    const dragCoefficient = shouldSwim ? 1.45 + currentSpeedVal * 0.35 : movementProfileAcceleration(currentProfile);

    const movementProfile = shouldSwim
      ? {
          ...currentProfile,
          speedScale: WATER_LOCOMOTION.swimSpeedScale,
          acceleration: WATER_LOCOMOTION.swimAcceleration,
          turnScale: WATER_LOCOMOTION.swimTurnScale,
          rippleStrength: 0.35,
        }
      : currentProfile.band === "blocked"
      ? { ...getWadingProfile(WADING_DEPTHS.maximum), speedScale: 0.22, acceleration: 2.5 }
      : currentProfile;

    // Shared human ground speeds; wading/drowning remain a scalar reduction.
    const caseSpeedScale = movementProfile.speedScale * drowning.control;
    const landTarget = shouldSwim
      ? null
      : resolveLocomotionTarget(
          { forward: forward / (Math.hypot(forward, strafe) || 1), strafe: strafe / (Math.hypot(forward, strafe) || 1), sprint: false, crouch: isCrouched, crawl: isCrawling },
          0,
        );
    if (landTarget && caseSpeedScale !== 1) {
      landTarget.targetVelocity.multiplyScalar(caseSpeedScale);
    }
    const speed = shouldSwim ? WATER_LOCOMOTION.swimSpeed * caseSpeedScale * condition.speedScale : 0;
    const len = Math.hypot(forward, strafe) || 1;
    if (landTarget) {
      physical.current.prepareTarget(landTarget, velocity.current);
      // Solid ground uses the shared m/s^2 acceleration, braking and reversal
      // model in local space (x = strafe, y = forward; see the yaw-0 call above).
      advanceLocomotionVelocity(
        velocity.current,
        landTarget.targetVelocity,
        landTarget.mode,
        dt,
        velocity.current,
      );
    } else {
      // Swimming/wading keeps this case's water drag and acceleration feel.
      const targetVx = (strafe / len) * speed;
      const targetVy = (forward / len) * speed;
      velocity.current.x = THREE.MathUtils.lerp(
        velocity.current.x,
        targetVx,
        1 - Math.exp(-(movementProfile.acceleration * dragCoefficient) * dt),
      );
      velocity.current.y = THREE.MathUtils.lerp(
        velocity.current.y,
        targetVy,
        1 - Math.exp(-(movementProfile.acceleration * dragCoefficient) * dt),
      );
    }

    const moveX = (-Math.sin(yaw.current) * velocity.current.y + Math.cos(yaw.current) * velocity.current.x) * dt;
    const moveZ = (-Math.cos(yaw.current) * velocity.current.y - Math.sin(yaw.current) * velocity.current.x) * dt;

    let nextX = basePos.current.x + moveX;
    let nextZ = basePos.current.z + moveZ;
    nextZ = THREE.MathUtils.clamp(nextZ, WORLD_MIN_Z, 200);
    nextX = THREE.MathUtils.clamp(nextX, -50, 50);

    const candidateInBridgeSpan =
      nextZ >= BRIDGE_END_Z &&
      nextZ <= BRIDGE_START_Z &&
      Math.abs(nextX) <= BRIDGE_DECK_HALF_WIDTH;
    const candidateSupportedByBridge = candidateInBridgeSpan && currentFeetY >= BRIDGE_ROAD_Y - 0.35;

    resolvedPosition.current.set(nextX, basePos.current.y, nextZ);
    resolveStaticCollision(
      basePos.current,
      resolvedPosition.current,
      currentFeetY,
      candidateSupportedByBridge,
      shouldSwim,
      collisionRadius,
    );
    nextX = resolvedPosition.current.x;
    nextZ = resolvedPosition.current.z;

    const terrainY = getValleyElevation(nextX, nextZ);
    const landInfo = getLandSignedDistance(nextX, nextZ);
    const isWater = landInfo.bank === "water";
    const depthAtNext = isWater ? Math.max(0, WATER_LEVEL - terrainY) : 0;

    const finalInBridgeSpan =
      nextZ >= BRIDGE_END_Z &&
      nextZ <= BRIDGE_START_Z &&
      Math.abs(nextX) <= BRIDGE_DECK_HALF_WIDTH;
    const onBridgeDeck = finalInBridgeSpan && currentFeetY >= BRIDGE_ROAD_Y - 0.35;

    if (!onBridgeDeck && isWater && depthAtNext > WADING_DEPTHS.maximum) {
      if (currentFeetY <= WATER_LEVEL + 0.15 || swimming.current) {
        shouldSwim = true;
        swimming.current = true;
        playerWaterState.swimming = true;
      }
    } else if (depthAtNext <= WADING_DEPTHS.maximum || onBridgeDeck) {
      shouldSwim = false;
      swimming.current = false;
      playerWaterState.swimming = false;
    }


    const actualDisplacement = Math.hypot(nextX - basePos.current.x, nextZ - basePos.current.z);
    basePos.current.x = nextX;
    basePos.current.z = nextZ;

    if (shouldSwim) {
      const verticalInput = ((wantsRise ? 1 : 0) - (wantsDive ? 1 : 0)) * drowning.control;
      const immersionOffset = WATER_LEVEL - basePos.current.y;
      const buoyantForce = Math.max(-0.4, immersionOffset * 0.45);

      swimVerticalVelocity.current = THREE.MathUtils.lerp(
        swimVerticalVelocity.current,
        verticalInput * 2.1 + buoyantForce * drowning.control - drowning.sink,
        1 - Math.exp(-2.8 * dt),
      );
      const unclampedSwimY = basePos.current.y + swimVerticalVelocity.current * dt;
      const targetY = THREE.MathUtils.clamp(unclampedSwimY, terrainY + 0.55, WATER_LEVEL + 0.12);
      basePos.current.y = THREE.MathUtils.lerp(
        basePos.current.y,
        targetY,
        1 - Math.exp(-4.8 * dt),
      );
      verticalVelocity.current = 0;
      isGrounded.current = false;
      lastLandState.current = "";
      physical.current.reset();
    } else {
      const physicalTarget = resolveLocomotionTarget(
        { forward, strafe, sprint: false, crouch: isCrouched, crawl: isCrawling },
        yaw.current,
      );
      if (caseSpeedScale !== 1) physicalTarget.targetVelocity.multiplyScalar(caseSpeedScale);
      const landStep = physical.current.update({
        caseId: "case-03", dt, x: nextX, z: nextZ, feetY: currentFeetY, yaw: yaw.current,
        velocity: new THREE.Vector2(
          -Math.sin(yaw.current)*velocity.current.y + Math.cos(yaw.current)*velocity.current.x,
          -Math.cos(yaw.current)*velocity.current.y - Math.sin(yaw.current)*velocity.current.x),
        target: physicalTarget, tick: false,
        surface: isWater && !onBridgeDeck ? "water" : "ground",
        waterDepth: isWater && !onBridgeDeck ? depthAtNext : undefined,
        traversalRequested: wantsRise, sidleRequested, crawling: isCrawling,
        probe: {
          sample: (x,z) => {
            const bed = getValleyElevation(x,z);
            const bridge = z >= BRIDGE_END_Z && z <= BRIDGE_START_Z && Math.abs(x) <= BRIDGE_DECK_HALF_WIDTH && currentFeetY >= BRIDGE_ROAD_Y - 0.35;
            const water = getLandSignedDistance(x,z).bank === "water";
            return { height: bridge ? BRIDGE_ROAD_Y : water && WATER_LEVEL-bed > WADING_DEPTHS.maximum ? WATER_LEVEL : bed, solid: true };
          },
          blocked: (x,z) => {
            const candidate = new THREE.Vector3(x,basePos.current.y,z);
            resolveStaticCollision(basePos.current,candidate,currentFeetY,currentOnBridge,false,collisionRadius);
            return Math.hypot(candidate.x-x,candidate.z-z) > 0.02;
          },
        },
      });
      basePos.current.set(landStep.pose.x, landStep.pose.y + eyeHeight, landStep.pose.z);
      verticalVelocity.current = landStep.verticalVelocity;
      isGrounded.current = landStep.grounded;
      lastLandState.current = landStep.state;
      isSidlingRef.current = sidleRequested || landStep.state === "sidle" || landStep.state === "squeeze";
    }

    const supportedDepth = onBridgeDeck ? 0 : depthAtNext;
    waterDepth.current = supportedDepth;
    const nextProfile = getWadingProfile(supportedDepth);
    waterRippleCooldown.current = Math.max(0, waterRippleCooldown.current - dt);
    const enteredWater = waterBand.current === "dry" && nextProfile.band !== "dry";
    distanceSinceWaterRipple.current += actualDisplacement;
    const isPlayerOnBridge = onBridgeDeck || currentOnBridge;
    const inWaterContact = !isPlayerOnBridge && basePos.current.y - eyeHeight <= WATER_LEVEL + 0.02 &&
      (shouldSwim || supportedDepth > WADING_DEPTHS.ankle);
    const moveSpeed = velocity.current.length();
    const isMovingInWater = actualDisplacement > 0.0001 && moveSpeed > 0.12;

    solver.current.update(
      !shouldSwim && isGrounded.current ? actualDisplacement : 0,
      !shouldSwim && isGrounded.current ? velocity.current.length() : 0,
      yaw.current,
      pitch.current,
      isCrouched,
      dt,
      1.0,
      0.0,
      0.0,
      0.0,
      forward < 0,
      landTarget?.localStrafe ?? strafe / (Math.hypot(forward, strafe) || 1),
      landTarget?.localForward ?? forward / (Math.hypot(forward, strafe) || 1),
      false,
      locomotionState.cameraMotionStrength,
    );
    const swimSpeed = velocity.current.length();
    const swimEffort = shouldSwim ? THREE.MathUtils.clamp(swimSpeed / 2.35, 0, 1) : 0;
    if (shouldSwim) {
      swimPhase.current += dt * (2.1 + swimEffort * 3.8);
    } else {
      swimPhase.current = THREE.MathUtils.damp(swimPhase.current, 0, 2.5, dt);
    }
    const swimMotion = locomotionState.cameraMotionStrength * (reducedDrowningMotion.current ? 0.15 : 1);
    void swimMotion;
    // Phase 8: shared FP model owns gait/swim bob; drowning injury terms
    // remain case presentation layered on the model output.
    const distressMotion = settings.injuryCameraEffects
      ? (reducedDrowningMotion.current ? 0.15 : 1) * locomotionState.cameraMotionStrength
      : 0;
    const fp = fpCamera.current.update({
      dt,
      speed: swimSpeed,
      verticalVelocity: verticalVelocity.current,
      grounded: isGrounded.current && !shouldSwim,
      lateralVelocity: velocity.current.x,
      crouched: isCrouched,
      state: shouldSwim
        ? playerWaterState.underwater
          ? "dive"
          : "swim-surface"
        : supportedDepth > WADING_DEPTHS.ankle
          ? "wade"
          : isCrawling
            ? "crawl"
            : isCrouched
              ? "crouch"
              : "walk",
      yaw: yaw.current,
      localStrafe: landTarget?.localStrafe ?? strafe / (Math.hypot(forward, strafe) || 1),
      forwardSpeed: landTarget?.localForward ?? forward / (Math.hypot(forward, strafe) || 1),
      impactVelocity: isGrounded.current ? Math.abs(verticalVelocity.current) : 0,
      motionStrength: locomotionState.cameraMotionStrength,
    });
    applyFirstPersonCamera(
      camera,
      basePos.current.x,
      basePos.current.y,
      basePos.current.z,
      yaw.current,
      pitch.current,
      fp,
      dt,
      {
        yaw: drowning.yaw * distressMotion,
        pitch: -drowning.pitch * distressMotion,
        roll: drowning.roll * distressMotion,
      },
    );

    playerWaterState.position.copy(camera.position);
    playerWaterState.depth = sampleBorovskoWaterVolume(camera.position.x, camera.position.z).depth;
    playerWaterState.surfaceDistance = WATER_LEVEL - basePos.current.y;
    playerWaterState.submersionDepth = Math.max(0, playerWaterState.surfaceDistance);
    camera.position.y += drowning.heave * distressMotion;

    const targetUnderwaterBlend = THREE.MathUtils.smoothstep(
      playerWaterState.surfaceDistance,
      -0.28,
      0.18,
    );
    playerWaterState.underwaterBlend = THREE.MathUtils.damp(
      playerWaterState.underwaterBlend,
      targetUnderwaterBlend,
      14,
      dt,
    );

    const isNowSubmerged = isWater && !isPlayerOnBridge && playerWaterState.surfaceDistance >= 0;

    const impactSpeed = Math.abs(verticalVelocity.current);
    if (!wasUnderwaterRef.current && isNowSubmerged && impactSpeed > 2.0 && !isPlayerOnBridge) {
      emitWaterRipple(basePos.current.x, basePos.current.z, state.clock.getElapsedTime(), {
        strength: Math.min(1.2, 0.4 + impactSpeed * 0.25),
        speed: 1.45,
        wavelength: 0.95,
        lifetime: 4.2,
        direction: -1,
      });
      waterRippleCooldown.current = 0.8;
    } else if (enteredWater && inWaterContact) {
      emitWaterRipple(basePos.current.x, basePos.current.z, state.clock.getElapsedTime(), {
        strength: 0.42,
        speed: 1.10,
        wavelength: 0.58,
        lifetime: 3.2,
        direction: -1,
      });
      waterRippleCooldown.current = 0.65;
    } else if (
      inWaterContact &&
      isMovingInWater &&
      distanceSinceWaterRipple.current >= (shouldSwim ? 0.72 : 0.52) &&
      waterRippleCooldown.current <= 0
    ) {
      const speedNorm = THREE.MathUtils.clamp(moveSpeed / 3.0, 0.28, 1.0);
      const trailDistance = shouldSwim ? 0.45 : 0.28;
      const footSideOffset = (rippleFoot.current ? -1 : 1) * 0.14;
      const wakeX = basePos.current.x + Math.sin(yaw.current) * trailDistance + Math.cos(yaw.current) * footSideOffset;
      const wakeZ = basePos.current.z + Math.cos(yaw.current) * trailDistance - Math.sin(yaw.current) * footSideOffset;

      emitWaterRipple(wakeX, wakeZ, state.clock.getElapsedTime(), {
        strength: (shouldSwim ? 0.36 : 0.26) * speedNorm,
        speed: shouldSwim ? 1.12 : 0.92,
        wavelength: shouldSwim ? 0.62 : 0.46,
        lifetime: shouldSwim ? 3.8 : 3.0,
        direction: yaw.current,
      });
      rippleFoot.current = 1 - rippleFoot.current;
      distanceSinceWaterRipple.current = 0;
      waterRippleCooldown.current = 0.15;
    } else if (
      inWaterContact &&
      shouldSwim &&
      !isMovingInWater &&
      waterRippleCooldown.current <= 0
    ) {
      emitWaterRipple(basePos.current.x, basePos.current.z, state.clock.getElapsedTime(), {
        strength: 0.08,
        speed: 0.62,
        wavelength: 0.36,
        lifetime: 2.8,
        direction: -1,
      });
      waterRippleCooldown.current = 4.8;
    }
    waterBand.current = nextProfile.band;

    if (!playerWaterState.underwater && isNowSubmerged) {
      playerWaterState.underwater = true;
    } else if (playerWaterState.underwater && (!isWater || isPlayerOnBridge || playerWaterState.surfaceDistance < -0.05)) {
      playerWaterState.underwater = false;
    }

    if (playerWaterState.underwater) {
      submersionDuration.current += dt;
      playerWaterState.submersionDuration = submersionDuration.current;
      playerWaterState.runoff = 0;
    }

    if (wasUnderwaterRef.current && !playerWaterState.underwater) {
      playerWaterState.runoff = THREE.MathUtils.clamp(
        0.78 + submersionDuration.current / 14,
        0.78,
        1.0,
      );
      if (!isPlayerOnBridge) {
        emitWaterRipple(basePos.current.x, basePos.current.z, state.clock.getElapsedTime(), {
          strength: 0.58 + Math.min(0.35, submersionDuration.current / 15),
          speed: 1.30,
          wavelength: 0.78,
          lifetime: 3.6,
          direction: -1,
        });
      }
      // The water-lens pass consumes runoff directly, including its drainage
      // tail. Do not overlay the former opaque central splash placeholder.
      submersionDuration.current = 0;
    }
    wasUnderwaterRef.current = playerWaterState.underwater;

    // Airway depth comes from the resolved physical eye position, before any
    // distress overlay. Breath and expedition termination have one authority.
    const waterInfo = {
      submerged: playerWaterState.underwater,
      inWater: inWaterContact, swimming: shouldSwim, coldWater: true,
      speed: actualDisplacement / Math.max(dt, 0.001),
      pose: {
        caseId: "case-03", x: basePos.current.x, y: basePos.current.y - eyeHeight,
        z: basePos.current.z, floor: onBridgeDeck ? BRIDGE_ROAD_Y : terrainY,
      },
      airwayY: basePos.current.y,
      surfaceY: WATER_LEVEL,
    };
    updateWaterCondition(dt, waterInfo);
    const nextCondition = getCondition();
    playerWaterState.oxygen = nextCondition.breath * settings.breathHoldSeconds;
    playerWaterState.drowning = nextCondition.submerged && nextCondition.breath <= 0;
    playerWaterState.drowningElapsed = Math.max(0, nextCondition.submersionSeconds - settings.breathHoldSeconds);
    if (shouldSwim) recordTravel(actualDisplacement, { x: nextX, y: terrainY, z: nextZ, floor: terrainY });
    if (!playerWaterState.underwater && playerWaterState.runoff > 0) {
      playerWaterState.runoff *= Math.exp(-dt / 1.8);
      if (playerWaterState.runoff < 0.001) playerWaterState.runoff = 0;
    }

    // Publish the physical outcome to the framework record. Borovsko keeps its
    // own solver, collision and swim integrator; only the state vocabulary and
    // the record are shared, so no second physics authority exists.
    const waterPhase: TraversalWaterPhase = shouldSwim
      ? playerWaterState.underwater ? "dive" : "surface-swim"
      : supportedDepth > WADING_DEPTHS.ankle ? "wading" : "dry";
    const simState = resolveTraversalState({
      grounded: isGrounded.current && !shouldSwim,
      water: waterPhase,
      crouched: isCrouched,
      crawling: isCrawling,
      sidling: action("sidle"),
      squeezing: lastLandState.current === "squeeze",
      speed: moveSpeed,
      verticalVelocity: verticalVelocity.current,
      wantsRun: false,
    });
    const frame = _playerFrame;
    frame.worldId = "case-03";
    frame.pose.x = basePos.current.x;
    frame.pose.y = basePos.current.y - eyeHeight;
    frame.pose.z = basePos.current.z;
    frame.velocity.x = velocity.current.x;
    frame.velocity.y = verticalVelocity.current;
    frame.velocity.z = velocity.current.y;
    frame.yaw = yaw.current;
    frame.pitch = pitch.current;
    frame.grounded = isGrounded.current && !shouldSwim;
    frame.crouched = isCrouched;
    frame.state = simState;
    frame.support = onBridgeDeck ? "bridge" : shouldSwim || waterPhase === "wading" ? "water" : "ground";
    frame.water.phase = waterPhase;
    frame.water.depth = supportedDepth;
    frame.water.surfaceY = WATER_LEVEL;
    frame.water.submerged = playerWaterState.underwater;
    getTraversalManager().applyFrame(frame);
    if (lastPublishedState.current !== simState) {
      lastPublishedState.current = simState;
      getTraversalManager().publishDiagnostics();
    }

    // Rotation/FOV already applied by applyFirstPersonCamera above
    // (including the drowning extra rotations); nothing more to place.
  });

  return <PerspectiveCamera ref={cameraRef} makeDefault fov={58} near={0.1} far={500} />;
}

function movementProfileAcceleration(profile: any): number {
  return profile?.acceleration ?? 1.0;
}
