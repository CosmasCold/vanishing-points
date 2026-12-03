"use client";
import { withdrawExpedition } from "@/lib/expedition/manager";

import React, { useState, useCallback, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGameStore } from "@/stores/gameStore";
import NaraDreamlandCamera from "./NaraDreamlandCamera";
import { NaraDreamlandEnvironment } from "./NaraDreamlandEnvironment";
import { NaraAnchor } from "./NaraDreamlandInvestigationAnchors";
import SharedPostProcessing from "../shared/SharedPostProcessing";
import styles from "./NaraDreamlandShell.module.css";

interface NaraDreamlandShellProps {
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

export default function NaraDreamlandShell({ onReady }: NaraDreamlandShellProps) {
  const returnToArchive = withdrawExpedition;
  const [activeAnchor, setActiveAnchor] = useState<NaraAnchor | null>(null);

  const handleReturnToArchive = useCallback(() => {
    returnToArchive();
  }, [returnToArchive]);

  const handleSelectAnchor = useCallback(
    (anchor: NaraAnchor) => {
      if (anchor.type === "portal" || anchor.id === "anchor-arrival-lamp") {
        handleReturnToArchive();
        return;
      }
      setActiveAnchor(anchor);
    },
    [handleReturnToArchive],
  );

  return (
    <div className={styles.shell}>
      {/* Archival Case HUD */}
      <div className={styles.hud}>
        <h1 className={styles.caseTitle}>CASE 12 · NARA DREAMLAND</h1>
        <p className={styles.caseSubtitle}>
          Hōrensahoyama · Nara Prefecture, Japan (c. 2013–2014)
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

      {/* Active Investigation Anchor Inspection Modal */}
      {activeAnchor && (
        <div className={styles.anchorCard}>
          <h2 className={styles.anchorTitle}>{activeAnchor.label}</h2>
          <p className={styles.anchorDesc}>{activeAnchor.description}</p>
          <button
            className={styles.anchorClose}
            onClick={() => setActiveAnchor(null)}
          >
            Close Inspection
          </button>
        </div>
      )}

      {/* 3D Viewport */}
      <Canvas
        camera={{ fov: 55, near: 0.08, far: 1200 }}
        shadows
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.04,
        }}
      >
        <NaraDreamlandCamera
          inputBlocked={Boolean(activeAnchor)}
          onReturnToArchive={handleReturnToArchive}
        />
        <FirstFrameSignal onReady={onReady} />
        <NaraDreamlandEnvironment onSelectAnchor={handleSelectAnchor} />
        <SharedPostProcessing preset="nara-dreamland" enabled={true} />
      </Canvas>
    </div>
  );
}
