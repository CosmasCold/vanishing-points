"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useEnvironmentWarmup } from "@/lib/engine/sceneWarmup";
import {
  isImmutableStaticTransform,
  pruneEnvironmentAssets,
  retainEnvironmentAsset,
} from "@/lib/engine/engineLifecycle";
import { deepDisposeScene } from "@/lib/sceneDisposer";

let nextSharedMountId = 1;

export interface ScenePrecompileWarmupProps {
  environmentKey?: string;
  onWarmupComplete?: () => void;
  onReady?: () => void;
  onError?: (detail: string) => void;
  freezeStaticMatrices?: boolean;
  assetPaths?: readonly string[];
  disposeOnUnmount?: boolean;
}

/**
 * Universal scene precompile & warmup gate.
 *
 * 1. Freezes matrices on static props that are positively identified as
 *    immutable (dynamic, interactive and animated objects are left alone).
 * 2. Compiles shader programs against the real camera and scene lighting.
 * 3. Pre-uploads textures in frame-budgeted slices.
 * 4. Optionally manages generation-scoped asset leases, disposal, and
 *    first-rendered-frame readiness notification (`onReady`).
 */
export function ScenePrecompileWarmup({
  environmentKey = "shared-scene",
  onWarmupComplete,
  onReady,
  onError,
  freezeStaticMatrices = true,
  assetPaths,
  disposeOnUnmount = false,
}: ScenePrecompileWarmupProps) {
  const { scene, gl } = useThree();
  const warmedRef = useRef(false);
  const readyFiredRef = useRef(false);
  const frameCountRef = useRef(0);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    warmedRef.current = false;
    readyFiredRef.current = false;
    frameCountRef.current = 0;
    const ownerId = `${environmentKey}:${nextSharedMountId++}`;
    let released = false;
    if (assetPaths) {
      for (const path of assetPaths) retainEnvironmentAsset(ownerId, path);
    }
    return () => {
      if (released) return;
      released = true;
      pruneEnvironmentAssets(ownerId);
      if (disposeOnUnmount) {
        try {
          deepDisposeScene(
            scene,
            gl,
            assetPaths ? [...assetPaths] : undefined,
            ownerId,
          );
        } catch {}
      }
    };
  }, [environmentKey, assetPaths, disposeOnUnmount, scene, gl]);

  useFrame(() => {
    if (!warmedRef.current || readyFiredRef.current) return;
    frameCountRef.current += 1;
    if (frameCountRef.current >= 2) {
      readyFiredRef.current = true;
      onReadyRef.current?.();
    }
  });

  useEnvironmentWarmup({
    key: environmentKey,
    lifecycle: {
      setStage: () => {},
      markReady: () => {},
      markError: (_msg, detail) => {
        onErrorRef.current?.(detail ?? _msg);
      },
    },
    stages: {
      textures: "warming-shaders",
      programs: "warming-shaders",
    },
    waitForScene: async (isCancelled) => {
      if (isCancelled() || !freezeStaticMatrices) return;
      scene.traverse((object) => {
        // Positive identification only: the object must live inside a subtree
        // that its author explicitly marked as immutable static geometry.
        // The absence of a dynamic flag is not evidence of immutability.
        if (!isImmutableStaticTransform(object)) return;

        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh || !mesh.matrixAutoUpdate) return;
        if (
          (mesh as THREE.SkinnedMesh).isSkinnedMesh ||
          (mesh as THREE.InstancedMesh).isInstancedMesh ||
          (mesh as THREE.BatchedMesh).isBatchedMesh ||
          mesh.geometry?.morphAttributes?.position?.length
        ) {
          // Deformed by bones, per-instance matrices, batching or morph
          // targets: its matrix is not the whole transform.
          return;
        }
        if (
          mesh.userData?.isDynamic ||
          mesh.userData?.isInteractive ||
          mesh.userData?.isAnimated
        ) {
          return;
        }
        // Baked meshes already have matrixAutoUpdate=false and an authored
        // matrix, so they are skipped above; calling updateMatrix() would
        // replace that authored matrix with an identity TRS.
        mesh.updateMatrix();
        mesh.updateMatrixWorld();
        mesh.matrixAutoUpdate = false;
      });
    },
    collectRoot: () => scene,
    compileRoot: () => scene,
    includeShadowPrograms: false,
    includeProgramBindings: false,
    onComplete: () => {
      warmedRef.current = true;
      onWarmupComplete?.();
    },
  });

  return null;
}

export default ScenePrecompileWarmup;
