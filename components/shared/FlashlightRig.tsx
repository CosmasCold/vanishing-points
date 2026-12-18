"use client";

import { Suspense, useRef, useMemo, useEffect } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { BatteryFlickerEngine } from "@/lib/case01/flashlightFlickerEngine";
import FlashlightModel from "./FlashlightModel";
import { playerWaterState } from "./PlayerWaterState";
import {
  flashlightGripFraming,
  solveFlashlightOptics,
  flashlightCarryDrop,
  flashlightViewOrientation,
} from "@/lib/cinematics/flashlightOptics";
import { FlashlightMotionSolver, FlashlightTurnInertia, EXTERIOR_MOTION_PROFILE } from "@/lib/cinematics/flashlightMotion";
import { locomotionState } from "@/components/shared/UnifiedLocomotion";
import { useFlashlightToggle } from '@/components/shared/useFlashlightToggle';
import { inputManager } from '@/lib/input/InputManager';
import { isAnyEquipmentCarried } from '@/lib/equipment/equipmentSwitching';

const underwaterBeamColor = new THREE.Color("#d6a94f");
const THERMAL_SAG_COLOR = new THREE.Color("#ffbe78");

import { createExteriorFlashlightCookie, createPhotometricFlashlightCookie } from "@/lib/cinematics/flashlightBeamProfile";

export interface FlashlightRigProps {
  /** Master toggle */
  enabled?: boolean;
  /** Primary beam color (default: cool-neutral ivory 0xdce8f5) */
  color?: number | string;
  /** Primary beam intensity (default: 720) */
  intensity?: number;
  /** Max illumination reach in meters (default: 85) */
  distance?: number;
  /** Beam cone angle in radians (default: 34 deg) */
  angle?: number;
  /** Soft penumbra edge (default: 0.85) */
  penumbra?: number;
  /** Quadratic falloff decay (default: 1.7) */
  decay?: number;
  /** Dynamic shadow map coverage distance in meters (default: 38) */
  shadowDistance?: number;
  /** Spring lag stiffness for camera pan inertia (~40-50ms lag, default: 18.5) */
  springLagStiffness?: number;
  /** Indirect bounce fill light color (default: murky ocean tone "#14222d") */
  bounceColor?: string;
  /** Indirect bounce fill light intensity (default: 28) */
  bounceIntensity?: number;
  /** Indirect bounce fill light distance (default: 18) */
  bounceDistance?: number;
  bounceFloor?: number;
  underwaterIntensityFactor?: number;
  /** Enable organic battery flicker & brownout simulation (default: true) */
  enableFlicker?: boolean;
  /** Show volumetric dust cone (default: true) */
  showVolumetricBeam?: boolean;
  /** Show physical 3D flashlight mesh model (default: true) */
  showModel?: boolean;
  /** Apply the projected lens cookie to the spotlight. */
  useLensCookie?: boolean;
  castShadow?: boolean;
  /**
   * Cold-air thermal/voltage strain: slow +/-3.5% output drift with a tiny
   * warm-amber shift during brownout sag. Meant for storm/cold scenes.
   */
  thermalDrift?: boolean;
  /** Scene-specific carry position; the same physical pose drives the emitter. */
  gripOffset?: [number, number, number];
  beamProfile?: "standard" | "flood";
  /** Dry scenes must not inherit the reservoir's shared immersion state. */
  waterInteraction?: boolean;
  /** Optional scene-owned static collision root for close-wall pullback. */
  obstacleRootName?: string;
  /** Preserve Archive-specific controls and local shadow partitioning. */
  archive?: boolean;
}

export const DEFAULT_FLASHLIGHT_CONFIG = {
  enabled: true,
  showModel: true,
  // Restrained warm-white / pale amber tone (3200K tungsten-halogen torch)
  color: 0xffe8cd,
  intensity: 650,
  distance: 65,
  angle: THREE.MathUtils.degToRad(35),
  penumbra: 0.95,
  decay: 2.0,
  shadowDistance: 28,
  springLagStiffness: 18.5, // Responsive hand inertia
  // Subtle warm dark ground bounce fill
  bounceColor: "#221c15",
  bounceIntensity: 2.4,
  bounceDistance: 2.5,
};

// Physical viewmodel carry: the grip sits close to the eye, lower-right at
// the shared 55-degree FOV, so the torch emerges naturally from just below
// the viewpoint — rear grip and tail run toward/past the camera and exit the
// bottom-right of the frustum (partially behind the near plane), leaving no
// floating gap at the implied hand position. Head, bezel and enough barrel
// stay visible to establish orientation. The same offset drives the optics
// solver, so the spotlight origin stays locked to the modeled lens.
// (The legacy -0.08 depth hid the torch below frame; -0.58 read as detached
// at arm's length.) Cases with their own gripOffset carry the same framing.
const FLASHLIGHT_BASE_OFFSET = new THREE.Vector3(0.205, -0.175, -0.36);const FLASHLIGHT_BASE_TARGET_OFFSET = new THREE.Vector3(0, 0, -12);
const BOUNCE_LIGHT_OFFSET = new THREE.Vector3(0.1, -0.65, -0.85);

// The held torch is canted a few degrees inward/up from the beam axis, the
// natural wrist angle: viewed from behind along a perfectly parallel axis
// the barrel hides behind the bezel. The cant pivots at the grip, so the
// visual lens stays within ~1 cm of the true emitter origin and the beam
// (kept on the camera axis by solveFlashlightOptics) still originates from
// inside the modeled head.
const FLASHLIGHT_MODEL_CANT = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(THREE.MathUtils.degToRad(12), THREE.MathUtils.degToRad(20), 0, "YXZ"),
);
const desiredLightPosScratch = new THREE.Vector3();
const desiredTargetPosScratch = new THREE.Vector3();
const flashlightObstacleRay = new THREE.Raycaster();
const flashlightCamForward = new THREE.Vector3();
const nearFieldRaycaster = new THREE.Raycaster();
const nearFieldDirection = new THREE.Vector3();

export function FlashlightRig({
  enabled: initialEnabled = true,
  color = DEFAULT_FLASHLIGHT_CONFIG.color,
  intensity = DEFAULT_FLASHLIGHT_CONFIG.intensity,
  distance = DEFAULT_FLASHLIGHT_CONFIG.distance,
  angle = DEFAULT_FLASHLIGHT_CONFIG.angle,
  penumbra = DEFAULT_FLASHLIGHT_CONFIG.penumbra,
  decay = DEFAULT_FLASHLIGHT_CONFIG.decay,
  shadowDistance = DEFAULT_FLASHLIGHT_CONFIG.shadowDistance,
  springLagStiffness = DEFAULT_FLASHLIGHT_CONFIG.springLagStiffness,
  bounceColor = DEFAULT_FLASHLIGHT_CONFIG.bounceColor,
  bounceIntensity = DEFAULT_FLASHLIGHT_CONFIG.bounceIntensity,
  bounceDistance = DEFAULT_FLASHLIGHT_CONFIG.bounceDistance,
  bounceFloor = 0.25,
  underwaterIntensityFactor = 0.62,
  enableFlicker = true,
  showVolumetricBeam = true,
  showModel = true,
  useLensCookie = true,
  castShadow = true,
  thermalDrift = false,
  gripOffset,
  beamProfile = "standard",
  waterInteraction = true,
  obstacleRootName = "st-elmo-gameplay-colliders",
  archive = false,
}: FlashlightRigProps) {
  const enabled = useFlashlightToggle(initialEnabled, archive);

  // Cap physical decay at 1.05 and rescale legacy high-intensity values to
  // preserve identical 15m throw while cutting close-range (<1.5m) blowout ~16x
  // on all geometry (including trees, foliage, and props).
  const safeDecay = Math.min(decay, 1.05);
  const normalizedIntensity =
    decay > 1.05 ? intensity * Math.pow(15, safeDecay - decay) : intensity;

  const carryDrop = useRef(initialEnabled ? 0 : 1);
  const scene = useThree(state => state.scene);
  const lightRef = useRef<THREE.SpotLight>(null);
  const bounceLightRef = useRef<THREE.PointLight>(null);
  const targetRef = useRef<THREE.Object3D>(null);
  const coneRef = useRef<THREE.Mesh>(null);
  const torchModelRef = useRef<THREE.Group>(null);
  const emitterMaterialRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const resolvedModelUuidRef = useRef<string | null>(null);
  const emitterMeshRef = useRef<THREE.Mesh | null>(null);
  const lensGlassMaterialRef = useRef<THREE.MeshPhysicalMaterial | null>(null);

  // Velocity tracking
  const lastCamPosRef = useRef(new THREE.Vector3());
  const smoothSpeedRef = useRef(0);
  const motionTimerRef = useRef(0);
  const thermalTimeRef = useRef(0);
  const baseColorRef = useMemo(() => new THREE.Color(color), [color]);
  const motionSolver = useMemo(() => new FlashlightMotionSolver(EXTERIOR_MOTION_PROFILE), []);
  const turnInertia = useMemo(() => new FlashlightTurnInertia(), []);

  // Snappy spring lag state
  const currentLightPosRef = useRef(new THREE.Vector3());
  const currentTargetPosRef = useRef(new THREE.Vector3());
  const hasInitializedLagRef = useRef(false);

  const pullbackRef = useRef(0);
  const nearFieldAttenuationRef = useRef(1.0);
  const obstacleCollidersRef = useRef<THREE.Object3D[]>([]);
  const lastObstacleScanRef = useRef(0);

  // Math scratchpads
  const tempVec = useMemo(() => new THREE.Vector3(), []);
  const tempTargetVec = useMemo(() => new THREE.Vector3(), []);
  const cameraWorldQuaternion = useMemo(() => new THREE.Quaternion(), []);
  const cameraWorldPosition = useMemo(() => new THREE.Vector3(), []);
  const modelRotation = useMemo(() => new THREE.Quaternion(), []);
  // Camera-held pose combined with the wrist's own tilt: the beam follows the
  // hand's micro-rotation, not just its translation.
  const gripQuaternion = useMemo(() => new THREE.Quaternion(), []);
  const lensPosition = useMemo(() => new THREE.Vector3(), []);
  const lastShadowDirection = useRef(new THREE.Vector3());
  const lastShadowPosition = useRef(new THREE.Vector3(Infinity, Infinity, Infinity));
  // Resolve the physical model's emitter/lens materials once so the frame
  // loop can drive them from the real beam output without per-frame searches.
  useEffect(() => {
    emitterMaterialRef.current = null;
    emitterMeshRef.current = null;
    lensGlassMaterialRef.current = null;
    if (!showModel) return;
    torchModelRef.current?.traverse(object => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (object.name === "flashlight-emitter" || object.name === "flashlight-emitter-dome") {
        emitterMaterialRef.current = mesh.material as THREE.MeshBasicMaterial;
        emitterMeshRef.current = mesh;
      } else if (object.name === "flashlight-lens-glass") {
        lensGlassMaterialRef.current = mesh.material as THREE.MeshPhysicalMaterial;
      }
    });
  }, [showModel]);
  useEffect(() => {
    if (beamProfile !== "flood") return;
    torchModelRef.current?.traverse(object => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.renderOrder = 120;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) {
        // Draw the held equipment once, after the screen-space water lens.
        material.transparent = true;
        material.depthTest = false;
        material.needsUpdate = true;
      }
    });
  }, [beamProfile]);
  useEffect(() => {
    const light = lightRef.current;
    if (light) scene.userData.investigatorFlashlight = light;
    // Diagnostic handle for the motion tests; cases read the same light from
    // scene.userData at runtime.
    const w = window as unknown as { __investigatorFlashlight?: THREE.SpotLight };
    if (light) w.__investigatorFlashlight = light;
    return () => {
      if (scene.userData.investigatorFlashlight === light) delete scene.userData.investigatorFlashlight;
      if (w.__investigatorFlashlight === light) delete w.__investigatorFlashlight;
    };
  }, [scene, enabled]);

  // Battery voltage flicker engine
  const flickerEngineRef = useRef<BatteryFlickerEngine>(
    new BatteryFlickerEngine({
      baseIntensity: 1,
      minHazeBrightness: 0.42,
      flickerFrequency: 0.42,
      brownoutInterval: 30.0,
      brownoutDuration: 1.5,
      microStutterRate: 0.035,
      panicBurstChance: 0.012,
    })
  );

  // Shared AAA photometric 512x512 reflector cookie
  const cookieTexture = useMemo(() => beamProfile === "flood"
    ? createPhotometricFlashlightCookie({
        size: 512, hotspotRadius: 0.30, spillRadius: 0.90, featherWidth: 0.09,
        coreWarmth: "rgba(255, 251, 243, 1.0)",
        spillWarmth: "rgba(247, 235, 217, 0.60)",
        edgeColor: "rgba(200, 182, 155, 0.10)",
      })
    : createExteriorFlashlightCookie(512), [beamProfile]);

  useEffect(() => {
    return () => {
      cookieTexture.dispose();
    };
  }, [cookieTexture]);

  // Synchronize global flashlight state immediately when enabled changes or unmounts
  useEffect(() => {
    if (typeof window !== "undefined") {
      (window as unknown as { __stElmoFlashlightOn?: boolean }).__stElmoFlashlightOn = enabled;
    }
    return () => {
      if (typeof window !== "undefined") {
        (window as unknown as { __stElmoFlashlightOn?: boolean }).__stElmoFlashlightOn = false;
      }
    };
  }, [enabled]);

  // Volumetric beam cone geometry
  const coneGeo = useMemo(() => {
    const radius = distance * Math.tan(angle);
    const geo = new THREE.CylinderGeometry(0.035, radius, distance, 32, 1, true);
    geo.translate(0, -distance / 2, 0);
    geo.rotateX(Math.PI / 2);
    return geo;
  }, [distance, angle]);

  const beamUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(color) },
      uDistance: { value: distance },
      uAngle: { value: angle },
    }),
    [color, distance, angle]
  );

  useEffect(() => {
    if (lightRef.current && targetRef.current) {
      lightRef.current.target = targetRef.current;
    }
  }, [enabled]);

  useFrame((state, delta) => {
    if (typeof window !== "undefined") {
      (window as unknown as { __stElmoFlashlightOn?: boolean }).__stElmoFlashlightOn = enabled;
    }
    if (!lightRef.current || !targetRef.current) return;

    const cam = state.camera;
    const immersion = waterInteraction ? playerWaterState.underwaterBlend : 0;
    const frameDelta = Math.min(delta, 0.05);
    flashlightViewOrientation(cam, cameraWorldQuaternion);
    cam.getWorldPosition(cameraWorldPosition);
    carryDrop.current = flashlightCarryDrop(carryDrop.current, enabled, delta);

    // 1. Compute player movement speed
    const camDeltaDist = cameraWorldPosition.distanceTo(lastCamPosRef.current);
    const instantaneousSpeed =
      camDeltaDist > 3.0 ? 0 : camDeltaDist / Math.max(0.0001, frameDelta);
    lastCamPosRef.current.copy(cameraWorldPosition);

    smoothSpeedRef.current = THREE.MathUtils.lerp(
      smoothSpeedRef.current,
      instantaneousSpeed,
      1 - Math.exp(-12 * frameDelta)
    );

    // Crouch check
    const isCrouched = cam.userData.investigatorCrouched ??
      (window as unknown as { __stElmoCameraControls?: { isCrouched?: () => boolean } })
        .__stElmoCameraControls?.isCrouched?.() ?? false;
    const crouchFactor = isCrouched ? 0.45 : 1.0;

    // 2. Held-item second-order turning inertia (lags on quick pans, catches up with slight overshoot)
    const turnLagQuat = turnInertia.update(cameraWorldQuaternion, frameDelta);

    // Biomechanical breathing, walking sway & fluid motion. The stride phase is
    // the shared locomotion system's real footfall cadence, so the torch dips
    // on the step the player actually takes (audio uses the same events).
    motionSolver.update({
      delta: frameDelta,
      speed: smoothSpeedRef.current,
      isMoving: smoothSpeedRef.current > 0.05,
      isSprinting: smoothSpeedRef.current > 2.8,
      isCrouched,
      isSwimming: waterInteraction && playerWaterState.swimming,
      underwaterBlend: waterInteraction ? playerWaterState.underwaterBlend : 0,
      stepCount: locomotionState.stepCount,
      stepInterval: locomotionState.lastStepInterval,
      stepPhase: locomotionState.gaitPhase,
      enabled,
    });

    const swayX = motionSolver.positionOffset.x;
    const swayY = motionSolver.positionOffset.y;
    const swayZ = motionSolver.positionOffset.z;

    const targetSwayX = motionSolver.targetOffset.x;
    const targetSwayY = motionSolver.targetOffset.y;

    // Obstacle pull-back check
    const nowTime = state.clock.getElapsedTime();
    if (nowTime - lastObstacleScanRef.current > 2.0 || obstacleCollidersRef.current.length === 0) {
      lastObstacleScanRef.current = nowTime;
      const targets: THREE.Object3D[] = [];
      const collidersRoot = state.scene.getObjectByName(obstacleRootName);
      if (collidersRoot) {
        collidersRoot.traverse((obj) => {
          if (
            obj instanceof THREE.Mesh &&
            obj.userData?.stElmoCollider === true &&
            !obj.userData?.stElmoTreeCollider &&
            !obj.userData?.stElmoBoulderCollider
          ) {
            targets.push(obj);
          }
        });
      }
      const archNames = [
        "st-elmo-keeper-house",
        "st-elmo-keeper-house-exterior",
        "st-elmo-keeper-house-interior",
        "st-elmo-keeper-house-cellar",
        "st-elmo-lighthouse",
        "st-elmo-lighthouse-tower",
        "st-elmo-lighthouse-interior",
        "st-elmo-maintenance-shed",
        "st-elmo-shed-interior",
      ];
      for (const name of archNames) {
        const archObj = state.scene.getObjectByName(name);
        if (archObj) targets.push(archObj);
      }
      obstacleCollidersRef.current = targets;
    }

    flashlightCamForward.set(0, 0, -1).applyQuaternion(cameraWorldQuaternion);
    flashlightObstacleRay.set(cameraWorldPosition, flashlightCamForward);
    flashlightObstacleRay.far = 0.85;
    const obstacleHits = obstacleCollidersRef.current.length > 0
      ? flashlightObstacleRay.intersectObjects(obstacleCollidersRef.current, true)
      : [];
    let forwardDist = 999.0;
    for (let i = 0; i < obstacleHits.length; i++) {
      const obj = obstacleHits[i].object;
      if (
        obj instanceof THREE.Mesh &&
        !obj.name.includes("beam") &&
        !obj.name.includes("Droplet") &&
        !obj.name.includes("mist") &&
        !obj.name.includes("veg")
      ) {
        forwardDist = obstacleHits[i].distance;
        break;
      }
    }
    const targetPullback = forwardDist < 0.65 ? THREE.MathUtils.clamp((0.65 - forwardDist) / 0.65, 0.0, 1.0) : 0.0;
    pullbackRef.current = THREE.MathUtils.damp(pullbackRef.current, targetPullback, 14.0, frameDelta);
    const pullZ = 0.12 * pullbackRef.current;

    const gripFraming = flashlightGripFraming(cam instanceof THREE.PerspectiveCamera ? cam.fov : 60);
    // Keep the held torch inside narrow/portrait frames: pull the lateral
    // carry toward the centre as the aspect narrows (vertical frame and the
    // beam origin depth are unchanged).
    const gripFramingX = cam instanceof THREE.PerspectiveCamera
      ? gripFraming * THREE.MathUtils.clamp(cam.aspect / 1.35, 0.55, 1)
      : gripFraming;
    gripQuaternion.copy(cameraWorldQuaternion).multiply(turnLagQuat).multiply(motionSolver.rotationOffsetQuat);
    tempVec
      .set(
        (gripOffset?.[0] ?? FLASHLIGHT_BASE_OFFSET.x) * gripFramingX + swayX,
        (gripOffset?.[1] ?? FLASHLIGHT_BASE_OFFSET.y) * gripFraming + swayY - carryDrop.current * .42,
        (gripOffset?.[2] ?? FLASHLIGHT_BASE_OFFSET.z) + pullZ + swayZ + carryDrop.current * .12
      )
      .applyQuaternion(gripQuaternion);

    tempTargetVec
      .set(
        FLASHLIGHT_BASE_TARGET_OFFSET.x + targetSwayX,
        FLASHLIGHT_BASE_TARGET_OFFSET.y + targetSwayY,
        FLASHLIGHT_BASE_TARGET_OFFSET.z
      )
      .applyQuaternion(gripQuaternion);

    const desiredLightPos = desiredLightPosScratch.copy(cameraWorldPosition).add(tempVec);
    const desiredTargetPos = desiredTargetPosScratch.copy(cameraWorldPosition).add(tempTargetVec);

    // Near-field attenuation: combine wall raycast distance with downward
    // ground-intercept distance so both close walls AND ground/foliage stay
    // textured without clipping, while mid/long-range throw stays at 100%.
    nearFieldDirection.subVectors(desiredTargetPos, desiredLightPos).normalize();
    nearFieldRaycaster.set(desiredLightPos, nearFieldDirection);
    nearFieldRaycaster.far = 4.2;
    const nearHits = obstacleCollidersRef.current.length > 0
      ? nearFieldRaycaster.intersectObjects(obstacleCollidersRef.current, true)
      : [];
    let nearDist = 4.2;
    for (let i = 0; i < nearHits.length; i++) {
      const obj = nearHits[i].object;
      if (
        obj instanceof THREE.Mesh &&
        !obj.name.includes("beam") &&
        !obj.name.includes("Droplet") &&
        !obj.name.includes("mist") &&
        !obj.name.includes("veg")
      ) {
        nearDist = nearHits[i].distance;
        break;
      }
    }
    if (nearFieldDirection.y < -0.12) {
      const approxGroundHeight = Math.max(0.4, desiredLightPos.y - bounceFloor);
      const groundDist = approxGroundHeight / -nearFieldDirection.y;
      nearDist = Math.min(nearDist, groundDist);
    }
    const targetAttenuation = 0.16 + 0.84 * THREE.MathUtils.smoothstep(nearDist, 0.5, 4.2);
    nearFieldAttenuationRef.current +=
      (targetAttenuation - nearFieldAttenuationRef.current) * (1 - Math.exp(-frameDelta * 12));

    // 3. Snappy, natural hand responsiveness (~40-50ms)
    const distToDesired = currentLightPosRef.current.distanceTo(desiredLightPos);
    if (!hasInitializedLagRef.current || distToDesired > 2.0) {
      currentLightPosRef.current.copy(desiredLightPos);
      currentTargetPosRef.current.copy(desiredTargetPos);
      hasInitializedLagRef.current = true;
    } else {
      currentLightPosRef.current.x = THREE.MathUtils.damp(
        currentLightPosRef.current.x,
        desiredLightPos.x,
        springLagStiffness * 1.8,
        frameDelta
      );
      currentLightPosRef.current.y = THREE.MathUtils.damp(
        currentLightPosRef.current.y,
        desiredLightPos.y,
        springLagStiffness * 1.8,
        frameDelta
      );
      currentLightPosRef.current.z = THREE.MathUtils.damp(
        currentLightPosRef.current.z,
        desiredLightPos.z,
        springLagStiffness * 1.8,
        frameDelta
      );

      currentTargetPosRef.current.x = THREE.MathUtils.damp(
        currentTargetPosRef.current.x,
        desiredTargetPos.x,
        springLagStiffness * 1.35,
        frameDelta
      );
      currentTargetPosRef.current.y = THREE.MathUtils.damp(
        currentTargetPosRef.current.y,
        desiredTargetPos.y,
        springLagStiffness * 1.35,
        frameDelta
      );
      currentTargetPosRef.current.z = THREE.MathUtils.damp(
        currentTargetPosRef.current.z,
        desiredTargetPos.z,
        springLagStiffness * 1.35,
        frameDelta
      );
    }

    // Camera-space damped mount: the torch sways with footsteps and look
    // inertia directly, with no character hand socket dependency.
    solveFlashlightOptics(currentLightPosRef.current, currentTargetPosRef.current, modelRotation, lensPosition);

    const equipmentInHand = isAnyEquipmentCarried();
    if (torchModelRef.current) {
      // Hidden while the survey tablet is open or a field instrument occupies
      // the hand; the spotlight and scene lighting stay active.
      torchModelRef.current.visible =
        carryDrop.current < .995 &&
        inputManager.getContext() !== "SURVEY" &&
        !equipmentInHand;
      if (torchModelRef.current.visible) {
        torchModelRef.current.position.copy(currentLightPosRef.current);
        torchModelRef.current.quaternion.copy(modelRotation).multiply(FLASHLIGHT_MODEL_CANT);
        torchModelRef.current.updateMatrixWorld();
      }
    }
    lightRef.current.position.copy(lensPosition);
    targetRef.current.position.copy(currentTargetPosRef.current);

    if (lightRef.current.target !== targetRef.current) {
      lightRef.current.target = targetRef.current;
    }

    // 4. Battery brownout / micro-stutter + crawl holster attenuation
    const crawlSuppression = 1;
    let effectiveIntensity = (enabled ? normalizedIntensity : 0) * crawlSuppression;
    let volumetricFactor = (enabled ? 1 : 0) * crawlSuppression;

    if (enableFlicker) {
      const flicker = flickerEngineRef.current.update(frameDelta);
      effectiveIntensity = (enabled ? normalizedIntensity * flicker.intensity : 0) * crawlSuppression;
      volumetricFactor = (enabled ? flicker.volumetricFactor : 0) * crawlSuppression;

      // Battery voltage changes the lamp, not the camera's shared exposure.
    }

    const underwaterLightFactor = immersion > 0
      ? THREE.MathUtils.lerp(1.0, underwaterIntensityFactor, immersion)
      : 1.0;
    lightRef.current.intensity = effectiveIntensity * underwaterLightFactor * nearFieldAttenuationRef.current;

    // Stage 6: cold-air thermal/voltage strain on an incandescent tool.
    if (thermalDrift) {
      thermalTimeRef.current += frameDelta;
      const thermalTime = thermalTimeRef.current;
      const drift =
        Math.sin((Math.PI * 2 * thermalTime) / 9.4) * 0.5 +
        Math.sin((Math.PI * 2 * thermalTime) / 13.7 + 1.1) * 0.5;
      const sag = Math.max(0, -drift);
      lightRef.current.intensity *= 1 + drift * 0.035;
      lightRef.current.color.copy(baseColorRef).lerp(THERMAL_SAG_COLOR, Math.min(0.08, sag * 0.09));
    } else {
      lightRef.current.color.copy(baseColorRef);
    }

    // Physical emitter/lens response follows the same flicker-modulated
    // output as the beam (no independent glow): dark when off, warm-white
    // through the glass when lit.
    // Self-heal the cached materials if the model subtree remounted under
    // us (its effect-time refs would otherwise point at disposed instances).
    const liveModelRoot = torchModelRef.current?.children[0] as THREE.Object3D | undefined;
    if (showModel && liveModelRoot && liveModelRoot.uuid !== resolvedModelUuidRef.current) {
      resolvedModelUuidRef.current = liveModelRoot.uuid;
      liveModelRoot.traverse(object => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        if (object.name === "flashlight-emitter" || object.name === "flashlight-emitter-dome") {
          emitterMaterialRef.current = mesh.material as THREE.MeshBasicMaterial;
          emitterMeshRef.current = mesh;
        } else if (object.name === "flashlight-lens-glass") {
          lensGlassMaterialRef.current = mesh.material as THREE.MeshPhysicalMaterial;
        }
      });
    }
    const emitterLevel = enabled
      ? THREE.MathUtils.clamp(effectiveIntensity / Math.max(1, normalizedIntensity), 0, 1.2)
      : 0;
    if (emitterMaterialRef.current) {
      emitterMaterialRef.current.color.setRGB(
        0.1 + 2.6 * emitterLevel,
        0.085 + 2.2 * emitterLevel,
        0.06 + 1.55 * emitterLevel,
      );
    }
    if (lensGlassMaterialRef.current) {
      lensGlassMaterialRef.current.emissiveIntensity = 0.18 * emitterLevel;
    }

    // 5. Projected surface bounce fill light with obstacle-aware placement
    if (bounceLightRef.current) {
      const lightPos = lensPosition;
      const targetPos = currentTargetPosRef.current;
      tempVec.subVectors(targetPos, lightPos).normalize();

      let bounceDist = 5.2;
      if (tempVec.y < -0.05) {
        const groundInterceptDist = Math.max(0.0, (bounceFloor - lightPos.y) / tempVec.y);
        bounceDist = THREE.MathUtils.clamp(groundInterceptDist, 2.0, 8.5);
      }

      // Check if nearest obstacle/wall is closer than ground intercept
      const hitDist = forwardDist < 12.0 ? Math.min(bounceDist, forwardDist) : bounceDist;
      const clampedDist = THREE.MathUtils.clamp(hitDist, 0.75, 8.5);

      tempVec.multiplyScalar(clampedDist * 0.86).add(lightPos);
      tempVec.y = Math.max(tempVec.y, bounceFloor);

      bounceLightRef.current.position.copy(tempVec);

      const flickerRatio = effectiveIntensity / Math.max(1, normalizedIntensity);
      // Realistic inverse proximity scaling (brighter bounce when illuminating close surfaces)
      const proximityFactor = THREE.MathUtils.clamp(3.6 / Math.max(1.1, clampedDist), 0.70, 1.30);
      bounceLightRef.current.intensity = bounceIntensity * flickerRatio * underwaterLightFactor * proximityFactor * nearFieldAttenuationRef.current;
    }

    beamUniforms.uColor.value
      .set(color)
      .lerp(underwaterBeamColor, immersion * 0.42)
      .multiplyScalar(volumetricFactor * THREE.MathUtils.lerp(1.0, 0.58, immersion));

    lightRef.current.updateMatrixWorld();
    targetRef.current.updateMatrixWorld();
    tempVec.subVectors(targetRef.current.position, lensPosition).normalize();
    // A moving handheld cannot reuse a map across centimetres/degrees: doing so
    // makes projected shadows stick, then jump. Animated casters also invalidate
    // the map while the investigator is still. Static scenes retain caching.
    if (enabled && castShadow && (state.scene.userData.dynamicShadowCasters || lastShadowPosition.current.distanceToSquared(lensPosition) > 1e-10 || lastShadowDirection.current.distanceToSquared(tempVec) > 1e-10)) {
      lastShadowPosition.current.copy(lensPosition);
      lastShadowDirection.current.copy(tempVec);
      lightRef.current.shadow.needsUpdate = true;
      state.gl.shadowMap.needsUpdate = true;
    }

    if (coneRef.current) {
      // The near-field dust cone belongs to the handheld torch viewmodel; hide
      // it while a field instrument occupies the hand so it cannot glow over it.
      coneRef.current.visible = !equipmentInHand;
      coneRef.current.position.copy(lightRef.current.position);
      coneRef.current.quaternion.copy(modelRotation);
      coneRef.current.updateMatrixWorld();
    }

  });

  return (
    <>
      {showModel && (
        <group ref={torchModelRef} name="investigator-flashlight-holder">
          <Suspense fallback={null}>
            <FlashlightModel />
          </Suspense>
        </group>
      )}

      <spotLight
        name="investigator-flashlight-spot"
        ref={lightRef}
        color={color}
        intensity={normalizedIntensity}
        distance={distance}
        angle={angle}
        penumbra={penumbra}
        decay={safeDecay}
        map={useLensCookie ? cookieTexture : null}
        castShadow={castShadow}
        userData={archive ? { archiveDynamicShadow: true } : undefined}
        shadow-camera-near={0.18}
        shadow-camera-far={shadowDistance}
        shadow-camera-fov={64}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.00004}
        shadow-normalBias={0.028}
      />

      <object3D ref={targetRef} />

      <pointLight
        name="investigator-flashlight-bounce"
        ref={bounceLightRef}
        color={bounceColor}
        intensity={bounceIntensity}
        distance={bounceDistance}
        decay={2}
        castShadow={false}
        userData={archive ? { archiveDynamicShadow: true } : undefined}
      />

      {showVolumetricBeam && (
        <mesh ref={coneRef} geometry={coneGeo} name="investigator-flashlight-volumetric-beam">
          <shaderMaterial
            transparent
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            uniforms={beamUniforms}
            vertexShader={`
              varying vec3 vLocalPosition;
              varying vec3 vWorldPosition;
              varying vec3 vBeamOrigin;

              void main() {
                vLocalPosition = position;
                vec4 worldPos = modelMatrix * vec4(position, 1.0);
                vWorldPosition = worldPos.xyz;
                vBeamOrigin = modelMatrix[3].xyz;
                gl_Position = projectionMatrix * viewMatrix * worldPos;
              }
            `}
            fragmentShader={`
              varying vec3 vLocalPosition;
              varying vec3 vWorldPosition;
              varying vec3 vBeamOrigin;

              uniform vec3 uColor;
              uniform float uDistance;
              uniform float uAngle;

              float hash(vec3 p) {
                p = fract(p * vec3(443.897, 441.423, 437.195));
                p += dot(p, p.yxz + 19.19);
                return fract((p.x + p.y) * p.z);
              }

              float noise(vec3 x) {
                vec3 p = floor(x);
                vec3 f = fract(x);
                f = f * f * (3.0 - 2.0 * f);
                return mix(
                  mix(
                    mix(hash(p + vec3(0.0, 0.0, 0.0)), hash(p + vec3(1.0, 0.0, 0.0)), f.x),
                    mix(hash(p + vec3(0.0, 1.0, 0.0)), hash(p + vec3(1.0, 1.0, 0.0)), f.x),
                    f.y
                  ),
                  mix(
                    mix(hash(p + vec3(0.0, 0.0, 1.0)), hash(p + vec3(1.0, 0.0, 1.0)), f.x),
                    mix(hash(p + vec3(0.0, 1.0, 1.0)), hash(p + vec3(1.0, 1.0, 1.0)), f.x),
                    f.y
                  ),
                  f.z
                );
              }

              void main() {
                float distZ = -vLocalPosition.z;
                if (distZ <= 0.05 || distZ >= uDistance) {
                  discard;
                }

                float maxR = distZ * tan(uAngle);
                float currentR = length(vLocalPosition.xy);
                float normR = clamp(currentR / maxR, 0.0, 1.0);

                // Mie forward scattering approximation
                vec3 viewDir = normalize(cameraPosition - vWorldPosition);
                vec3 beamDir = normalize(vWorldPosition - vBeamOrigin);
                float cosTheta = dot(beamDir, viewDir);
                float g = 0.74;
                float phase = (1.0 - g * g) / pow(max(0.01, 1.0 + g * g - 2.0 * g * cosTheta), 1.5) * 0.22;

                float radialAlpha = pow(clamp(1.0 - normR, 0.0, 1.0), 2.2);
                float depthAlpha = exp(-distZ * (1.6 / uDistance));

                float mistNoise = 0.84 + 0.16 * noise(vWorldPosition * 1.25);
                float nearFade = smoothstep(0.08, 0.72, distZ);

                float finalAlpha = radialAlpha * depthAlpha * mistNoise * nearFade * (0.07 + phase * 0.08);
                vec3 finalColor = uColor;
                if (normR > 0.70) {
                  float fringe = smoothstep(0.70, 0.98, normR);
                  finalColor = mix(finalColor, vec3(1.0, 0.86, 0.65), fringe * 0.38);
                }
                gl_FragColor = vec4(finalColor, finalAlpha);
              }
            `}
          />
        </mesh>
      )}
    </>
  );
}

export const InvestigatorFlashlight = FlashlightRig;
export default FlashlightRig;