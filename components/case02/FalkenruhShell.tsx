"use client";
import { markInvestigationComplete, withdrawExpedition } from "@/lib/expedition/manager";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useGameStore } from "@/stores/gameStore";
import { recordEvidenceDiscovery, recordPhysicalInteraction } from "@/lib/investigation/physicalInteraction";
import { getSharedInteractionManager } from "@/lib/framework/InteractionManager";
import FalkenruhCamera from "./FalkenruhCamera";
import { UvLampModel } from "@/components/shared/equipment/UvLampModel";
import { FieldEquipment3D } from "@/components/shared/equipment/HydrophoneKitModel";
import { TimingCalibratorModel } from "@/components/shared/equipment/TimingCalibratorModel";
import { FalkenruhEnvironment } from "./FalkenruhEnvironment";
import { FALKENRUH_ANCHORS, FalkenruhAnchor } from "./FalkenruhInvestigationAnchors";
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
  const [focusedAnchorId, setFocusedAnchorId] = useState<string | null>(null);
  const [isMapOpen, setIsMapOpen] = useState(false);
  // Player-knowledge mirror of anchor discovery, seeded from the persisted
  // investigation store so a reload keeps the survey consistent. World
  // evidence (FALKENRUH_ANCHORS) stays separate from this knowledge state.
  const anchorEvidenceDiscovered = useGameStore((state) => state.evidence);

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
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMapOpen]);

  useEffect(() => {
    if (isMapOpen) {
      inputManager.setContext("SURVEY");
      if (document.pointerLockElement) document.exitPointerLock?.();
    } else if (inputManager.getContext() === "SURVEY") {
      inputManager.setContext("AWAITING_POINTER_LOCK");
    }
  }, [isMapOpen]);

  // Phase 6.1: the camera centre-raycast reports focus here; the shared
  // manager owns the authoritative focus record used for E dispatch.
  const handleInteractableChange = useCallback((id: string | null) => {
    getSharedInteractionManager().setFocusedTarget(id);
    setFocusedAnchorId(id);
  }, []);

  const handleReturnToArchive = useCallback(() => {
    // Conclusion gate (data/case02Evidence.ts): if every FK item is
    // observed, the manager seals the case and returns to the Archive;
    // otherwise this is a plain withdrawal.
    markInvestigationComplete("case-02");
    withdrawExpedition();
  }, []);

  const handleSelectAnchor = useCallback(
    (anchor: FalkenruhAnchor) => {
      if (anchor.type === "portal" || anchor.id === "anchor-arrival-lamp") {
        recordPhysicalInteraction(anchor.id, "case-02");
        handleReturnToArchive();
        return;
      }
      // Physical use opens the examination interface; it does not by itself
      // award evidence. Discovery happens only when the dossier is
      // recorded below, exactly once, via recordEvidenceDiscovery.
      recordPhysicalInteraction(anchor.id, "case-02");
      // Examination interface needs the cursor: release pointer lock as
      // StElmoInspectionModal does, and clear focus so E cannot re-dispatch
      // while the dossier is open (dispatch also gates on input state).
      document.exitPointerLock?.();
      getSharedInteractionManager().setFocusedTarget(null);
      setFocusedAnchorId(null);
      setActiveAnchor(anchor);
      setDiscoveredAnchors((prev) =>
        prev.includes(anchor.id) ? prev : [...prev, anchor.id]
      );
    },
    [handleReturnToArchive]
  );

  // Phase 6: register Falkenruh anchors (FK-01..FK-04 + return portal) on
  // the shared manager for world "case-02". Selection still arrives from
  // FalkenruhEnvironment's existing onSelectAnchor; registration adds
  // world scoping/examination metadata and drops everything on unmount.
  useEffect(() => {
    const interactions = getSharedInteractionManager();
    interactions.setActiveWorld("case-02");
    const unregisters: Array<() => void> = [];
    for (const anchor of FALKENRUH_ANCHORS) {
      const isPortal = anchor.type === "portal" || anchor.id === "anchor-arrival-lamp";
      unregisters.push(interactions.register({
        id: anchor.id,
        worldId: "case-02",
        label: anchor.name,
        examination: isPortal
          ? { kind: "exit", caseId: "case-02" }
          : { kind: "examine", evidenceId: anchor.evidenceId, caseId: "case-02" },
        onInteract: () => handleSelectAnchor(anchor),
      }));
    }
    return () => {
      for (const unregister of unregisters) unregister();
      interactions.setActiveWorld(null);
    };
  }, [handleSelectAnchor]);

  const handleRecordAnchorObservation = useCallback(() => {
    if (!activeAnchor?.evidenceId) return;
    // Canonical gate flags (data/case02Evidence.ts) are unlocked before
    // the discovery so the evidence is never unlocked while its gate is
    // unmet. FK evidence ids map 1:1 from the retargeted anchors.
    const gateFlag: Record<string, string | undefined> = {
      "FK-01": "case02.admission-register-inspected",
      "FK-02": "case02.blueprints-inspected",
      "FK-03": "case02.tunnel-traverse-complete",
      "FK-04": "case02.glass-plate-collected",
    };
    const flag = gateFlag[activeAnchor.evidenceId];
    if (flag) useGameStore.getState().unlockNarrativeFlag(flag);
    recordEvidenceDiscovery(activeAnchor.evidenceId, {
      caseId: "case-02",
      targetId: activeAnchor.id,
    });
    setActiveAnchor(null);
  }, [activeAnchor]);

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
            SANATORIUM SURVEY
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
            onInteractableChange={handleInteractableChange}
            onPose={handlePoseUpdate}
          />
          <FalkenruhEnvironment onSelectAnchor={handleSelectAnchor} />
          <UvLampModel />
          <FieldEquipment3D />
          <TimingCalibratorModel />
          <SharedPostProcessing preset="falkenruh" />
        </Canvas>
      </div>

      {/* 3. Reticle Crosshair */}
      <div className={styles.crosshair} />

      {/* 3b. Focus prompt (Phase 6.1) */}
      {focusedAnchorId && !activeAnchor && !isMapOpen && (
        <div className={styles.focusPrompt} data-testid="falkenruh-focus-prompt" aria-live="polite">
          <span className={styles.focusKey}>[E]</span>{" "}
          {focusedAnchorId === "anchor-arrival-lamp"
            ? "Return to Archive"
            : `Examine — ${FALKENRUH_ANCHORS.find((a) => a.id === focusedAnchorId)?.name ?? focusedAnchorId}`}
        </div>
      )}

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
            {activeAnchor.evidenceId && (
              <button
                className={styles.modalRecordBtn}
                onClick={handleRecordAnchorObservation}
                disabled={
                  anchorEvidenceDiscovered[activeAnchor.evidenceId]?.epistemicState === "OBSERVED"
                }
              >
                {anchorEvidenceDiscovered[activeAnchor.evidenceId]?.epistemicState === "OBSERVED"
                  ? "✓ OBSERVATION RECORDED — CLOSE DOSSIER"
                  : "RECORD OBSERVATION →"}
              </button>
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
