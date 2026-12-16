"use client";
import { markInvestigationComplete, withdrawExpedition } from "@/lib/expedition/manager";
import { recordEvidenceDiscovery } from "@/lib/investigation/physicalInteraction";

import ControlHints from "@/components/shared/ControlHints";
import { inputManager } from "@/lib/input/InputManager";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGameStore } from "@/stores/gameStore";
import KamenCamera from "./KamenCamera";
import { KamenEnvironment } from "./KamenEnvironment";
import { KamenAnchor, KAMEN_ANCHORS } from "./KamenInvestigationAnchors";
import SharedPostProcessing from "../shared/SharedPostProcessing";
import { ScenePrecompileWarmup } from "../shared/ScenePrecompileWarmup";
import KamenSurvey from "./sheet/KamenSurvey";
import { PlayerPose } from "../shared/survey/surveyTypes";
import { ROOMS, zoneLabel } from "./kamenLayout";
import styles from "./KamenShell.module.css";

export interface KamenShellProps {
  onReady?: () => void;
}

function FirstFrameSignal({ onReady }: { onReady?: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    if (frames.current++ === 2) onReady?.();
  });
  return null;
}

// Anchor id → canonical KM evidence + gate flag (data/case12Evidence.ts).
const KAMEN_EVIDENCE_BY_ANCHOR: Record<
  string,
  { evidenceId: string; flag: string }
> = {
  "anchor-airfield-ops": { evidenceId: "KM-01", flag: "case12.movement-register-pulled" },
  "anchor-main-gallery": { evidenceId: "KM-02", flag: "case12.demolition-stratigraphy-walked" },
  "anchor-comms": { evidenceId: "KM-03", flag: "case12.gallery3-telemetry-pulled" },
  "anchor-command": { evidenceId: "KM-04", flag: "case12.pre-timed-strip-retained" },
};

export default function KamenShell({ onReady }: KamenShellProps) {
  const evidence = useGameStore((s) => s.evidence);
  const clearCase = useGameStore((s) => s.clearCase);
  const setPhase = useGameStore((s) => s.setPhase);
  const [activeAnchor, setActiveAnchor] = useState<KamenAnchor | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [discovered, setDiscovered] = useState<string[]>([]);
  const [pose, setPose] = useState<PlayerPose>({
    x: 10, y: 1.7, z: 214, feetY: 0, yaw: 0, currentFloor: "Airfield Apron",
  });

  const returnToArchive = useCallback(() => {
    markInvestigationComplete("case-12");
    withdrawExpedition();
  }, []);

  const recordAnchorEvidence = useCallback((anchor: KamenAnchor) => {
    const mapped = KAMEN_EVIDENCE_BY_ANCHOR[anchor.id];
    if (!mapped) return;
    useGameStore.getState().unlockNarrativeFlag(mapped.flag);
    recordEvidenceDiscovery(mapped.evidenceId, {
      caseId: "case-12",
      targetId: anchor.id,
    });
  }, []);

  const selectAnchor = useCallback(
    (anchor: KamenAnchor) => {
      if (anchor.type === "portal") {
        returnToArchive();
        return;
      }
      setActiveAnchor(anchor);
      setDiscovered((prev) => (prev.includes(anchor.id) ? prev : [...prev, anchor.id]));
    },
    [returnToArchive],
  );

  const handlePose = useCallback((p: { x: number; y: number; z: number; feetY: number; yaw: number }) => {
    setPose({
      x: p.x,
      y: p.y,
      z: p.z,
      feetY: p.feetY,
      yaw: p.yaw,
      currentFloor: zoneLabel(p.x, p.z, p.feetY),
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        if (activeAnchor) setActiveAnchor(null);
        else if (mapOpen) setMapOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeAnchor, mapOpen]);

  const totalAnchors = KAMEN_ANCHORS.filter((a) => a.type !== "portal").length;
  const surveyedRooms = ROOMS.filter((r) =>
    pose.x > r.x0 && pose.x < r.x1 && pose.z > r.z0 && pose.z < r.z1,
  ).length;

  useEffect(() => {
    if (mapOpen) {
      inputManager.setContext("SURVEY");
      return;
    }
    if (inputManager.getContext() === "SURVEY") {
      inputManager.setContext(
        document.pointerLockElement ? "EXPLORATION" : "AWAITING_POINTER_LOCK",
      );
    }
  }, [mapOpen]);

  return (
    <div className={styles.shell}>
      <div className={styles.hud}>
        <h1 className={styles.caseTitle}>CASE 12 · KAMEN-12: THE HOLLOW MOUNTAIN</h1>
        <p className={styles.caseSubtitle}>Dinaric Alps · Southeastern Europe (c. 1991–1996)</p>
      </div>

      <button className={styles.returnButton} onClick={returnToArchive} aria-label="Return to Institutional Repository">
        ← Return to Archive
      </button>

      <div className={styles.reticle} />

      <nav className={styles.controls} aria-label="Field navigation controls">
        <button
          className={styles.mapBtn}
          onClick={() => {
            document.exitPointerLock?.();
            setMapOpen(true);
          }}
          title="Open Military Infrastructure Survey"
        >
          ⛰ Infrastructure Survey
        </button>
        <button className={styles.returnSmallBtn} onClick={returnToArchive}>
          Return to Archive
        </button>
        <span className={styles.controlsHint}>
          <ControlHints variant="lamp" />
        </span>
      </nav>

      {activeAnchor && (
        <div className={styles.anchorCard}>
          <h2 className={styles.anchorTitle}>{activeAnchor.label}</h2>
          <div className={styles.anchorSubtitle}>{activeAnchor.subtitle}</div>
          {activeAnchor.cyrillicTitle && <div className={styles.cyrillicBanner}>{activeAnchor.cyrillicTitle}</div>}
          <p className={styles.anchorDesc}>{activeAnchor.description}</p>
          {activeAnchor.documentExcerpt && <div className={styles.documentExcerpt}>{activeAnchor.documentExcerpt}</div>}
          {KAMEN_EVIDENCE_BY_ANCHOR[activeAnchor.id] && (
            <button
              className={styles.anchorClose}
              disabled={
                evidence[KAMEN_EVIDENCE_BY_ANCHOR[activeAnchor.id].evidenceId]
                  ?.epistemicState === "OBSERVED"
              }
              onClick={() => recordAnchorEvidence(activeAnchor)}
            >
              {evidence[KAMEN_EVIDENCE_BY_ANCHOR[activeAnchor.id].evidenceId]
                ?.epistemicState === "OBSERVED"
                ? "✓ Recorded"
                : "Record Evidence"}
            </button>
          )}
          <button className={styles.anchorClose} onClick={() => setActiveAnchor(null)}>
            Close Inspection
          </button>
        </div>
      )}

      {mapOpen && (
        <KamenSurvey
          onClose={() => setMapOpen(false)}
          playerPose={pose}
          discoveredAnchors={discovered}
        />
      )}

      <Canvas
        camera={{ fov: 55, near: 0.08, far: 2200 }}
        shadows
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.02,
        }}
      >
        <KamenCamera
          inputBlocked={Boolean(activeAnchor) || mapOpen}
          onReturnToArchive={returnToArchive}
          onPose={handlePose}
        />
        <ScenePrecompileWarmup
          environmentKey="case-12"
          freezeStaticMatrices={false}
          disposeOnUnmount={true}
          onReady={onReady}
        />
        <KamenEnvironment onSelectAnchor={selectAnchor} />
        <SharedPostProcessing preset="kamen" enabled={true} />
      </Canvas>

      <div
        style={{
          position: "absolute",
          right: "2.5rem",
          top: "6.2rem",
          font: "10px ui-monospace, monospace",
          letterSpacing: "0.1em",
          color: "#8fa398",
          textAlign: "right",
          pointerEvents: "none",
        }}
      >
        <div>{pose.currentFloor}</div>
        <div>
          {surveyedRooms} ROOM VOLUME{surveyedRooms === 1 ? "" : "S"} · {discovered.length}/{totalAnchors} RECORDS
        </div>
      </div>
    </div>
  );
}
