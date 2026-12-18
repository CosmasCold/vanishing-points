"use client";
import { markInvestigationComplete, withdrawExpedition } from "@/lib/expedition/manager";
import { recordEvidenceDiscovery } from "@/lib/investigation/physicalInteraction";

import ControlHints from "@/components/shared/ControlHints";
import { inputManager } from "@/lib/input/InputManager";
import { useCallback, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useGameStore } from "@/stores/gameStore";
import { ScenePrecompileWarmup } from "../shared/ScenePrecompileWarmup";
import { InvestigatorSurfaceAudio } from "../shared/InvestigatorSurfaceAudio";
import FlashlightRig, { DEFAULT_FLASHLIGHT_CONFIG } from "../shared/FlashlightRig";
import type { TerrainWalkerHandle } from "../shared/TerrainLocomotion";
import WittenoomEnvironment from "./WittenoomEnvironment";
import WittenoomRiver from "./WittenoomRiver";
import WittenoomStreamedEnvironment from "./WittenoomStreamedEnvironment";
import WorldStreamingDriver from "../shared/WorldStreamingDriver";
import { getTraversalManager } from "@/lib/framework/TraversalManager";
import StreamingDiagnostics, {
  streamingDiagnosticsEnabled,
} from "../shared/StreamingDiagnostics";
import { useWittenoomStreaming } from "./WittenoomStreamingRuntime";
import WittenoomCamera from "./WittenoomCamera";
import { AniLaserPrism3D, AniLaserPrismHUD } from "./AniLaserPrism";
import { UvLampModel } from "@/components/shared/equipment/UvLampModel";
import { FieldEquipment3D } from "@/components/shared/equipment/HydrophoneKitModel";
import { TimingCalibratorModel } from "@/components/shared/equipment/TimingCalibratorModel";
import WittenoomLoadingOverlay from "./WittenoomLoadingOverlay";
import { LANDMARKS, ROADS, STRUCTURES, groundHeight } from "./wittenoomLayout";
import {
  OPEN_TABLET_EVENT,
  registerTabletDataProvider,
} from "../shared/survey/tablet/tabletData";
import { buildWittenoomTabletData } from "./wittenoomTabletData";
import SharedPostProcessing from "../shared/SharedPostProcessing";
import RenderingFrameworkBinding from "../shared/RenderingFrameworkBinding";
import WorldAssetBinding from "../shared/WorldAssetBinding";
import { createWittenoomWorld } from "./wittenoomWorld";
import styles from "./WittenoomShell.module.css";

function FieldResourceLifecycle() {
  const { scene, gl } = useThree();
  useEffect(() => {
    const geometry = new Set<THREE.BufferGeometry>(),
      materials = new Set<THREE.Material>(),
      textures = new Set<THREE.Texture>();
    // One inventory after mount, never a per-frame traversal. External geometry
    // props and shared instance geometry also receive explicit disposal.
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
          window as unknown as { __witLastDisposal: unknown }
        ).__witLastDisposal = {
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
    const w = window as unknown as { __wittenoom?: unknown };
    w.__wittenoom = {
      pose: (x: number, z: number, yaw: number, pitch = 0, elevation = 0) =>
        walker.current?.setPose(x, z, yaw, pitch, elevation),
      ground: groundHeight,
      landmarks: LANDMARKS,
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
      delete w.__wittenoom;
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
export function WittenoomRouteMap() {
  return (
    <svg
      className={styles.map}
      viewBox="-480 -260 960 860"
      role="img"
      aria-label="Ani field route in metres; Lion Gate at origin, north up"
    >
      <text x={-265} y={-275}>
        N ↖ · 100 m ━━━━━
      </text>
      {ROADS.map((r) => (
        <polyline
          key={r.name}
          points={r.points.map((p) => p.join(",")).join(" ")}
        />
      ))}
      {STRUCTURES.map((s) => (
        <rect
          key={s.id}
          x={s.x - s.width / 2}
          y={s.z - s.depth / 2}
          width={s.width}
          height={s.depth}
        />
      ))}
      <path d="M -180,-420 L -180,-70 L -180,0 L -150,80 L -60,180 L 10,270 L 40,300 L 36,318 L 12,346 L -16,374 L -25,394 L -27,408 L -23,426 L -19,442 L -17,446" />
      {LANDMARKS.map((l) => (
        <g key={l.id}>
          <circle cx={l.position[0]} cy={l.position[1]} r={10} />
          <text x={l.position[0] - 4} y={l.position[1] + 4}>
            {l.letter}
          </text>
          <text
            className={styles.routeLabel}
            x={l.position[0] + 15}
            y={l.position[1] + 4}
          >
            {l.name}
          </text>
        </g>
      ))}
    </svg>
  );
}
// Landmark id → canonical AN evidence + gate flags (data/case04Evidence.ts).
// AN-04 additionally requires the laser prism (the Case 04 reward tool),
// so it can only be recorded on a return visit — matching its compound
// unlockCondition. A landmark may carry several packet items; the panel
// records the first unobserved entry and cycles on repeat opens.
const ANI_EVIDENCE_BY_LANDMARK: Record<
  string,
  Array<{ evidenceId: string; flag: string }>
> = {
  "ani-lion-gate": [{ evidenceId: "AN-01", flag: "case04.north-wall-traverse-complete" }],
  "ani-west-rim": [{ evidenceId: "AN-02", flag: "case04.gorge-chamber-survey-complete" }],
  "ani-wall-frontage": [{ evidenceId: "AN-03", flag: "case04.unexcavated-quarter-logged" }],
  "ani-citadel": [{ evidenceId: "AN-04", flag: "case04.citadel-sightline-shot" }],
};

export default function WittenoomShell({ onReady }: { onReady?: () => void }) {
  const [compiled, setCompiled] = useState(false),
    [ready, setReady] = useState(false),
    [target, setTarget] = useState<string | null>(null),
    [panel, setPanel] = useState<string | null>(null);
  const panelRef = useRef<string | null>(null);
  panelRef.current = panel;
  // The shared tablet is owned by TabletOverlayHost (GameShell); this
  // shell only supplies Ani's data provider (registered below).
  const openTablet = useCallback(() => {
    window.dispatchEvent(new CustomEvent(OPEN_TABLET_EVENT));
  }, []);
  const streaming = useWittenoomStreaming();
  const walker = useRef<TerrainWalkerHandle | null>(null);
  useEffect(
    () =>
      registerTabletDataProvider("case-04", () => {
        const p = walker.current?.getPose();
        return buildWittenoomTabletData(p ? { x: p.x, z: p.z, yaw: p.yaw } : null);
      }),
    [],
  );
  const dialog = useRef<HTMLDivElement>(null),
    previousFocus = useRef<HTMLElement | null>(null);
  const evidence = useGameStore((state) => state.evidence);
  const narrativeTools = useGameStore((state) => state.narrativeTools);
  const returnToArchive = useCallback(() => {
    markInvestigationComplete("case-04");
    withdrawExpedition();
  }, []);

  const recordLandmarkEvidence = useCallback((landmarkId: string) => {
    const mapped = ANI_EVIDENCE_BY_LANDMARK[landmarkId];
    if (!mapped) return;
    const state = useGameStore.getState();
    const next = mapped.find(
      (m) =>
        state.evidence[m.evidenceId]?.epistemicState !== "OBSERVED" &&
        (m.evidenceId !== "AN-04" || state.narrativeTools.includes("laser-prism")),
    );
    if (!next) return;
    useGameStore.getState().unlockNarrativeFlag(next.flag);
    recordEvidenceDiscovery(next.evidenceId, {
      caseId: "case-04",
      targetId: landmarkId,
    });
  }, []);
  const finish = useCallback(() => {
    setReady(true);
    onReady?.();
  }, [onReady]);
  const interact = useCallback(
    (id: string) => {
      if (id === "ani-return") {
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
    active = LANDMARKS.find((l) => l.id === target);
  return (
    <main className={styles.shell} aria-label="Ani field investigation">
      <Canvas
        shadows={{ type: THREE.PCFShadowMap }}
        dpr={[1, 1.5]}
        camera={{ position: [-180, 2, -70], fov: 58, near: 0.1, far: 18000 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 0.9;
        }}
      >
        <RenderingFrameworkBinding caseId="case-04" />
        <WorldAssetBinding worldId="case-04" createWorld={createWittenoomWorld} />
        {streaming ? (
          <WittenoomStreamedEnvironment world={streaming.runtime.world} />
        ) : (
          <WittenoomEnvironment />
        )}
        <WittenoomRiver />
        <WittenoomCamera
          blocked={!ready || !!panel}
          onTarget={setTarget}
          onInteract={interact}
          diagnosticRef={walker}
        />
        {/* Phase 10.6: waterInteraction stays false by design. It gates
            consumption of the shared playerWaterState immersion singleton,
            which only BorovskoCamera publishes; TerrainLocomotion tracks
            Akhuryan swimming internally and publishes PlayerSimulation
            frames instead. Enabling it here would import another case's
            immersion state without representing this river. */}
        <FlashlightRig
          {...DEFAULT_FLASHLIGHT_CONFIG}
          gripOffset={[.19,-.165,-.46]}
          waterInteraction={false}
          obstacleRootName="wittenoom-static-structures"
        />
        <AniLaserPrism3D />
        <UvLampModel />
        <FieldEquipment3D />
        <TimingCalibratorModel />
        <InvestigatorSurfaceAudio scene="wittenoom" volume={0.65} />
        <ScenePrecompileWarmup
          environmentKey="case-04"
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
        <SharedPostProcessing preset="wittenoom" enabled={true} />
      </Canvas>
      <header className={styles.header}>
        <small>CASE 04 · ANI · BORDER PLATEAU SURVEY</small>
        <h1>Ani</h1>
        <span>AKHURYAN FRONTIER · MEDIEVAL CAPITAL · UNEXCAVATED</span>
      </header>
      <aside className={styles.notice}>
        Ani Archaeological Site
        <br />
        Macro-terrain blockout · walls phase
        <br />
        Border gorge — keep to the rim lanes
      </aside>
      <div className={styles.crosshair} />
      {active && ready && !panel && (
        <button className={styles.prompt} onClick={() => interact(active.id)}>
          E · {active.name}
        </button>
      )}
      <nav className={styles.controls} aria-label="Field controls">
        <button onClick={openTablet}>
          M · Field route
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
            aria-labelledby="wit-panel-title"
          >
            <small>{landmark?.classification}</small>
            <h2 id="wit-panel-title">{landmark?.name}</h2>
            <p>{landmark?.description}</p>
            {landmark && ANI_EVIDENCE_BY_LANDMARK[landmark.id] && (
              <button
                disabled={ANI_EVIDENCE_BY_LANDMARK[landmark.id].every(
                  (m) =>
                    evidence[m.evidenceId]?.epistemicState === "OBSERVED" ||
                    (m.evidenceId === "AN-04" &&
                      !narrativeTools.includes("laser-prism")),
                )}
                onClick={() => recordLandmarkEvidence(landmark.id)}
              >
                {ANI_EVIDENCE_BY_LANDMARK[landmark.id].every(
                  (m) => evidence[m.evidenceId]?.epistemicState === "OBSERVED",
                )
                  ? "✓ Recorded"
                  : landmark.id === "ani-citadel" &&
                      !narrativeTools.includes("laser-prism")
                    ? "Requires laser prism (Case 04 reward)"
                    : "Record Evidence"}
              </button>
            )}
            <button onClick={() => setPanel(null)}>Close · Escape</button>
          </div>
        </div>
      )}
      <AniLaserPrismHUD />
      {streaming && streamingDiagnosticsEnabled() && (
        <StreamingDiagnostics snapshot={streaming.snapshot} />
      )}
      {!ready && <WittenoomLoadingOverlay />}
    </main>
  );
}
