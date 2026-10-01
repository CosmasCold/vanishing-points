"use client";

import { useEffect, useState, useCallback } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { useGameStore } from "@/stores/gameStore";
import { recordPhysicalInteraction } from "@/lib/investigation/physicalInteraction";
import StElmoCamera from "./StElmoCamera";
import StElmoEnvironment from "./StElmoEnvironment";
import StElmoInspectionModal, { StElmoTargetId } from "./StElmoInspectionModal";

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

export default function StElmoShell({ onReady }: StElmoShellProps) {
  const [activeInteractable, setActiveInteractable] = useState<string | null>(null);
  const [inspectionTarget, setInspectionTarget] = useState<StElmoTargetId | null>(null);

  const setPhase = useGameStore((s) => s.setPhase);
  const clearCase = useGameStore((s) => s.clearCase);

  // Notify parent scene transition host that the field scene is ready
  useEffect(() => {
    onReady?.();
  }, [onReady]);

  const handleInteract = useCallback((id: string) => {
    if (id === "st-elmo-exit") {
      // Physical return to Archive interaction
      recordPhysicalInteraction("st-elmo-exit", "case-01");
      setPhase("archive");
      clearCase();
      return;
    }

    if (id === "vance-recording" || id === "st-elmo-lamp-mechanism" || id === "case-01-field-observation") {
      setInspectionTarget(id as StElmoTargetId);
    }
  }, [setPhase, clearCase]);

  useEffect(() => {
    const onExit = () => handleInteract("st-elmo-exit");
    window.addEventListener("st-elmo:trigger-exit", onExit);
    return () => window.removeEventListener("st-elmo:trigger-exit", onExit);
  }, [handleInteract]);

  const getInteractableTooltip = (id: string | null) => {
    switch (id) {
      case "vance-recording":
        return "EXAMINE VANCE RECORDING [E-02] — CLICK TO INSPECT";
      case "st-elmo-lamp-mechanism":
        return "EXAMINE LAMP MECHANISM [E-03] — CLICK TO INSPECT";
      case "case-01-field-observation":
        return "CONSULT FIELD NOTEBOOK [E-04] — CLICK TO RECORD";
      case "st-elmo-exit":
        return "DEPART FOR ARCHIVE (CARREL 7-B) — CLICK TO RETURN";
      default:
        return null;
    }
  };

  const tooltipText = getInteractableTooltip(activeInteractable);

  return (
    <div
      style={{
        position: "relative",
        width: "100vw",
        height: "100vh",
        backgroundColor: "#82919e",
        overflow: "hidden",
        userSelect: "none",
      }}
    >
      {/* 3D Scene Canvas */}
      <Canvas
        shadows={false}
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
        }}
      >
        <SceneBridge />
        <StElmoCamera
          onInteractableChange={setActiveInteractable}
          onInteract={handleInteract}
          inputBlocked={inspectionTarget !== null}
        />
        <StElmoEnvironment />
      </Canvas>

      {/* Crosshair */}
      {!inspectionTarget && (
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
            backgroundColor: activeInteractable ? "#d8c7a2" : "rgba(235, 226, 210, 0.4)",
            boxShadow: activeInteractable ? "0 0 6px rgba(216, 199, 162, 0.8)" : "none",
            pointerEvents: "none",
            zIndex: 20,
            transition: "all 0.15s ease",
          }}
        />
      )}

      {/* Top Left Header (Restrained Archival Metadata) */}
      <header
        style={{
          position: "absolute",
          top: "24px",
          left: "28px",
          pointerEvents: "none",
          zIndex: 10,
          color: "rgba(216, 199, 162, 0.65)",
          fontFamily: "Arial, sans-serif",
          fontSize: "9px",
          letterSpacing: "0.2em",
          textTransform: "uppercase",
          lineHeight: "1.6",
        }}
      >
        <div>ST. ELMO LIGHTHOUSE · 44.2264° N, 124.1126° W</div>
        <div style={{ color: "rgba(216, 199, 162, 0.4)" }}>CASE 01 · 14 MARCH 1942</div>
      </header>

      {/* Bottom Center Interaction Tooltip */}
      {tooltipText && !inspectionTarget && (
        <div
          style={{
            position: "absolute",
            bottom: "36px",
            left: "50%",
            transform: "translateX(-50%)",
            backgroundColor: "rgba(13, 16, 22, 0.88)",
            border: "1px solid rgba(216, 199, 162, 0.35)",
            color: "#f3ead8",
            padding: "8px 18px",
            fontSize: "10px",
            fontWeight: 600,
            letterSpacing: "0.16em",
            textTransform: "uppercase",
            fontFamily: "Arial, sans-serif",
            pointerEvents: "none",
            zIndex: 30,
            boxShadow: "0 4px 20px rgba(0,0,0,0.6)",
          }}
        >
          {tooltipText}
        </div>
      )}

      {/* Inspection Modal Overlay */}
      <StElmoInspectionModal
        targetId={inspectionTarget}
        onClose={() => setInspectionTarget(null)}
      />
    </div>
  );
}
