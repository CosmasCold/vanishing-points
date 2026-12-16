"use client";

import "@/lib/case01/assetUrlResolver";
import { useEffect, useLayoutEffect, useState, useCallback, useRef, Suspense } from "react";
import * as THREE from "three";
import { Canvas, useThree, useFrame } from "@react-three/fiber";
import { useGameStore } from "@/stores/gameStore";
import { recordPhysicalInteraction } from "@/lib/investigation/physicalInteraction";
import { getSharedInteractionManager } from "@/lib/framework/InteractionManager";
import ErrorBoundary from "@/components/shell/ErrorBoundary";
import StElmoCamera from "./StElmoCamera";
import StElmoInspectionModal, { StElmoTargetId } from "./StElmoInspectionModal";
import SubsceneManager, { preloadSubscene } from "./SubsceneManager";
import { deepDisposeScene } from "@/lib/sceneDisposer";
import { markInvestigationComplete, withdrawExpedition } from "@/lib/expedition/manager";
import { pruneEnvironmentAssets, retainEnvironmentAsset } from "@/lib/engine/engineLifecycle";
import { applyShadowOptimization } from "@/hooks/useShadowOptimization";
import StElmoPerfOverlay from "./StElmoPerfOverlay";
import StElmoLightReporter from "./StElmoLightReporter";
import { PerfProvider, StElmoPerfCollector, getPerfSnapshot } from "./StElmoPerfCollector";
import { StElmoShadowToggle } from "./StElmoShadowToggle";
import { StElmoVegetationToggle } from "./StElmoVegetationToggle";
import { StElmoPostProcessToggle } from "./StElmoPostProcessToggle";
import FlashlightTyndallMotes from "@/components/shared/FlashlightTyndallMotes";
import { PlayerCharacterBody } from "@/components/shared/PlayerCharacterBody";
import StElmoInitialRenderGate from "./lifecycle/StElmoInitialRenderGate";
import StElmoPrecompileWarmup from "./lifecycle/StElmoPrecompileWarmup";
import { stElmoLifecycle } from "./lifecycle/StElmoLifecycleStore";
import StElmoOceanAmbience from "./StElmoOceanAmbience";
export const ST_ELMO_GLB_PATHS = [
  "/objects/case01/pinetree/pine_tree.glb",
  "/objects/case01/tree_douglas_fir.glb",
  "/objects/case01/tree_norway_spruce.glb",
  "/objects/case01/foliage_bush_runtime.glb",
  "/objects/case01/foliage_fern.glb",
  "/objects/case01/lump_grass_runtime.glb",
  "/objects/case01/forest_boulder_runtime.glb",
  "/objects/case01/rock.glb",
  "/objects/case01/maple_tree_variants.glb",
  "/objects/case01/victorian_street_lamp.glb",
  "/objects/case01/worn_shed_pbr_game-ready.glb",
  "/objects/case01/OldHouse.glb",
];

type TextureUniform = { value?: unknown };
type TextureBearingMaterial = THREE.Material & Partial<Record<string, THREE.Texture | null>> & {
  uniforms?: Record<string, TextureUniform>;
};
type TextureWithDataFlag = THREE.Texture & { isDataTexture?: boolean };
type TextureImageInfo = {
  src?: string;
  currentSrc?: string;
  width?: number;
  height?: number;
};
type PerformanceWithMemory = Performance & { memory?: { usedJSHeapSize?: number } };

function SceneBridge() {
  const { scene, camera, gl } = useThree();
  const lastDiagRef = useRef(0);
  const activeSceneRef = useRef<THREE.Scene | null>(null);

  useEffect(() => {
    activeSceneRef.current = scene;
    (window as unknown as { __stElmoScene: unknown }).__stElmoScene = scene;
    (window as unknown as { __stElmoCamera: unknown }).__stElmoCamera = camera;
    (window as unknown as { __stElmoGl: unknown }).__stElmoGl = gl;
    (window as unknown as { __stElmoTHREE: unknown }).__stElmoTHREE = THREE;

    const auditActiveTextures = () => {
      const textureMap = new Map<string, { count: number; objects: string[]; dims: string }>();

      const checkTexture = (tex: unknown, ownerName: string) => {
        const texture = tex instanceof THREE.Texture ? (tex as TextureWithDataFlag) : null;
        if (!texture) return;
        const image = texture.image as TextureImageInfo | undefined;
        const src = image?.src || image?.currentSrc || texture.name || `texture_id_${texture.id}`;
        const dims = image
          ? `${image.width || "?"}x${image.height || "?"}`
          : texture.isDataTexture
          ? "unknown (Data)"
          : "unknown";
        const entry = textureMap.get(src) || { count: 0, objects: [], dims };
        entry.count++;
        if (entry.objects.length < 4 && !entry.objects.includes(ownerName)) {
          entry.objects.push(ownerName);
        }
        textureMap.set(src, entry);
      };

      if (scene.environment) checkTexture(scene.environment, "scene.environment");
      if (scene.background) checkTexture(scene.background, "scene.background");

      scene.traverse((obj) => {
        if (obj instanceof THREE.Light && "map" in obj) {
          const lightMap = obj.map;
          if (lightMap instanceof THREE.Texture) {
            checkTexture(lightMap, `${obj.name || obj.type}.map`);
          }
        }
        if (obj instanceof THREE.Mesh) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((mat) => {
            if (!mat) return;
            const owner = obj.name || obj.type;
            const keys = [
              "map",
              "normalMap",
              "roughnessMap",
              "metalnessMap",
              "aoMap",
              "bumpMap",
              "displacementMap",
              "emissiveMap",
              "alphaMap",
              "lightMap",
              "clearcoatMap",
              "clearcoatRoughnessMap",
              "clearcoatNormalMap",
              "transmissionMap",
              "thicknessMap",
              "specularIntensityMap",
              "specularColorMap",
            ];
            const material = mat as TextureBearingMaterial;
            keys.forEach((k) => {
              const value = material[k];
              if (value instanceof THREE.Texture) checkTexture(value, `${owner}.${k}`);
            });
            if (material.uniforms) {
              Object.entries(material.uniforms).forEach(([uName, uVal]) => {
                if (uVal.value instanceof THREE.Texture) {
                  checkTexture(uVal.value, `${owner}.uniforms.${uName}`);
                }
              });
            }
          });
        }
      });

      const list = Array.from(textureMap.entries()).map(([src, info]) => ({
        src,
        dims: info.dims,
        count: info.count,
        usedBy: info.objects.join(", "),
      }));
      return { totalUnique: textureMap.size, textures: list };
    };

    (window as unknown as { __stElmoAuditTextures: unknown }).__stElmoAuditTextures = auditActiveTextures;
    for (const path of ST_ELMO_GLB_PATHS) retainEnvironmentAsset("case-01", path);

    // Initial mount diagnostic
    console.log("[GPU DIAGNOSTIC: MOUNT]", {
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
    });

    // Shader preparation.
    //
    // This used to schedule a full gl.compile(scene, camera) burst 3000ms after
    // mount, i.e. three seconds INTO gameplay. That produced a multi-second
    // freeze during normal traversal (measured worst frame 18.5s in the
    // St. Elmo route benchmark) and created its programs while the player was
    // already moving.
    //
    const releaseRenderer = () => {
      if (useGameStore.getState().session.phase === "case") return;
      try {
        gl.renderLists?.dispose?.();
      } catch {}
    };

    window.addEventListener("vp:release-webgl-context", releaseRenderer);

    return () => {
      window.removeEventListener("vp:release-webgl-context", releaseRenderer);
      delete (window as unknown as { __stElmoScene?: unknown }).__stElmoScene;
      delete (window as unknown as { __stElmoCamera?: unknown }).__stElmoCamera;
      delete (window as unknown as { __stElmoGl?: unknown }).__stElmoGl;
      delete (window as unknown as { __stElmoTHREE?: unknown }).__stElmoTHREE;
      delete (window as unknown as { __stElmoAuditTextures?: unknown }).__stElmoAuditTextures;

      if (activeSceneRef.current === scene) activeSceneRef.current = null;

      // Next.js development Strict Mode runs an effect cleanup/setup replay on
      // the same mounted scene. A zero-delay teardown lets that setup restore
      // activeSceneRef before we dispose anything. A genuine unmount still
      // disposes the outgoing scene and its GLTF resources.
      window.setTimeout(() => {
        if (activeSceneRef.current === scene) return;
        const session = useGameStore.getState().session;
        if (session.phase === "case" && session.currentCaseId === "case-01-st-elmo") return;
        try {
          pruneEnvironmentAssets("case-01");
          deepDisposeScene(scene, gl, ST_ELMO_GLB_PATHS, "case-01");
        } catch (err) {
          console.warn("[StElmo Disposal] Non-fatal error during scene cleanup:", err);
        }
      }, 0);
    };
  }, [scene, camera, gl]);

  useFrame((state) => {
    const elapsed = state.clock.getElapsedTime();
    if (elapsed - lastDiagRef.current > 3.0) {
      lastDiagRef.current = elapsed;
      const mem = gl.info.memory;
      const perf = getPerfSnapshot();
      const heap = (performance as PerformanceWithMemory).memory?.usedJSHeapSize;
      const heapStr = heap ? ` | Heap: ${(heap / (1024 * 1024)).toFixed(1)}MB` : "";
      console.log(
        `[GPU DIAGNOSTIC] Geometries: ${mem.geometries}, Textures: ${mem.textures} | Render Calls: ${perf.drawCalls}, Tris: ${perf.triangles}${heapStr}`
      );
    }
  });

  return null;
}

// Tiny R3F component that detects the first rendered frame and calls a callback.
// This is the authoritative readiness signal for the loading overlay: the render
// loop is live, the scene graph is mounted, and the player can interact.
function StElmoReadinessRelay({ onFirstFrame }: { onFirstFrame?: React.RefObject<(() => void) | undefined> }) {
  const firstFrameRef = useRef(true);

  useFrame(() => {
    if (firstFrameRef.current && onFirstFrame?.current) {
      firstFrameRef.current = false;
      onFirstFrame.current();
    }
  });

  return null;
}

interface StElmoShellProps {
  onReady?: () => void;
}

export type StElmoSubScene = "exterior" | "keeper-house-interior" | "keeper-house-cellar" | "lighthouse-interior" | "shed-interior";

export const LIGHTHOUSE_INTERIOR_SPAWN_POSITION: [number, number, number] = [0.00, 2.05, -2.20];
export const LIGHTHOUSE_INTERIOR_SPAWN_YAW = Math.PI;
export const LIGHTHOUSE_INTERIOR_SPAWN_PITCH = 0;

export const LIGHTHOUSE_EXTERIOR_RETURN_POSITION: [number, number, number] = [13.1564, 2.68, 4.80];
export const LIGHTHOUSE_EXTERIOR_RETURN_YAW = 0;
export const LIGHTHOUSE_EXTERIOR_RETURN_PITCH = 0;

export const LIGHTHOUSE_BALCONY_INTERIOR_SPAWN_POSITION: [number, number, number] = [0.00, 4.752 + 2.05, -2.00];
export const LIGHTHOUSE_BALCONY_INTERIOR_SPAWN_YAW = Math.PI;
export const LIGHTHOUSE_BALCONY_INTERIOR_SPAWN_PITCH = 0;

export const LIGHTHOUSE_BALCONY_EXTERIOR_RETURN_POSITION: [number, number, number] = [13.1564, 4.752 + 2.05, 6.35];
export const LIGHTHOUSE_BALCONY_EXTERIOR_RETURN_YAW = 0;
export const LIGHTHOUSE_BALCONY_EXTERIOR_RETURN_PITCH = 0;

export const SHED_INTERIOR_SPAWN_POSITION: [number, number, number] = [26.64, 3.28, -31.40];
export const SHED_INTERIOR_SPAWN_YAW = 0;
export const SHED_INTERIOR_SPAWN_PITCH = 0;

export const SHED_EXTERIOR_RETURN_POSITION: [number, number, number] = [26.64, 3.29, -29.80];
export const SHED_EXTERIOR_RETURN_YAW = Math.PI;
export const SHED_EXTERIOR_RETURN_PITCH = 0;

export const CELLAR_INTERIOR_SPAWN_POSITION: [number, number, number] = [-1.084, 0.25, -4.20];
export const CELLAR_INTERIOR_SPAWN_YAW = Math.PI;
export const CELLAR_INTERIOR_SPAWN_PITCH = 0;

export const CELLAR_EXTERIOR_RETURN_POSITION: [number, number, number] = [-1.084, 2.12, -9.60];
export const CELLAR_EXTERIOR_RETURN_YAW = Math.PI;
export const CELLAR_EXTERIOR_RETURN_PITCH = 0;

export default function StElmoShell({ onReady }: StElmoShellProps) {
  const [inspectionTarget, setInspectionTarget] = useState<StElmoTargetId | null>(null);
  const [subScene, setSubScene] = useState<StElmoSubScene>("exterior");
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [transitionOpacity, setTransitionOpacity] = useState(0);

  // Loading lifecycle state (for loading overlay)
  const [lifecycleStage, setLifecycleStage] = useState<"loading" | "ready" | "error">("loading");
  const [lifecycleProgress, setLifecycleProgress] = useState(0);
  const [lifecycleMessage, setLifecycleMessage] = useState<string>("Preparing the Lighthouse Log");
  const [lifecycleErrorDetail, setLifecycleErrorDetail] = useState<string | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [overlayOpacity, setOverlayOpacity] = useState(1);
  const interactionHudRef = useRef<HTMLDivElement>(null);

  const [pendingSpawn, setPendingSpawn] = useState<{
    position: [number, number, number];
    yaw: number;
    pitch?: number;
  } | null>(null);
  const [activePrompt, setActivePrompt] = useState<string | null>(null);


  // St. Elmo's sole dedicated ambience is StElmoOceanAmbience.
  // Do not run the legacy boot-ambience loop inside the lighthouse,
  // Keeper's House, shed or exterior: it layered unwanted noises over the surf.

  useEffect(() => {
    console.log("[ALLOCATION DIAGNOSTIC]", {
      canvasesInDOM: document.querySelectorAll("canvas").length,
      audioElements: document.querySelectorAll("audio").length,
      totalImagesInDOM: document.querySelectorAll("img").length,
      videoElements: document.querySelectorAll("video").length,
    });
  }, []);

  const reportedReadyRef = useRef(false);

  // Reset the readiness state machine before St. Elmo's preparation effect
  // starts, so a previous visit's progress can never leak into this one.
  useLayoutEffect(() => {
    stElmoLifecycle.reset();
    reportedReadyRef.current = false;
  }, []);

  // Dismiss the loading overlay only when St. Elmo shader warmup, texture
  // pre-upload and render target preparation have actually completed. There is
  // no timer fallback: a timeout must never declare an unprepared scene ready.
  useEffect(() => {
    const applySnapshot = () => {
      const snapshot = stElmoLifecycle.getSnapshot();
      if (snapshot.isPlayableReady) {
        setLifecycleStage("ready");
        setOverlayOpacity(0);
        if (!reportedReadyRef.current) {
          reportedReadyRef.current = true;
          onReady?.();
        }
      } else if (snapshot.stage === "error") {
        setLifecycleStage("error");
        setLifecycleErrorDetail(
          snapshot.errorDetail ?? snapshot.message ?? "St. Elmo preparation failed",
        );
      }
    };
    const unsub = stElmoLifecycle.subscribe(applySnapshot);
    // The store is module-level and may already be ready if this shell mounted
    // during the transition fade; a subscription alone would never be notified.
    applySnapshot();

    return () => {
      unsub();
    };
  }, [onReady]);

  const handleInteract = useCallback((id: string) => {
    if (id === "st-elmo-exit") {
      recordPhysicalInteraction("st-elmo-exit", "case-01");
      // Slice 3: departing concludes Case 01 when the canonical
      // criteria hold (SE-01..SE-05 + traverse, data/caseConclusion.ts).
      // The expedition manager is the sole authority: it re-checks
      // canConcludeInvestigation, finalizes as investigation-completed
      // and grants rewards via completeCase (which returns the session
      // to the Archive). When criteria are unmet it no-ops and the
      // voluntary withdraw below proceeds exactly as before.
      markInvestigationComplete("case-01");
      withdrawExpedition();
      return;
    }

    if (id === "keeper-house-front-door") {
      if (isTransitioning) return;
      setIsTransitioning(true);
      setTransitionOpacity(1);
      setTimeout(() => {
        setSubScene("keeper-house-interior");
        setPendingSpawn({
          position: [0.985, 2.65, 2.20],
          yaw: 0,
          pitch: 0,
        });
        setTimeout(() => {
          setTransitionOpacity(0);
          setTimeout(() => {
            setIsTransitioning(false);
          }, 320);
        }, 120);
      }, 300);
      return;
    }

    if (id === "keeper-house-rear-door") {
      if (isTransitioning) return;
      setIsTransitioning(true);
      setTransitionOpacity(1);
      setTimeout(() => {
        setSubScene("keeper-house-interior");
        setPendingSpawn({
          position: [-4.39, 2.65, -5.80],
          yaw: Math.PI,
          pitch: 0,
        });
        setTimeout(() => {
          setTransitionOpacity(0);
          setTimeout(() => {
            setIsTransitioning(false);
          }, 320);
        }, 120);
      }, 300);
      return;
    }

    if (id === "keeper-house-kitchen-door") {
      window.dispatchEvent(new Event("st-elmo:kitchen-door-toggle"));
      return;
    }
   if (id === "keeper-house-refrigerator") {
      window.dispatchEvent(new Event("st-elmo:old-refrigerator-toggle"));
      return;
    }

    if (id === "keeper-house-exit-door") {
      if (isTransitioning) return;
      setIsTransitioning(true);
      setTransitionOpacity(1);
      setTimeout(() => {
        setSubScene("exterior");
        setPendingSpawn({
          position: [0.985, 2.55, 3.65],
          yaw: Math.PI,
          pitch: 0,
        });
        setTimeout(() => {
          setTransitionOpacity(0);
          setTimeout(() => {
            setIsTransitioning(false);
          }, 320);
        }, 120);
      }, 300);
      return;
    }

    if (id === "keeper-house-rear-exit-door") {
      if (isTransitioning) return;
      setIsTransitioning(true);
      setTransitionOpacity(1);
      setTimeout(() => {
        setSubScene("exterior");
        setPendingSpawn({
          position: [-4.39, 2.12, -7.85],
          yaw: 0,
          pitch: 0,
        });
        setTimeout(() => {
          setTransitionOpacity(0);
          setTimeout(() => {
            setIsTransitioning(false);
          }, 320);
        }, 120);
      }, 300);
      return;
    }

    if (id === "lighthouse-exterior-door") {
      if (isTransitioning) return;
      setIsTransitioning(true);
      setTransitionOpacity(1);
      setTimeout(() => {
        setSubScene("lighthouse-interior");
        setPendingSpawn({
          position: LIGHTHOUSE_INTERIOR_SPAWN_POSITION,
          yaw: LIGHTHOUSE_INTERIOR_SPAWN_YAW,
          pitch: LIGHTHOUSE_INTERIOR_SPAWN_PITCH,
        });
        setTimeout(() => {
          setTransitionOpacity(0);
          setTimeout(() => {
            setIsTransitioning(false);
          }, 320);
        }, 120);
      }, 300);
      return;
    }

    if (id === "lighthouse-exit-door") {
      if (isTransitioning) return;
      setIsTransitioning(true);
      setTransitionOpacity(1);
      setTimeout(() => {
        setSubScene("exterior");
        setPendingSpawn({
          position: LIGHTHOUSE_EXTERIOR_RETURN_POSITION,
          yaw: LIGHTHOUSE_EXTERIOR_RETURN_YAW,
          pitch: LIGHTHOUSE_EXTERIOR_RETURN_PITCH,
        });
        setTimeout(() => {
          setTransitionOpacity(0);
          setTimeout(() => {
            setIsTransitioning(false);
          }, 320);
        }, 120);
      }, 300);
      return;
    }

    if (id === "lighthouse-balcony-door") {
      if (isTransitioning) return;
      setIsTransitioning(true);
      setTransitionOpacity(1);
      setTimeout(() => {
        setSubScene("lighthouse-interior");
        setPendingSpawn({
          position: LIGHTHOUSE_BALCONY_INTERIOR_SPAWN_POSITION,
          yaw: LIGHTHOUSE_BALCONY_INTERIOR_SPAWN_YAW,
          pitch: LIGHTHOUSE_BALCONY_INTERIOR_SPAWN_PITCH,
        });
        setTimeout(() => {
          setTransitionOpacity(0);
          setTimeout(() => {
            setIsTransitioning(false);
          }, 320);
        }, 120);
      }, 300);
      return;
    }

    if (id === "lighthouse-balcony-exit-door") {
      if (isTransitioning) return;
      setIsTransitioning(true);
      setTransitionOpacity(1);
      setTimeout(() => {
        setSubScene("exterior");
        setPendingSpawn({
          position: LIGHTHOUSE_BALCONY_EXTERIOR_RETURN_POSITION,
          yaw: LIGHTHOUSE_BALCONY_EXTERIOR_RETURN_YAW,
          pitch: LIGHTHOUSE_BALCONY_EXTERIOR_RETURN_PITCH,
        });
        setTimeout(() => {
          setTransitionOpacity(0);
          setTimeout(() => {
            setIsTransitioning(false);
          }, 320);
        }, 120);
      }, 300);
      return;
    }

    if (id === "attic-ladder-ascend") {
      if (isTransitioning) return;
      setIsTransitioning(true);
      setTransitionOpacity(1);
      setTimeout(() => {
        setPendingSpawn({
          position: [1.25, 9.05, -3.80],
          yaw: Math.PI,
          pitch: 0,
        });
        setTimeout(() => {
          setTransitionOpacity(0);
          setTimeout(() => {
            setIsTransitioning(false);
          }, 320);
        }, 120);
      }, 300);
      return;
    }

    if (id === "attic-ladder-descend") {
      if (isTransitioning) return;
      setIsTransitioning(true);
      setTransitionOpacity(1);
      setTimeout(() => {
        setPendingSpawn({
          position: [1.25, 5.85, -4.70],
          yaw: Math.PI,
          pitch: 0,
        });
        setTimeout(() => {
          setTransitionOpacity(0);
          setTimeout(() => {
            setIsTransitioning(false);
          }, 320);
        }, 120);
      }, 300);
      return;
    }

    if (id === "st-elmo-shed-door") {
      if (isTransitioning) return;
      setIsTransitioning(true);
      setTransitionOpacity(1);
      setTimeout(() => {
        setSubScene("shed-interior");
        setPendingSpawn({
          position: SHED_INTERIOR_SPAWN_POSITION,
          yaw: SHED_INTERIOR_SPAWN_YAW,
          pitch: SHED_INTERIOR_SPAWN_PITCH,
        });
        setTimeout(() => {
          setTransitionOpacity(0);
          setTimeout(() => {
            setIsTransitioning(false);
          }, 320);
        }, 120);
      }, 300);
      return;
    }

    if (id === "shed-exit-door") {
      if (isTransitioning) return;
      setIsTransitioning(true);
      setTransitionOpacity(1);
      setTimeout(() => {
        setSubScene("exterior");
        setPendingSpawn({
          position: SHED_EXTERIOR_RETURN_POSITION,
          yaw: SHED_EXTERIOR_RETURN_YAW,
          pitch: SHED_EXTERIOR_RETURN_PITCH,
        });
        setTimeout(() => {
          setTransitionOpacity(0);
          setTimeout(() => {
            setIsTransitioning(false);
          }, 320);
        }, 120);
      }, 300);
      return;
    }

    if (id === "keeper-house-cellar-door") {
      if (isTransitioning) return;
      setIsTransitioning(true);
      setTransitionOpacity(1);
      setTimeout(() => {
        setSubScene("keeper-house-cellar");
        setPendingSpawn({
          position: CELLAR_INTERIOR_SPAWN_POSITION,
          yaw: CELLAR_INTERIOR_SPAWN_YAW,
          pitch: CELLAR_INTERIOR_SPAWN_PITCH,
        });
        setTimeout(() => {
          setTransitionOpacity(0);
          setTimeout(() => {
            setIsTransitioning(false);
          }, 320);
        }, 120);
      }, 300);
      return;
    }

    if (id === "cellar-exit-door") {
      if (isTransitioning) return;
      setIsTransitioning(true);
      setTransitionOpacity(1);
      setTimeout(() => {
        setSubScene("exterior");
        setPendingSpawn({
          position: CELLAR_EXTERIOR_RETURN_POSITION,
          yaw: CELLAR_EXTERIOR_RETURN_YAW,
          pitch: CELLAR_EXTERIOR_RETURN_PITCH,
        });
        setTimeout(() => {
          setTransitionOpacity(0);
          setTimeout(() => {
            setIsTransitioning(false);
          }, 320);
        }, 120);
      }, 300);
      return;
    }

    if (id === "keeper-log" || id === "cellar-breaker" || id === "callaghan-pin" || id === "weather-ledger" || id === "lantern-receiver" || id === "sealed-log-tube") {
      setInspectionTarget(id as StElmoTargetId);
    }
  }, [isTransitioning]);

  const handleInteractableChange = useCallback((id: string | null) => {
    // Phase 6: focus is framework state. The camera raycast stays in
    // StElmoCamera; the shell reports the focused target, and physical
    // dispatch goes through the shared InteractionManager.
    getSharedInteractionManager().setFocusedTarget(id);
    const hud = interactionHudRef.current;
    if (!hud) return;
    const tooltip = (() => {
      switch (id) {
        case "keeper-house-front-door":
        case "keeper-house-rear-door":
          void preloadSubscene("keeper-house-interior");
          return "[E] Enter Keeper's House";
        case "keeper-house-kitchen-door": return "[E] Open / Close Kitchen Door";
        case "keeper-house-refrigerator": return "[E] Open / Close Refrigerator";
        case "keeper-house-exit-door": return "[E] Exit to St. Elmo";
        case "keeper-house-rear-exit-door": return "[E] Exit to St. Elmo";
        case "keeper-house-cellar-door":
          void preloadSubscene("keeper-house-cellar");
          return "[E] Enter Cellar";
        case "cellar-exit-door": return "[E] Exit to St. Elmo";
        case "lighthouse-exterior-door":
          void preloadSubscene("lighthouse-interior");
          return "[E] Enter Lighthouse";
        case "lighthouse-exit-door": return "[E] Exit to St. Elmo";
        case "lighthouse-balcony-door":
          void preloadSubscene("lighthouse-interior");
          return "[E] Enter Lighthouse (Balcony)";
        case "lighthouse-balcony-exit-door": return "[E] Exit to Lighthouse Balcony";
        case "st-elmo-shed-door":
          void preloadSubscene("shed-interior");
          return "[E] Enter Maintenance Shed";
        case "shed-exit-door": return "[E] Exit to St. Elmo";
        case "attic-ladder-ascend": return "[E] Climb to Attic";
        case "attic-ladder-descend": return "[E] Descend to 2nd Floor";
        case "keeper-log": return "EXAMINE KEEPER'S LOG [SE-01] — CLICK TO INSPECT";
        case "cellar-breaker": return "EXAMINE CELLAR BREAKER BOX [SE-02] — CLICK TO INSPECT";
        case "callaghan-pin": {
          const s = useGameStore.getState();
          if (s.evidence["SE-03"]?.epistemicState !== "OBSERVED") {
            return "EXAMINE CALLAGHAN'S BRASS PIN [SE-03] — CLICK TO INSPECT";
          }
          return s.narrativeUnlocks.includes("case01.traverse-run")
            ? "M.C. #2 — TRAVERSE RECORDED"
            : "RUN SURVEY TRAVERSE — PIN TO TOWER — CLICK TO RECORD";
        }
        case "weather-ledger": return "READ COUNTY WEATHER & TIDE LEDGER [SE-04] — CLICK TO INSPECT";
        case "lantern-receiver": return "READ LANTERN-ROOM RECEIVER [SE-05] — CLICK TO INSPECT";
        case "sealed-log-tube": {
          const s = useGameStore.getState();
          return s.narrativeTools.includes("waders")
            ? "RECOVER SEALED LOG-TUBE [SE-06] — CLICK TO INSPECT"
            : "DEEP SUMP — INSULATED WADERS REQUIRED";
        }
        case "st-elmo-exit": return "DEPART FOR ARCHIVE (CARREL 7-B) — CLICK TO RETURN";
        default: return null;
      }
    })();
    setActivePrompt(tooltip ?? null);
    hud.textContent = tooltip ?? "";
    hud.style.opacity = tooltip ? "1" : "0";
  }, []);

  useEffect(() => {
    // Phase 6: register this world's physical targets once per mount.
    // `onInteract` delegates to the existing handleInteract, so behaviour
    // (doors, travel, inspection, exit) is unchanged; the registry adds
    // world scoping, focus, and input-lock gating. Cleanup drops the
    // targets and clears focus so nothing stale dispatches after unmount.
    const interactions = getSharedInteractionManager();
    interactions.setActiveWorld("case-01");
    const unregisters: Array<() => void> = [];
    const registerTarget = (id: string, examination: Parameters<typeof interactions.register>[0]["examination"]) => {
      unregisters.push(interactions.register({
        id,
        worldId: "case-01",
        label: id,
        examination,
        onInteract: () => handleInteract(id),
      }));
    };
    const travel = { kind: "travel" as const, caseId: "case-01" };
    for (const id of [
      "keeper-house-front-door", "keeper-house-rear-door", "keeper-house-exit-door",
      "keeper-house-rear-exit-door", "keeper-house-cellar-door", "cellar-exit-door",
      "lighthouse-exterior-door", "lighthouse-exit-door", "lighthouse-balcony-door",
      "lighthouse-balcony-exit-door", "st-elmo-shed-door", "shed-exit-door",
      "attic-ladder-ascend", "attic-ladder-descend",
    ]) registerTarget(id, travel);
    for (const id of ["keeper-house-kitchen-door", "keeper-house-refrigerator"]) {
      registerTarget(id, { kind: "operate", caseId: "case-01" });
    }
    registerTarget("keeper-log", { kind: "examine", evidenceId: "SE-01", sourceRef: "keeper-log", caseId: "case-01" });
    registerTarget("cellar-breaker", { kind: "examine", evidenceId: "SE-02", sourceRef: "cellar-breaker", caseId: "case-01" });
    registerTarget("callaghan-pin", { kind: "examine", evidenceId: "SE-03", sourceRef: "callaghan-pin", caseId: "case-01" });
    registerTarget("weather-ledger", { kind: "examine", evidenceId: "SE-04", sourceRef: "weather-ledger", caseId: "case-01" });
    registerTarget("lantern-receiver", { kind: "examine", evidenceId: "SE-05", sourceRef: "lantern-receiver", caseId: "case-01" });
    registerTarget("sealed-log-tube", { kind: "examine", evidenceId: "SE-06", sourceRef: "sealed-log-tube", caseId: "case-01" });
    registerTarget("st-elmo-exit", { kind: "exit", caseId: "case-01" });
    return () => {
      for (const unregister of unregisters) unregister();
      interactions.setActiveWorld(null);
    };
  }, [handleInteract]);

  useEffect(() => {
    (window as unknown as { __stElmoSetSubScene?: unknown }).__stElmoSetSubScene = setSubScene;
    (window as unknown as { __stElmoSubScene?: unknown }).__stElmoSubScene = subScene;
    (window as unknown as { __stElmoInteract?: unknown }).__stElmoInteract = handleInteract;
    const onExit = () => handleInteract("st-elmo-exit");
    const onTestInteract = (e: Event) => {
      const custom = e as CustomEvent<string>;
      if (custom.detail) handleInteract(custom.detail);
    };
    window.addEventListener("st-elmo:trigger-exit", onExit);
    window.addEventListener("st-elmo:test-interact", onTestInteract);
    return () => {
      delete (window as unknown as { __stElmoSetSubScene?: unknown }).__stElmoSetSubScene;
      delete (window as unknown as { __stElmoSubScene?: unknown }).__stElmoSubScene;
      delete (window as unknown as { __stElmoInteract?: unknown }).__stElmoInteract;
      window.removeEventListener("st-elmo:trigger-exit", onExit);
      window.removeEventListener("st-elmo:test-interact", onTestInteract);
    };
  }, [handleInteract, subScene]);

  return (
    <ErrorBoundary fallbackTitle="Case 01 · St. Elmo Lighthouse">
      <PerfProvider>
      <div style={{ position: "relative", width: "100vw", height: "100vh", backgroundColor: "#05080c", overflow: "hidden", userSelect: "none" }}>
        <Canvas
          camera={{ fov: 55, near: 0.1, far: 300 }}
          shadows={{ enabled: true, type: THREE.PCFSoftShadowMap }}
  dpr={[1, 1.5]}
  gl={{
    antialias: true,
    powerPreference: "high-performance",
    alpha: false,
    toneMapping: THREE.NoToneMapping,
  }}
  onCreated={({ gl }) => {
    gl.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    gl.toneMapping = THREE.NoToneMapping;
    gl.toneMappingExposure = 1.0;
    applyShadowOptimization(gl);
  }}
>
          <StElmoInitialRenderGate />
          <SceneBridge />
          <StElmoOceanAmbience subScene={subScene} />
          <Suspense fallback={null}>
            <StElmoPrecompileWarmup />
            <StElmoCamera
              onInteractableChange={handleInteractableChange}
              onInteract={handleInteract}
              inputBlocked={inspectionTarget !== null || isTransitioning}
              spawnPoint={pendingSpawn}
              onSpawnApplied={() => setPendingSpawn(null)}
              isInterior={subScene !== "exterior"}
              activeSubScene={subScene}
            />
            <FlashlightTyndallMotes preset="st-elmo" />
            <PlayerCharacterBody />
            <SubsceneManager subScene={subScene} />
          </Suspense>
            <StElmoShadowToggle />
            <StElmoVegetationToggle />
            <StElmoPostProcessToggle />
            <StElmoPerfCollector />
            <StElmoLightReporter />
          
        </Canvas>
          <StElmoPerfOverlay />
        {/* St. Elmo Loading Overlay */}
        <div
          id="st-elmo-loading-overlay"
          style={{
            position: "fixed",
            inset: 0,
            backgroundImage: "url('/images/stelmoload.png')",
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
            backgroundAttachment: "fixed",
            zIndex: 100000,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            opacity: overlayOpacity,
            transition: reduceMotion
              ? "opacity 200ms ease"
              : "opacity 450ms cubic-bezier(0.4, 0, 0.2, 1)",
            pointerEvents: lifecycleStage === "ready" ? "none" : "all",
          }}
        >
          {/* Dark gradient overlay for text legibility */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              background: "linear-gradient(to top, rgba(5,4,3,0.85) 0%, rgba(5,4,3,0.45) 30%, rgba(5,4,3,0.15) 60%, rgba(5,4,3,0) 100%)"
            }}
          />
          {/* Institutional identity */}
          <div
            style={{
              fontSize: "11px",
              letterSpacing: "0.42em",
              textTransform: "uppercase",
              color: "rgba(216, 207, 184, 0.9)",
              marginBottom: "18px",
              textAlign: "center"
            }}
          >
            CASE 01
          </div>

          <h1
            style={{
              fontSize: "clamp(28px, 4vw, 42px)",
              fontWeight: 400,
              letterSpacing: "0.16em",
              textTransform: "uppercase",
              margin: "0 0 14px 0",
              color: "#f5efe2",
              textShadow: "0 18px 60px rgba(196, 163, 102, 0.12)"
            }}
          >
            ST. ELMO LIGHTHOUSE
          </h1>

          <div
            style={{
              fontSize: "12px",
              letterSpacing: "0.32em",
              textTransform: "uppercase",
              color: "rgba(216, 207, 184, 0.7)",
              marginBottom: "42px",
              maxWidth: "420px",
              minHeight: "54px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
          >
            {lifecycleStage === "error" ? (
              (<span style={{ color: "#f87171", fontStyle: "normal" }}>Access withheld · {lifecycleMessage}</span>)
            ) : (
              <span>
                Catalogues are being reconciled. Records are being drawn from the lighthouse log.
              </span>
            )}
          </div>

          {/* Integrated loading indicator */}
          <div
            style={{
              width: "320px",
              maxWidth: "80vw",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "14px",
              marginBottom: "16px"
            }}
          >
            <div
              style={{
                width: "100%",
                height: "1px",
                background: "linear-gradient(90deg, transparent 0%, rgba(196, 163, 102, 0.28) 15%, rgba(196, 163, 102, 0.28) 85%, transparent 100%)",
                position: "relative",
                overflow: "hidden"
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  left: 0,
                  width: lifecycleStage === "error" ? "100%" : `${lifecycleProgress * 100}%`,
                  background: lifecycleStage === "error"
                    ? "linear-gradient(90deg, transparent, rgba(179, 48, 48, 0.9), transparent)"
                    : "linear-gradient(90deg, transparent, rgba(196, 163, 102, 0.9), transparent)",
                  transition: reduceMotion ? "none" : "width 320ms cubic-bezier(0.25, 0.8, 0.25, 1)",
                  filter: "blur(0px)"
                }}
              />
            {(lifecycleStage !== "error") && !reduceMotion && lifecycleProgress < 0.99 && (
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  top: "-1px",
                  bottom: "-1px",
                  width: "38%",
                  background: "linear-gradient(90deg, transparent 0%, rgba(240, 232, 214, 0.25) 50%, transparent 100%)",
                  animation: "archive-trace 2.8s ease-in-out infinite",
                  mixBlendMode: "screen"
                }}
              />
            )}</div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "6px",
                fontSize: "11px",
                letterSpacing: "0.26em",
                textTransform: "uppercase",
                color: "rgba(216, 207, 184, 0.6)"
              }}
            >
              <div>
                {lifecycleStage === "error" ? "Retrieval Interrupted" : lifecycleStage === "ready" ? "Access Granted" : "Preparing the Lighthouse Log"}
              </div>
              {(lifecycleStage !== "error") && (lifecycleStage !== "ready") && (
                <div style={{ letterSpacing: "0.18em", color: "rgba(196, 163, 102, 0.8)" }}>
                  {Math.round(lifecycleProgress * 100)}
                </div>
              )}
            </div>

            <div
              style={{
                fontSize: "12px",
                fontStyle: "italic",
                color: lifecycleStage === "error" ? "rgba(248, 113, 113, 0.9)" : "rgba(168, 154, 130, 0.85)",
                minHeight: "18px",
                textAlign: "center",
                maxWidth: "380px"
              }}
            >
              {lifecycleStage === "error" ? lifecycleErrorDetail : lifecycleMessage}
            </div>
          </div>

          {lifecycleErrorDetail && (
            <div
              style={{
                marginTop: "18px",
                fontSize: "10px",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                color: "rgba(156, 163, 175, 0.9)",
                backgroundColor: "rgba(10, 8, 6, 0.6)",
                padding: "10px 14px",
                border: "1px solid rgba(196, 163, 102, 0.18)",
                maxWidth: "100%",
                wordBreak: "break-all",
                textAlign: "left"
              }}
            >
              {lifecycleErrorDetail}
            </div>
          )}</div>

        {/* Reduced-motion media query */}
        <style jsx>{`
          @keyframes archive-grain-drift {
            0% {
              background-position: 0 0, 0 0;
            }
            100% {
              background-position: 0 120px, 40px 80px;
            }
          }
          @keyframes archive-trace {
            0% {
              transform: translateX(-120%);
            }
            70% {
              transform: translateX(220%);
            }
            100% {
              transform: translateX(220%);
            }
          }
        `}</style>
        <div
          ref={interactionHudRef}
          aria-hidden="true"
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            transform: "translate(-50%, 18px)",
            color: "#d8c7a2",
            fontFamily: "Arial, sans-serif",
            fontSize: "11px",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            whiteSpace: "nowrap",
            pointerEvents: "none",
            zIndex: 20,
            opacity: 0,
            transition: "opacity 0.12s ease",
            textShadow: "0 1px 3px rgba(0,0,0,0.9)",
          }}
        />

        <div
          role="status"
          aria-live="polite"
          className="sr-only"
          style={{
            position: "absolute",
            width: "1px",
            height: "1px",
            padding: 0,
            margin: "-1px",
            overflow: "hidden",
            clip: "rect(0, 0, 0, 0)",
            whiteSpace: "nowrap",
            border: 0,
          }}
        >
          {activePrompt ?? ""}
        </div>

        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            width: "4px",
            height: "4px",
            transform: "translate(-50%, -50%)",
            borderRadius: "50%",
            backgroundColor: "rgba(235, 226, 210, 0.4)",
            pointerEvents: "none",
            zIndex: 20,
          }}
        />

        {/* Screen transition fade overlay */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            backgroundColor: "#080b0f",
            opacity: transitionOpacity,
            pointerEvents: isTransitioning ? "all" : "none",
            transition: "opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
            zIndex: 45,
          }}
        />

        <header style={{ position: "absolute", top: "24px", left: "28px", pointerEvents: "none", zIndex: 10, color: "rgba(216, 199, 162, 0.65)", fontFamily: "Arial, sans-serif", fontSize: "9px", letterSpacing: "0.2em", textTransform: "uppercase", lineHeight: "1.6" }}>
          <div>ST. ELMO LIGHTHOUSE · 44.2264° N, 124.1126° W</div>
          <div style={{ color: "rgba(216, 199, 162, 0.4)" }}>
            {subScene === "exterior"
              ? "CASE 01 · 14 MARCH 1942 · STATION GROUNDS"
              : subScene === "keeper-house-interior"
              ? "CASE 01 · 14 MARCH 1942 · KEEPER'S QUARTERS"
              : subScene === "keeper-house-cellar"
              ? "CASE 01 · 14 MARCH 1942 · KEEPER'S CELLAR"
              : subScene === "lighthouse-interior"
              ? "CASE 01 · 14 MARCH 1942 · LIGHTHOUSE TOWER"
              : "CASE 01 · 14 MARCH 1942 · MAINTENANCE SHED"}
          </div>
        </header>

        <StElmoInspectionModal targetId={inspectionTarget} onClose={() => setInspectionTarget(null)} />
      </div>
      </PerfProvider>
    </ErrorBoundary>
  );
}
