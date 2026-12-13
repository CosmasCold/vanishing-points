"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { SkeletonUtils } from "three-stdlib";
import * as THREE from "three";

/**
 * Complete third-person investigator: the scanned CC_Base character
 * (`reality_scan_3d_male_character.glb`) with the Mixamo clips retargeted
 * onto its existing rig by `scripts/retarget_cc_character.py` and optimized
 * by `scripts/optimize_character.ps1` (WebP textures + Meshopt; hierarchy,
 * single-skin joint set, materials and the 0.01 armature scale preserved).
 *
 * This component owns ONLY the character mesh + animation mixer. It has no
 * camera, locomotion or collision behaviour: compose it in a scene and drive
 * clips through the ref handle (or let the default Idle play). The parent
 * remains responsible for positioning the group in the world.
 *
 * Must be rendered under a <Suspense> boundary (useGLTF suspends).
 */

export const MALE_CHARACTER_MODEL_URL = "/models/male_character_opt.glb";

/** Clip names as baked into the GLB (see artifacts/reports/retarget_report.json). */
export const MALE_CHARACTER_CLIPS = {
  Idle: "Idle",
  Walking: "Walking",
  Jogging: "Jogging",
  Running: "Running",
  CrouchingIdle: "CrouchingIdle",
  CrouchedWalking: "CrouchedWalking",
  Jump: "Jump",
  Falling: "Falling",
  FallingToLanding: "FallingToLanding",
  Climbing: "Climbing",
  ClimbingLadder: "ClimbingLadder",
  BracedHangShimmy: "BracedHangShimmy",
} as const;

export type MaleCharacterClipKey = keyof typeof MALE_CHARACTER_CLIPS;
export type MaleCharacterClipName =
  (typeof MALE_CHARACTER_CLIPS)[MaleCharacterClipKey];

export interface MaleCharacterPlayOptions {
  /** Loop the clip (default true). */
  loop?: boolean;
}

export interface MaleCharacterHandle {
  /**
   * Cross-fade to `name` over `fadeDuration` seconds (default 0.25).
   * Returns false when the clip does not exist in the GLB.
   */
  play: (
    name: string,
    fadeDuration?: number,
    options?: MaleCharacterPlayOptions,
  ) => boolean;
  /** Fade the current clip out and stop it. */
  stop: (fadeDuration?: number) => void;
  /**
   * Set playback rate for the current action (and future `play` calls).
   * Used to match gait cadence to simulation velocity.
   */
  setTimeScale: (scale: number) => void;
  /** Pause the current action at its current time. */
  pause: () => void;
  /** Resume a paused action. */
  resume: () => void;
  /**
   * Scrub the current action to `seconds` and pause there (evidence
   * captures / debugging). Call `resume()` to continue playback.
   */
  setTime: (seconds: number) => void;
  /** Name of the clip currently fading/playing, or null when stopped. */
  getCurrentClip: () => string | null;
  /** Every clip name baked into the model. */
  getClips: () => string[];
}

export interface MaleCharacterProps {
  /**
   * Override the model URL (default MALE_CHARACTER_MODEL_URL, the
   * optimized GLB). Exists for verify/capture tooling that needs to point
   * at the unoptimized bake for before/after comparison.
   */
  modelUrl?: string;
  /** Clip started on mount. Default "Idle". */
  initialClip?: string;
  /** Cast shadows on every character mesh. Default true. */
  castShadow?: boolean;
  /** Receive shadows on every character mesh. Default true. */
  receiveShadow?: boolean;
  /**
   * Hide the head assembly (head skin, eyes, corneas, tearlines, eyelashes,
   * teeth, tongue, scalp and hair shells) for first-person use so the
   * camera never sees inside the skull. Default false.
   */
  hideHead?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
}

/** Materials forming the head assembly (by glTF material name). */
const HEAD_MATERIALS: ReadonlySet<string> = new Set([
  "Std_Skin_Head",
  "Std_Eye_R",
  "Std_Eye_L",
  "Std_Cornea_R",
  "Std_Cornea_L",
  "Std_Tearline_R",
  "Std_Tearline_L",
  "Std_Eye_Occlusion_R",
  "Std_Eye_Occlusion_L",
  "Std_Eyelash",
  "Std_Upper_Teeth",
  "Std_Lower_Teeth",
  "Std_Tongue",
  "Hair_Transparency",
  "Scalp_Transparency",
]);

/**
 * BLEND-alpha overlay shells (corneas, tearlines, eye occlusion, lashes,
 * hair/scalp transparency). These are layered shells over opaque geometry;
 * writing depth makes later transparent layers behind them disappear, so
 * they must not write depth. Boxers keeps authored depth behaviour: it is
 * opaque clothing whose alpha comes from its map, not a layered shell.
 */
const NO_DEPTH_WRITE_OVERLAYS: ReadonlySet<string> = new Set([
  "Std_Cornea_R",
  "Std_Cornea_L",
  "Std_Tearline_R",
  "Std_Tearline_L",
  "Std_Eye_Occlusion_R",
  "Std_Eye_Occlusion_L",
  "Std_Eyelash",
  "Hair_Transparency",
  "Scalp_Transparency",
]);

function materialNames(material: THREE.Material | THREE.Material[]): string[] {
  const list = Array.isArray(material) ? material : [material];
  return list.map((m) => m.name ?? "");
}

export const MaleCharacter = forwardRef<
  MaleCharacterHandle,
  MaleCharacterProps
>(function MaleCharacter(
  {
    modelUrl = MALE_CHARACTER_MODEL_URL,
    initialClip = MALE_CHARACTER_CLIPS.Idle,
    castShadow = true,
    receiveShadow = true,
    hideHead = false,
    position,
    rotation,
    scale,
  },
  ref,
) {
  const gltf = useGLTF(modelUrl);
  const rig = useMemo(
    () => SkeletonUtils.clone(gltf.scene) as THREE.Group,
    [gltf.scene],
  );
  const animations = useMemo(() => gltf.animations ?? [], [gltf.animations]);

  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Record<string, THREE.AnimationAction>>({});
  const currentRef = useRef<THREE.AnimationAction | null>(null);
  const currentNameRef = useRef<string | null>(null);
  const timeScaleRef = useRef(1);
  const stopTimerRef = useRef<number | null>(null);

  useEffect(() => {
    rig.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      // Bind-pose bounds would cull animated limbs; skinned meshes in this
      // project always render unculled (see PlayerBodyRenderer).
      mesh.frustumCulled = false;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;

      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      for (const material of materials) {
        if (material.name && NO_DEPTH_WRITE_OVERLAYS.has(material.name)) {
          material.transparent = true;
          material.depthWrite = false;
        }
      }
    });

    const mixer = new THREE.AnimationMixer(rig);
    mixerRef.current = mixer;
    const map: Record<string, THREE.AnimationAction> = {};
    for (const clip of animations) {
      const action = mixer.clipAction(clip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      map[clip.name] = action;
    }
    actionsRef.current = map;

    const initial = map[initialClip];
    if (initial) {
      initial.reset().setEffectiveWeight(1).play();
      currentRef.current = initial;
      currentNameRef.current = initialClip;
    }

    return () => {
      if (stopTimerRef.current !== null) {
        window.clearTimeout(stopTimerRef.current);
        stopTimerRef.current = null;
      }
      mixer.stopAllAction();
      mixer.uncacheRoot(rig);
      mixerRef.current = null;
      actionsRef.current = {};
      currentRef.current = null;
      currentNameRef.current = null;
    };
    // Initial clip is a mount-time default only; later changes go through
    // the ref handle's play().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rig, animations, castShadow, receiveShadow]);

  useEffect(() => {
    rig.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      const names = materialNames(mesh.material);
      if (names.some((name) => HEAD_MATERIALS.has(name))) {
        mesh.visible = !hideHead;
      }
    });
  }, [rig, hideHead]);

  useImperativeHandle(
    ref,
    () => ({
      play(name, fadeDuration = 0.25, options) {
        const next = actionsRef.current[name];
        if (!next) return false;
        if (stopTimerRef.current !== null) {
          window.clearTimeout(stopTimerRef.current);
          stopTimerRef.current = null;
        }
        const previous = currentRef.current;
        if (previous === next && currentNameRef.current === name) {
          next.paused = false;
          return true;
        }
        next.reset();
        next.setEffectiveTimeScale(timeScaleRef.current);
        next.setLoop(
          options?.loop === false ? THREE.LoopOnce : THREE.LoopRepeat,
          options?.loop === false ? 1 : Infinity,
        );
        next.setEffectiveWeight(1);
        next.play();
        if (fadeDuration > 0) next.fadeIn(fadeDuration);
        if (previous && previous !== next) {
          if (fadeDuration > 0) previous.fadeOut(fadeDuration);
          else previous.stop();
        }
        currentRef.current = next;
        currentNameRef.current = name;
        return true;
      },
      setTimeScale(scale) {
        timeScaleRef.current = scale;
        currentRef.current?.setEffectiveTimeScale(scale);
      },
      stop(fadeDuration = 0.25) {
        const current = currentRef.current;
        if (!current) return;
        if (stopTimerRef.current !== null) {
          window.clearTimeout(stopTimerRef.current);
        }
        if (fadeDuration > 0) {
          current.fadeOut(fadeDuration);
          stopTimerRef.current = window.setTimeout(() => {
            current.stop();
            stopTimerRef.current = null;
          }, fadeDuration * 1000);
        } else {
          current.stop();
        }
        currentRef.current = null;
        currentNameRef.current = null;
      },
      pause() {
        if (currentRef.current) currentRef.current.paused = true;
      },
      resume() {
        if (currentRef.current) currentRef.current.paused = false;
      },
      setTime(seconds) {
        const current = currentRef.current;
        const mixer = mixerRef.current;
        if (!current || !mixer) return;
        current.time = seconds;
        current.paused = true;
        mixer.update(0);
      },
      getCurrentClip() {
        return currentNameRef.current;
      },
      getClips() {
        return Object.keys(actionsRef.current);
      },
    }),
    [],
  );

  useFrame((_, delta) => {
    mixerRef.current?.update(delta);
  });

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive object={rig} />
    </group>
  );
});

MaleCharacter.displayName = "MaleCharacter";

useGLTF.preload(MALE_CHARACTER_MODEL_URL);
