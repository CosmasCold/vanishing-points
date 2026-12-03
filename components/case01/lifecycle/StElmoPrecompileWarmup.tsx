"use client";

import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { stElmoLifecycle, type StElmoLifecycleStage } from "./StElmoLifecycleStore";
import { getStElmoRenderTarget } from "./StElmoShaderWarmup";
import { useEnvironmentWarmup } from "@/lib/engine/sceneWarmup";

const REQUIRED_ST_ELMO_ROOTS = [
  "st-elmo-vegetation-manager",
  "st-elmo-keeper-house-exterior",
  "st-elmo-lighthouse-exterior",
];

function hasMeshes(root: THREE.Object3D | undefined | null): boolean {
  if (!root) return false;
  let found = false;
  root.traverse((object) => {
    if ((object as THREE.Mesh).isMesh) found = true;
  });
  return found;
}

/** Polls real scene readiness; the timer only prevents a busy loop. */
async function waitFor(
  predicate: () => boolean,
  deadlineMs: number,
  isCancelled: () => boolean,
): Promise<void> {
  const deadline = performance.now() + deadlineMs;
  while (!predicate() && performance.now() < deadline) {
    if (isCancelled()) return;
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
}

export default function StElmoPrecompileWarmup() {
  const { scene } = useThree();

  useEnvironmentWarmup({
    key: "st-elmo",
    lifecycle: {
      setStage: (stage, message, progress) =>
        stElmoLifecycle.setStage(
          stage as StElmoLifecycleStage,
          message,
          progress,
        ),
      reportComplete: (warmedMeshes, totalPrograms) =>
        stElmoLifecycle.setWarmupMetrics(warmedMeshes, totalPrograms),
      markReady: () => stElmoLifecycle.markPlayableReady(),
    },
    stages: {
      textures: "loading-assets",
      programs: "warming-shaders",
      bindings: "initializing-postprocessing",
    },
    waitForScene: async (isCancelled) => {
      await waitFor(
        () => Boolean(scene.environment),
        4500,
        isCancelled,
      );
      if (isCancelled()) return;
      if (scene.environment) {
        stElmoLifecycle.setComponentReady("environment-sky");
      }

      await waitFor(
        () =>
          REQUIRED_ST_ELMO_ROOTS.every((name) =>
            hasMeshes(scene.getObjectByName(name)),
          ),
        4500,
        isCancelled,
      );
      if (isCancelled()) return;

      stElmoLifecycle.setComponentReady("terrain");
      stElmoLifecycle.setComponentReady("vegetation");
      stElmoLifecycle.setComponentReady("keeper-house");
      stElmoLifecycle.setComponentReady("lighthouse");

      await waitFor(
        () => Boolean(getStElmoRenderTarget()),
        2500,
        isCancelled,
      );
      if (isCancelled()) return;
      stElmoLifecycle.setComponentReady("post-processing");
    },
    includeShadowPrograms: true,
    includeProgramBindings: true,
  });

  return null;
}
