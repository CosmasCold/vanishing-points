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
import VillaEpecuenStreamedEnvironment from "./VillaEpecuenEnvironment";
import { useVillaEpecuenStreaming } from "./VillaEpecuenStreamingRuntime";
import { createVillaEpecuenWorld } from "./villaEpecuenWorld";
import { LANDMARKS, SPAWN, groundHeight } from "./villaEpecuenLayout";
import {
  COLLIDERS,
  VILLA_EPECUEN_TRAVERSAL,
  VILLA_EPECUEN_WALKER,
} from "./villaEpecuenTraversal";
import { villaArchitectureStats } from "./villaArchitecture";
import styles from "./VillaEpecuenShell.module.css";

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
    const w = window as unknown as { __villaEpecuen?: unknown };
    w.__villaEpecuen = {
      pose: (x: number, z: number, yaw: number, pitch = 0, elevation = 0) =>
        walker.current?.setPose(x, z, yaw, pitch, elevation),
      getPose: () => walker.current?.getPose(),
      ground: groundHeight,
      landmarks: LANDMARKS,
      colliders: COLLIDERS,
      spawn: SPAWN,
      architecture: villaArchitectureStats(),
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
      delete w.__villaEpecuen;
    };
  }, [gl, scene, camera, walker]);
  return null;
}

// Landmark id → canonical VE evidence + gate flags (data/case11Evidence.ts).
// A landmark may carry more than one packet item; the panel records the
// first unobserved entry and cycles on repeat opens.
const VILLA_EVIDENCE_BY_LANDMARK: Record<
  string,
  Array<{ evidenceId: string; flag: string }>
> = {
  "villa-dyke-breach": [{ evidenceId: "VE-01", flag: "case11.dyke-series-inspected" }],
  "villa-plaza": [{ evidenceId: "VE-02", flag: "case11.street-grid-compared" }],
  "villa-balneario": [{ evidenceId: "VE-03", flag: "case11.salt-stratigraphy-measured" }],
  "villa-radium": [{ evidenceId: "VE-04", flag: "case11.vault-contradiction-recorded" }],
};

export default function VillaEpecuenShell({ onReady }: { onReady?: () => void }) {
  const [compiled, setCompiled] = useState(false);
  const [ready, setReady] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const [panel, setPanel] = useState<string | null>(null);
  const panelRef = useRef<string | null>(null);
  panelRef.current = panel;
  const targetRef = useRef<string | null>(null);

  const streaming = useVillaEpecuenStreaming();
  const walker = useRef<TerrainWalkerHandle | null>(null);

  useEffect(() => {
    const traversal = getTraversalManager();
    traversal.registerEnvironment(VILLA_EPECUEN_TRAVERSAL);
    traversal.publishDiagnostics();
    return () => {
      traversal.unregisterEnvironment(VILLA_EPECUEN_TRAVERSAL.caseId);
    };
  }, []);

  const finish = useCallback(() => {
    setReady(true);
    onReady?.();
  }, [onReady]);

  const evidence = useGameStore((state) => state.evidence);
  const returnToArchive = useCallback(() => {
    markInvestigationComplete("case-11");
    withdrawExpedition();
  }, []);

  const recordLandmarkEvidence = useCallback((landmarkId: string) => {
    const mapped = VILLA_EVIDENCE_BY_LANDMARK[landmarkId];
    if (!mapped) return;
    const next = mapped.find(
      (m) =>
        useGameStore.getState().evidence[m.evidenceId]?.epistemicState !==
        "OBSERVED",
    );
    if (!next) return;
    useGameStore.getState().unlockNarrativeFlag(next.flag);
    recordEvidenceDiscovery(next.evidenceId, {
      caseId: "case-11",
      targetId: landmarkId,
    });
  }, []);

  const interact = useCallback(
    (id: string) => {
      if (id === "villa-return") {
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
    <main className={styles.shell} aria-label="Villa Epecuén field investigation">
      <Canvas
        shadows={{ type: THREE.PCFShadowMap }}
        dpr={[1, 1.5]}
        camera={{ position: [-4, 2.5, 0], fov: 58, near: 0.1, far: 16000 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 0.9;
        }}
      >
        <RenderingFrameworkBinding caseId="case-11" />
        <WorldAssetBinding worldId="case-11" createWorld={createVillaEpecuenWorld} />
        {streaming && <VillaEpecuenStreamedEnvironment world={streaming.runtime.world} />}
        <TerrainLocomotion
          config={VILLA_EPECUEN_WALKER}
          blocked={!ready || !!panel}
          diagnosticRef={walker}
          onUse={() => {
            if (targetRef.current) interact(targetRef.current);
          }}
          onPose={(x, z, yaw) => {
            let nearest: string | null = null;
            let dist = 5.5;
            for (const l of LANDMARKS) {
              const dx = l.position[0] - x;
              const dz = l.position[1] - z;
              const d = Math.hypot(dx, dz);
              if (
                d < dist &&
                (d < 2.0 || (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / d > 0.2)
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
        <InvestigatorSurfaceAudio scene="villa-epecuen" volume={0.55} />
        <ScenePrecompileWarmup
          environmentKey="case-11"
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
        <SharedPostProcessing preset="villa-epecuen" enabled={true} />
      </Canvas>
      <header className={styles.header}>
        <small>CASE 11 · VILLA EPECUÉN · BUENOS AIRES, ARGENTINA</small>
        <h1>Villa Epecuén</h1>
        <span>LAGUNA EPECUÉN · HOTEL ROW · BALNEARIO · RAILWAY</span>
      </header>
      <aside className={styles.notice}>
        Villa Epecuén — the drowned resort
        <br />
        Phase 2 — hotel row, balneario, plaza, railway and residential streets
        <br />
        Shallow brine only · wading, no open-water crossing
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
            background: "rgba(10, 14, 16, 0.72)",
            display: "grid",
            placeItems: "center",
            zIndex: 20,
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            style={{
              maxWidth: 520,
              padding: 24,
              background: "#1a2124",
              border: "1px solid rgba(214, 208, 190, 0.35)",
              color: "#e8e2d4",
            }}
          >
            <small style={{ fontFamily: "monospace", color: "#a3aaa5" }}>
              {landmark.classification}
            </small>
            <h2 style={{ margin: "6px 0 10px" }}>{landmark.name}</h2>
            <p style={{ lineHeight: 1.5, marginBottom: 16 }}>{landmark.description}</p>
            {VILLA_EVIDENCE_BY_LANDMARK[landmark.id] && (
              <button
                disabled={VILLA_EVIDENCE_BY_LANDMARK[landmark.id].every(
                  (m) => evidence[m.evidenceId]?.epistemicState === "OBSERVED",
                )}
                onClick={() => recordLandmarkEvidence(landmark.id)}
                style={{ marginRight: 8 }}
              >
                {VILLA_EVIDENCE_BY_LANDMARK[landmark.id].every(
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
