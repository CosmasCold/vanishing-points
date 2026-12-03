"use client";
import { withdrawExpedition } from "@/lib/expedition/manager";

import React, { useState, useCallback, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGameStore } from "@/stores/gameStore";
import CanfrancCamera from "./CanfrancCamera";
import { CanfrancEnvironment } from "./CanfrancEnvironment";
import { CanfrancAnchor } from "./CanfrancInvestigationAnchors";
import SharedPostProcessing from "../shared/SharedPostProcessing";
import { ScenePrecompileWarmup } from "../shared/ScenePrecompileWarmup";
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

export default function CanfrancShell({ onReady }: CanfrancShellProps) {
  const setPhase = useGameStore((state) => state.setPhase);
  const clearCase = useGameStore((state) => state.clearCase);
  const [activeAnchor, setActiveAnchor] = useState<CanfrancAnchor | null>(null);

  const handleReturnToArchive = useCallback(() => {
    withdrawExpedition();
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
          <button className={styles.anchorClose} onClick={() => setActiveAnchor(null)}>
            Close Inspection
          </button>
        </div>
      )}

      {/* 3D Scene Viewport with Shared Unified Camera, Flashlight Rig & Shared Post-Processing */}
      <Canvas
        camera={{ fov: 55, near: 0.08, far: 240 }}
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
        <SharedPostProcessing preset="canfranc" enabled={true} />
      </Canvas>
    </div>
  );
}
