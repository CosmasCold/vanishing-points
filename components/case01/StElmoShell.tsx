"use client";

import { memo, useEffect, useState, useCallback, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { useGameStore } from "@/stores/gameStore";
import { recordPhysicalInteraction } from "@/lib/investigation/physicalInteraction";
import StElmoCamera from "./StElmoCamera";
import StElmoEnvironment from "./StElmoEnvironment";
import KeeperHouseInterior from "./KeeperHouseInterior";
import LighthouseInterior from "./LighthouseInterior";
import StElmoShedInterior from "./StElmoShedInterior";
import KeeperHouseCellar from "./KeeperHouseCellar";
import StElmoInspectionModal, { StElmoTargetId } from "./StElmoInspectionModal";

const MemoStElmoEnvironment = memo(StElmoEnvironment);
const MemoKeeperHouseInterior = memo(KeeperHouseInterior);
const MemoLighthouseInterior = memo(LighthouseInterior);
const MemoShedInterior = memo(StElmoShedInterior);
const MemoKeeperHouseCellar = memo(KeeperHouseCellar);

function SceneBridge() {
  const { scene, camera, gl } = useThree();
  useEffect(() => {
    (window as unknown as { __stElmoScene: unknown }).__stElmoScene = scene;
    (window as unknown as { __stElmoCamera: unknown }).__stElmoCamera = camera;
    (window as unknown as { __stElmoGl: unknown }).__stElmoGl = gl;

    return () => {
      delete (window as unknown as { __stElmoScene?: unknown }).__stElmoScene;
      delete (window as unknown as { __stElmoCamera?: unknown }).__stElmoCamera;
      delete (window as unknown as { __stElmoGl?: unknown }).__stElmoGl;
    };
  }, [scene, camera, gl]);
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

  const setPhase = useGameStore((s) => s.setPhase);
  const clearCase = useGameStore((s) => s.clearCase);

  useEffect(() => {
    onReady?.();
  }, [onReady]);

  const handleInteract = useCallback((id: string) => {
    if (id === "st-elmo-exit") {
      recordPhysicalInteraction("st-elmo-exit", "case-01");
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
  }, [setPhase, clearCase, isTransitioning]);

  const handleInteractableChange = useCallback((id: string | null) => {
    const hud = interactionHudRef.current;
    if (!hud) return;
    const tooltip = (() => {
      switch (id) {
        case "keeper-house-front-door": return "[E] Enter Keeper's House";
        case "keeper-house-rear-door": return "[E] Enter Keeper's House";
        case "keeper-house-kitchen-door": return "[E] Open / Close Kitchen Door";
        case "keeper-house-refrigerator": return "[E] Open / Close Refrigerator";
        case "keeper-house-exit-door": return "[E] Exit to St. Elmo";
        case "keeper-house-rear-exit-door": return "[E] Exit to St. Elmo";
        case "keeper-house-cellar-door": return "[E] Enter Cellar";
        case "cellar-exit-door": return "[E] Exit to St. Elmo";
        case "lighthouse-exterior-door": return "[E] Enter Lighthouse";
        case "lighthouse-exit-door": return "[E] Exit to St. Elmo";
        case "lighthouse-balcony-door": return "[E] Enter Lighthouse (Balcony)";
        case "lighthouse-balcony-exit-door": return "[E] Exit to Lighthouse Balcony";
        case "st-elmo-shed-door": return "[E] Enter Maintenance Shed";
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
    hud.textContent = tooltip ?? "";
    hud.style.opacity = tooltip ? "1" : "0";
  }, []);

  useEffect(() => {
    (window as unknown as { __stElmoSetSubScene?: unknown }).__stElmoSetSubScene = setSubScene;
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
      delete (window as unknown as { __stElmoInteract?: unknown }).__stElmoInteract;
      window.removeEventListener("st-elmo:trigger-exit", onExit);
      window.removeEventListener("st-elmo:test-interact", onTestInteract);
    };
  }, [handleInteract]);

  return (
    <div style={{ position: "relative", width: "100vw", height: "100vh", backgroundColor: "#3a4855", overflow: "hidden", userSelect: "none" }}>
      <Canvas shadows dpr={[1, 1.5]} gl={{ antialias: true, powerPreference: "high-performance" }}>
        <SceneBridge />
        <StElmoCamera
          onInteractableChange={handleInteractableChange}
          onInteract={handleInteract}
          inputBlocked={inspectionTarget !== null || isTransitioning}
          spawnPoint={pendingSpawn}
          onSpawnApplied={() => setPendingSpawn(null)}
          isInterior={subScene !== "exterior"}
        />
        {subScene === "exterior" ? (
          <MemoStElmoEnvironment />
        ) : subScene === "keeper-house-interior" ? (
          <MemoKeeperHouseInterior />
        ) : subScene === "keeper-house-cellar" ? (
          <MemoKeeperHouseCellar />
        ) : subScene === "lighthouse-interior" ? (
          <MemoLighthouseInterior />
        ) : (
          <MemoShedInterior />
        )}
      </Canvas>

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
  );
}





