"use client";
import { withdrawExpedition } from "@/lib/expedition/manager";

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
import WittenoomCamera from "./WittenoomCamera";
import WittenoomLoadingOverlay from "./WittenoomLoadingOverlay";
import { LANDMARKS, ROADS, STRUCTURES, groundHeight } from "./wittenoomLayout";
import SharedPostProcessing from "../shared/SharedPostProcessing";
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
      viewBox="-280 -300 570 820"
      role="img"
      aria-label="Wittenoom field route in metres; street grid rotated 22 degrees from east"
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
      <path d="M 225,-220 L 190,-210 L 0,-220 L 0,0 L 42,-16 L 0,0 L -47,19 L -42,20 L 0,160 L 65,280 L 92,455" />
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
export default function WittenoomShell({ onReady }: { onReady?: () => void }) {
  const [compiled, setCompiled] = useState(false),
    [ready, setReady] = useState(false),
    [target, setTarget] = useState<string | null>(null),
    [panel, setPanel] = useState<string | null>(null);
  const walker = useRef<TerrainWalkerHandle | null>(null);
  const dialog = useRef<HTMLDivElement>(null),
    previousFocus = useRef<HTMLElement | null>(null);
  const returnToArchive = withdrawExpedition;
  const finish = useCallback(() => {
    setReady(true);
    onReady?.();
  }, [onReady]);
  const interact = useCallback(
    (id: string) => {
      if (id === "wit-return") {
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
      if (!e.repeat && inputManager.settings.bindings.survey.includes(e.code)) {
        const ctx = inputManager.getContext();
        const allowed = panel
          ? ctx === "SURVEY"
          : ctx === "EXPLORATION" || ctx === "AWAITING_POINTER_LOCK" || ctx === "LOADING";
        if (allowed) {
          e.preventDefault();
          setPanel((p) => (p ? null : "map"));
        }
      }
      if (e.code === "Escape") setPanel(null);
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
    <main className={styles.shell} aria-label="Wittenoom field investigation">
      <Canvas
        shadows={{ type: THREE.PCFShadowMap }}
        dpr={[1, 1.5]}
        camera={{ position: [225, 2, -220], fov: 55, near: 0.1, far: 18000 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 0.9;
        }}
      >
        <WittenoomEnvironment />
        <WittenoomCamera
          blocked={!ready || !!panel}
          onTarget={setTarget}
          onInteract={interact}
          diagnosticRef={walker}
        />
        <FlashlightRig
          {...DEFAULT_FLASHLIGHT_CONFIG}
          gripOffset={[.14,-.105,-.16]}
          waterInteraction={false}
          obstacleRootName="wittenoom-static-structures"
        />
        <InvestigatorSurfaceAudio scene="wittenoom" volume={0.65} />
        <ScenePrecompileWarmup
          environmentKey="case-04"
          freezeStaticMatrices={false}
          disposeOnUnmount={true}
          onWarmupComplete={() => setCompiled(true)}
        />
        {compiled && <FirstRenderedFrame onReady={finish} />}
        <Diagnostics walker={walker} />
        <FieldResourceLifecycle />
        <SharedPostProcessing preset="wittenoom" enabled={true} />
      </Canvas>
      <header className={styles.header}>
        <small>CASE 04 · WIT-001 · MUNICIPAL ERASURE DOSSIER</small>
        <h1>Wittenoom</h1>
        <span>PILBARA, WESTERN AUSTRALIA · REMOVED</span>
      </header>
      <aside className={styles.notice}>
        Banjima Country
        <br />
        Historical reconstruction · circa 2010
        <br />
        Real closure: asbestos contamination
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
            setPanel("map");
          }}
        >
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
            <small>
              {panel === "map"
                ? "FIELD ROUTE · EXAMINE → RECOVER → RECONSTRUCT → INTERPRET"
                : landmark?.classification}
            </small>
            <h2 id="wit-panel-title">
              {panel === "map" ? "Townsite field sheet" : landmark?.name}
            </h2>
            {panel === "map" ? (
              <WittenoomRouteMap />
            ) : (
              <p>{landmark?.description}</p>
            )}
            <button onClick={() => setPanel(null)}>Close · Escape</button>
          </div>
        </div>
      )}
      {!ready && <WittenoomLoadingOverlay />}
    </main>
  );
}
