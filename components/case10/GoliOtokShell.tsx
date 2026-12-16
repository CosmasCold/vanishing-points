"use client";

import { markInvestigationComplete, withdrawExpedition } from "@/lib/expedition/manager";
import { recordEvidenceDiscovery } from "@/lib/investigation/physicalInteraction";
import { useGameStore } from "@/stores/gameStore";
import ControlHints from "@/components/shared/ControlHints";
import { inputManager } from "@/lib/input/InputManager";
import { useCallback, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ScenePrecompileWarmup } from "../shared/ScenePrecompileWarmup";
import { InvestigatorSurfaceAudio } from "../shared/InvestigatorSurfaceAudio";
import FlashlightRig, { DEFAULT_FLASHLIGHT_CONFIG } from "../shared/FlashlightRig";
import {
  TerrainLocomotion,
  type TerrainWalkerHandle,
} from "../shared/TerrainLocomotion";
import { getTraversalManager } from "@/lib/framework/TraversalManager";
import WorldStreamingDriver from "../shared/WorldStreamingDriver";
import WorldAssetBinding from "../shared/WorldAssetBinding";
import SharedPostProcessing from "../shared/SharedPostProcessing";
import RenderingFrameworkBinding from "../shared/RenderingFrameworkBinding";
import GoliOtokStreamedEnvironment from "./GoliOtokStreamedEnvironment";
import { useGoliOtokStreaming } from "./GoliOtokStreamingRuntime";
import { createGoliOtokWorld } from "./goliOtokWorld";
import {
  COLLIDERS,
  GOLI_OTOK_TRAVERSAL,
  GOLI_OTOK_WALKER,
  LANDMARKS,
  PADS,
  SPAWN,
  groundHeight,
} from "./goliOtokLayout";
import styles from "./GoliOtokShell.module.css";

function FirstRenderedFrame({ onReady }: { onReady: () => void }) {
  const count = useRef(0);
  useFrame(() => {
    if (count.current++ === 2) onReady();
  });
  return null;
}

function Diagnostics({
  walker,
}: {
  walker: React.RefObject<TerrainWalkerHandle | null>;
}) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    if (!new URLSearchParams(location.search).has("fieldDiagnostics")) return;
    const w = window as unknown as { __goliOtok?: unknown };
    w.__goliOtok = {
      pose: (x: number, z: number, yaw: number, pitch = 0, elevation = 0) =>
        walker.current?.setPose(x, z, yaw, pitch, elevation),
      getPose: () => walker.current?.getPose(),
      ground: groundHeight,
      landmarks: LANDMARKS,
      pads: PADS,
      colliders: COLLIDERS,
      spawn: SPAWN,
      stats: () => ({
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        position: camera.position.toArray(),
      }),
      scene,
    };
    return () => {
      delete w.__goliOtok;
    };
  }, [gl, scene, camera, walker]);
  return null;
}

// Landmark id → canonical GO evidence + gate flags (data/case10Evidence.ts).
// A landmark may carry more than one packet item; the panel records the
// first unobserved entry and cycles on repeat opens.
const GOLI_EVIDENCE_BY_LANDMARK: Record<
  string,
  Array<{ evidenceId: string; flag: string }>
> = {
  "goli-main-compound": [{ evidenceId: "GO-01", flag: "case10.phase-survey-complete" }],
  "goli-lower-quarry": [{ evidenceId: "GO-02", flag: "case10.road-quarry-traverse-complete" }],
  "goli-stara-zica": [{ evidenceId: "GO-03", flag: "case10.contested-records-reviewed" }],
  "goli-tatinja-quay": [{ evidenceId: "GO-04", flag: "case10.sounding-sheet-inspected" }],
};

export default function GoliOtokShell({ onReady }: { onReady?: () => void }) {
  const [compiled, setCompiled] = useState(false);
  const [ready, setReady] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const [panel, setPanel] = useState<string | null>(null);
  const panelRef = useRef<string | null>(null);
  panelRef.current = panel;
  const targetRef = useRef<string | null>(null);

  const streaming = useGoliOtokStreaming();
  const walker = useRef<TerrainWalkerHandle | null>(null);

  useEffect(() => {
    const traversal = getTraversalManager();
    traversal.registerEnvironment(GOLI_OTOK_TRAVERSAL);
    traversal.publishDiagnostics();
    return () => {
      traversal.unregisterEnvironment(GOLI_OTOK_TRAVERSAL.caseId);
    };
  }, []);

  const finish = useCallback(() => {
    setReady(true);
    onReady?.();
  }, [onReady]);

  const evidence = useGameStore((state) => state.evidence);
  const returnToArchive = useCallback(() => {
    markInvestigationComplete("case-10");
    withdrawExpedition();
  }, []);

  const recordLandmarkEvidence = useCallback((landmarkId: string) => {
    const mapped = GOLI_EVIDENCE_BY_LANDMARK[landmarkId];
    if (!mapped) return;
    const next = mapped.find(
      (m) =>
        useGameStore.getState().evidence[m.evidenceId]?.epistemicState !==
        "OBSERVED",
    );
    if (!next) return;
    useGameStore.getState().unlockNarrativeFlag(next.flag);
    recordEvidenceDiscovery(next.evidenceId, {
      caseId: "case-10",
      targetId: landmarkId,
    });
  }, []);

  const interact = useCallback(
    (id: string) => {
      if (id === "goli-return") {
        returnToArchive();
        return;
      }
      document.exitPointerLock?.();
      setPanel(id);
    },
    [returnToArchive],
  );

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === "Escape" && panelRef.current) setPanel(null);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  useEffect(() => {
    if (panel) {
      inputManager.setContext("SURVEY");
      return;
    }
    if (inputManager.getContext() === "SURVEY") {
      inputManager.setContext(
        document.pointerLockElement ? "EXPLORATION" : "AWAITING_POINTER_LOCK",
      );
    }
  }, [panel]);

  const landmark = LANDMARKS.find((l) => l.id === panel);
  const active = LANDMARKS.find((l) => l.id === target);

  return (
    <main className={styles.shell} aria-label="Goli Otok field investigation">
      <Canvas
        shadows={{ type: THREE.PCFShadowMap }}
        dpr={[1, 1.5]}
        camera={{ position: [-4, 2.5, 0], fov: 55, near: 0.1, far: 16000 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 0.9;
        }}
      >
        <RenderingFrameworkBinding caseId="case-10" />
        <WorldAssetBinding worldId="case-10" createWorld={createGoliOtokWorld} />
        {streaming && <GoliOtokStreamedEnvironment world={streaming.runtime.world} />}
        <TerrainLocomotion
          config={GOLI_OTOK_WALKER}
          blocked={!ready || !!panel}
          diagnosticRef={walker}
          onUse={() => {
            if (targetRef.current) interact(targetRef.current);
          }}
          onPose={(x, z, yaw) => {
            let nearest: string | null = null;
            let dist = 4.5;
            for (const l of LANDMARKS) {
              const dx = l.position[0] - x;
              const dz = l.position[1] - z;
              const d = Math.hypot(dx, dz);
              if (
                d < dist &&
                (d < 1.8 || (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / d > 0.2)
              ) {
                dist = d;
                nearest = l.id;
              }
            }
            if (nearest !== targetRef.current) {
              targetRef.current = nearest;
              setTarget(nearest);
            }
          }}
        />
        <FlashlightRig
          {...DEFAULT_FLASHLIGHT_CONFIG}
          gripOffset={[0.19, -0.165, -0.46]}
          waterInteraction={false}
        />
        <InvestigatorSurfaceAudio scene="goli-otok" volume={0.55} />
        <ScenePrecompileWarmup
          environmentKey="case-10"
          freezeStaticMatrices={false}
          disposeOnUnmount={true}
          onWarmupComplete={() => setCompiled(true)}
        />
        {streaming && (
          <WorldStreamingDriver
            world={streaming.runtime.world}
            traversal={getTraversalManager()}
          />
        )}
        {compiled && <FirstRenderedFrame onReady={finish} />}
        <Diagnostics walker={walker} />
        <SharedPostProcessing preset="goli-otok" enabled={true} />
      </Canvas>
      <header className={styles.header}>
        <small>CASE 10 · GOLI OTOK · KVARNER GULF, CROATIA</small>
        <h1>Goli Otok</h1>
        <span>TATINJA COVE · KARST LIMESTONE · COAST, ROADS &amp; PRISON WORKS</span>
      </header>
      <aside className={styles.notice}>
        Goli Otok — Barren Island
        <br />
        Whole-environment refinement — coast, sea, roads &amp; works
        <br />
        SW Sector (900 × 700 m) · swimming permitted
      </aside>
      <div className={styles.crosshair} />
      {active && ready && !panel && (
        <button className={styles.prompt} onClick={() => interact(active.id)}>
          E · {active.name}
        </button>
      )}
      <nav className={styles.controls} aria-label="Field controls">
        <button
          onClick={() => {
            document.exitPointerLock?.();
            returnToArchive();
          }}
        >
          Return to Archive
        </button>
        <ControlHints variant="ground" />
      </nav>
      {panel && landmark && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(10, 14, 18, 0.72)",
            display: "grid",
            placeItems: "center",
            zIndex: 20,
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            style={{
              maxWidth: 480,
              padding: 24,
              background: "#161d23",
              border: "1px solid rgba(210, 202, 186, 0.35)",
              color: "#e6e0d4",
            }}
          >
            <small style={{ fontFamily: "monospace", color: "#9da6ad" }}>
              {landmark.classification}
            </small>
            <h2 style={{ margin: "6px 0 10px" }}>{landmark.name}</h2>
            <p style={{ lineHeight: 1.5, marginBottom: 16 }}>
              {landmark.description}
            </p>
            {GOLI_EVIDENCE_BY_LANDMARK[landmark.id] && (
              <button
                disabled={GOLI_EVIDENCE_BY_LANDMARK[landmark.id].every(
                  (m) => evidence[m.evidenceId]?.epistemicState === "OBSERVED",
                )}
                onClick={() => recordLandmarkEvidence(landmark.id)}
                style={{ marginRight: 8 }}
              >
                {GOLI_EVIDENCE_BY_LANDMARK[landmark.id].every(
                  (m) => evidence[m.evidenceId]?.epistemicState === "OBSERVED",
                )
                  ? "✓ Recorded"
                  : "Record Evidence"}
              </button>
            )}
            <button onClick={() => setPanel(null)}>Close · Escape</button>
          </div>
        </div>
      )}
    </main>
  );
}
