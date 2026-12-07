"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { archiveLifecycle } from "./ArchiveLifecycleStore";
import { archiveInitScheduler } from "./ArchiveInitScheduler";
import { sanitizeScenePropMaterials } from "../ArchiveRoomBlockout";
import { ARCHIVE_ZONES } from "./ArchiveLocalShadows";
import {
  compileArchivePrograms,
  getArchiveRenderTarget,
  initializeArchiveTextures,
  prepareArchiveProgramBindings,
  type ShaderReadinessEntry,
} from "./ArchiveShaderWarmup";
import {
  beginEnvironmentGeneration,
  createWarmupLifetime,
  isEnvironmentGenerationCurrent,
  registerEnvironmentRenderer,
  releaseEnvironmentRenderer,
  retireEnvironmentGeneration,
} from "@/lib/engine/engineLifecycle";
import { collectSceneTextures, yieldToBrowser } from "@/lib/engine/sceneWarmup";

/**
 * Archive preparation.
 *
 * This component owns only Archive staging: which zone roots must have mounted,
 * which tier is critical, and the diagnostic phase marks. Upload, compilation,
 * binding reflection, cancellation and renderer state preservation are the shared
 * rules in `lib/engine/sceneWarmup.ts`.
 */

const DEFERRED_SUBTREES = new Set([
  "archive-repository-zone-root",
  "archive-radiator-repository",
  "archive-corridor-network-root",
  "archive-west-corridor-network-root",
  "archive-floor2-zone-root",
  "archive-floor1-zone-root",
  "archive-floor4-zone-root",
  "archive-basement-zone-root",
  "stairwell-subscene-group",
  "records-room-subscene-group",
  "archive-radiator-corridor",
  "archive-radiator-tjunction",
  "archive-radiator-records",
  "archive-radiator-stairwell",
  "archive-radiator-west-corridor",
  "archive-radiator-west-tjunction",
]);

const REQUIRED_ZONE_ROOTS = [
  "archive-architecture-root",
  "archive-carrel-zone-root",
  "archive-repository-zone-root",
  "archive-corridor-network-root",
  "archive-west-corridor-network-root",
  "archive-radiator-layout",
];

const ENVIRONMENT_PROBE_DEADLINE_MS = 4500;
const COMPOSER_DEADLINE_MS = 3000;
const MOUNT_DEADLINE_MS = 4500;
const LIGHT_SETTLE_DEADLINE_MS = 5000;
const LIGHT_SETTLE_QUIET_MS = 480;

interface ArchiveWarmupInstrumentation {
  criticalDurationMs?: number;
  totalDurationMs?: number;
  criticalPrograms?: number;
  totalPrograms?: number;
  criticalTextures?: number;
  totalTextures?: number;
  textureUploads?: unknown;
  phases?: Record<string, number>;
  tier1Objects?: number | null;
}

function hasMeshes(root: THREE.Object3D | undefined | null): boolean {
  if (!root) return false;
  let count = 0;
  root.traverse((object) => {
    if ((object as THREE.Mesh).isMesh) count++;
  });
  return count > 0;
}

/** Polls a real readiness predicate; the timer only avoids a busy loop. */
async function waitForReadiness(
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

/**
 * Waits for required scene roots without giving up. A hidden tab can defer the
 * first React render indefinitely; giving up would release the overlay onto an
 * empty Archive. Returns false only when the generation is cancelled.
 */
async function waitForSceneMount(
  predicate: () => boolean,
  deadlineMs: number,
  isCancelled: () => boolean,
): Promise<boolean> {
  const softDeadline = performance.now() + deadlineMs;
  while (!predicate()) {
    if (isCancelled()) return false;
    // Past the soft deadline we keep waiting, but only in visibility-aware
    // steps: the next React render will mount the roots.
    await new Promise((resolve) =>
      setTimeout(resolve, performance.now() > softDeadline ? 300 : 40),
    );
  }
  return true;
}

function countVisibleLights(scene: THREE.Scene): number {
  let count = 0;
  scene.traverseVisible((object) => {
    if (
      (object as THREE.PointLight).isPointLight ||
      (object as THREE.SpotLight).isSpotLight
    ) {
      count++;
    }
  });
  return count;
}

/** Waits until local-shadow specialisations stop changing light counts. */
async function waitForStableLighting(
  scene: THREE.Scene,
  isCancelled: () => boolean,
): Promise<void> {
  const deadline = performance.now() + LIGHT_SETTLE_DEADLINE_MS;
  let previous = countVisibleLights(scene);
  let lastChange = performance.now();
  while (previous > 0 && performance.now() < deadline) {
    if (isCancelled()) return;
    await new Promise((resolve) => setTimeout(resolve, 80));
    const next = countVisibleLights(scene);
    if (next !== previous) {
      previous = next;
      lastChange = performance.now();
    } else if (performance.now() - lastChange > LIGHT_SETTLE_QUIET_MS) {
      break;
    }
  }
}

export default function ArchivePrecompileWarmup() {
  const { gl, scene, camera } = useThree();
  const lifetimeRef = useRef<{ cancelled: boolean } | null>(null);
  const corridorWarmedRef = useRef(false);

  useEffect(() => {
    const lifetime = createWarmupLifetime();
    lifetimeRef.current = lifetime;
    const generation = beginEnvironmentGeneration("archive");
    registerEnvironmentRenderer(generation, gl);
    const isCancelled = () =>
      lifetime.cancelled || !isEnvironmentGenerationCurrent(generation);

    (scene.userData as Record<string, unknown>).__archiveTier1Compiled = false;
    archiveInitScheduler.reset();
    corridorWarmedRef.current = false;

    const runProgressiveWarmup = async () => {
      const warmupStart =
        typeof performance !== "undefined" ? performance.now() : Date.now();
      const phases: Record<string, number> = {};
      const mark = (name: string) => {
        phases[name] = +(performance.now() - warmupStart).toFixed(1);
        phases[`${name}At`] = +performance.now().toFixed(1);
      };
      mark("start");

      try {
        await yieldToBrowser();
        if (isCancelled()) return;

        // 1. The environment probe must have captured scene.environment.
        await waitForReadiness(
          () =>
            Boolean(scene.environment) ||
            Boolean(
              archiveLifecycle.getSnapshot().readyComponents["environment-probe"],
            ),
          ENVIRONMENT_PROBE_DEADLINE_MS,
          isCancelled,
        );
        if (isCancelled()) return;
        mark("environmentWaitEnd");

        const isArchiveScene = Boolean(
          scene.userData.archiveSubscenesPrepareInitial ||
          scene.getObjectByName("archive-architecture-root") ||
            scene.getObjectByName("archive-carrel-zone-root") ||
            scene.getObjectByName("archive-repository-zone-root") ||
            scene.getObjectByName("archive-corridor-network-root"),
        );

        // 2. Compile against the real composer target, not the default buffer.
        if (isArchiveScene) {
          await waitForReadiness(
            () => Boolean(getArchiveRenderTarget()),
            COMPOSER_DEADLINE_MS,
            isCancelled,
          );
          if (isCancelled()) return;
        }

        // 3. Zone roots and their practical lights must have mounted. A hidden
        // tab can defer React's first render; releasing readiness here would
        // compile nothing and drop the overlay onto an empty Archive.
        if (isArchiveScene) {
          await waitForSceneMount(
            () =>
              REQUIRED_ZONE_ROOTS.filter(
                (name) =>
                  !scene.userData.archiveSubscenesPrepareInitial ||
                  name !== "archive-radiator-layout",
              ).every((name) => hasMeshes(scene.getObjectByName(name))),
            MOUNT_DEADLINE_MS,
            isCancelled,
          );
          if (isCancelled()) return;
        }
        mark("zoneMountWaitEnd");

        await waitForStableLighting(scene, isCancelled);
        if (isCancelled()) return;
        mark("lightSettleEnd");

        // 4. Tier 1 covers only the starting Carrel, shared architecture,
        // doorway and radiator. Repository and outer wings warm afterwards.
        const buildTier1Root = () => {
          const root = new THREE.Group();
          const objects: THREE.Object3D[] = [];
          const seen = new Set<THREE.Object3D>();
          const walkTier1 = (object: THREE.Object3D) => {
            if (
              (object.userData as Record<string, unknown>)
                .archiveDepartmentRoom !== undefined
            ) {
              return;
            }
            if (object.name && DEFERRED_SUBTREES.has(object.name)) return;
            if (
              ((object as THREE.Mesh).isMesh ||
                (object as THREE.Points).isPoints) &&
              !seen.has(object)
            ) {
              seen.add(object);
              objects.push(object);
            }
            for (let i = 0; i < object.children.length; i++) {
              walkTier1(object.children[i]);
            }
          };
          walkTier1(scene);
          root.traverse = (callback) => {
            objects.forEach(callback);
          };
          (root.userData as Record<string, unknown>).archiveTier1ObjectCount =
            objects.length;
          return { tier1Root: root, tier1Objects: objects };
        };

        let { tier1Root, tier1Objects } = buildTier1Root();
        const tierDeadline = performance.now() + MOUNT_DEADLINE_MS;
        while (tier1Objects.length === 0) {
          if (isCancelled()) return;
          if (performance.now() > tierDeadline) {
            archiveLifecycle.setError(
              "Archive geometry never mounted",
              "Warmup refused to release readiness for an empty Archive scene.",
            );
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, 200));
          ({ tier1Root, tier1Objects } = buildTier1Root());
        }

        sanitizeScenePropMaterials(tier1Root);
        mark("sanitizeEnd");

        scene.updateWorldMatrix(true, true);
        const prepareLocalShadows = (scene.userData as Record<string, unknown>)
          .archiveLocalShadowsPrepare as
          | ((root?: THREE.Object3D, cam?: THREE.Camera, lightScene?: THREE.Object3D) => void)
          | undefined;
        if (typeof prepareLocalShadows === "function") {
          prepareLocalShadows(tier1Root, camera, scene);
        }
        mark("localShadowsPrepareEnd");

        archiveLifecycle.setStage(
          "warming-shaders",
          "Precompiling Archive shaders & shadow passes...",
          0.6,
        );

        const readinessRegistry =
          ((scene.userData as Record<string, unknown>)
            .__archiveShaderReadinessRegistry as
            | Map<string, ShaderReadinessEntry>
            | undefined) ?? new Map<string, ShaderReadinessEntry>();
        (scene.userData as Record<string, unknown>).__archiveShaderReadinessRegistry =
          readinessRegistry;
        const sharedDepthKeys =
          ((scene.userData as Record<string, unknown>)
            .__archiveShadowDepthKeys as Set<string> | undefined) ??
          new Set<string>();
        (scene.userData as Record<string, unknown>).__archiveShadowDepthKeys =
          sharedDepthKeys;
        const sharedDistKeys =
          ((scene.userData as Record<string, unknown>)
            .__archiveShadowDistKeys as Set<string> | undefined) ??
          new Set<string>();
        (scene.userData as Record<string, unknown>).__archiveShadowDistKeys =
          sharedDistKeys;

        await compileArchivePrograms(
          gl,
          scene,
          camera,
          getArchiveRenderTarget(),
          gl.shadowMap.enabled,
          scene.environment,
          isCancelled,
          tier1Root,
          40,
          readinessRegistry,
        );
        if (isCancelled()) return;

        // 5. Precompile the handheld flashlight per Carrel position.
        const flashlight = scene.getObjectByName("archive-pocket-flashlight");
        const carrelZones = Array.isArray(ARCHIVE_ZONES)
          ? ARCHIVE_ZONES.filter((zone) => zone.name === "carrel")
          : [];
        if (flashlight && carrelZones.length > 0) {
          const originalPosition = flashlight.position.clone();
          const zoneCenter = new THREE.Vector3();
          for (const zone of carrelZones) {
            if (isCancelled()) return;
            zone.box.getCenter(zoneCenter);
            flashlight.position.copy(zoneCenter);
            flashlight.updateWorldMatrix(true, true);
            await compileArchivePrograms(
              gl,
              scene,
              camera,
              getArchiveRenderTarget(),
              gl.shadowMap.enabled,
              scene.environment,
              isCancelled,
              flashlight,
              96,
              readinessRegistry,
            );
          }
          flashlight.position.copy(originalPosition);
          flashlight.updateWorldMatrix(true, true);
        }
        if (isCancelled()) return;
        mark("tier1CompileEnd");
        (scene.userData as Record<string, unknown>).__archiveTier1Compiled = true;

        // 6. Upload the tier-1 textures exactly once, through the shared cache.
        const textures = collectSceneTextures(tier1Root);
        archiveLifecycle.setStage(
          "warming-shaders",
          `Initializing ${textures.size} Archive textures...`,
          0.85,
        );
        mark("textureCollectEnd");
        const uploadMetrics = await initializeArchiveTextures(
          gl,
          textures,
          isCancelled,
        );
        if (isCancelled()) return;
        mark("textureUploadEnd");

        const prepareInitialSubscenes = scene.userData.archiveSubscenesPrepareInitial as (() => Promise<void>) | undefined;
        if (prepareInitialSubscenes) {
          await prepareInitialSubscenes();
          if (isCancelled()) return;
          mark("initialSubscenesReady");
        }
        const tier1Programs = gl.info.programs?.length ?? readinessRegistry.size;
        archiveLifecycle.reportCriticalWarmupComplete(tier1Programs, tier1Programs);
        archiveLifecycle.reportWarmupComplete(tier1Programs, tier1Programs);

        const warmupDuration = +(
          (typeof performance !== "undefined" ? performance.now() : Date.now()) -
          warmupStart
        ).toFixed(2);

        if (typeof window !== "undefined") {
          const debug = window as unknown as {
            __archiveWarmupInstrumentation?: ArchiveWarmupInstrumentation;
          };
          const instrumentation: ArchiveWarmupInstrumentation =
            debug.__archiveWarmupInstrumentation ?? {};
          instrumentation.criticalDurationMs = warmupDuration;
          instrumentation.totalDurationMs = warmupDuration;
          instrumentation.criticalPrograms = tier1Programs;
          instrumentation.totalPrograms = tier1Programs;
          instrumentation.criticalTextures = textures.size;
          instrumentation.totalTextures = textures.size;
          instrumentation.textureUploads = uploadMetrics;
          instrumentation.phases = phases;
          instrumentation.tier1Objects =
            (tier1Root.userData as Record<string, unknown>)
              .archiveTier1ObjectCount as number;
          debug.__archiveWarmupInstrumentation = instrumentation;
        }

        console.log(
          `[ArchivePrecompileWarmup] Tier 1 Critical Warmup complete in ${warmupDuration}ms (${tier1Programs} programs, ${textures.size} textures). Loading screen released.`,
        );
        mark("complete");
      } catch (error) {
        if (isCancelled()) return;
        console.warn("[ArchivePrecompileWarmup] Critical warmup notice:", error);
        archiveLifecycle.setError(
          "Archive shader or texture warmup failed",
          String(error),
        );
      }
    };

    void runProgressiveWarmup();

    return () => {
      lifetime.cancelled = true;
      retireEnvironmentGeneration(generation);
      releaseEnvironmentRenderer(generation, gl);
      (scene.userData as Record<string, unknown>).__archiveTier1Compiled = false;
      archiveInitScheduler.cancel("archive-tier2-repository");
      archiveInitScheduler.cancel("archive-tier2-corridor");
    };
  }, [gl, scene, camera]);

  // Background compilation is not restarted during gameplay: movement and doors
  // must never contend with a background gl.compile() stall.
  useFrame(() => {
    if (corridorWarmedRef.current) return;
    if (archiveLifecycle.getSnapshot().stage === "ready") {
      corridorWarmedRef.current = true;
      if (typeof window !== "undefined") {
        (
          window as unknown as { __archiveTier2Complete?: boolean }
        ).__archiveTier2Complete = true;
      }
    }
  });

  return null;
}
