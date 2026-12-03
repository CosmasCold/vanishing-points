"use client";
import { withdrawExpedition } from "@/lib/expedition/manager";

import ControlHints from "@/components/shared/ControlHints";
import { inputManager } from "@/lib/input/InputManager";

import React, { useState, useCallback, useRef, useEffect } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGameStore } from "@/stores/gameStore";
import KalyraCamera from "./KalyraCamera";
import { KalyraEnvironment } from "./KalyraEnvironment";
import { KalyraAnchor } from "./KalyraInvestigationAnchors";
import SharedPostProcessing from "../shared/SharedPostProcessing";
import { ScenePrecompileWarmup } from "../shared/ScenePrecompileWarmup";
import KalyraSettlementSurvey from "./sheet/KalyraSettlementSurvey";
import { PlayerPose } from "../shared/survey/surveyTypes";
import styles from "./KalyraShell.module.css";

export interface KalyraShellProps {
  onReady?: () => void;
}

function FirstFrameSignal({ onReady }: { onReady?: () => void }) {
  const frameCount = useRef(0);
  useFrame(() => {
    if (frameCount.current++ === 2) {
      onReady?.();
    }
  });
  return null;
}

export default function KalyraShell({ onReady }: KalyraShellProps) {
  const clearCase = useGameStore((state) => state.clearCase);
  const setPhase = useGameStore((state) => state.setPhase);
  const [activeAnchor, setActiveAnchor] = useState<KalyraAnchor | null>(null);
  const [isMapOpen, setIsMapOpen] = useState(false);

  // Live investigator pose tracking
  const [playerPose, setPlayerPose] = useState<PlayerPose>({
    x: 0.0,
    y: 2.65,
    z: 54.0,
    feetY: 1.0,
    yaw: 0.0,
    currentFloor: "Poseidonos Promenade",
  });

  // Visited / Discovered State
  const [exploredBuildings, setExploredBuildings] = useState<string[]>([
    "grand-hotel-kalyra",
  ]);
  const [discoveredAnchors, setDiscoveredAnchors] = useState<string[]>([]);

  const handleReturnToArchive = useCallback(() => {
    withdrawExpedition();
  }, []);

  const handleSelectAnchor = useCallback(
    (anchor: KalyraAnchor) => {
      if (anchor.type === "portal" || anchor.id === "anchor-arrival-lamp") {
        handleReturnToArchive();
        return;
      }
      setActiveAnchor(anchor);
      setDiscoveredAnchors((prev) =>
        prev.includes(anchor.id) ? prev : [...prev, anchor.id],
      );
    },
    [handleReturnToArchive],
  );

  // Pose update & spatial exploration detection
  const handlePoseUpdate = useCallback(
    (pose: { x: number; y: number; z: number; feetY: number; yaw: number }) => {
      let currentFloor = "City Datum (+1.0m)";
      if (pose.feetY < -1.5) currentFloor = `Subterranean Culvert ${pose.feetY.toFixed(1)}m`;
      else if (pose.feetY > 26.0 && pose.x >= -45 && pose.x <= 25 && pose.z >= -10 && pose.z <= 40) currentFloor = "Grand Hotel Rooftop";
      else if (pose.feetY > 6.0 && pose.x >= -45 && pose.x <= 25 && pose.z >= -10 && pose.z <= 40) currentFloor = "Grand Hotel Suite 204";
      else if (pose.feetY > 6.0 && pose.x >= -105 && pose.x <= -65 && pose.z >= -45 && pose.z <= -15) currentFloor = "Sunset Court Apt 3B";
      else if (pose.z >= 45 && pose.z <= 65) currentFloor = "Poseidonos Promenade";
      else if (pose.z > 65) currentFloor = "Sandy Beach";

      setPlayerPose({
        ...pose,
        currentFloor,
      });

      // Check building boundary intersection
      let visitedId: string | null = null;
      if (pose.x >= -45 && pose.x <= 25 && pose.z >= -10 && pose.z <= 40) visitedId = "grand-hotel-kalyra";
      else if (pose.x >= 35 && pose.x <= 85 && pose.z >= 5 && pose.z <= 42) visitedId = "hotel-esperia";
      else if (pose.x >= -115 && pose.x <= -55 && pose.z >= 5 && pose.z <= 42) visitedId = "sandy-beach-hotel";
      else if (pose.x >= 95 && pose.x <= 135 && pose.z >= 10 && pose.z <= 38) visitedId = "marina-court";
      else if (pose.x >= -105 && pose.x <= -65 && pose.z >= -45 && pose.z <= -15) visitedId = "sunset-court";
      else if (pose.x >= -20 && pose.x <= 20 && pose.z >= -45 && pose.z <= -15) visitedId = "shopping-arcade";
      else if (pose.x >= 22 && pose.x <= 55 && pose.z >= -50 && pose.z <= -20) visitedId = "cinema-rex";
      else if (pose.x >= -42 && pose.x <= -22 && pose.z >= -65 && pose.z <= -45) visitedId = "bank-of-kalyra";
      else if (pose.x >= 65 && pose.x <= 110 && pose.z >= -55 && pose.z <= -20) visitedId = "town-hall";
      else if (pose.x >= -135 && pose.x <= -70 && pose.z >= -135 && pose.z <= -80) visitedId = "golden-sands-construction";

      if (visitedId) {
        setExploredBuildings((prev) => (prev.includes(visitedId!) ? prev : [...prev, visitedId!]));
      }
    },
    [],
  );

  // Keyboard shortcut listener: M for map, Escape to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.repeat && inputManager.settings.bindings.survey.includes(e.code)) {
        const ctx = inputManager.getContext();
        const allowed = isMapOpen
          ? ctx === "SURVEY"
          : ctx === "EXPLORATION" || ctx === "AWAITING_POINTER_LOCK" || ctx === "LOADING";
        if (allowed) {
          e.preventDefault();
                    setIsMapOpen((v) => !v);
        }
      } else if (e.code === "Escape") {
        if (activeAnchor) {
          setActiveAnchor(null);
        } else if (isMapOpen) {
          setIsMapOpen(false);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeAnchor, isMapOpen]);

  useEffect(() => {
    if (isMapOpen) {
      inputManager.setContext("SURVEY");
      return;
    }
    if (inputManager.getContext() === "SURVEY") {
      inputManager.setContext(
        document.pointerLockElement ? "EXPLORATION" : "AWAITING_POINTER_LOCK",
      );
    }
  }, [isMapOpen]);

  return (
    <div className={styles.shell}>
      {/* Archival Case HUD */}
      <div className={styles.hud}>
        <h1 className={styles.caseTitle}>CASE 15 · KALYRA: THE EMPTY SEASON</h1>
        <p className={styles.caseSubtitle}>
          Famagusta Coastline · Eastern Mediterranean (c. July 1974)
        </p>
      </div>

      {/* Return to Institutional Repository */}
      <button
        className={styles.returnButton}
        onClick={handleReturnToArchive}
        aria-label="Return to Institutional Repository"
      >
        ← Return to Archive
      </button>

      {/* Center Reticle */}
      <div className={styles.reticle} />

      {/* Field Controls Bar */}
      <nav className={styles.controls} aria-label="Field navigation controls">
        <button
          className={styles.mapBtn}
          onClick={() => {
            document.exitPointerLock?.();
            setIsMapOpen(true);
          }}
          title="Open Municipal Reconnaissance Survey (Key M)"
        >
          🗺 M · Municipal Survey
        </button>
        <button className={styles.returnSmallBtn} onClick={handleReturnToArchive}>
          Return to Archive
        </button>
        <span className={styles.controlsHint}>
          <ControlHints variant="lamp" />
        </span>
      </nav>

      {/* 3D Scene Viewport */}
      <Canvas
        camera={{ fov: 55, near: 0.08, far: 1200 }}
        shadows
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.02,
        }}
      >
        <KalyraCamera
          inputBlocked={isMapOpen || activeAnchor !== null}
          onReturnToArchive={handleReturnToArchive}
          onPose={handlePoseUpdate}
        />
        <ScenePrecompileWarmup
          environmentKey="case-15"
          freezeStaticMatrices={false}
          disposeOnUnmount={true}
          onReady={onReady}
        />
        <KalyraEnvironment onSelectAnchor={handleSelectAnchor} />
        <SharedPostProcessing preset="kalyra" enabled={true} />
      </Canvas>

      {/* Interactive City Reconnaissance Survey Sheet Modal */}
      {isMapOpen && (
        <KalyraSettlementSurvey
          onClose={() => setIsMapOpen(false)}
          playerPose={playerPose}
          exploredBuildings={exploredBuildings}
          discoveredAnchors={discoveredAnchors}
        />
      )}

      {/* Archival Evidence Inspection Modal */}
      {activeAnchor && (
        <div
          className={styles.modalOverlay}
          onClick={() => setActiveAnchor(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className={styles.modalSheet}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <span className={styles.modalBadge}>ARCHIVAL EVIDENCE DISCOVERY</span>
              <button
                className={styles.modalCloseBtn}
                onClick={() => setActiveAnchor(null)}
                aria-label="Close investigation record"
              >
                ✕
              </button>
            </div>
            <h2 className={styles.modalTitle}>{activeAnchor.title}</h2>
            <div className={styles.modalMeta}>
              <span>{activeAnchor.location}</span>
              <span>·</span>
              <span>{activeAnchor.date}</span>
            </div>
            <p className={styles.modalDescription}>{activeAnchor.description}</p>
            <div className={styles.modalDossierBox}>
              <div className={styles.dossierEyebrow}>TRANSCRIPT & INVESTIGATION NOTE:</div>
              <p>{activeAnchor.dossierText}</p>
            </div>
            <div className={styles.modalFooter}>
              <span className={styles.modalStatus}>RECORD CATALOGED IN FIELD RECONNAISSANCE DOSSIER</span>
              <button
                className={styles.modalDismissBtn}
                onClick={() => setActiveAnchor(null)}
              >
                Continue Investigation (Esc)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
