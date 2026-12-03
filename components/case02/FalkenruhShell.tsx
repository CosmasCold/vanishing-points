"use client";
import { withdrawExpedition } from "@/lib/expedition/manager";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useGameStore } from "@/stores/gameStore";
import FalkenruhCamera from "./FalkenruhCamera";
import { FalkenruhEnvironment } from "./FalkenruhEnvironment";
import { FalkenruhAnchor } from "./FalkenruhInvestigationAnchors";
import SharedPostProcessing from "../shared/SharedPostProcessing";
import { ScenePrecompileWarmup } from "../shared/ScenePrecompileWarmup";
import ControlHints from "@/components/shared/ControlHints";
import FalkenruhSanatoriumSurvey from "./sheet/FalkenruhSanatoriumSurvey";
import { PlayerPose } from "../shared/survey/surveyTypes";
import { inputManager } from "@/lib/input/InputManager";
import styles from "./FalkenruhShell.module.css";

export interface FalkenruhShellProps {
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

export default function FalkenruhShell({ onReady }: FalkenruhShellProps) {
  const clearCase = useGameStore((state) => state.clearCase);
  const setPhase = useGameStore((state) => state.setPhase);
  const [activeAnchor, setActiveAnchor] = useState<FalkenruhAnchor | null>(null);
  const [isMapOpen, setIsMapOpen] = useState(false);

  // Live investigator pose tracking
  const [playerPose, setPlayerPose] = useState<PlayerPose>({
    x: 0.0,
    y: 2.65,
    z: 118.0,
    feetY: 1.0,
    yaw: 0.0,
    currentFloor: "Central Carriage Avenue",
  });

  // Visited / Discovered State
  const [exploredBuildings, setExploredBuildings] = useState<string[]>([
    "building-a-main-sanatorium",
  ]);
  const [discoveredAnchors, setDiscoveredAnchors] = useState<string[]>([]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        if (isMapOpen) setIsMapOpen(false);
        return;
      }
      if (activeAnchor || e.repeat) return;
      if (!inputManager.settings.bindings.survey.includes(e.code)) return;
      const context = inputManager.getContext();
      const allowed = isMapOpen
        ? context === "SURVEY"
        : context === "EXPLORATION" || context === "AWAITING_POINTER_LOCK" || context === "LOADING";
      if (!allowed) return;
      e.preventDefault();
      setIsMapOpen(!isMapOpen);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeAnchor, isMapOpen]);

  useEffect(() => {
    if (isMapOpen) {
      inputManager.setContext("SURVEY");
      if (document.pointerLockElement) document.exitPointerLock?.();
    } else if (inputManager.getContext() === "SURVEY") {
      inputManager.setContext("AWAITING_POINTER_LOCK");
    }
  }, [isMapOpen]);

  const handleReturnToArchive = useCallback(() => {
    withdrawExpedition();
  }, []);

  const handleSelectAnchor = useCallback(
    (anchor: FalkenruhAnchor) => {
      if (anchor.type === "portal" || anchor.id === "anchor-arrival-lamp") {
        handleReturnToArchive();
        return;
      }
      setActiveAnchor(anchor);
      setDiscoveredAnchors((prev) =>
        prev.includes(anchor.id) ? prev : [...prev, anchor.id]
      );
    },
    [handleReturnToArchive]
  );

  // Pose update & spatial exploration detection
  const handlePoseUpdate = useCallback(
    (pose: { x: number; y: number; z: number; feetY: number; yaw: number }) => {
      let currentFloor = "Central Carriage Avenue (+1.0m)";
      if (pose.feetY < -1.5) {
        currentFloor = `Fernwärmetunnel Subterranean (${pose.feetY.toFixed(1)}m)`;
      } else if (pose.feetY > 4.5 && pose.x >= -50 && pose.x <= 50 && pose.z >= 10 && pose.z <= 48) {
        currentFloor = "Main Sanatorium 1.OG & Liegehalle";
      } else if (pose.x >= -50 && pose.x <= 50 && pose.z >= 10 && pose.z <= 48) {
        currentFloor = "Main Sanatorium Erdgeschoss";
      } else if (pose.x >= 70 && pose.x <= 130 && pose.z >= 5 && pose.z <= 45) {
        currentFloor = "Surgical Pavilion Theater 1";
      } else if (pose.x >= -130 && pose.x <= -70 && pose.z >= 5 && pose.z <= 45) {
        currentFloor = "Hydrotherapy Bathhouse & Immersion Hall";
      } else if (pose.x >= 60 && pose.x <= 115 && pose.z >= -55 && pose.z <= -15) {
        currentFloor = "Administration Registry & Archive";
      } else if (pose.x >= -40 && pose.x <= 40 && pose.z >= -115 && pose.z <= -75) {
        currentFloor = "Heizkraftwerk Central Boiler Hall";
      }

      setPlayerPose({
        ...pose,
        currentFloor,
      });

      // Check building boundary intersection for survey discovery
      let visitedId: string | null = null;
      if (pose.x >= -50 && pose.x <= 50 && pose.z >= 10 && pose.z <= 48) visitedId = "building-a-main-sanatorium";
      else if (pose.x >= 70 && pose.x <= 130 && pose.z >= 5 && pose.z <= 45) visitedId = "building-b-surgical-pavilion";
      else if (pose.x >= -130 && pose.x <= -70 && pose.z >= 5 && pose.z <= 45) visitedId = "building-c-hydrotherapy-bathhouse";
      else if (pose.x >= -120 && pose.x <= -60 && pose.z >= -55 && pose.z <= -15) visitedId = "building-d-patient-pavilion";
      else if (pose.x >= 60 && pose.x <= 115 && pose.z >= -55 && pose.z <= -15) visitedId = "building-e-administration-records";
      else if (pose.x >= -40 && pose.x <= 40 && pose.z >= -115 && pose.z <= -75) visitedId = "building-h-powerhouse-boiler";

      if (visitedId) {
        setExploredBuildings((prev) => (prev.includes(visitedId!) ? prev : [...prev, visitedId!]));
      }
    },
    []
  );

  return (
    <div className={styles.shellContainer}>
      {/* 1. HUD Header */}
      <header className={styles.hudHeader}>
        <div className={styles.caseTitleBlock}>
          <div className={styles.caseBadge}>CASE 02 · FALKENRUH SANATORIUM: THE QUIET WARD</div>
          <div className={styles.caseSubtitle}>
            Brandenburg Forest Zone, Germany · {playerPose.currentFloor}
          </div>
        </div>

        <div className={styles.hudActions}>
          <button
            className={styles.actionBtn}
            onClick={() => setIsMapOpen(true)}
          >
            M · SANATORIUM SURVEY
          </button>
          <button className={styles.actionBtn} onClick={handleReturnToArchive}>
            ← RETURN TO ARCHIVE
          </button>
        </div>
      </header>

      {/* 2. Interactive Canvas Viewport */}
      <div className={styles.canvasWrapper}>
        <Canvas
          shadows
          gl={{
            antialias: true,
            powerPreference: "high-performance",
            stencil: false,
            depth: true,
          }}
        >
          <ScenePrecompileWarmup
            environmentKey="case-02"
            freezeStaticMatrices={false}
            disposeOnUnmount={true}
            onReady={onReady}
          />
          <FalkenruhCamera
            inputBlocked={isMapOpen || !!activeAnchor}
            onReturnToArchive={handleReturnToArchive}
            onPose={handlePoseUpdate}
          />
          <FalkenruhEnvironment onSelectAnchor={handleSelectAnchor} />
          <SharedPostProcessing preset="falkenruh" />
        </Canvas>
      </div>

      {/* 3. Reticle Crosshair */}
      <div className={styles.crosshair} />

      {/* 4. Controls Guide Footer */}
      <footer className={styles.hudFooter}>
        <ControlHints variant="lamp" />
      </footer>

      {/* 5. Interactive Sanatorium Survey Map Modal */}
      {isMapOpen && (
        <FalkenruhSanatoriumSurvey
          onClose={() => setIsMapOpen(false)}
          playerPose={playerPose}
          exploredBuildings={exploredBuildings}
          discoveredAnchors={discoveredAnchors}
        />
      )}

      {/* 6. Document Examination Modal */}
      {activeAnchor && (
        <div
          className={styles.modalOverlay}
          onClick={() => setActiveAnchor(null)}
        >
          <div
            className={styles.modalContent}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className={styles.modalTitle}>{activeAnchor.title}</h2>
            <p className={styles.modalSummary}>{activeAnchor.dossierSummary}</p>
            {activeAnchor.transcription && (
              <div className={styles.transcriptionBox}>
                "{activeAnchor.transcription}"
              </div>
            )}
            <button
              className={styles.modalCloseBtn}
              onClick={() => setActiveAnchor(null)}
            >
              CLOSE DOSSIER [ESC]
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
