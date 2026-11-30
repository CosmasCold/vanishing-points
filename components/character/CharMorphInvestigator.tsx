"use client";

/**
 * CharMorphInvestigator — loader for the CharMorph/Vitruvian investigator GLB.
 *
 * Self-contained and dev-facing: no gameplay systems are touched. Provides
 * skinned-mesh playback, facial morph control, and asset statistics so the
 * preview can report what the exported GLB actually contains.
 */

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";

export const CHARMORPH_INVONE_URL = "/models/invone_charmorph/InvOne_Character.glb";

export interface CharMorphStats {
  meshes: number;
  bones: number;
  triangles: number;
  morphTargets: string[];
  clips: string[];
  textures: number;
  height: number;
}

export interface CharMorphInvestigatorProps {
  url?: string;
  clip?: string | null;
  clipSpeed?: number;
  morphs?: Record<string, number>;
  onStats?: (stats: CharMorphStats) => void;
  onFps?: (fps: number) => void;
}

export function CharMorphInvestigator({
  url = CHARMORPH_INVONE_URL,
  clip = "Idle",
  clipSpeed = 1,
  morphs,
  onStats,
  onFps,
}: CharMorphInvestigatorProps) {
  const { scene, animations } = useGLTF(url);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const fpsAcc = useRef({ frames: 0, time: 0 });

  const model = useMemo(() => {
    const instance = cloneSkeleton(scene);
    instance.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
    });
    return instance;
  }, [scene]);

  // report what the file really contains
  useEffect(() => {
    let meshes = 0;
    let triangles = 0;
    let bones = 0;
    const morphsFound = new Set<string>();
    const textures = new Set<string>();
    model.traverse((child) => {
      const mesh = child as THREE.Mesh;
      const skinned = child as THREE.SkinnedMesh;
      if (skinned.isSkinnedMesh) bones = Math.max(bones, skinned.skeleton.bones.length);
      if (!mesh.isMesh) return;
      meshes += 1;
      const geo = mesh.geometry as THREE.BufferGeometry;
      const idx = geo.getIndex();
      const pos = geo.getAttribute("position");
      triangles += idx ? idx.count / 3 : (pos?.count ?? 0) / 3;
      for (const name of Object.keys(mesh.morphTargetDictionary ?? {})) morphsFound.add(name);
      const mat = mesh.material as THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[];
      for (const m of Array.isArray(mat) ? mat : [mat]) {
        if (m?.map) textures.add(m.map.uuid);
        if (m?.normalMap) textures.add(m.normalMap.uuid);
        if (m?.roughnessMap) textures.add(m.roughnessMap.uuid);
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    const height = box.max.y - box.min.y;
    onStats?.({
      meshes,
      bones,
      triangles: Math.round(triangles),
      morphTargets: [...morphsFound].sort(),
      clips: animations.map((a) => a.name),
      textures: textures.size,
      height,
    });
  }, [model, animations, onStats]);

  // facial morphs
  useEffect(() => {
    if (!morphs) return;
    model.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) return;
      for (const [name, value] of Object.entries(morphs)) {
        const i = mesh.morphTargetDictionary[name];
        if (i !== undefined) mesh.morphTargetInfluences[i] = value;
      }
    });
  }, [model, morphs]);

  // animation
  useEffect(() => {
    mixerRef.current?.stopAllAction();
    actionRef.current = null;
    if (!clip) return;
    const found = THREE.AnimationClip.findByName(animations, clip);
    if (!found) return;
    const mixer = mixerRef.current ?? new THREE.AnimationMixer(model);
    mixerRef.current = mixer;
    const action = mixer.clipAction(found);
    action.setLoop(THREE.LoopRepeat, Infinity);
    action.timeScale = clipSpeed;
    action.play();
    actionRef.current = action;
    return () => {
      action.stop();
    };
  }, [model, animations, clip, clipSpeed]);

  useEffect(() => {
    return () => {
      mixerRef.current?.stopAllAction();
      mixerRef.current?.uncacheRoot(model);
      mixerRef.current = null;
    };
  }, [model]);

  useFrame((_state, delta) => {
    if (mixerRef.current) mixerRef.current.update(delta);
    const acc = fpsAcc.current;
    acc.frames += 1;
    acc.time += delta;
    if (acc.time >= 0.5) {
      onFps?.(acc.frames / acc.time);
      acc.frames = 0;
      acc.time = 0;
    }
  });

  return <primitive object={model} />;
}

useGLTF.preload(CHARMORPH_INVONE_URL);
