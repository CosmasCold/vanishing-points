"use client";

import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  borovskoLifecycle,
  type BorovskoLifecycleStage,
} from "./BorovskoLifecycleStore";
import { getBorovskoRenderTarget } from "./BorovskoShaderWarmup";
import { useEnvironmentWarmup } from "@/lib/engine/sceneWarmup";

const REQUIRED_BOROVSKO_ROOTS = [
  "borovsko-woodland-vegetation",
  "borovsko-valley-landscape",
];

function hasMeshes(root: THREE.Object3D | undefined | null): boolean {
  if (!root) return false;
  let found = false;
  root.traverse((object) => {
    if ((object as THREE.Mesh).isMesh) found = true;
  });
  return found;
}

/** Polls real scene readiness; returns true only if the predicate succeeded before timeout. */
async function waitFor(
  predicate: () => boolean,
  deadlineMs: number,
  isCancelled: () => boolean,
): Promise<boolean> {
  const deadline = performance.now() + deadlineMs;
  while (!predicate()) {
    if (isCancelled() || performance.now() >= deadline) return false;
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  return !isCancelled();
}

export default function BorovskoPrecompileWarmup() {
  const { scene } = useThree();

  useEnvironmentWarmup({
    key: "borovsko",
    lifecycle: {
      setStage: (stage, message, progress) =>
        borovskoLifecycle.setStage(
          stage as BorovskoLifecycleStage,
          message,
          progress,
        ),
      reportComplete: (warmedMeshes, totalPrograms) => {
        borovskoLifecycle.setWarmupProgress(warmedMeshes, totalPrograms, 0.9);
        borovskoLifecycle.markWarmupComplete();
        borovskoLifecycle.markReady();
      },
      markReady: () => borovskoLifecycle.markReady(),
    },
    stages: {
      textures: "initializing-renderer",
      programs: "warming-shaders",
      bindings: "initializing-postprocessing",
    },
    waitForScene: async (isCancelled) => {
      const skyReady = await waitFor(() => Boolean(scene.environment), 4500, isCancelled);
      if (isCancelled()) return;
      if (!skyReady) {
        throw new Error("Borovsko environment sky did not become ready before timeout");
      }
      borovskoLifecycle.setComponentReady("environment-sky");

      const rootsReady = await waitFor(
        () =>
          REQUIRED_BOROVSKO_ROOTS.every((name) =>
            hasMeshes(scene.getObjectByName(name)),
          ),
        4500,
        isCancelled,
      );
      if (isCancelled()) return;
      if (!rootsReady) {
        throw new Error("Borovsko required scene roots did not mount before timeout");
      }

      borovskoLifecycle.setComponentReady("terrain");
      borovskoLifecycle.setComponentReady("vegetation");
      borovskoLifecycle.setComponentReady("bridge");
      borovskoLifecycle.setComponentReady("water");
      borovskoLifecycle.setComponentReady("flashlight");
      borovskoLifecycle.setComponentReady("post-processing");
    },
    hasRequiredContent: (targetScene) =>
      Boolean(targetScene.environment) &&
      REQUIRED_BOROVSKO_ROOTS.every((name) =>
        hasMeshes(targetScene.getObjectByName(name)),
      ),
    includeShadowPrograms: true,
    includeProgramBindings: true,
  });

  return null;
}
