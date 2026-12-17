"use client";

import {
  forwardRef,
  Suspense,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import FlashlightModel from "@/components/shared/FlashlightModel";
import {
  FLASHLIGHT_LENS_LOCAL,
  HAND_FLASHLIGHT_MOUNT_KEY,
  type InvestigatorHandFlashlightMount,
} from "@/lib/cinematics/flashlightOptics";
import { inputManager } from "@/lib/input/InputManager";
import { getPlayerSimulation } from "@/lib/framework/traversal/PlayerSimulation";
import { computePlayerBodyPose } from "@/lib/framework/traversal/PlayerBodyRig";
import type { PlayerSimulationSnapshot } from "@/lib/framework/traversal/PlayerSimulation";
import {
  PLAYER_HEAD_LAYER,
  playerEyeAnchor,
  resolveEyeAnchorPose,
} from "@/lib/firstPersonCamera/PlayerEyeAnchor";

/**
 * Full-body player character bound to the authoritative player simulation.
 *
 * Loads `/objects/investigator/investigator-surveyor.glb` (`InvestigatorRig`,
 * 53-bone MPFB `game_engine` armature, root `Root`) with the full Mixamo
 * animation library retargeted cleanly in Blender (`scripts/assets/animate_investigator_glb.py`).
 *
 * Runtime invariants:
 *  - Every mesh has `frustumCulled = false` so posed limbs never cull against
 *    bind-pose bounds.
 *  - Frame delta is clamped (`Math.min(rawDelta, 0.05)`) before advancing
 *    `AnimationMixer` so tab-focus pauses never skip or explode poses.
 *  - Single transform owner: locomotion / `PlayerSimulation` owns feet world
 *    position and yaw; `AnimationMixer` owns skeletal pose only. First-person
 *    camera stays decoupled from raw head-bone jitter.
 *  - Clean `crossFadeTo` transitions prune stale zero-weight actions so weights
 *    never accumulate across rapid locomotion state switches.
 *  - First person (`thirdPerson = false`): head-only meshes (hair, beard,
 *    glasses, eyes, eyebrows, eyelashes and the head-weighted skin region
 *    split from `Investigator_Body`) move onto `PLAYER_HEAD_LAYER`, which the
 *    main camera does not draw. Shadow maps and reflection passes enable that
 *    layer so full body shadows/reflections stay intact. The animated `head`
 *    bone world position feeds the shared eye anchor (eye-bridge forward +
 *    look-down clearance offset), so looking straight down shows the jacket
 *    front, shirt placket, hands, trousers and boots, never the collar inside.
 *  - Shadows: every investigator mesh casts (`castShadow`) and opaque
 *    clothing/skin/hair meshes receive (`receiveShadow`); eyes, eyelashes and
 *    glasses never receive, so frame/lens self-shadowing cannot dirty them.
 *    In first person the head stays in the shadow maps at full size (see
 *    `NO_RECEIVE_SHADOW_MESHES` / `onBeforeShadow` below) so the floor/wall
 *    silhouette is a full body, never a headless one.
 */

export const INVESTIGATOR_MODEL_URL = "/objects/investigator/investigator-surveyor.glb";

/** Canonical game clip names baked into `investigator-surveyor.glb`. */
export const INVESTIGATOR_CLIPS = {
  Idle: "BreathingIdle",
  StandingIdle: "Idle",
  Walking: "Walking",
  Jogging: "Jogging",
  Running: "Running",
  CrouchingIdle: "CrouchingIdle",
  CrouchedWalking: "CrouchedWalking",
  Crawling: "Crawling",
  LeftShimmy: "LeftShimmy",
  RightShimmy: "RightShimmy",
  WalkingTurn180: "WalkingTurn180",
  ChangeDirection: "ChangeDirection",
  RunningToTurn: "RunningToTurn",
  StartWalking: "StartWalking",
  StopWalking: "StopWalking",
  StandingToCrouched: "StandingToCrouched",
  CrouchedToStanding: "CrouchedToStanding",
  Jump: "Jump",
  Falling: "Falling",
  FallingToLanding: "FallingToLanding",
  HardLanding: "HardLanding",
  Climbing: "ClimbingUpWall",
  ClimbingLadder: "ClimbingLadder",
  BracedHangShimmy: "BracedHangShimmy",
  BracedHangToCrouch: "BracedHangToCrouch",
  ReachingOut: "ReachingOut",
  ReachingDown: "ReachingDown",
  PickingUp: "PickingUp",
  ButtonPushing: "ButtonPushing",
  PullingLever: "PullingLever",
  OpeningDoorInwards: "OpeningDoorInwards",
  Opening: "Opening",
  SittingIdle: "SittingIdle",
  StandToSit: "StandToSit",
  SitToStand: "SitToStand",
  LookAround: "LookAround",
  LookOverShoulder: "LookOverShoulder",
  WalkingUpTheStairs: "WalkingUpTheStairs",
  RunningUpStairs: "RunningUpStairs",
} as const;

export type InvestigatorClipKey = keyof typeof INVESTIGATOR_CLIPS;

/**
 * Head-only meshes hidden in first-person (`hideHead = true`) so hair, beard,
 * glasses, eyes, eyebrows, and eyelashes never clip into the camera near plane.
 */
const HEAD_ONLY_MESHES: ReadonlySet<string> = new Set([
  "Investigator_Hair",
  "Investigator_Beard",
  "Investigator_Glasses",
  "Investigator_Eyes",
  "Investigator_Eyebrows",
  "Investigator_Eyelashes",
  "Investigator_HeadSkin",
  // Neck-weighted skin split out of Investigator_Body: with the head skin it
  // keeps the exposed neck (and its collar rim) out of the first-person
  // frame during running bob / crawling pitch / steep look-down, while the
  // mesh stays visible to shadow maps on the head layer.
  "Investigator_NeckSkin",
  // Jacket/shirt collar rims split out by neck weighting: these rings sit
  // exactly where a lowered/pitched first-person camera meets the torso
  // (running bob, crawl pitch, sit transitions), so they live on the same
  // culled layer while still casting full shadows.
  "Investigator_JacketCollar",
  "Investigator_ShirtCollar",
]);

/**
 * Split `Investigator_Body` into a head-weighted skin mesh (skull/face) and
 * the remaining body skin (neck, forearms, hands) so only the head region can
 * live on the first-person culled render layer. Both meshes share the cloned
 * skeleton and materials; triangle ownership is decided per triangle from the
 * vertex skin weights (head weight sum >= 0.5).
 */
function splitSkinRegionFromRig(
  rig: THREE.Object3D,
  sourceName: string,
  jointNames: readonly string[],
  outName: string,
  opts?: { threshold?: number; maxAbsBindX?: number; minBindY?: number },
): void {
  const found: THREE.SkinnedMesh[] = [];
  rig.traverse((object) => {
    if (found.length === 0 && object.name === sourceName) {
      const skinned = object as THREE.SkinnedMesh;
      if (skinned.isSkinnedMesh) found.push(skinned);
    }
  });
  const mesh = found[0];
  if (!mesh) return;
  const sourceGeometry = mesh.geometry as THREE.BufferGeometry;
  const skinIndex = sourceGeometry.getAttribute("skinIndex") as THREE.BufferAttribute | undefined;
  const skinWeight = sourceGeometry.getAttribute("skinWeight") as THREE.BufferAttribute | undefined;
  const position = sourceGeometry.getAttribute("position") as THREE.BufferAttribute | undefined;
  if (!skinIndex || !skinWeight || !position || !mesh.skeleton) return;
  const bones = mesh.skeleton.bones;
  const headJointIndices = new Set<number>();
  for (let i = 0; i < bones.length; i++) {
    if (bones[i] && jointNames.includes(bones[i].name)) headJointIndices.add(i);
  }
  if (headJointIndices.size === 0) return;

  // Clone the geometry first: SkeletonUtils.clone shares geometry with the
  // loaded GLB scene, and we replace its index below.
  const geometry = sourceGeometry.clone();
  mesh.geometry = geometry;
  const vertexCount = position.count;
  const headWeight = new Float32Array(vertexCount);
  for (let v = 0; v < vertexCount; v++) {
    let hw = 0;
    for (let k = 0; k < 4; k++) {
      const joint = skinIndex.getComponent(v, k);
      if (headJointIndices.has(joint)) hw += skinWeight.getComponent(v, k);
    }
    headWeight[v] = hw;
  }

  const sourceIndex = geometry.getIndex();
  const triCount = sourceIndex ? sourceIndex.count / 3 : vertexCount / 3;
  const bodyIndices: number[] = [];
  const headIndices: number[] = [];
  for (let t = 0; t < triCount; t++) {
    const a = sourceIndex ? sourceIndex.getX(t * 3) : t * 3;
    const b = sourceIndex ? sourceIndex.getX(t * 3 + 1) : t * 3 + 1;
    const c = sourceIndex ? sourceIndex.getX(t * 3 + 2) : t * 3 + 2;
    const headShare = (headWeight[a] + headWeight[b] + headWeight[c]) / 3;
    let inRegion = headShare >= (opts?.threshold ?? 0.5);
    if (inRegion && (opts?.maxAbsBindX !== undefined || opts?.minBindY !== undefined)) {
      // Optional bind-space guard so garment splits only take the neck ring
      // (near the body axis, high on the torso), never shoulder caps whose
      // clavicle/neck blend weights would otherwise qualify.
      const cx = (position.getX(a) + position.getX(b) + position.getX(c)) / 3;
      const cy = (position.getY(a) + position.getY(b) + position.getY(c)) / 3;
      if (opts.maxAbsBindX !== undefined && Math.abs(cx) > opts.maxAbsBindX) inRegion = false;
      if (opts.minBindY !== undefined && cy < opts.minBindY) inRegion = false;
    }
    const target = inRegion ? headIndices : bodyIndices;
    target.push(a, b, c);
  }
  if (headIndices.length === 0 || bodyIndices.length === 0) return;

  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(bodyIndices), 1));
  const headGeometry = new THREE.BufferGeometry();
  for (const attributeName of Object.keys(geometry.attributes)) {
    const attribute = geometry.getAttribute(attributeName);
    if (attribute) headGeometry.setAttribute(attributeName, attribute);
  }
  headGeometry.setIndex(new THREE.BufferAttribute(new Uint32Array(headIndices), 1));
  const headMesh = new THREE.SkinnedMesh(headGeometry, mesh.material);
  headMesh.name = outName;
  headMesh.position.copy(mesh.position);
  headMesh.quaternion.copy(mesh.quaternion);
  headMesh.scale.copy(mesh.scale);
  headMesh.bindMode = mesh.bindMode;
  headMesh.bind(mesh.skeleton, mesh.bindMatrix);
  headMesh.bindMatrix.copy(mesh.bindMatrix);
  headMesh.bindMatrixInverse.copy(mesh.bindMatrixInverse);
  headMesh.frustumCulled = false;
  headMesh.castShadow = mesh.castShadow;
  headMesh.receiveShadow = mesh.receiveShadow;
  headMesh.renderOrder = mesh.renderOrder;
  mesh.parent?.add(headMesh);
}

/**
 * Meshes that must never receive shadows: specular/transparent eye and lens
 * surfaces shadow-acne badly and collect dark bands from the glasses frame
 * and brow. `Investigator_Glasses` carries both `Mat_GlassesFrame` and the
 * BLEND `Mat_GlassesLens` primitives, so the mesh-level opt-out covers the
 * lens material as well. Every other investigator mesh (body/skin, jacket,
 * shirt, trousers, boots, hair, eyebrows, beard) receives when the rig's
 * `receiveShadow` prop is set.
 */
const NO_RECEIVE_SHADOW_MESHES: ReadonlySet<string> = new Set([
  "Investigator_Eyes",
  "Investigator_Eyelashes",
  "Investigator_Glasses",
]);

/**
 * GLTFLoader splits multi-primitive meshes into suffixed children
 * (`Investigator_Glasses_1` = frame primitive, `Investigator_Glasses_2` =
 * `Mat_GlassesLens` primitive, under an `Investigator_Glasses` group), so
 * set membership must also match the `<base>_<n>` child names.
 */
function nameMatchesAnyMesh(name: string, bases: ReadonlySet<string>): boolean {
  for (const base of bases) {
    if (name === base || name.startsWith(`${base}_`)) return true;
  }
  return false;
}

const isHeadOnlyMesh = (name: string) => nameMatchesAnyMesh(name, HEAD_ONLY_MESHES);
const isNoReceiveShadowMesh = (name: string) =>
  nameMatchesAnyMesh(name, NO_RECEIVE_SHADOW_MESHES);

/**
 * Yaw between simulation heading (-Z at yaw 0) and glTF forward (+Z at yaw 0).
 */
const MODEL_YAW_OFFSET = Math.PI;
const FADE_SECONDS = 0.22;
const MAX_MIXER_DELTA = 0.05;

const WALK_NOMINAL_SPEED = 1.65;
const JOG_NOMINAL_SPEED = 2.4;
const RUN_NOMINAL_SPEED = 3.6;
const CROUCH_NOMINAL_SPEED = 0.85;
const CRAWL_NOMINAL_SPEED = 0.5;

interface DesiredAnimation {
  clip: string;
  timeScale: number;
  loop: boolean;
}

export interface InvestigatorPlayOptions {
  loop?: boolean;
  timeScale?: number;
}

export interface InvestigatorRigHandle {
  play: (name: string, fadeDuration?: number, options?: InvestigatorPlayOptions) => boolean;
  setTimeScale: (scale: number) => void;
  setTime: (seconds: number) => void;
  getCurrentClip: () => string | null;
  getClips: () => string[];
  getTime: () => number;
  getWeight: () => number;
  getActiveActionCount: () => number;
  getActionWeights: () => Record<string, number>;
}

export interface InvestigatorRigProps {
  modelUrl?: string;
  initialClip?: string;
  castShadow?: boolean;
  receiveShadow?: boolean;
  hideHead?: boolean;
  /** Mount handheld flashlight prop to `hand_r` and curl right-hand grip. Default true. */
  equipFlashlight?: boolean;
  /** Explicit lit override (used by /dev/character preview). Omit in gameplay to read FlashlightRig state. */
  torchLit?: boolean;
  /** Aim stabilization source: `"camera"` follows live R3F camera pitch/yaw; `"forward"` aims forward in preview. */
  aimSource?: "camera" | "forward";
  /** Publish the animated head bone to the first-person eye anchor. */
  publishEyeAnchor?: boolean;
  /** Optional parent sync hook invoked once per frame before mixer/IK updates. */
  onBeforeStep?: (delta: number) => void;
  onReady?: () => void;
}

/**
 * Local mount inside `hand_r` placing the flashlight cylinder cleanly across
 * the right palm crease with the bezel exiting the thumb/index web.
 */
const HAND_TORCH_LOCAL_POS = new THREE.Vector3(0.025, 0.095, 0.043);
const HAND_TORCH_BARREL_DIR_LOCAL = new THREE.Vector3(0.86, 0.44, 0.25).normalize();
const HAND_TORCH_UP_PREF_LOCAL = new THREE.Vector3(-0.32, 0.20, 0.92).normalize();
const HAND_TORCH_LOCAL_QUAT = (() => {
  const back = HAND_TORCH_BARREL_DIR_LOCAL.clone().negate();
  const up = HAND_TORCH_UP_PREF_LOCAL.clone()
    .addScaledVector(back, -HAND_TORCH_UP_PREF_LOCAL.dot(back))
    .normalize();
  const right = new THREE.Vector3().crossVectors(up, back).normalize();
  up.crossVectors(back, right).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(right, up, back),
  );
})();
const HAND_TORCH_LOCAL_QUAT_INV = HAND_TORCH_LOCAL_QUAT.clone().invert();
/**
 * Relaxed-grip wrist roll (radians) about the aim/beam axis, applied to the
 * IK hand target: rotates the palm from the pronated solve pose toward a
 * thumb-up/medial-palm carry without deflecting the beam direction.
 */
const HAND_AIM_ROLL = -0.65;
/**
 * Holstered crawl pose: the carried grip retracted 11 cm back along the
 * barrel axis toward the wrist/forearm. Blended by `crawlTuck` so the prop
 * lowers into the fist (hands-and-knees) and rises back out smoothly on
 * return to crouch/idle/walk instead of popping at a visibility threshold.
 */
const HAND_TORCH_TUCKED_LOCAL_POS = HAND_TORCH_LOCAL_POS.clone().addScaledVector(
  HAND_TORCH_BARREL_DIR_LOCAL,
  -0.11,
);

/** Right-hand finger grip pose offsets (Euler XYZ applied on top of rest quaternions). */
const FINGER_GRIP_OFFSETS: ReadonlyArray<{ bone: string; euler: [number, number, number] }> = [
  { bone: "thumb_01_r", euler: [0.14, -0.48, 0.34] },
  { bone: "thumb_02_r", euler: [0.30, 0.05, 0.05] },
  { bone: "thumb_03_r", euler: [0.25, 0.0, 0.0] },
  { bone: "index_01_r", euler: [0.85, 0.0, 0.0] },
  { bone: "index_02_r", euler: [1.05, 0.0, 0.0] },
  { bone: "index_03_r", euler: [0.78, 0.0, 0.0] },
  { bone: "middle_01_r", euler: [0.95, 0.0, 0.0] },
  { bone: "middle_02_r", euler: [1.12, 0.0, 0.0] },
  { bone: "middle_03_r", euler: [0.82, 0.0, 0.0] },
  { bone: "ring_01_r", euler: [0.96, 0.0, 0.0] },
  { bone: "ring_02_r", euler: [1.10, 0.0, 0.0] },
  { bone: "ring_03_r", euler: [0.80, 0.0, 0.0] },
  { bone: "pinky_01_r", euler: [0.90, 0.0, 0.0] },
  { bone: "pinky_02_r", euler: [1.05, 0.0, 0.0] },
  { bone: "pinky_03_r", euler: [0.75, 0.0, 0.0] },
];

const FINGER_GRIP_QUATS: ReadonlyArray<{ bone: string; q: THREE.Quaternion }> =
  FINGER_GRIP_OFFSETS.map(({ bone, euler }) => ({
    bone,
    q: new THREE.Quaternion().setFromEuler(new THREE.Euler(euler[0], euler[1], euler[2], "XYZ")),
  }));

interface ArmRigRefs {
  clavicle: THREE.Object3D;
  upperarm: THREE.Object3D;
  lowerarm: THREE.Object3D;
  hand: THREE.Object3D;
  restClavicleLocalQuat: THREE.Quaternion;
  restUpperLocalQuat: THREE.Quaternion;
  restLowerLocalQuat: THREE.Quaternion;
  upperAxisLocal: THREE.Vector3;
  lowerAxisLocal: THREE.Vector3;
  l1: number;
  l2: number;
}

interface FingerBoneEntry {
  bone: THREE.Object3D;
  restLocalQuat: THREE.Quaternion;
  gripDeltaQuat: THREE.Quaternion;
}

interface AimScratch {
  camWorldPos: THREE.Vector3;
  camWorldQuat: THREE.Quaternion;
  aimWorldQuat: THREE.Quaternion;
  aimForward: THREE.Vector3;
  aimRight: THREE.Vector3;
  aimUp: THREE.Vector3;
  desiredHandPos: THREE.Vector3;
  shoulderPos: THREE.Vector3;
  toTarget: THREE.Vector3;
  dirST: THREE.Vector3;
  poleRaw: THREE.Vector3;
  poleOrtho: THREE.Vector3;
  elbowPos: THREE.Vector3;
  clavicleWorldQuat: THREE.Quaternion;
  refUpperWorldQuat: THREE.Quaternion;
  curUpperDir: THREE.Vector3;
  targetUpperDir: THREE.Vector3;
  qSwing: THREE.Quaternion;
  targetUpperWorldQuat: THREE.Quaternion;
  targetUpperLocalQuat: THREE.Quaternion;
  upperWorldQuat: THREE.Quaternion;
  refLowerWorldQuat: THREE.Quaternion;
  curLowerDir: THREE.Vector3;
  targetLowerDir: THREE.Vector3;
  targetLowerWorldQuat: THREE.Quaternion;
  targetLowerLocalQuat: THREE.Quaternion;
  rollQuat: THREE.Quaternion;
  lowerWorldQuat: THREE.Quaternion;
  targetHandWorldQuat: THREE.Quaternion;
  targetHandLocalQuat: THREE.Quaternion;
  animQuat: THREE.Quaternion;
  gripTargetQuat: THREE.Quaternion;
  rigWorldPos: THREE.Vector3;
  rigWorldQuat: THREE.Quaternion;
  rigScale: THREE.Vector3;
  lookMat: THREE.Matrix4;
  worldTarget: THREE.Vector3;
  upVec: THREE.Vector3;
}

function createAimScratch(): AimScratch {
  return {
    camWorldPos: new THREE.Vector3(),
    camWorldQuat: new THREE.Quaternion(),
    aimWorldQuat: new THREE.Quaternion(),
    aimForward: new THREE.Vector3(),
    aimRight: new THREE.Vector3(),
    aimUp: new THREE.Vector3(),
    desiredHandPos: new THREE.Vector3(),
    shoulderPos: new THREE.Vector3(),
    toTarget: new THREE.Vector3(),
    dirST: new THREE.Vector3(),
    poleRaw: new THREE.Vector3(),
    poleOrtho: new THREE.Vector3(),
    elbowPos: new THREE.Vector3(),
    clavicleWorldQuat: new THREE.Quaternion(),
    refUpperWorldQuat: new THREE.Quaternion(),
    curUpperDir: new THREE.Vector3(),
    targetUpperDir: new THREE.Vector3(),
    qSwing: new THREE.Quaternion(),
    targetUpperWorldQuat: new THREE.Quaternion(),
    targetUpperLocalQuat: new THREE.Quaternion(),
    upperWorldQuat: new THREE.Quaternion(),
    refLowerWorldQuat: new THREE.Quaternion(),
    curLowerDir: new THREE.Vector3(),
    targetLowerDir: new THREE.Vector3(),
    targetLowerWorldQuat: new THREE.Quaternion(),
    targetLowerLocalQuat: new THREE.Quaternion(),
    rollQuat: new THREE.Quaternion(),
    lowerWorldQuat: new THREE.Quaternion(),
    targetHandWorldQuat: new THREE.Quaternion(),
    targetHandLocalQuat: new THREE.Quaternion(),
    animQuat: new THREE.Quaternion(),
    gripTargetQuat: new THREE.Quaternion(),
    rigWorldPos: new THREE.Vector3(),
    rigWorldQuat: new THREE.Quaternion(),
    rigScale: new THREE.Vector3(),
    lookMat: new THREE.Matrix4(),
    worldTarget: new THREE.Vector3(),
    upVec: new THREE.Vector3(0, 1, 0),
  };
}

export const InvestigatorRig = forwardRef<InvestigatorRigHandle, InvestigatorRigProps>(
  function InvestigatorRig(
    {
      modelUrl = INVESTIGATOR_MODEL_URL,
      initialClip = INVESTIGATOR_CLIPS.Idle,
      castShadow = true,
      receiveShadow = true,
      hideHead = true,
      equipFlashlight = true,
      torchLit,
      aimSource = "camera",
      publishEyeAnchor = false,
      onBeforeStep,
      onReady,
    },
    ref,
  ) {
    const gltf = useGLTF(modelUrl);
    const { scene, camera, gl } = useThree();
    const rig = useMemo(() => {
      const cloned = cloneSkeleton(gltf.scene) as THREE.Group;
      splitSkinRegionFromRig(cloned, "Investigator_Body", ["head"], "Investigator_HeadSkin");
      splitSkinRegionFromRig(cloned, "Investigator_Body", ["neck_01"], "Investigator_NeckSkin", {
        threshold: 0.4,
      });
      // Garment collar rims: neck-blended triangles near the body axis at
      // neck height. These are the rings that visually intrude into a
      // lowered/pitched first-person view; on the head layer they vanish
      // from the FP camera while remaining in shadow maps and third person.
      splitSkinRegionFromRig(cloned, "Investigator_Jacket", ["neck_01", "head"], "Investigator_JacketCollar", {
        threshold: 0.35,
        maxAbsBindX: 0.13,
        minBindY: 1.48,
      });
      splitSkinRegionFromRig(cloned, "Investigator_Shirt", ["neck_01", "head"], "Investigator_ShirtCollar", {
        threshold: 0.35,
        maxAbsBindX: 0.13,
        minBindY: 1.48,
      });
      return cloned;
    }, [gltf.scene]);
    const animations = useMemo(() => gltf.animations ?? [], [gltf.animations]);

    const mixerRef = useRef<THREE.AnimationMixer | null>(null);
    const actionsRef = useRef<Record<string, THREE.AnimationAction>>({});
    const currentRef = useRef<THREE.AnimationAction | null>(null);
    const currentNameRef = useRef<string | null>(null);
    const timeScaleRef = useRef(1);
    const headBoneRef = useRef<THREE.Object3D | null>(null);
    const armRefsRef = useRef<ArmRigRefs | null>(null);
    const fingerEntriesRef = useRef<FingerBoneEntry[]>([]);
    const torchMountGroupRef = useRef<THREE.Group | null>(null);
    const torchWrapperRef = useRef<THREE.Group | null>(null);
    const emitterMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
    const lensGlassMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
    const resolvedTorchModelRef = useRef<THREE.Object3D | null>(null);
    const emitterStateRef = useRef<{ level: number; lit: boolean }>({ level: 0, lit: false });

    const hideHeadRef = useRef(hideHead);
    hideHeadRef.current = hideHead;
    const equipFlashlightRef = useRef(equipFlashlight);
    equipFlashlightRef.current = equipFlashlight;
    const torchLitRef = useRef(torchLit);
    torchLitRef.current = torchLit;
    const aimSourceRef = useRef(aimSource);
    aimSourceRef.current = aimSource;
    const publishEyeAnchorRef = useRef(publishEyeAnchor);
    publishEyeAnchorRef.current = publishEyeAnchor;
    const onBeforeStepRef = useRef(onBeforeStep);
    onBeforeStepRef.current = onBeforeStep;

    const dampedAimQuatRef = useRef(new THREE.Quaternion());
    const hasAimInitRef = useRef(false);
    const aimWeightRef = useRef(0);
    const crawlTuckRef = useRef(0);
    const gripWeightRef = useRef(0);
    const lastSyncFrameRef = useRef(-1);
    const scratchRef = useRef<AimScratch | null>(null);
    if (!scratchRef.current) scratchRef.current = createAimScratch();

    const mountDataRef = useRef<InvestigatorHandFlashlightMount>({
      active: false,
      carried: true,
      tucked: false,
      tuckAmount: 0,
      worldPosition: new THREE.Vector3(),
      lensWorldPosition: new THREE.Vector3(),
      targetWorldPosition: new THREE.Vector3(),
      worldQuaternion: new THREE.Quaternion(),
    });

    const stepRigAndMountRef = useRef<(delta: number) => void>(() => {});

    useEffect(() => {
      const byName = new Map<string, THREE.Object3D>();
      let headBone: THREE.Object3D | null = null;
      rig.traverse((object) => {
        if (object.name) byName.set(object.name, object);
        if (object.name === "head") headBone = object;
        const mesh = object as THREE.Mesh & { isSkinnedMesh?: boolean };
        if (!mesh.isMesh) return;
        // Skinned bounds use bind-pose AABB; disabling culling keeps limbs visible when posed.
        mesh.frustumCulled = false;
        // Full-body shadows in both camera modes; head meshes stay on their own
        // render layer and are restored for shadow maps by the shadow wrapper.
        mesh.castShadow = castShadow;
        mesh.receiveShadow =
          receiveShadow && !isNoReceiveShadowMesh(mesh.name);
      });
      headBoneRef.current = headBone;

      const clavicle = byName.get("clavicle_r");
      const upperarm = byName.get("upperarm_r");
      const lowerarm = byName.get("lowerarm_r");
      const hand = byName.get("hand_r");
      if (clavicle && upperarm && lowerarm && hand) {
        const l1 = lowerarm.position.length();
        const l2 = hand.position.length();
        armRefsRef.current = {
          clavicle,
          upperarm,
          lowerarm,
          hand,
          restClavicleLocalQuat: clavicle.quaternion.clone(),
          restUpperLocalQuat: upperarm.quaternion.clone(),
          restLowerLocalQuat: lowerarm.quaternion.clone(),
          upperAxisLocal: lowerarm.position.clone().normalize(),
          lowerAxisLocal: hand.position.clone().normalize(),
          l1: l1 > 0.05 ? l1 : 0.256,
          l2: l2 > 0.05 ? l2 : 0.262,
        };
      } else {
        armRefsRef.current = null;
      }

      const fingers: FingerBoneEntry[] = [];
      for (const { bone: boneName, q } of FINGER_GRIP_QUATS) {
        const bone = byName.get(boneName);
        if (bone) {
          fingers.push({
            bone,
            restLocalQuat: bone.quaternion.clone(),
            gripDeltaQuat: q,
          });
        }
      }
      fingerEntriesRef.current = fingers;

      if (hand && torchMountGroupRef.current) {
        hand.add(torchMountGroupRef.current);
        torchMountGroupRef.current.position.copy(HAND_TORCH_LOCAL_POS);
        torchMountGroupRef.current.quaternion.copy(HAND_TORCH_LOCAL_QUAT);
      }

      const mixer = new THREE.AnimationMixer(rig);
      mixerRef.current = mixer;

      const map: Record<string, THREE.AnimationAction> = {};
      for (const clip of animations) {
        const action = mixer.clipAction(clip);
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.setEffectiveWeight(0);
        map[clip.name] = action;
      }
      actionsRef.current = map;

      const startName = map[initialClip]
        ? initialClip
        : map[INVESTIGATOR_CLIPS.Idle]
          ? INVESTIGATOR_CLIPS.Idle
          : (animations[0]?.name ?? null);
      if (startName && map[startName]) {
        const initial = map[startName];
        initial.reset();
        initial.enabled = true;
        initial.setEffectiveTimeScale(1);
        initial.setEffectiveWeight(1);
        initial.play();
        currentRef.current = initial;
        currentNameRef.current = startName;
      }

      const mount = mountDataRef.current;
      mount.active = equipFlashlightRef.current;
      mount.sync = (d: number) => stepRigAndMountRef.current(d);
      mount.setEmitterOutput = (level: number, lit: boolean) => {
        emitterStateRef.current.level = level;
        emitterStateRef.current.lit = lit;
      };
      (scene.userData as Record<string, unknown>)[HAND_FLASHLIGHT_MOUNT_KEY] = mount;

      onReady?.();

      return () => {
        if (torchMountGroupRef.current?.parent) {
          torchMountGroupRef.current.parent.remove(torchMountGroupRef.current);
        }
        mount.active = false;
        mount.sync = undefined;
        mount.setEmitterOutput = undefined;
        const userData = scene.userData as Record<string, unknown>;
        if (userData[HAND_FLASHLIGHT_MOUNT_KEY] === mount) {
          delete userData[HAND_FLASHLIGHT_MOUNT_KEY];
        }
        resolvedTorchModelRef.current = null;
        emitterMatRef.current = null;
        lensGlassMatRef.current = null;

        mixer.stopAllAction();
        mixer.uncacheRoot(rig);
        mixerRef.current = null;
        actionsRef.current = {};
        currentRef.current = null;
        currentNameRef.current = null;
        headBoneRef.current = null;
        playerEyeAnchor.deactivate();
        armRefsRef.current = null;
        fingerEntriesRef.current = [];
      };
      // Initial clip is mount-time only; runtime switching goes through `ref.play()`.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rig, animations, castShadow, receiveShadow, scene]);

    // First-person head culling by render layer: head-only meshes move to
    // PLAYER_HEAD_LAYER, which the main view camera (layer 0) never draws.
    // They stay visible and castShadow, so shadows/reflections remain complete.
    useEffect(() => {
      rig.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        const isHeadMesh =
          isHeadOnlyMesh(mesh.name) ||
          (mesh.parent ? isHeadOnlyMesh(mesh.parent.name) : false);
        if (!isHeadMesh) return;
        mesh.visible = true;
        if (hideHead) {
          mesh.layers.set(PLAYER_HEAD_LAYER);
        } else {
          mesh.layers.set(0);
        }
      });
      if (hideHead) camera.layers.disable(PLAYER_HEAD_LAYER);
    }, [rig, hideHead, camera]);

    // Three's shadow pass prunes casters by the view camera's layer mask, so
    // expose PLAYER_HEAD_LAYER to the shadow map render only. The head keeps
    // casting full shadows while staying invisible to the main camera.
    useEffect(() => {
      const shadowMap = gl.shadowMap as unknown as {
        render: (lights: unknown[], scene: THREE.Scene, camera: THREE.Camera) => void;
      };
      const originalRender = shadowMap.render;
      const wrappedRender = function (
        this: unknown,
        lights: unknown[],
        targetScene: THREE.Scene,
        renderCamera: THREE.Camera,
      ) {
        const prevMask = renderCamera.layers.mask;
        renderCamera.layers.enable(PLAYER_HEAD_LAYER);
        try {
          originalRender.call(this ?? shadowMap, lights, targetScene, renderCamera);
        } finally {
          renderCamera.layers.mask = prevMask;
        }
      };
      shadowMap.render = wrappedRender as typeof shadowMap.render;
      return () => {
        if (shadowMap.render === (wrappedRender as typeof shadowMap.render)) {
          shadowMap.render = originalRender;
        }
      };
    }, [gl]);

    stepRigAndMountRef.current = (rawDelta: number) => {
      const mixer = mixerRef.current;
      if (!mixer) return;
      const frameId = gl.info.render.frame;
      if (lastSyncFrameRef.current === frameId) return;
      lastSyncFrameRef.current = frameId;

      const delta = Math.min(Math.max(rawDelta, 0), MAX_MIXER_DELTA);
      onBeforeStepRef.current?.(delta);
      mixer.update(delta);

      const scratch = scratchRef.current!;
      const clipName = currentNameRef.current ?? "";
      const simSnap = aimSourceRef.current === "camera" ? getPlayerSimulation().snapshot() : null;
      const isCrawling =
        simSnap?.state === "crawl" ||
        clipName === INVESTIGATOR_CLIPS.Crawling ||
        clipName.toLowerCase().includes("crawl");
      const surveyOpen =
        aimSourceRef.current === "camera" && inputManager.getContext() === "SURVEY";
      const explicitTorch = torchLitRef.current;
      const torchEnabled =
        explicitTorch !== undefined
          ? explicitTorch
          : Boolean(
              (window as unknown as { __stElmoFlashlightOn?: boolean }).__stElmoFlashlightOn,
            );

      const targetCrawlTuck = isCrawling ? 1 : 0;
      crawlTuckRef.current = THREE.MathUtils.damp(
        crawlTuckRef.current,
        targetCrawlTuck,
        10,
        delta,
      );
      const crawlTuck = crawlTuckRef.current;
      const carried = equipFlashlightRef.current && !surveyOpen;
      const targetAimWeight = carried && torchEnabled && !isCrawling ? 1 : 0;
      aimWeightRef.current = THREE.MathUtils.damp(
        aimWeightRef.current,
        targetAimWeight,
        11,
        delta,
      );
      const aimWeight = aimWeightRef.current;
      const targetGripWeight = carried ? Math.max(0, 1 - crawlTuck * 1.3) : 0;
      gripWeightRef.current = THREE.MathUtils.damp(
        gripWeightRef.current,
        targetGripWeight,
        14,
        delta,
      );
      const gripWeight = gripWeightRef.current;

      rig.updateMatrixWorld(true);

      const arms = armRefsRef.current;
      if (arms) {
        if (aimSourceRef.current === "camera") {
          camera.getWorldPosition(scratch.camWorldPos);
          camera.getWorldQuaternion(scratch.camWorldQuat);
          if (!hasAimInitRef.current) {
            dampedAimQuatRef.current.copy(scratch.camWorldQuat);
            hasAimInitRef.current = true;
          } else {
            const slerpAlpha = 1 - Math.exp(-15 * delta);
            dampedAimQuatRef.current.slerp(scratch.camWorldQuat, slerpAlpha);
          }
          scratch.aimWorldQuat.copy(dampedAimQuatRef.current);
          scratch.aimForward.set(0, 0, -1).applyQuaternion(scratch.aimWorldQuat);
          scratch.aimRight.set(1, 0, 0).applyQuaternion(scratch.aimWorldQuat);
          scratch.aimUp.set(0, 1, 0).applyQuaternion(scratch.aimWorldQuat);

          // Relaxed hip-height carry in camera space: hand sits low beside
          // the torso (elbow bent, forearm forward) instead of raised across
          // the chest, so the wrist stays neutral and the torch barrel remains
          // visible in the lower-right periphery without crowding center vision.
          scratch.desiredHandPos
            .copy(scratch.camWorldPos)
            .addScaledVector(scratch.aimRight, 0.22)
            .addScaledVector(scratch.aimUp, -0.19)
            .addScaledVector(scratch.aimForward, 0.4);
        } else {
          // Preview stage ("/dev/character"): aim horizontally straight forward in
          // rig space (+Z local = character facing direction) at lower-chest height.
          rig.matrixWorld.decompose(scratch.rigWorldPos, scratch.rigWorldQuat, scratch.rigScale);
          scratch.aimForward.set(0, 0, 1).applyQuaternion(scratch.rigWorldQuat).normalize();
          scratch.aimForward.y -= 0.04;
          scratch.aimForward.normalize();
          scratch.worldTarget
            .copy(scratch.rigWorldPos)
            .addScaledVector(scratch.aimForward, 12);
          scratch.aimRight.crossVectors(scratch.aimForward, scratch.upVec).normalize();
          scratch.aimUp.crossVectors(scratch.aimRight, scratch.aimForward).normalize();
          // Set aimWorldQuat using -Z = aimForward (matching Three.js camera convention).
          scratch.lookMat.makeBasis(
            scratch.aimRight,
            scratch.aimUp,
            scratch.aimForward.clone().negate(),
          );
          scratch.aimWorldQuat.setFromRotationMatrix(scratch.lookMat);

          arms.upperarm.getWorldPosition(scratch.shoulderPos);
          scratch.desiredHandPos
            .copy(scratch.shoulderPos)
            .addScaledVector(scratch.aimRight, 0.1)
            .addScaledVector(scratch.aimUp, -0.36)
            .addScaledVector(scratch.aimForward, 0.34);
        }

        if (aimWeight > 0.002) {
          // Damp clavicle walk swing while keeping shoulder aligned with posture.
          arms.clavicle.quaternion.slerp(arms.restClavicleLocalQuat, aimWeight * 0.68);
          arms.clavicle.updateMatrixWorld(true);

          arms.upperarm.getWorldPosition(scratch.shoulderPos);
          scratch.toTarget.subVectors(scratch.desiredHandPos, scratch.shoulderPos);
          const rawDist = scratch.toTarget.length();
          const minReach = Math.max(0.18, Math.abs(arms.l1 - arms.l2) + 0.04);
          const maxReach = (arms.l1 + arms.l2) * 0.96;
          const d = THREE.MathUtils.clamp(rawDist, minReach, maxReach);
          if (rawDist > 1e-5) {
            scratch.dirST.copy(scratch.toTarget).multiplyScalar(1 / rawDist);
          } else {
            scratch.dirST.copy(scratch.aimForward);
          }

          // Analytical 2-bone law of cosines elbow solution.
          const l1Sq = arms.l1 * arms.l1;
          const l2Sq = arms.l2 * arms.l2;
          const cosAlpha = THREE.MathUtils.clamp(
            (l1Sq + d * d - l2Sq) / (2 * arms.l1 * d),
            -1,
            1,
          );
          const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

          scratch.poleRaw
            .set(0, 0, 0)
            .addScaledVector(scratch.aimUp, -0.86)
            .addScaledVector(scratch.aimRight, 0.42)
            .addScaledVector(scratch.aimForward, -0.26);
          scratch.poleOrtho
            .copy(scratch.poleRaw)
            .addScaledVector(scratch.dirST, -scratch.poleRaw.dot(scratch.dirST));
          if (scratch.poleOrtho.lengthSq() < 1e-5) {
            scratch.poleOrtho.copy(scratch.aimUp).negate();
          } else {
            scratch.poleOrtho.normalize();
          }

          scratch.elbowPos
            .copy(scratch.shoulderPos)
            .addScaledVector(scratch.dirST, arms.l1 * cosAlpha)
            .addScaledVector(scratch.poleOrtho, arms.l1 * sinAlpha);

          // Upperarm world rotation from rest orientation aligned to S -> E.
          arms.clavicle.getWorldQuaternion(scratch.clavicleWorldQuat);
          scratch.refUpperWorldQuat
            .copy(scratch.clavicleWorldQuat)
            .multiply(arms.restUpperLocalQuat);
          scratch.curUpperDir
            .copy(arms.upperAxisLocal)
            .applyQuaternion(scratch.refUpperWorldQuat)
            .normalize();
          scratch.targetUpperDir.subVectors(scratch.elbowPos, scratch.shoulderPos).normalize();
          scratch.qSwing.setFromUnitVectors(scratch.curUpperDir, scratch.targetUpperDir);
          scratch.targetUpperWorldQuat
            .copy(scratch.qSwing)
            .multiply(scratch.refUpperWorldQuat);
          scratch.targetUpperLocalQuat
            .copy(scratch.clavicleWorldQuat)
            .invert()
            .multiply(scratch.targetUpperWorldQuat);
          arms.upperarm.quaternion.slerp(scratch.targetUpperLocalQuat, aimWeight);
          arms.upperarm.updateMatrixWorld(true);

          // Lowerarm world rotation from rest orientation aligned to E -> T.
          arms.upperarm.getWorldQuaternion(scratch.upperWorldQuat);
          scratch.refLowerWorldQuat
            .copy(scratch.upperWorldQuat)
            .multiply(arms.restLowerLocalQuat);
          scratch.curLowerDir
            .copy(arms.lowerAxisLocal)
            .applyQuaternion(scratch.refLowerWorldQuat)
            .normalize();
          scratch.targetLowerDir
            .copy(scratch.shoulderPos)
            .addScaledVector(scratch.dirST, d)
            .sub(scratch.elbowPos)
            .normalize();
          scratch.qSwing.setFromUnitVectors(scratch.curLowerDir, scratch.targetLowerDir);
          scratch.targetLowerWorldQuat
            .copy(scratch.qSwing)
            .multiply(scratch.refLowerWorldQuat);
          scratch.targetLowerLocalQuat
            .copy(scratch.upperWorldQuat)
            .invert()
            .multiply(scratch.targetLowerWorldQuat);
          arms.lowerarm.quaternion.slerp(scratch.targetLowerLocalQuat, aimWeight);
          arms.lowerarm.updateMatrixWorld(true);

          // Hand wrist aligned so torch -Z aims straight down damped aimWorldQuat,
          // then rolled about the beam axis into a relaxed anatomical grip
          // (thumb up, palm medially, neutral wrist). Rolling about the aim
          // forward axis rotates the hand/mount around the barrel direction,
          // so the beam stays exactly on the damped aim while the forearm and
          // wrist avoid the pronated twist the un-rolled solve produced.
          arms.lowerarm.getWorldQuaternion(scratch.lowerWorldQuat);
          scratch.targetHandWorldQuat
            .copy(scratch.aimWorldQuat)
            .multiply(HAND_TORCH_LOCAL_QUAT_INV);
          scratch.rollQuat.setFromAxisAngle(scratch.aimForward, HAND_AIM_ROLL);
          scratch.targetHandWorldQuat.premultiply(scratch.rollQuat);
          scratch.targetHandLocalQuat
            .copy(scratch.lowerWorldQuat)
            .invert()
            .multiply(scratch.targetHandWorldQuat);
          arms.hand.quaternion.slerp(scratch.targetHandLocalQuat, aimWeight);
        }

        // Pose right-hand fingers cleanly around cylindrical grip.
        if (gripWeight > 0.002) {
          for (const entry of fingerEntriesRef.current) {
            scratch.gripTargetQuat
              .copy(entry.restLocalQuat)
              .multiply(entry.gripDeltaQuat);
            entry.bone.quaternion.slerp(scratch.gripTargetQuat, gripWeight);
          }
        }

        rig.updateMatrixWorld(true);
      }

      // Publish the animated head bone world position for the first-person
      // eye-anchor system (main first-person camera only).
      const headBone = headBoneRef.current;
      if (
        headBone &&
        hideHeadRef.current &&
        publishEyeAnchorRef.current &&
        simSnap?.worldId
      ) {
        rig.updateMatrixWorld(true);
        headBone.getWorldPosition(scratch.camWorldPos);
        playerEyeAnchor.publish(
          scratch.camWorldPos.x,
          scratch.camWorldPos.y,
          scratch.camWorldPos.z,
          resolveEyeAnchorPose(simSnap.state, simSnap.crouched),
          simSnap.pose.y,
        );
      } else {
        playerEyeAnchor.deactivate();
      }

      const torchMountGroup = torchMountGroupRef.current;
      const mount = mountDataRef.current;
      // Retract the prop toward the wrist as the crawl tuck completes and
      // only hide it once fully holstered; the reverse blend restores it.
      const showTorchProp = carried && crawlTuck < 0.97;
      if (torchMountGroup) {
        torchMountGroup.visible = showTorchProp;
        torchMountGroup.position.lerpVectors(
          HAND_TORCH_LOCAL_POS,
          HAND_TORCH_TUCKED_LOCAL_POS,
          crawlTuck,
        );
      }

      // Sync shared hand flashlight mount data for FlashlightRig / preview spotlight.
      mount.active = equipFlashlightRef.current;
      mount.carried = carried;
      mount.tucked = crawlTuck > 0.5;
      mount.tuckAmount = crawlTuck;
      if (torchMountGroup) {
        torchMountGroup.getWorldPosition(mount.worldPosition);
        torchMountGroup.getWorldQuaternion(mount.worldQuaternion);
        mount.lensWorldPosition
          .copy(FLASHLIGHT_LENS_LOCAL)
          .applyQuaternion(mount.worldQuaternion)
          .add(mount.worldPosition);
        mount.targetWorldPosition
          .set(0, 0, -12)
          .applyQuaternion(mount.worldQuaternion)
          .add(mount.worldPosition);
      }

      // Update held FlashlightModel emitter & glass materials from FlashlightRig / preview.
      const torchRoot = torchWrapperRef.current?.children[0];
      if (torchRoot && torchRoot !== resolvedTorchModelRef.current) {
        resolvedTorchModelRef.current = torchRoot;
        emitterMatRef.current = null;
        lensGlassMatRef.current = null;
        torchRoot.traverse((object) => {
          const mesh = object as THREE.Mesh;
          if (!mesh.isMesh) return;
          if (object.name === "flashlight-emitter" || object.name === "flashlight-emitter-dome") {
            emitterMatRef.current = mesh.material as THREE.MeshBasicMaterial;
          } else if (object.name === "flashlight-lens-glass") {
            lensGlassMatRef.current = mesh.material as THREE.MeshPhysicalMaterial;
          }
        });
      }
      const level =
        explicitTorch !== undefined
          ? explicitTorch && !isCrawling
            ? 1
            : 0
          : emitterStateRef.current.lit
            ? emitterStateRef.current.level
            : 0;
      if (emitterMatRef.current) {
        emitterMatRef.current.color.setRGB(
          0.1 + 2.6 * level,
          0.085 + 2.2 * level,
          0.06 + 1.55 * level,
        );
      }
      if (lensGlassMatRef.current) {
        lensGlassMatRef.current.emissiveIntensity = 0.18 * level;
      }
    };

    useImperativeHandle(
      ref,
      () => ({
        play(name, fadeDuration = FADE_SECONDS, options) {
          const map = actionsRef.current;
          const resolvedName = map[name]
            ? name
            : map[INVESTIGATOR_CLIPS.Idle]
              ? INVESTIGATOR_CLIPS.Idle
              : map[INVESTIGATOR_CLIPS.StandingIdle]
                ? INVESTIGATOR_CLIPS.StandingIdle
                : null;
          if (!resolvedName) return false;

          const next = map[resolvedName];
          const prev = currentRef.current;
          const nextLoop = options?.loop !== false;
          const ts = options?.timeScale ?? timeScaleRef.current;
          timeScaleRef.current = ts;

          if (prev === next && currentNameRef.current === resolvedName) {
            next.paused = ts === 0;
            next.setEffectiveTimeScale(ts);
            return true;
          }

          // Stop any third+ running actions immediately so rapid transitions never
          // accumulate overlapping mixer weights (at most `prev` and `next` blend).
          for (const action of Object.values(map)) {
            if (action !== prev && action !== next && action.isRunning()) {
              action.stop();
            }
          }

          next.reset();
          next.enabled = true;
          next.paused = ts === 0;
          next.setEffectiveTimeScale(ts);
          next.setEffectiveWeight(1);
          next.setLoop(nextLoop ? THREE.LoopRepeat : THREE.LoopOnce, nextLoop ? Infinity : 1);
          next.clampWhenFinished = !nextLoop;
          next.play();

          if (prev && prev !== next) {
            if (fadeDuration > 0.001) {
              prev.crossFadeTo(next, fadeDuration, false);
            } else {
              prev.stop();
            }
          }

          currentRef.current = next;
          currentNameRef.current = resolvedName;
          return true;
        },
        setTimeScale(scale) {
          timeScaleRef.current = scale;
          const cur = currentRef.current;
          if (!cur) return;
          cur.paused = scale === 0;
          cur.setEffectiveTimeScale(scale);
        },
        setTime(seconds) {
          const cur = currentRef.current;
          const mixer = mixerRef.current;
          if (!cur || !mixer) return;
          cur.time = seconds;
          cur.paused = true;
          mixer.update(0);
        },
        getCurrentClip() {
          return currentNameRef.current;
        },
        getClips() {
          return Object.keys(actionsRef.current);
        },
        getTime() {
          return currentRef.current?.time ?? 0;
        },
        getWeight() {
          return currentRef.current?.getEffectiveWeight() ?? 0;
        },
        getActiveActionCount() {
          return Object.values(actionsRef.current).filter((a) => a.isRunning()).length;
        },
        getActionWeights() {
          const weights: Record<string, number> = {};
          for (const [k, a] of Object.entries(actionsRef.current)) {
            if (a.isRunning()) {
              const w = a.getEffectiveWeight();
              if (w > 0.001) {
                weights[k] = Number(w.toFixed(4));
              }
            }
          }
          return weights;
        },
      }),
      [],
    );

    useFrame((_, rawDelta) => {
      stepRigAndMountRef.current(rawDelta);
    });

    return (
      <>
        <primitive object={rig} />
        {equipFlashlight && (
          <group ref={torchMountGroupRef} name="investigator-hand-flashlight-mount">
            <group ref={torchWrapperRef}>
              <Suspense fallback={null}>
                <FlashlightModel />
              </Suspense>
            </group>
          </group>
        )}
      </>
    );
  },
);

InvestigatorRig.displayName = "InvestigatorRig";

function clampTimeScale(value: number): number {
  return THREE.MathUtils.clamp(value, 0.55, 1.6);
}

function selectAnimation(
  snapshot: PlayerSimulationSnapshot,
  horizontalSpeed: number,
  forwardSpeed: number,
  lateralSpeed: number,
): DesiredAnimation | null {
  const C = INVESTIGATOR_CLIPS;
  switch (snapshot.state) {
    case "idle":
    case "interact":
      return snapshot.crouched
        ? { clip: C.CrouchingIdle, timeScale: 1, loop: true }
        : { clip: C.Idle, timeScale: 1, loop: true };
    case "crouch":
      return horizontalSpeed > 0.1
        ? {
            clip: C.CrouchedWalking,
            timeScale: clampTimeScale(horizontalSpeed / CROUCH_NOMINAL_SPEED) * (forwardSpeed < -0.1 ? -1 : 1),
            loop: true,
          }
        : { clip: C.CrouchingIdle, timeScale: 1, loop: true };
    case "crawl":
      return {
        clip: C.Crawling,
        timeScale:
          horizontalSpeed > 0.08
            ? clampTimeScale(horizontalSpeed / CRAWL_NOMINAL_SPEED) * (forwardSpeed < -0.1 ? -1 : 1)
            : 0,
        loop: true,
      };
    case "walk": {
      if (horizontalSpeed >= 2.2) {
        return {
          clip: C.Jogging,
          timeScale: clampTimeScale(horizontalSpeed / JOG_NOMINAL_SPEED),
          loop: true,
        };
      }
      const reverse = forwardSpeed < -0.15 ? -1 : 1;
      return {
        clip: C.Walking,
        timeScale: clampTimeScale(horizontalSpeed / WALK_NOMINAL_SPEED) * reverse,
        loop: true,
      };
    }
    case "run":
      return horizontalSpeed >= 2.9
        ? {
            clip: C.Running,
            timeScale: clampTimeScale(horizontalSpeed / RUN_NOMINAL_SPEED),
            loop: true,
          }
        : {
            clip: C.Jogging,
            timeScale: clampTimeScale(horizontalSpeed / JOG_NOMINAL_SPEED),
            loop: true,
          };
    case "sidle":
      if (lateralSpeed < -0.05) {
        return { clip: C.LeftShimmy, timeScale: 1, loop: true };
      }
      if (lateralSpeed > 0.05) {
        return { clip: C.RightShimmy, timeScale: 1, loop: true };
      }
      return { clip: C.Walking, timeScale: 0.75, loop: true };
    case "squeeze":
      return horizontalSpeed > 0.1
        ? {
            clip: C.CrouchedWalking,
            timeScale: clampTimeScale(horizontalSpeed / CROUCH_NOMINAL_SPEED),
            loop: true,
          }
        : { clip: C.CrouchingIdle, timeScale: 1, loop: true };
    case "wade":
      if (snapshot.crouched) {
        return horizontalSpeed > 0.1
          ? {
              clip: C.CrouchedWalking,
              timeScale: clampTimeScale(horizontalSpeed / CROUCH_NOMINAL_SPEED),
              loop: true,
            }
          : { clip: C.CrouchingIdle, timeScale: 1, loop: true };
      }
      return horizontalSpeed >= 2.2
        ? {
            clip: C.Jogging,
            timeScale: clampTimeScale(horizontalSpeed / JOG_NOMINAL_SPEED),
            loop: true,
          }
        : horizontalSpeed > 0.1
          ? {
              clip: C.Walking,
              timeScale: clampTimeScale(horizontalSpeed / WALK_NOMINAL_SPEED),
              loop: true,
            }
          : { clip: C.Idle, timeScale: 1, loop: true };
    case "jump":
      return { clip: C.Jump, timeScale: 1, loop: false };
    case "fall":
      return { clip: C.Falling, timeScale: 1, loop: true };
    case "land":
      return { clip: C.FallingToLanding, timeScale: 1, loop: false };
    case "climb":
      return { clip: C.Climbing, timeScale: 1, loop: true };
    case "ladder":
      return { clip: C.ClimbingLadder, timeScale: 1, loop: true };
    case "ledge-hang":
      return { clip: C.BracedHangShimmy, timeScale: 1, loop: true };
    case "stumble":
      // Preserve current gait clip on brief stumble so upright camera does not pop into a fall clip.
      return null;
    case "swim-surface":
    case "swim-dive":
      return { clip: C.Idle, timeScale: 1, loop: true };
    default:
      return { clip: C.Idle, timeScale: 1, loop: true };
  }
}

function PlayerCharacterBodyInner({
  thirdPerson = false,
  visible = true,
}: {
  thirdPerson?: boolean;
  visible?: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const handleRef = useRef<InvestigatorRigHandle | null>(null);
  const { gl } = useThree();
  const currentClipRef = useRef<string | null>(null);
  const timeScaleRef = useRef(1);
  const castAppliedRef = useRef<boolean | null>(null);
  const facingYawRef = useRef<number | null>(null);
  const lastBodySyncFrameRef = useRef(-1);
  const devThirdPersonRef = useRef<boolean | null>(null);
  const devClipOverrideRef = useRef<{ clip: string; loop: boolean } | null>(null);
  const fadeMaterialsRef = useRef<
    Array<{
      material: THREE.Material;
      authoredTransparent: boolean;
      authoredDepthWrite: boolean;
    }> | null
  >(null);
  const fadeAppliedRef = useRef(1);
  const [, setDevToggleTick] = useState(0);

  const effectiveThirdPerson = devThirdPersonRef.current ?? thirdPerson;

  const collectFadeMaterials = () => {
    const group = groupRef.current;
    if (!group) return;
    const seen = new Map<
      THREE.Material,
      { authoredTransparent: boolean; authoredDepthWrite: boolean }
    >();
    group.traverse((object) => {
      const mesh = object as THREE.Mesh;
      // Head-only materials are managed by InvestigatorRig (colorWrite off
      // in first person); the look-down fade must not "restore" their
      // authored depthWrite, which would punch a depth-only head occluder
      // around the camera. They are already invisible in first person and
      // the fade never applies in third person.
      if (
        !mesh.isMesh ||
        mesh.name.startsWith("flashlight-") ||
        isHeadOnlyMesh(mesh.name)
      )
        return;
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      for (const material of materials) {
        if (material && !seen.has(material)) {
          seen.set(material, {
            authoredTransparent: material.transparent,
            authoredDepthWrite: material.depthWrite,
          });
        }
      }
    });
    if (seen.size > 0) {
      fadeMaterialsRef.current = [...seen.entries()].map(
        ([material, authored]) => ({
          material,
          authoredTransparent: authored.authoredTransparent,
          authoredDepthWrite: authored.authoredDepthWrite,
        }),
      );
    }
  };

  useEffect(() => {
    return () => {
      for (const {
        material,
        authoredTransparent,
        authoredDepthWrite,
      } of fadeMaterialsRef.current ?? []) {
        material.transparent = authoredTransparent;
        material.depthWrite = authoredDepthWrite;
        material.opacity = 1;
      }
      fadeMaterialsRef.current = null;
      fadeAppliedRef.current = 1;
    };
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      const win = window as unknown as {
        __vpPlayerBody?: unknown;
      };
      win.__vpPlayerBody = {
        modelUrl: INVESTIGATOR_MODEL_URL,
        group: () => groupRef.current,
        handle: () => handleRef.current,
        snapshot: () => getPlayerSimulation().snapshot(),
        getCurrentClip: () => handleRef.current?.getCurrentClip() ?? currentClipRef.current,
        getClips: () => handleRef.current?.getClips() ?? [],
        getActiveActionCount: () => handleRef.current?.getActiveActionCount() ?? 0,
        getActionWeights: () => handleRef.current?.getActionWeights() ?? {},
        setThirdPerson: (value: boolean | null) => {
          devThirdPersonRef.current = value;
          setDevToggleTick((n) => n + 1);
        },
        setClipOverride: (clip: string | null, loop = true) => {
          devClipOverrideRef.current = clip ? { clip, loop } : null;
        },
        fade: () => ({
          materials: fadeMaterialsRef.current?.length ?? 0,
          applied: fadeAppliedRef.current,
        }),
        getEyeAnchor: () => playerEyeAnchor.debugState(),
      };
      return () => {
        delete win.__vpPlayerBody;
      };
    }
  }, [thirdPerson]);

  const syncPlayerBodyRef = useRef<(rawDelta: number) => void>(() => {});
  syncPlayerBodyRef.current = (rawDelta: number) => {
    const group = groupRef.current;
    if (!group) return;
    const frameId = gl.info.render.frame;
    if (lastBodySyncFrameRef.current === frameId) return;
    lastBodySyncFrameRef.current = frameId;

    const delta = Math.min(Math.max(rawDelta, 0), MAX_MIXER_DELTA);
    const snapshot = getPlayerSimulation().snapshot();
    if (!snapshot.worldId || !visible) {
      if (group.visible) group.visible = false;
      return;
    }
    if (!group.visible) group.visible = true;

    const isThirdPerson = devThirdPersonRef.current ?? thirdPerson;
    const pose = computePlayerBodyPose(snapshot);
    group.position.set(pose.feet.x, pose.feet.y, pose.feet.z);

    if (castAppliedRef.current !== isThirdPerson) {
      castAppliedRef.current = isThirdPerson;
      group.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        if (mesh.name.startsWith("flashlight-")) {
          mesh.castShadow = false;
          return;
        }
        // Full-body shadow in both modes (head included); the rig keeps
        // head meshes camera-invisible in first person without removing
        // them from the shadow maps.
        mesh.castShadow = true;
      });
    }

    // The body stays fully opaque in first person: steep look-down framing is
    // solved by the eye anchor (head-bone + eye-bridge/clearance offset), not
    // by fading the jacket/limbs out. Restore authored material state if a
    // previous build left it faded.
    if (!fadeMaterialsRef.current?.length) collectFadeMaterials();
    const materials = fadeMaterialsRef.current;
    if (materials && materials.length > 0 && fadeAppliedRef.current < 0.999) {
      fadeAppliedRef.current = 1;
      for (const { material, authoredTransparent, authoredDepthWrite } of materials) {
        material.opacity = 1;
        material.transparent = authoredTransparent;
        material.depthWrite = authoredDepthWrite;
      }
    }

    const simGroupYaw = snapshot.yaw + MODEL_YAW_OFFSET;
    if (isThirdPerson) {
      const hs = Math.hypot(snapshot.velocity.x, snapshot.velocity.z);
      const faceVelocity =
        hs > 0.25 &&
        (snapshot.state === "walk" ||
          snapshot.state === "run" ||
          snapshot.state === "crouch" ||
          snapshot.state === "crawl" ||
          snapshot.state === "wade");
      const targetGroupYaw = faceVelocity
        ? Math.atan2(snapshot.velocity.x, -snapshot.velocity.z) + MODEL_YAW_OFFSET
        : simGroupYaw;
      if (facingYawRef.current === null) facingYawRef.current = group.rotation.y;
      const arc =
        ((targetGroupYaw - facingYawRef.current + Math.PI * 3) % (Math.PI * 2)) -
        Math.PI;
      facingYawRef.current += arc * (1 - Math.exp(-8 * delta));
      group.rotation.set(0, facingYawRef.current, 0);
    } else {
      facingYawRef.current = null;
      group.rotation.set(0, simGroupYaw, 0);
    }

    const handle = handleRef.current;
    if (!handle) return;

    const override = devClipOverrideRef.current;
    if (override) {
      if (override.clip !== currentClipRef.current) {
        handle.play(override.clip, FADE_SECONDS, { loop: override.loop, timeScale: 1 });
        currentClipRef.current = override.clip;
        timeScaleRef.current = 1;
      }
      return;
    }

    const horizontalSpeed = Math.hypot(snapshot.velocity.x, snapshot.velocity.z);
    const forwardSpeed =
      -snapshot.velocity.x * Math.sin(snapshot.yaw) -
      snapshot.velocity.z * Math.cos(snapshot.yaw);
    const lateralSpeed =
      snapshot.velocity.x * Math.cos(snapshot.yaw) -
      snapshot.velocity.z * Math.sin(snapshot.yaw);

    const desired = selectAnimation(snapshot, horizontalSpeed, forwardSpeed, lateralSpeed);
    if (!desired) return;
    if (desired.clip !== currentClipRef.current) {
      handle.play(desired.clip, FADE_SECONDS, {
        loop: desired.loop,
        timeScale: desired.timeScale,
      });
      currentClipRef.current = desired.clip;
      timeScaleRef.current = desired.timeScale;
    } else if (Math.abs(desired.timeScale - timeScaleRef.current) > 0.02) {
      timeScaleRef.current = desired.timeScale;
      handle.setTimeScale(desired.timeScale);
    }
  };

  useFrame((_, rawDelta) => {
    syncPlayerBodyRef.current(rawDelta);
  });

  const handleBeforeStep = useMemo(() => (d: number) => syncPlayerBodyRef.current(d), []);

  return (
    <group ref={groupRef} name="player-character-body" visible={false}>
      <InvestigatorRig
        ref={handleRef}
        hideHead={!effectiveThirdPerson}
        castShadow
        equipFlashlight={visible}
        aimSource="camera"
        publishEyeAnchor={!effectiveThirdPerson && visible}
        onBeforeStep={handleBeforeStep}
        onReady={collectFadeMaterials}
      />
    </group>
  );
}

export function PlayerCharacterBody(props: {
  /** Over-the-shoulder mode: show head, no look-down fade, cast shadows,
   *  face velocity while moving. Default false = first person. */
  thirdPerson?: boolean;
  /** Optional visibility gate (e.g. false while seated in a chair). */
  visible?: boolean;
}) {
  return (
    <Suspense fallback={null}>
      <PlayerCharacterBodyInner {...props} />
    </Suspense>
  );
}

// The active gameplay cameras mount equipment directly in camera space and no
// longer preload or render this preview rig. `/dev/character` loads it on
// demand through InvestigatorRig.
