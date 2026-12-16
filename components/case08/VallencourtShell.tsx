"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useGameStore } from "@/stores/gameStore";
import { markInvestigationComplete, withdrawExpedition } from "@/lib/expedition/manager";
import { recordEvidenceDiscovery } from "@/lib/investigation/physicalInteraction";
import SharedPostProcessing from "@/components/shared/SharedPostProcessing";
import { ScenePrecompileWarmup } from "@/components/shared/ScenePrecompileWarmup";
import ControlHints from "@/components/shared/ControlHints";
import VallencourtCamera, { type VallencourtInteractionHint } from "./VallencourtCamera";
import VallencourtEnvironment from "./VallencourtEnvironment";
import { type VallencourtInvestigationAnchor } from "./VallencourtPropsAndAnchors";
import VallencourtEstateSurvey from "./sheet/VallencourtEstateSurvey";
import {
  VALLENCOURT_SPAWN,
  vallencourtRoomAt,
  type VallencourtSecretId,
} from "./vallencourtLayout";
import styles from "./VallencourtShell.module.css";
import { inputManager } from "@/lib/input/InputManager";

function FirstFrameSignal({ onReady }: { onReady?: () => void }) {
  const firedRef = useRef(0);
  useFrame(() => {
    firedRef.current += 1;
    if (firedRef.current === 2) onReady?.();
  });
  return null;
}

function VallencourtPerfCollector() {
  const { gl } = useThree();
  const frames = useRef<number[]>([]);
  const last = useRef(performance.now());

  useFrame(() => {
    const now = performance.now();
    frames.current.push(now - last.current);
    last.current = now;
    if (frames.current.length > 90) frames.current.shift();
  });

  useEffect(() => {
    const api = {
      report: () => {
        const arr = frames.current;
        const avg = arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 16.7;
        return {
          fps: Number((1000 / Math.max(1, avg)).toFixed(1)),
          calls: gl.info.render.calls,
          triangles: gl.info.render.triangles,
        };
      },
    };
    const w = window as unknown as { __vallencourtPerf?: typeof api };
    w.__vallencourtPerf = api;
    return () => {
      delete w.__vallencourtPerf;
    };
  }, [gl]);

  return null;
}

export interface VallencourtShellProps {
  onReady?: () => void;
}

// Anchor id → canonical VL evidence + gate flag (data/case08Evidence.ts).
const VALLENCOURT_EVIDENCE_BY_ANCHOR: Record<
  string,
  { evidenceId: string; flag: string }
> = {
  anchor_study_deed: { evidenceId: "VL-01", flag: "case08.cadastre-ledger-inspected" },
  anchor_b1_mortar: { evidenceId: "VL-02", flag: "case08.servant-corridor-checked" },
  anchor_nursery_letter: { evidenceId: "VL-03", flag: "case08.domestic-inventory-inspected" },
  anchor_crypt_seal: { evidenceId: "VL-04", flag: "case08.mausoleum-traverse-complete" },
};

export default function VallencourtShell({ onReady }: VallencourtShellProps) {
  const evidence = useGameStore((s) => s.evidence);
  const returnToArchive = useCallback(() => {
    markInvestigationComplete("case-08");
    withdrawExpedition();
  }, []);
  const recordAnchorEvidence = useCallback(
    (anchor: VallencourtInvestigationAnchor) => {
      const mapped = VALLENCOURT_EVIDENCE_BY_ANCHOR[anchor.id];
      if (!mapped) return;
      useGameStore.getState().unlockNarrativeFlag(mapped.flag);
      recordEvidenceDiscovery(mapped.evidenceId, {
        caseId: "case-08",
        targetId: anchor.id,
      });
    },
    [],
  );
  const [loaded, setLoaded] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [lookMode, setLookMode] = useState<"locked" | "fallback" | "idle">("idle");
  const [hint, setHint] = useState<VallencourtInteractionHint | null>(null);
  const [activeAnchor, setActiveAnchor] = useState<VallencourtInvestigationAnchor | null>(null);
  const [regionLabel, setRegionLabel] = useState("South Avenue & Gatehouse");

  const [openSecrets, setOpenSecrets] = useState<Set<VallencourtSecretId>>(() => new Set());
  const [discoveredRooms, setDiscoveredRooms] = useState<Set<string>>(() => new Set(["ext_approach"]));
  const [discoveredAnchors, setDiscoveredAnchors] = useState<Set<string>>(() => new Set());

  const playerPoseRef = useRef<{ x: number; y: number; z: number; feetY: number; yaw: number }>({
    x: VALLENCOURT_SPAWN.position[0],
    y: 1.66,
    z: VALLENCOURT_SPAWN.position[2],
    feetY: 0,
    yaw: VALLENCOURT_SPAWN.yaw,
  });
  const [surveyPose, setSurveyPose] = useState(playerPoseRef.current);

  const handleReady = useCallback(() => {
    setLoaded(true);
    onReady?.();
  }, [onReady]);

  const handleToggleSecret = useCallback((id: VallencourtSecretId) => {
    setOpenSecrets((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleSelectAnchor = useCallback((anchor: VallencourtInvestigationAnchor) => {
    setActiveAnchor(anchor);
    setDiscoveredAnchors((prev) => {
      if (prev.has(anchor.id)) return prev;
      const next = new Set(prev);
      next.add(anchor.id);
      return next;
    });
  }, []);

  const handlePose = useCallback(
    (pose: { x: number; y: number; z: number; feetY: number; yaw: number }) => {
      setSurveyPose(pose);
      const room = vallencourtRoomAt(pose.x, pose.feetY, pose.z);
      if (room) {
        setRegionLabel(`${room.name} · ${room.frenchName}`);
        setDiscoveredRooms((prev) => {
          if (prev.has(room.id)) return prev;
          const next = new Set(prev);
          next.add(room.id);
          return next;
        });
      } else {
        setRegionLabel(pose.feetY < -1.2 ? "Subterranean Masonry Vaults" : "Estate Grounds · November Mist");
      }
    },
    [],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        if (activeAnchor) setActiveAnchor(null);
        else if (mapOpen) setMapOpen(false);
        return;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeAnchor, mapOpen]);

  useEffect(() => {
    if (mapOpen) {
      inputManager.setContext("SURVEY");
      if (document.pointerLockElement) document.exitPointerLock?.();
    } else if (inputManager.getContext() === "SURVEY") {
      inputManager.setContext("AWAITING_POINTER_LOCK");
    }
  }, [mapOpen]);

  return (
    <div className={styles.shell}>
      {!loaded && (
        <div className={styles.loading}>
          <small>Case 08 · Northern France · November</small>
          <h2>Vallencourt Estate</h2>
          <p>Opening wrought-iron approach gates through late-autumn overcast mist...</p>
        </div>
      )}

      <div className={styles.heading}>
        <small>Case 08 · Vallencourt Estate</small>
        <h1>Domaine de Vallencourt</h1>
        <p>{regionLabel}</p>
      </div>

      {hint && !activeAnchor && !mapOpen && (
        <div className={styles.promptBanner}>{hint.text}</div>
      )}

      <nav className={styles.controls}>
        <button onClick={() => setMapOpen((v) => !v)}>Estate Dossier</button>
        <button onClick={returnToArchive}>Return to Archive</button>
        <span className={styles.controlsHint}>
          {lookMode === "fallback"
            ? "Mouse look active · Move to orient · Esc release"
            : <ControlHints variant="dossier" />}
        </span>
      </nav>

      {activeAnchor && (
        <div className={styles.anchorCard} role="dialog" aria-label={activeAnchor.label}>
          <div className={styles.anchorBadge}>Archival Field Finding</div>
          <h2 className={styles.anchorTitle}>{activeAnchor.label}</h2>
          <div className={styles.anchorSubtitle}>{activeAnchor.subtitle}</div>
          <p className={styles.anchorDesc}>{activeAnchor.description}</p>
          <div className={styles.documentExcerpt}>{activeAnchor.documentExcerpt}</div>
          {VALLENCOURT_EVIDENCE_BY_ANCHOR[activeAnchor.id] && (
            <button
              className={styles.anchorClose}
              disabled={
                evidence[VALLENCOURT_EVIDENCE_BY_ANCHOR[activeAnchor.id].evidenceId]
                  ?.epistemicState === "OBSERVED"
              }
              onClick={() => recordAnchorEvidence(activeAnchor)}
            >
              {evidence[VALLENCOURT_EVIDENCE_BY_ANCHOR[activeAnchor.id].evidenceId]
                ?.epistemicState === "OBSERVED"
                ? "✓ Recorded"
                : "Record Evidence"}
            </button>
          )}
          <button className={styles.anchorClose} onClick={() => setActiveAnchor(null)}>
            Close Inspection [Esc]
          </button>
        </div>
      )}

      {mapOpen && (
        <VallencourtEstateSurvey
          onClose={() => setMapOpen(false)}
          playerPose={surveyPose}
          openSecrets={openSecrets}
          discoveredRooms={discoveredRooms}
          discoveredAnchors={discoveredAnchors}
        />
      )}

      <Canvas
        camera={{ fov: 55, near: 0.08, far: 900 }}
        shadows
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
      >
        <VallencourtPerfCollector />
        <VallencourtCamera
          inputBlocked={Boolean(activeAnchor) || mapOpen}
          openSecrets={openSecrets}
          onToggleSecret={handleToggleSecret}
          onSelectAnchor={handleSelectAnchor}
          onReturnToArchive={returnToArchive}
          onLookModeChange={setLookMode}
          onInteractionHint={setHint}
          onPose={handlePose}
          playerPoseRef={playerPoseRef}
        />
        <ScenePrecompileWarmup
          environmentKey="case-08"
          freezeStaticMatrices={false}
          disposeOnUnmount={true}
          onReady={handleReady}
        />
        <VallencourtEnvironment
          openSecrets={openSecrets}
          discoveredAnchors={discoveredAnchors}
          playerPoseRef={playerPoseRef}
        />
        <SharedPostProcessing preset="vallencourt" enabled={true} />
      </Canvas>
    </div>
  );
}
