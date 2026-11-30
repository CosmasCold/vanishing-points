"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";

export const INVONE_MODEL_URL = "/models/invone/invone.glb";

export interface InvOneMetadata {
  animations: string[];
  morphTargets: string[];
  meshes: number;
  bones: number;
  triangles: number;
}

export interface InvOneCharacterProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  /** Active animation clip name (defaults to first clip, e.g. "InvOne_Idle") */
  clipName?: string;
  playing?: boolean;
  playbackSpeed?: number;
  /** Optional morph target weights keyed by blendshape name */
  morphInfluences?: Record<string, number>;
  castShadow?: boolean;
  receiveShadow?: boolean;
  onLoaded?: (meta: InvOneMetadata) => void;
}

export function InvOneCharacter({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  clipName,
  playing = true,
  playbackSpeed = 1,
  morphInfluences,
  castShadow = true,
  receiveShadow = true,
  onLoaded,
}: InvOneCharacterProps) {
  const gltf = useGLTF(INVONE_MODEL_URL);
  const groupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);

  const clonedScene = useMemo(() => {
    const clone = SkeletonUtils.clone(gltf.scene);
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = receiveShadow;
        mesh.frustumCulled = false;
      }
    });
    return clone;
  }, [gltf.scene, castShadow, receiveShadow]);

  // Report character metadata once on load
  useEffect(() => {
    if (!onLoaded) return;
    let meshes = 0;
    let bones = 0;
    let triangles = 0;
    const morphSet = new Set<string>();
    clonedScene.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) bones++;
      if ((obj as THREE.Mesh).isMesh) {
        meshes++;
        const mesh = obj as THREE.Mesh;
        const geo = mesh.geometry;
        triangles += geo.index ? geo.index.count / 3 : (geo.attributes.position?.count ?? 0) / 3;
        if (mesh.morphTargetDictionary) {
          for (const k of Object.keys(mesh.morphTargetDictionary)) morphSet.add(k);
        }
      }
    });
    onLoaded({
      animations: gltf.animations.map((a) => a.name),
      morphTargets: Array.from(morphSet),
      meshes,
      bones,
      triangles: Math.round(triangles),
    });
  }, [clonedScene, gltf.animations, onLoaded]);

  // Setup & teardown AnimationMixer
  useEffect(() => {
    const mixer = new THREE.AnimationMixer(clonedScene);
    mixerRef.current = mixer;
    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(clonedScene);
      mixerRef.current = null;
      activeActionRef.current = null;
    };
  }, [clonedScene]);

  // Switch animation clips cleanly
  useEffect(() => {
    const mixer = mixerRef.current;
    if (!mixer || gltf.animations.length === 0) return;
    const clip =
      (clipName ? gltf.animations.find((a) => a.name === clipName) : undefined) ??
      gltf.animations[0];
    if (!clip) return;

    const next = mixer.clipAction(clip);
    if (activeActionRef.current && activeActionRef.current !== next) {
      activeActionRef.current.fadeOut(0.25);
    }
    next.reset().fadeIn(0.25).play();
    activeActionRef.current = next;
  }, [gltf.animations, clipName]);

  // Apply morph targets when provided
  useEffect(() => {
    if (!morphInfluences) return;
    clonedScene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) return;
      for (const [name, weight] of Object.entries(morphInfluences)) {
        const idx = mesh.morphTargetDictionary[name];
        if (idx !== undefined) {
          mesh.morphTargetInfluences[idx] = THREE.MathUtils.clamp(weight, 0, 1);
        }
      }
    });
  }, [clonedScene, morphInfluences]);

  useFrame((_, delta) => {
    if (!mixerRef.current || !playing) return;
    mixerRef.current.update(Math.min(delta, 0.05) * playbackSpeed);
  });

  return (
    <group ref={groupRef} name="invone-character-root" position={position} rotation={rotation} scale={scale}>
      <primitive object={clonedScene} />
    </group>
  );
}

useGLTF.preload(INVONE_MODEL_URL);
