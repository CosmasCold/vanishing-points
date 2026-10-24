"use client";

import "@/lib/case01/assetUrlResolver";
import { useEffect, useState, useCallback, useRef, Suspense } from "react";
import * as THREE from "three";
import { Canvas, useThree, useFrame } from "@react-three/fiber";
import { useGameStore } from "@/stores/gameStore";
import { recordPhysicalInteraction } from "@/lib/investigation/physicalInteraction";
import ErrorBoundary from "@/components/shell/ErrorBoundary";
import StElmoCamera from "./StElmoCamera";
import StElmoInspectionModal, { StElmoTargetId } from "./StElmoInspectionModal";
import SubsceneManager, { preloadSubscene } from "./SubsceneManager";
import { deepDisposeScene } from "@/lib/sceneDisposer";
import { applyShadowOptimization } from "@/hooks/useShadowOptimization";
import StElmoPerfOverlay from "./StElmoPerfOverlay";
import StElmoLightReporter from "./StElmoLightReporter";
import { PerfProvider, StElmoPerfCollector, getPerfSnapshot } from "./StElmoPerfCollector";
import { StElmoShadowToggle } from "./StElmoShadowToggle";
import { StElmoVegetationToggle } from "./StElmoVegetationToggle";
import { StElmoPostProcessToggle } from "./StElmoPostProcessToggle";
export const ST_ELMO_GLB_PATHS = [
  "/objects/case01/pinetree/pine_tree.glb",
  "/objects/case01/tree_douglas_fir.glb",
  "/objects/case01/tree_norway_spruce.glb",
  "/objects/case01/foliage_bush.glb",
  "/objects/case01/foliage_fern.glb",
  "/objects/case01/lump_grass.glb",
  "/objects/case01/maple_tree_variants.glb",
  "/objects/case01/victorian_street_lamp.glb",
  "/objects/case01/worn_shed_pbr_game-ready.glb",
  "/objects/case01/OldHouse.glb",
  "/objects/case01/st-elmo-lighthouse.glb",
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

    // Initial mount diagnostic
    console.log("[GPU DIAGNOSTIC: MOUNT]", {
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
    });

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
        if (useGameStore.getState().session.phase === "case") return;
        try {
          deepDisposeScene(scene, gl, ST_ELMO_GLB_PATHS);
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
  const interactionHudRef = useRef<HTMLDivElement>(null);

  const [pendingSpawn, setPendingSpawn] = useState<{
    position: [number, number, number];
    yaw: number;
    pitch?: number;
  } | null>(null);
  const [activePrompt, setActivePrompt] = useState<string | null>(null);

  const setPhase = useGameStore((s) => s.setPhase);
  const clearCase = useGameStore((s) => s.clearCase);
  const completeCase = useGameStore((s) => s.completeCase);

  // Coastal ambient soundscape with smooth indoor/outdoor volume attenuation
  const ambientAudioRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    let audio = ambientAudioRef.current;
    if (!audio) {
      audio = new Audio("/audio/boot-ambience.wav");
      audio.loop = true;
      audio.volume = 0;
      ambientAudioRef.current = audio;
      audio.play().catch(() => {});
    }

    const targetVolume = subScene === "exterior" ? 0.35 : 0.08;
    const interval = window.setInterval(() => {
      if (!audio) return;
      const current = audio.volume;
      const diff = targetVolume - current;
      if (Math.abs(diff) < 0.01) {
        audio.volume = targetVolume;
        clearInterval(interval);
      } else {
        audio.volume = Math.max(0, Math.min(1, current + Math.sign(diff) * 0.03));
      }
    }, 40);

    return () => {
      clearInterval(interval);
    };
  }, [subScene]);

  useEffect(() => {
    return () => {
      if (ambientAudioRef.current) {
        ambientAudioRef.current.pause();
        ambientAudioRef.current.src = "";
        ambientAudioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    onReady?.();
    console.log("[ALLOCATION DIAGNOSTIC]", {
      canvasesInDOM: document.querySelectorAll("canvas").length,
      audioElements: document.querySelectorAll("audio").length,
      totalImagesInDOM: document.querySelectorAll("img").length,
      videoElements: document.querySelectorAll("video").length,
    });
  }, [onReady]);

  const handleInteract = useCallback((id: string) => {
    if (id === "st-elmo-exit") {
      recordPhysicalInteraction("st-elmo-exit", "case-01");
      completeCase("case-01");
      setPhase("archive");
      clearCase();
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

    if (id === "vance-recording" || id === "st-elmo-lamp-mechanism" || id === "case-01-field-observation") {
      setInspectionTarget(id as StElmoTargetId);
    }
  }, [setPhase, clearCase, completeCase, isTransitioning]);

  const handleInteractableChange = useCallback((id: string | null) => {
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
        case "vance-recording": return "EXAMINE VANCE RECORDING [E-02] — CLICK TO INSPECT";
        case "st-elmo-lamp-mechanism": return "EXAMINE LAMP MECHANISM [E-03] — CLICK TO INSPECT";
        case "case-01-field-observation": return "CONSULT FIELD NOTEBOOK [E-04] — CLICK TO RECORD";
        case "st-elmo-exit": return "DEPART FOR ARCHIVE (CARREL 7-B) — CLICK TO RETURN";
        default: return null;
      }
    })();
    setActivePrompt(tooltip ?? null);
    hud.textContent = tooltip ?? "";
    hud.style.opacity = tooltip ? "1" : "0";
  }, []);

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
          shadows={{ enabled: true, type: THREE.PCFShadowMap }}
          dpr={[1, 1.5]}
          gl={{ antialias: true, powerPreference: "high-performance", alpha: false, toneMapping: THREE.ACESFilmicToneMapping }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 0.85;
            applyShadowOptimization(gl);
          }}
        >
          <SceneBridge />
          <Suspense fallback={null}>
            <StElmoCamera
              onInteractableChange={handleInteractableChange}
              onInteract={handleInteract}
              inputBlocked={inspectionTarget !== null || isTransitioning}
              spawnPoint={pendingSpawn}
              onSpawnApplied={() => setPendingSpawn(null)}
              isInterior={subScene !== "exterior"}
              activeSubScene={subScene}
            />
            <SubsceneManager subScene={subScene} />
          </Suspense>
            <StElmoShadowToggle />
            <StElmoVegetationToggle />
            <StElmoPostProcessToggle />
            <StElmoPerfCollector />
            <StElmoLightReporter />
          
        </Canvas>
          <StElmoPerfOverlay />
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
