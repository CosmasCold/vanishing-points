"use client";
import { markInvestigationComplete, withdrawExpedition } from "@/lib/expedition/manager";
import { recordEvidenceDiscovery } from "@/lib/investigation/physicalInteraction";

import React, { Suspense, useState, useCallback, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGameStore } from "@/stores/gameStore";
import CanfrancCamera from "./CanfrancCamera";
import { CanfrancEnvironment } from "./CanfrancEnvironment";
import { CanfrancAnchor } from "./CanfrancInvestigationAnchors";
import SharedPostProcessing from "../shared/SharedPostProcessing";
import { ScenePrecompileWarmup } from "../shared/ScenePrecompileWarmup";
import { TimingCalibratorModel } from "@/components/shared/equipment/TimingCalibratorModel";
import { FieldEquipment3D } from "@/components/shared/equipment/HydrophoneKitModel";
import { UvLampModel } from "@/components/shared/equipment/UvLampModel";
import styles from "./CanfrancShell.module.css";

interface CanfrancShellProps {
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

// Anchor id → canonical CA evidence + gate flag (data/case06Evidence.ts).
const CANFRANC_EVIDENCE_BY_ANCHOR: Record<
  string,
  { evidenceId: string; flag: string }
> = {
  "anchor-manifest-desk": { evidenceId: "CA-01", flag: "case06.manifest-inspected" },
  "anchor-station-clock": { evidenceId: "CA-02", flag: "case06.clock-standard-checked" },
  "anchor-signal-box": { evidenceId: "CA-03", flag: "case06.relay-tape-recovered" },
  "anchor-siding-movement": { evidenceId: "CA-04", flag: "case06.interlock-reconciled" },
};

export default function CanfrancShell({ onReady }: CanfrancShellProps) {
  const setPhase = useGameStore((state) => state.setPhase);
  const evidence = useGameStore((state) => state.evidence);
  const clearCase = useGameStore((state) => state.clearCase);
  const [activeAnchor, setActiveAnchor] = useState<CanfrancAnchor | null>(null);

  const handleReturnToArchive = useCallback(() => {
    markInvestigationComplete("case-06");
    withdrawExpedition();
  }, []);

  const recordAnchorEvidence = useCallback((anchor: CanfrancAnchor) => {
    const mapped = CANFRANC_EVIDENCE_BY_ANCHOR[anchor.id];
    if (!mapped) return;
    useGameStore.getState().unlockNarrativeFlag(mapped.flag);
    recordEvidenceDiscovery(mapped.evidenceId, {
      caseId: "case-06",
      targetId: anchor.id,
    });
  }, []);

  const handleSelectAnchor = useCallback(
    (anchor: CanfrancAnchor) => {
      if (anchor.type === "portal" || anchor.id === "anchor-arrival-lamp") {
        handleReturnToArchive();
        return;
      }
      setActiveAnchor(anchor);
    },
    [handleReturnToArchive]
  );

  return (
    <div className={styles.shell}>
      {/* Archival HUD */}
      <div className={styles.hud}>
        <h1 className={styles.caseTitle}>CASE 06 · CANFRANC INTERNATIONAL STATION</h1>
        <p className={styles.caseSubtitle}>Los Arañones · Pyrenees, Huesca, Spain</p>
      </div>

      {/* Return to Institutional Repository */}
      <button
        className={styles.returnButton}
        onClick={handleReturnToArchive}
        aria-label="Return to Institutional Repository"
      >
        ← Return to Archive
      </button>

      {/* Active Anchor Inspection Overlay */}
      {activeAnchor && (
        <div className={styles.anchorCard}>
          <h2 className={styles.anchorTitle}>{activeAnchor.label}</h2>
          <p className={styles.anchorDesc}>{activeAnchor.description}</p>
          {CANFRANC_EVIDENCE_BY_ANCHOR[activeAnchor.id] && (
            <button
              className={styles.anchorClose}
              disabled={
                evidence[CANFRANC_EVIDENCE_BY_ANCHOR[activeAnchor.id].evidenceId]
                  ?.epistemicState === "OBSERVED"
              }
              onClick={() => recordAnchorEvidence(activeAnchor)}
            >
              {evidence[CANFRANC_EVIDENCE_BY_ANCHOR[activeAnchor.id].evidenceId]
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

      {/* 3D Scene Viewport with Shared Unified Camera, Flashlight Rig & Shared Post-Processing */}
      <Canvas
        camera={{ fov: 58, near: 0.08, far: 240 }}
        shadows
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}
      >
        <CanfrancCamera />
        <ScenePrecompileWarmup
          environmentKey="case-06"
          freezeStaticMatrices={false}
          disposeOnUnmount={true}
          onReady={onReady}
        />
        <CanfrancEnvironment onSelectAnchor={handleSelectAnchor} />
        <TimingCalibratorModel />
        <FieldEquipment3D />
        <Suspense fallback={null}>
          <UvLampModel />
        </Suspense>
        <SharedPostProcessing preset="canfranc" enabled={true} />
      </Canvas>
    </div>
  );
}
