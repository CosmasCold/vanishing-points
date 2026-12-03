"use client";
import { withdrawExpedition } from "@/lib/expedition/manager";

import ControlHints from "@/components/shared/ControlHints";
import { inputManager } from "@/lib/input/InputManager";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGameStore } from "@/stores/gameStore";
import VoronCamera from "./VoronCamera";
import VoronEnvironment from "./VoronEnvironment";
import { VoronAnchor } from "./VoronInvestigationAnchors";
import VoronPerfOverlay from "./VoronPerfOverlay";
import { VoronPerfCollector } from "./VoronPerfCollector";
import { voronProfiler } from "./perf/voronProfiler";
import SharedPostProcessing from "../shared/SharedPostProcessing";
import { ScenePrecompileWarmup } from "../shared/ScenePrecompileWarmup";
import VoronSiteSurvey from "./sheet/VoronSiteSurvey";
import { PlayerPose } from "../shared/survey/surveyTypes";
import { VORON_BUILDINGS_CATALOG } from "./sheet/voronSpatialCatalog";
import styles from "./VoronShell.module.css";

export interface VoronShellProps {
  onReady?: () => void;
}

function FirstFrameSignal({ onReady }: { onReady?: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    if (frames.current === 0) voronProfiler.markFirstFrame();
    if (frames.current++ === 2) onReady?.();
  });
  return null;
}

export default function VoronShell({ onReady }: VoronShellProps) {
  useEffect(() => {
    voronProfiler.markMountStart();
  }, []);
  const clearCase = useGameStore((state) => state.clearCase);
  const setPhase = useGameStore((state) => state.setPhase);
  const [activeAnchor, setActiveAnchor] = useState<VoronAnchor | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [wicketOpen, setWicketOpen] = useState(false);
  const [serviceGateOpen, setServiceGateOpen] = useState(true);
  const [lookMode, setLookMode] = useState<"idle" | "locked" | "fallback">("idle");
  const [playerPose, setPlayerPose] = useState<PlayerPose>({
    x: 0,
    y: 1.7,
    z: 238,
    feetY: 0,
    yaw: 0,
    currentFloor: "Checkpoint Approach",
  });
  const [explored, setExplored] = useState<string[]>([]);
  const [discovered, setDiscovered] = useState<string[]>([]);

  const returnToArchive = useCallback(() => {
    withdrawExpedition();
  }, []);

  const toggleWicket = useCallback(() => {
    setWicketOpen((open) => !open);
  }, []);
  const toggleServiceGate = useCallback(() => {
    setServiceGateOpen((open) => !open);
  }, []);

  const handleAnchor = useCallback(
    (anchor: VoronAnchor) => {
      if (anchor.type === "portal" || anchor.id === "anchor-return-lamp") {
        returnToArchive();
        return;
      }
      document.exitPointerLock?.();
      setLookMode("idle");
      setActiveAnchor(anchor);
      setDiscovered((prev) => (prev.includes(anchor.id) ? prev : [...prev, anchor.id]));
    },
    [returnToArchive],
  );

  const handlePose = useCallback(
    (pose: { x: number; y: number; z: number; feetY: number; yaw: number; region: string }) => {
      setPlayerPose({
        x: pose.x,
        y: pose.y,
        z: pose.z,
        feetY: pose.feetY,
        yaw: pose.yaw,
        currentFloor: pose.region,
      });
      const inside = VORON_BUILDINGS_CATALOG.find(
        (b) =>
          pose.x >= b.centroid[0] - b.width / 2 - 1 &&
          pose.x <= b.centroid[0] + b.width / 2 + 1 &&
          pose.z >= b.centroid[1] - b.depth / 2 - 1 &&
          pose.z <= b.centroid[1] + b.depth / 2 + 1 &&
          Math.abs(pose.feetY - b.baseY) < 4,
      );
      if (inside) setExplored((prev) => (prev.includes(inside.id) ? prev : [...prev, inside.id]));
    },
    [],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.repeat && inputManager.settings.bindings.survey.includes(e.code)) {
        const ctx = inputManager.getContext();
        const allowed = mapOpen
          ? ctx === "SURVEY"
          : ctx === "EXPLORATION" || ctx === "AWAITING_POINTER_LOCK" || ctx === "LOADING";
        if (allowed) {
          e.preventDefault();
                  setLookMode("idle");
          setMapOpen((v) => !v);
        }
      } else if (e.code === "Escape") {
        if (activeAnchor) setActiveAnchor(null);
        else if (mapOpen) setMapOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeAnchor, mapOpen]);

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
      <VoronPerfOverlay />
      <div className={styles.hud}>
        <h1 className={styles.caseTitle}>CASE 14 · VORON-2: THE DEAD FREQUENCY</h1>
        <p className={styles.caseSubtitle}>
          Eastern European Forest Zone · Over-the-horizon receiving installation (c. 1989)
        </p>
      </div>

      <button className={styles.returnButton} onClick={returnToArchive} aria-label="Return to the Archive">
        ← Return to Archive
      </button>

      <div className={styles.reticle} />

      <nav className={styles.controls} aria-label="Field navigation controls">
        <div className={styles.controlsRow}>
          <button
            className={styles.mapBtn}
            onClick={() => {
              document.exitPointerLock?.();
              setLookMode("idle");
              setMapOpen(true);
            }}
            title="Open the Voron-2 military facility survey (M)"
          >
            🗺 M · Facility Survey
          </button>
          <button className={styles.returnSmallBtn} onClick={returnToArchive}>
            Return to Archive
          </button>
        </div>
        <span className={styles.controlsHint}>
          {lookMode === "fallback"
            ? "Mouse look active · This browser blocked pointer lock · Move to look · Esc release"
            : <ControlHints variant="lamp" />}
        </span>
      </nav>

      {activeAnchor && (
        <div className={styles.anchorCard}>
          <h2 className={styles.anchorTitle}>{activeAnchor.label}</h2>
          <div className={styles.anchorSubtitle}>{activeAnchor.subtitle}</div>
          {activeAnchor.cyrillicTitle && <div className={styles.cyrillicBanner}>{activeAnchor.cyrillicTitle}</div>}
          <p className={styles.anchorDesc}>{activeAnchor.description}</p>
          {activeAnchor.documentExcerpt && <div className={styles.documentExcerpt}>{activeAnchor.documentExcerpt}</div>}
          <button className={styles.anchorClose} onClick={() => setActiveAnchor(null)}>
            Close Inspection
          </button>
        </div>
      )}

      {mapOpen && (
        <VoronSiteSurvey
          onClose={() => setMapOpen(false)}
          playerPose={playerPose}
          exploredBuildings={explored}
          discoveredAnchors={discovered}
        />
      )}

      <Canvas
        camera={{ fov: 55, near: 0.08, far: 1600 }}
        shadows
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.28,
        }}
      >
        <VoronPerfCollector />
        <VoronCamera
          inputBlocked={Boolean(activeAnchor) || mapOpen}
          onReturnToArchive={returnToArchive}
          wicketOpen={wicketOpen}
          onToggleWicket={toggleWicket}
          serviceGateOpen={serviceGateOpen}
          onToggleServiceGate={toggleServiceGate}
          onLookModeChange={setLookMode}
          onPose={handlePose}
        />
        <ScenePrecompileWarmup
          environmentKey="case-14"
          freezeStaticMatrices={false}
          disposeOnUnmount={true}
          onReady={() => {
            voronProfiler.markFirstFrame();
            onReady?.();
          }}
        />
        <VoronEnvironment onSelectAnchor={handleAnchor} wicketOpen={wicketOpen} serviceGateOpen={serviceGateOpen} />
        <SharedPostProcessing preset="voron" enabled={true} />
      </Canvas>
    </div>
  );
}
