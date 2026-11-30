"use client";

/**
 * InvestigatorModel — reusable loader for Vanishing Points characters.
 *
 * Handles GLB loading, skinned-mesh playback through an AnimationMixer,
 * facial morph targets, shadow flags and animation cleanup. Deliberately
 * isolated from gameplay: nothing here touches the player controller, camera
 * rig or post-processing stack.
 */

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";

export const INVONE_URL = "/models/invone/invone.glb";

export interface InvestigatorModelProps {
  /** GLB served from /public */
  url?: string;
  position?: [number, number, number];
  /** radians, rotates the character on its own axis */
  rotationY?: number;
  scale?: number;
  /** clip name or index; defaults to the first clip if one exists */
  animation?: string | number;
  animationSpeed?: number;
  /** morph target name → influence in 0..1 */
  morphTargets?: Record<string, number>;
  castShadow?: boolean;
  receiveShadow?: boolean;
  onReady?: (model: THREE.Object3D, clips: THREE.AnimationClip[]) => void;
}

export function InvestigatorModel({
  url = INVONE_URL,
  position = [0, 0, 0],
  rotationY = 0,
  scale = 1,
  animation,
  animationSpeed = 1,
  morphTargets,
  castShadow = true,
  receiveShadow = true,
  onReady,
}: InvestigatorModelProps) {
  const { scene, animations } = useGLTF(url);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);

  const model = useMemo(() => {
    const instance = cloneSkeleton(scene);
    instance.traverse((child) => {
      const mesh = child as THREE.Mesh & { isSkinnedMesh?: boolean };
      if (!mesh.isMesh) return;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      // Skinned bounds are computed from the bind pose and cull incorrectly
      // once the rig is posed.
      if (mesh.isSkinnedMesh) mesh.frustumCulled = false;
    });
    return instance;
  }, [scene, castShadow, receiveShadow]);

  useEffect(() => {
    onReady?.(model, animations ?? []);
  }, [model, animations, onReady]);

  useEffect(() => {
    if (!morphTargets) return;
    model.traverse((child) => {
      const mesh = child as THREE.Mesh & { morphTargetDictionary?: Record<string, number> };
      if (!mesh.isMesh || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) return;
      for (const [name, value] of Object.entries(morphTargets)) {
        const index = mesh.morphTargetDictionary[name];
        if (index === undefined) continue;
        mesh.morphTargetInfluences[index] = value;
      }
    });
  }, [model, morphTargets]);

  useEffect(() => {
    if (!animations || animations.length === 0) return;
    const mixer = new THREE.AnimationMixer(model);
    mixerRef.current = mixer;

    const clip =
      typeof animation === "string"
        ? THREE.AnimationClip.findByName(animations, animation) ?? animations[0]
        : animations[animation ?? 0] ?? animations[0];

    if (clip) {
      const action = mixer.clipAction(clip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.timeScale = animationSpeed;
      action.play();
    }

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      mixerRef.current = null;
    };
  }, [model, animations, animation, animationSpeed]);

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <primitive object={model} />
    </group>
  );
}

/** Warm the GLB cache before the character is needed in a scene. */
export function preloadInvestigator(url: string = INVONE_URL) {
  useGLTF.preload(url);
}

useGLTF.preload(INVONE_URL);

export default InvestigatorModel;
