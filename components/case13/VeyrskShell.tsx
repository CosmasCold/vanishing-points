"use client";
import { markInvestigationComplete, withdrawExpedition } from "@/lib/expedition/manager";
import { recordEvidenceDiscovery } from "@/lib/investigation/physicalInteraction";

import ControlHints from "@/components/shared/ControlHints";
import { inputManager } from "@/lib/input/InputManager";

import React, { useState, useCallback, useRef, useEffect } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGameStore } from "@/stores/gameStore";
import VeyrskCamera from "./VeyrskCamera";
import { VeyrskEnvironment } from "./VeyrskEnvironment";
import { VeyrskAnchor } from "./VeyrskInvestigationAnchors";
import SharedPostProcessing from "../shared/SharedPostProcessing";
import { ScenePrecompileWarmup } from "../shared/ScenePrecompileWarmup";
import VeyrskSettlementSurvey from "./sheet/VeyrskSettlementSurvey";
import { PlayerPose } from "../shared/survey/surveyTypes";
import styles from "./VeyrskShell.module.css";

export interface VeyrskShellProps {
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

// Anchor id → canonical VY evidence + gate flag (data/case13Evidence.ts).
const VEYRSK_EVIDENCE_BY_ANCHOR: Record<
  string,
  { evidenceId: string; flag: string }
> = {
  "anchor-cultural-logbook": { evidenceId: "VY-01", flag: "case13.evacuation-register-inspected" },
  "anchor-maintenance-records": { evidenceId: "VY-02", flag: "case13.steam-plant-inspected" },
  "anchor-apartment-correspondence": { evidenceId: "VY-03", flag: "case13.municipal-heave-check-complete" },
  "anchor-operations-ledger": { evidenceId: "VY-04", flag: "case13.deep-drift-tags-recovered" },
};

export default function VeyrskShell({ onReady }: VeyrskShellProps) {
  const evidence = useGameStore((state) => state.evidence);
  const clearCase = useGameStore((state) => state.clearCase);
  const setPhase = useGameStore((state) => state.setPhase);
  const [activeAnchor, setActiveAnchor] = useState<VeyrskAnchor | null>(null);
  const [isMapOpen, setIsMapOpen] = useState(false);

  // Live investigator pose tracking
  const [playerPose, setPlayerPose] = useState<PlayerPose>({
    x: -6.0,
    y: 2.45,
    z: 138.0,
    feetY: 0.8,
    yaw: 0.0,
    currentFloor: "Wharf Deck",
  });

  // Visited / Discovered State
  const [exploredBuildings, setExploredBuildings] = useState<string[]>([
    "morskoy-sklad",
  ]);
  const [discoveredAnchors, setDiscoveredAnchors] = useState<string[]>([]);

  const handleReturnToArchive = useCallback(() => {
    markInvestigationComplete("case-13");
    withdrawExpedition();
  }, []);

  const recordAnchorEvidence = useCallback((anchor: VeyrskAnchor) => {
    const mapped = VEYRSK_EVIDENCE_BY_ANCHOR[anchor.id];
    if (!mapped) return;
    useGameStore.getState().unlockNarrativeFlag(mapped.flag);
    recordEvidenceDiscovery(mapped.evidenceId, {
      caseId: "case-13",
      targetId: anchor.id,
    });
  }, []);

  const handleSelectAnchor = useCallback(
    (anchor: VeyrskAnchor) => {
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
      let currentFloor = "Tundra Datum";
      if (pose.feetY < -3.0) currentFloor = `Mine ${pose.feetY.toFixed(1)}m`;
      else if (pose.feetY > 4.5 && pose.z >= -31 && pose.z <= 15) currentFloor = "Dom Kultury 2F";
      else if (pose.feetY > 3.5 && pose.z >= 74 && pose.z <= 95) currentFloor = "Block 4 2F";
      else if (pose.z >= 124 && pose.z <= 172) currentFloor = "Harbor Concourse";

      setPlayerPose({
        ...pose,
        currentFloor,
      });

      // Check building boundary intersection
      let visitedId: string | null = null;
      if (pose.x >= -26 && pose.x <= 26 && pose.z >= -31 && pose.z <= 15) visitedId = "dom-kultury";
      else if (pose.x >= -76 && pose.x <= -44 && pose.z >= 74 && pose.z <= 95) visitedId = "block-04";
      else if (pose.x >= -46 && pose.x <= -20 && pose.z >= 44 && pose.z <= 72) visitedId = "gorispolkom";
      else if (pose.x >= 34 && pose.x <= 76 && pose.z >= 14 && pose.z <= 52) visitedId = "sports-pool";
      else if (pose.x >= -86 && pose.x <= -54 && pose.z >= -11 && pose.z <= 18) visitedId = "school-complex";
      else if (pose.x >= -86 && pose.x <= -54 && pose.z >= -31 && pose.z <= -13) visitedId = "medical-clinic";
      else if (pose.x >= 34 && pose.x <= 88 && pose.z >= -36 && pose.z <= 5) visitedId = "tets-power-plant";
      else if (pose.x >= -26 && pose.x <= 1 && pose.z >= -66 && pose.z <= -48) visitedId = "mine-admin";
      else if (pose.x >= -36 && pose.x <= -15 && pose.z >= 124 && pose.z <= 142) visitedId = "morskoy-sklad";
      else if (pose.feetY < -3.0 && pose.z <= -75) visitedId = "mine-portal";

      if (visitedId) {
        setExploredBuildings((prev) => (prev.includes(visitedId!) ? prev : [...prev, visitedId!]));
      }
    },
    [],
  );

  // Escape closes the sheet / active anchor. The survey key for the
  // shared tablet is owned by TabletOverlayHost.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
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
        <h1 className={styles.caseTitle}>CASE 13 · VEYRSK: THE LAST WINTER</h1>
        <p className={styles.caseSubtitle}>
          Billefjorden Coastline · High Arctic Archipelago (c. 1998)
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
          title="Open Settlement Reconnaissance Survey"
        >
          🗺 Settlement Survey
        </button>
        <button className={styles.returnSmallBtn} onClick={handleReturnToArchive}>
          Return to Archive
        </button>
        <span className={styles.controlsHint}>
          <ControlHints variant="lamp" />
        </span>
      </nav>

      {/* Active Investigation Anchor Inspection Modal */}
      {activeAnchor && (
        <div className={styles.anchorCard}>
          <h2 className={styles.anchorTitle}>{activeAnchor.label}</h2>
          <div className={styles.anchorSubtitle}>{activeAnchor.subtitle}</div>
          {activeAnchor.cyrillicTitle && (
            <div className={styles.cyrillicBanner}>{activeAnchor.cyrillicTitle}</div>
          )}
          <p className={styles.anchorDesc}>{activeAnchor.description}</p>
          {activeAnchor.documentExcerpt && (
            <div className={styles.documentExcerpt}>{activeAnchor.documentExcerpt}</div>
          )}
          {VEYRSK_EVIDENCE_BY_ANCHOR[activeAnchor.id] && (
            <button
              className={styles.anchorClose}
              disabled={
                evidence[VEYRSK_EVIDENCE_BY_ANCHOR[activeAnchor.id].evidenceId]
                  ?.epistemicState === "OBSERVED"
              }
              onClick={() => recordAnchorEvidence(activeAnchor)}
            >
              {evidence[VEYRSK_EVIDENCE_BY_ANCHOR[activeAnchor.id].evidenceId]
                ?.epistemicState === "OBSERVED"
                ? "✓ Recorded"
                : "Record Evidence"}
            </button>
          )}
          <button
            className={styles.anchorClose}
            onClick={() => setActiveAnchor(null)}
          >
            Close Inspection
          </button>
        </div>
      )}

      {/* Interactive Settlement Survey Modal */}
      {isMapOpen && (
        <VeyrskSettlementSurvey
          onClose={() => setIsMapOpen(false)}
          playerPose={playerPose}
          exploredBuildings={exploredBuildings}
          discoveredAnchors={discoveredAnchors}
        />
      )}

      {/* 3D Viewport with Unified Locomotion, Keystone Projection & Shared Post-Processing */}
      <Canvas
        camera={{ fov: 55, near: 0.08, far: 1200 }}
        shadows
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.04,
        }}
      >
        <VeyrskCamera
          inputBlocked={Boolean(activeAnchor) || isMapOpen}
          onReturnToArchive={handleReturnToArchive}
          onPose={handlePoseUpdate}
        />
        <ScenePrecompileWarmup
          environmentKey="case-13"
          freezeStaticMatrices={false}
          disposeOnUnmount={true}
          onReady={onReady}
        />
        <VeyrskEnvironment onSelectAnchor={handleSelectAnchor} />
        <SharedPostProcessing preset="veyrsk" enabled={true} />
      </Canvas>
    </div>
  );
}
