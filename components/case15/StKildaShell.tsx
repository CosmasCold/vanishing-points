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
import StKildaStreamedEnvironment, {
  isStKildaCameraSheltered,
} from "./StKildaStreamedEnvironment";
import CameraScreenRain from "@/components/shared/CameraScreenRain";
import OutdoorLensRain from "@/components/shared/OutdoorLensRainEffect";
import { TraversalSurface } from "../shared/traversal/TraversalAuthoring";
import { useStKildaStreaming } from "./StKildaStreamingRuntime";
import { createStKildaWorld } from "./stKildaWorld";
import {
  COLLIDERS,
  LANDMARKS,
  SPAWN,
  ST_KILDA_TRAVERSAL,
  ST_KILDA_WALKER,
  VILLAGE_PADS,
  groundHeight,
  stKildaCleits,
} from "./stKildaLayout";
import styles from "./StKildaShell.module.css";

function FirstRenderedFrame({ onReady }: { onReady: () => void }) {
  const count = useRef(0);
  useFrame(() => {
    if (count.current++ === 2) onReady();
  });
  return null;
}

function StKildaScreenRain() {
  const camera = useThree((state) => state.camera);
  const timeRef = useRef(0);
  useFrame(({ clock }) => {
    timeRef.current = clock.elapsedTime;
  });
  const getPitch = useCallback(() => -camera.rotation.x, [camera]);
  const isInterior = useCallback(
    () => isStKildaCameraSheltered(camera.position, timeRef.current),
    [camera],
  );
  const getExposure = useCallback(() => {
    const w = window as unknown as {
      __stkildaPanelOpen?: boolean;
      __tabletOverlayOpen?: boolean;
    };
    if (w.__stkildaPanelOpen || w.__tabletOverlayOpen) return 0;
    return isStKildaCameraSheltered(camera.position, timeRef.current) ? 0 : 1;
  }, [camera]);
  return (
    <CameraScreenRain
      intensity={0.85}
      refraction={1}
      speed={1}
      wind={[-3.6, 0, -1.6]}
      getPitch={getPitch}
      isInterior={isInterior}
      getExposure={getExposure}
    />
  );
}

function StKildaOutdoorLensRain() {
  const camera = useThree((state) => state.camera);
  const timeRef = useRef(0);
  useFrame(({ clock }) => {
    timeRef.current = clock.elapsedTime;
  });
  const isInterior = useCallback(
    () => isStKildaCameraSheltered(camera.position, timeRef.current),
    [camera],
  );
  const getExposure = useCallback(() => {
    const w = window as unknown as {
      __stkildaPanelOpen?: boolean;
      __tabletOverlayOpen?: boolean;
    };
    if (w.__stkildaPanelOpen || w.__tabletOverlayOpen) return 0;
    return isStKildaCameraSheltered(camera.position, timeRef.current) ? 0 : 1;
  }, [camera]);
  return (
    <OutdoorLensRain
      intensity={1.0}
      getExposure={getExposure}
      isInterior={isInterior}
    />
  );
}

function Diagnostics({
  walker,
}: {
  walker: React.RefObject<TerrainWalkerHandle | null>;
}) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    if (!new URLSearchParams(location.search).has("fieldDiagnostics")) return;
    const w = window as unknown as { __stKilda?: unknown };
    w.__stKilda = {
      pose: (x: number, z: number, yaw: number, pitch = 0, elevation = 0) =>
        walker.current?.setPose(x, z, yaw, pitch, elevation),
      getPose: () => walker.current?.getPose(),
      ground: groundHeight,
      landmarks: LANDMARKS,
      pads: VILLAGE_PADS,
      cleits: stKildaCleits,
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
      delete w.__stKilda;
    };
  }, [gl, scene, camera, walker]);
  return null;
}

// Landmark id → canonical SK evidence + gate flags (data/case15Evidence.ts).
// The village carries three packet items (House Row records, the Factor's
// notebook in the Manse study, and the schoolhouse benchmark); the panel
// records the first unobserved entry and cycles on repeat opens.
const STKILDA_EVIDENCE_BY_LANDMARK: Record<
  string,
  Array<{ evidenceId: string; flag: string }>
> = {
  "stkilda-cleits": [{ evidenceId: "SK-01", flag: "case15.cleit-survey-complete" }],
  "stkilda-village": [
    { evidenceId: "SK-02", flag: "case15.village-records-inspected" },
    { evidenceId: "SK-04", flag: "case15.factor-notebook-read" },
    { evidenceId: "SK-05", flag: "case15.marginal-benchmark-inspected" },
  ],
  "stkilda-conachair": [{ evidenceId: "SK-03", flag: "case15.range-audit-complete" }],
};

export default function StKildaShell({ onReady }: { onReady?: () => void }) {
  const [compiled, setCompiled] = useState(false);
  const [ready, setReady] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const [panel, setPanel] = useState<string | null>(null);
  const panelRef = useRef<string | null>(null);
  panelRef.current = panel;
  const targetRef = useRef<string | null>(null);

  const streaming = useStKildaStreaming();
  const walker = useRef<TerrainWalkerHandle | null>(null);

  useEffect(() => {
    const traversal = getTraversalManager();
    traversal.registerEnvironment(ST_KILDA_TRAVERSAL);
    traversal.publishDiagnostics();
    return () => {
      traversal.unregisterEnvironment(ST_KILDA_TRAVERSAL.caseId);
    };
  }, []);

  const finish = useCallback(() => {
    setReady(true);
    onReady?.();
  }, [onReady]);

  const evidence = useGameStore((state) => state.evidence);
  const returnToArchive = useCallback(() => {
    markInvestigationComplete("case-15");
    withdrawExpedition();
  }, []);

  const recordLandmarkEvidence = useCallback((landmarkId: string) => {
    const mapped = STKILDA_EVIDENCE_BY_LANDMARK[landmarkId];
    if (!mapped) return;
    const next = mapped.find(
      (m) =>
        useGameStore.getState().evidence[m.evidenceId]?.epistemicState !==
        "OBSERVED",
    );
    if (!next) return;
    useGameStore.getState().unlockNarrativeFlag(next.flag);
    recordEvidenceDiscovery(next.evidenceId, {
      caseId: "case-15",
      targetId: landmarkId,
    });
  }, []);

  const interact = useCallback(
    (id: string) => {
      if (id === "stkilda-return") {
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
    return () => {
      delete (window as unknown as { __cameraRainDroplets?: unknown }).__cameraRainDroplets;
    };
  }, []);

  useEffect(() => {
    // Stationary-interface suppression for camera rain droplets.
    (window as unknown as { __stkildaPanelOpen?: boolean }).__stkildaPanelOpen = Boolean(panel);
    return () => {
      (window as unknown as { __stkildaPanelOpen?: boolean }).__stkildaPanelOpen = false;
    };
  }, [panel]);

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
    <main className={styles.shell} aria-label="St Kilda field investigation">
      <Canvas
        shadows={{ type: THREE.PCFShadowMap }}
        dpr={[1, 1.5]}
        camera={{ position: [SPAWN.x, 2.5, SPAWN.z], fov: 58, near: 0.1, far: 16000 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 0.9;
        }}
      >
        <RenderingFrameworkBinding caseId="case-15" />
        <WorldAssetBinding worldId="case-15" createWorld={createStKildaWorld} />
        {streaming && <StKildaStreamedEnvironment world={streaming.runtime.world} />}
        <TraversalSurface id="case-15:landing-shore" kind="slippery" min={[10, 46]} max={[24, 66]} />
        <TerrainLocomotion
          config={ST_KILDA_WALKER}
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
        <InvestigatorSurfaceAudio scene="st-kilda" volume={0.5} />
        <ScenePrecompileWarmup
          environmentKey="case-15"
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
        <SharedPostProcessing
          preset="st-kilda"
          enabled={true}
          prePasses={
            <>
              <StKildaScreenRain />
              <StKildaOutdoorLensRain />
            </>
          }
        />
      </Canvas>
      <header className={styles.header}>
        <small>CASE 15 · ST KILDA · HIRTA, OUTER HEBRIDES</small>
        <h1>St Kilda</h1>
        <span>VILLAGE BAY · THE STREET · CLEIT FIELDS · DÙN</span>
      </header>
      <aside className={styles.notice}>
        St Kilda — Hirta
        <br />
        The emptied village, head-dyke and cleit fields
        <br />
        Village Bay (2.0 × 2.0 km) · swimming &amp; wading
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
            {STKILDA_EVIDENCE_BY_LANDMARK[landmark.id] && (
              <button
                disabled={STKILDA_EVIDENCE_BY_LANDMARK[landmark.id].every(
                  (m) => evidence[m.evidenceId]?.epistemicState === "OBSERVED",
                )}
                onClick={() => recordLandmarkEvidence(landmark.id)}
                style={{ marginRight: 8 }}
              >
                {STKILDA_EVIDENCE_BY_LANDMARK[landmark.id].every(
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
