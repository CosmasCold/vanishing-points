"use client";
import { markInvestigationComplete, withdrawExpedition } from "@/lib/expedition/manager";
import { recordEvidenceDiscovery } from "@/lib/investigation/physicalInteraction";

import ControlHints from "@/components/shared/ControlHints";
import { inputManager } from "@/lib/input/InputManager";
import { useCallback, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ScenePrecompileWarmup } from "../shared/ScenePrecompileWarmup";
import { InvestigatorSurfaceAudio } from "../shared/InvestigatorSurfaceAudio";
import FlashlightRig, { DEFAULT_FLASHLIGHT_CONFIG } from "../shared/FlashlightRig";
import type { TerrainWalkerHandle } from "../shared/TerrainLocomotion";
import GediEnvironment from "./GediEnvironment";
import GediStreamedEnvironment from "./GediStreamedEnvironment";
import WorldStreamingDriver from "../shared/WorldStreamingDriver";
import { getTraversalManager } from "@/lib/framework/TraversalManager";
import StreamingDiagnostics, {
  streamingDiagnosticsEnabled,
} from "../shared/StreamingDiagnostics";
import { useGediStreaming } from "./GediStreamingRuntime";
import GediCamera from "./GediCamera";
import GediLoadingOverlay from "./GediLoadingOverlay";
import {
  COLLIDERS,
  GATES,
  LANDMARKS,
  SPAWN,
  WALL_CHUNKS,
  groundHeight,
} from "./gediLayout";
import {
  OPEN_TABLET_EVENT,
  registerTabletDataProvider,
} from "../shared/survey/tablet/tabletData";
import { CASE07_EVIDENCE_PLACEMENTS } from "@/data/case07Evidence";
import { useGameStore } from "@/stores/gameStore";
import { buildGediTabletData } from "./gediTabletData";
import { WELL_OPEN_REF_ID } from "./GediWellCoverAndSubterranean";
import SharedPostProcessing from "../shared/SharedPostProcessing";
import RenderingFrameworkBinding from "../shared/RenderingFrameworkBinding";
import WorldAssetBinding from "../shared/WorldAssetBinding";
import { createGediWorld } from "./gediWorld";
import styles from "./GediShell.module.css";

function FieldResourceLifecycle() {
  const { scene, gl } = useThree();
  useEffect(() => {
    const geometry = new Set<THREE.BufferGeometry>(),
      materials = new Set<THREE.Material>(),
      textures = new Set<THREE.Texture>();
    scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      geometry.add(mesh.geometry);
      for (const material of Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]) {
        materials.add(material);
        for (const value of Object.values(material))
          if (value instanceof THREE.Texture) textures.add(value);
      }
    });
    return () => {
      for (const g of geometry) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      if (new URLSearchParams(location.search).has("fieldDiagnostics"))
        (
          window as unknown as { __gediLastDisposal: unknown }
        ).__gediLastDisposal = {
          geometries: geometry.size,
          materials: materials.size,
          textures: textures.size,
          remainingUploadedGeometry: gl.info.memory.geometries,
        };
    };
  }, [scene, gl]);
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
    const w = window as unknown as { __gedi?: unknown };
    w.__gedi = {
      pose: (
        x: number,
        z: number,
        yaw: number,
        pitch = 0,
        elevation = 0,
        floor?: number,
      ) => walker.current?.setPose(x, z, yaw, pitch, elevation, floor),
      getPose: () => walker.current?.getPose(),
      ground: groundHeight,
      landmarks: LANDMARKS,
      gates: GATES,
      colliders: COLLIDERS,
      chunks: WALL_CHUNKS.length,
      spawn: SPAWN,
      capture: () => {
        gl.render(scene, camera);
        return gl.domElement.toDataURL("image/png");
      },
      renderer: gl,
      scene,
      stats: () => ({
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        programs: gl.info.programs?.length,
        position: camera.position.toArray(),
        objects: scene.children.length,
      }),
    };
    return () => {
      delete w.__gedi;
    };
  }, [gl, scene, camera, walker]);
  return null;
}

function FirstRenderedFrame({ onReady }: { onReady: () => void }) {
  const count = useRef(0);
  useFrame(() => {
    if (count.current++ === 2) onReady();
  });
  return null;
}

export default function GediShell({ onReady }: { onReady?: () => void }) {
  const [compiled, setCompiled] = useState(false),
    [ready, setReady] = useState(false),
    [target, setTarget] = useState<string | null>(null),
    [panel, setPanel] = useState<string | null>(null);
  const panelRef = useRef<string | null>(null);
  panelRef.current = panel;
  // The shared tablet is owned by TabletOverlayHost (GameShell); Gedi's
  // case-specific survey provider arrives with the P7 tablet phase. The
  // generic builder serves until then (as in the Phase 2 placeholder).
  const openTablet = useCallback(() => {
    window.dispatchEvent(new CustomEvent(OPEN_TABLET_EVENT));
  }, []);
  const streaming = useGediStreaming();
  const walker = useRef<TerrainWalkerHandle | null>(null);
  useEffect(
    () =>
      registerTabletDataProvider("case-07", () => {
        const p = walker.current?.getPose();
        return buildGediTabletData(p ? { x: p.x, z: p.z, yaw: p.yaw } : null);
      }),
    [],
  );
  const dialog = useRef<HTMLDivElement>(null),
    previousFocus = useRef<HTMLElement | null>(null);
  const returnToArchive = useCallback(() => {
    markInvestigationComplete("case-07");
    withdrawExpedition();
  }, []);
  const finish = useCallback(() => {
    setReady(true);
    onReady?.();
  }, [onReady]);
  const interact = useCallback(
    (id: string) => {
      if (id === "gedi-return") {
        returnToArchive();
        return;
      }
      if (id === "gedi-mlc-well-cover") {
        useGameStore.getState().revealArchiveReferences([WELL_OPEN_REF_ID]);
        return;
      }
      const ev = CASE07_EVIDENCE_PLACEMENTS.find((p) => p.id === id);
      if (ev) {
        // Canonical path (data/case07Evidence.ts): unlock the gate flag
        // before recording the discovery so the item is unlocked only
        // once its physical operation is done. recordEvidenceDiscovery
        // handles observation, evidence state and hypothesis deduction;
        // the survey-zone reveal is Gedi-specific and stays.
        const gateFlag: Record<string, string | undefined> = {
          "GE-01": "case07.great-mosque-well-inspected",
          "GE-02": "case07.palace-wells-surveyed",
          "GE-03": "case07.first-mosque-gate-survey-complete",
          "GE-04": "case07.between-walls-logger-complete",
        };
        const flag = gateFlag[ev.evidenceId];
        if (flag) useGameStore.getState().unlockNarrativeFlag(flag);
        recordEvidenceDiscovery(ev.evidenceId, {
          caseId: "case-07",
          targetId: ev.id,
        });
        useGameStore.getState().revealArchiveSurveyZones(ev.revealsSurveyIds);
      }
      document.exitPointerLock?.();
      setPanel(id);
    },
    [returnToArchive],
  );
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === "Escape" && panelRef.current) setPanel(null);
      if (e.code === "Tab" && dialog.current) {
        const buttons =
          dialog.current.querySelectorAll<HTMLButtonElement>("button");
        if (buttons.length) {
          e.preventDefault();
          buttons[0].focus();
        }
      }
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
  useEffect(() => {
    if (panel) {
      previousFocus.current = document.activeElement as HTMLElement;
      dialog.current?.querySelector("button")?.focus();
    } else previousFocus.current?.focus();
  }, [panel]);
  const landmark = LANDMARKS.find((l) => l.id === panel),
    active = LANDMARKS.find((l) => l.id === target),
    evidencePanel = CASE07_EVIDENCE_PLACEMENTS.find((e) => e.id === panel),
    activeEvidence = CASE07_EVIDENCE_PLACEMENTS.find((e) => e.id === target);
  return (
    <main className={styles.shell} aria-label="Gedi field investigation">
      <Canvas
        shadows={{ type: THREE.PCFShadowMap }}
        dpr={[1, 1.5]}
        camera={{ position: [285, 3, 70], fov: 55, near: 0.1, far: 18000 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 0.9;
        }}
      >
        <RenderingFrameworkBinding caseId="case-07" />
        <WorldAssetBinding worldId="case-07" createWorld={createGediWorld} />
        {streaming ? (
          <GediStreamedEnvironment world={streaming.runtime.world} />
        ) : (
          <GediEnvironment />
        )}
        <GediCamera
          blocked={!ready || !!panel}
          onTarget={setTarget}
          onInteract={interact}
          diagnosticRef={walker}
        />
        <FlashlightRig
          {...DEFAULT_FLASHLIGHT_CONFIG}
          gripOffset={[.19,-.165,-.46]}
          waterInteraction={false}
          obstacleRootName="gedi-static-structures"
        />
        <InvestigatorSurfaceAudio scene="gedi" volume={0.65} />
        <ScenePrecompileWarmup
          environmentKey="case-07"
          freezeStaticMatrices={false}
          disposeOnUnmount={true}
          onWarmupComplete={() => setCompiled(true)}
        />
        {streaming && (
          <WorldStreamingDriver
            world={streaming.runtime.world}
            traversal={getTraversalManager()}
            onSnapshot={streamingDiagnosticsEnabled() ? streaming.setSnapshot : undefined}
          />
        )}
        {compiled && <FirstRenderedFrame onReady={finish} />}
        <Diagnostics walker={walker} />
        <FieldResourceLifecycle />
        <SharedPostProcessing preset="gedi" enabled={true} />
      </Canvas>
      <header className={styles.header}>
        <small>CASE 07 · GEDI · COASTAL FOREST SURVEY</small>
        <h1>Gedi</h1>
        <span>ARABUKO-SOKOKE · CORAL-RAG WALLS · UNEXCAVATED</span>
      </header>
      <aside className={styles.notice}>
        Gedi Ruins
        <br />
        Terrain + wall circuits blockout
        <br />
        Forest approach — keep to the lanes
      </aside>
      <div className={styles.crosshair} />
      {(active || activeEvidence || target === "gedi-well-shaft-climb") && ready && !panel && (
        <button
          className={styles.prompt}
          onClick={() => {
            if (target === "gedi-well-shaft-climb") return;
            interact((active ?? activeEvidence)!.id);
          }}
        >
          {target === "gedi-well-shaft-climb"
            ? "E · Well shaft footholds (W/S climb)"
            : `E · ${active ? active.name : `${activeEvidence!.code} · ${activeEvidence!.title}`}`}
        </button>
      )}
      <nav className={styles.controls} aria-label="Field controls">
        <button onClick={openTablet}>
          M · Field tablet
        </button>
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
      {panel && (
        <div className={styles.panelBackdrop}>
          <div
            ref={dialog}
            className={styles.panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby="gedi-panel-title"
          >
            {evidencePanel ? (
              <>
                <small>
                  {evidencePanel.code} · {evidencePanel.locationName} · CONFIDENCE:{" "}
                  {evidencePanel.confidence}
                </small>
                <h2 id="gedi-panel-title">{evidencePanel.title}</h2>
                <p>
                  <strong>Observation:</strong> {evidencePanel.observation}
                </p>
                <p>
                  <strong>Interpretation:</strong> {evidencePanel.interpretation}
                </p>
                <p>
                  <strong>Water-system links:</strong>{" "}
                  {evidencePanel.waterSystemLinks.join(" · ")}
                </p>
                <p>
                  <strong>Source:</strong> {evidencePanel.source}
                </p>
              </>
            ) : (
              <>
                <small>{landmark?.classification}</small>
                <h2 id="gedi-panel-title">{landmark?.name}</h2>
                <p>{landmark?.description}</p>
              </>
            )}
            <button onClick={() => setPanel(null)}>Close · Escape</button>
          </div>
        </div>
      )}
      {streaming && streamingDiagnosticsEnabled() && (
        <StreamingDiagnostics snapshot={streaming.snapshot} />
      )}
      {!ready && <GediLoadingOverlay />}
    </main>
  );
}
