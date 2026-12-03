"use client";
import { withdrawExpedition } from "@/lib/expedition/manager";

import ControlHints from "@/components/shared/ControlHints";
import { inputManager } from "@/lib/input/InputManager";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useGameStore } from "@/stores/gameStore";
import { deepDisposeScene } from "@/lib/sceneDisposer";
import {
  TerrainLocomotion,
  type TerrainWalkerHandle,
} from "../shared/TerrainLocomotion";
import { ScenePrecompileWarmup } from "../shared/ScenePrecompileWarmup";
import SharedPostProcessing from "../shared/SharedPostProcessing";
import { InvestigatorSurfaceAudio } from "../shared/InvestigatorSurfaceAudio";
import FlashlightRig, {
  DEFAULT_FLASHLIGHT_CONFIG,
} from "../shared/FlashlightRig";
import StElmoRecurringVictorianLamp from "../case01/StElmoRecurringVictorianLamp";
import ErrorBoundary from "../shell/ErrorBoundary";
import {
  BLOCKS,
  PERIMETER,
  LANDMARKS,
  LAMP_POSITION,
  WALKER_CONFIG,
  queryTightSpace,
} from "./hashimaLayout";
import HashimaEnvironment from "./HashimaEnvironment";
import HashimaAmbience from "./HashimaAmbience";
import HashimaIslandSheet from "./sheet/HashimaIslandSheet";
import styles from "./HashimaShell.module.css";

function HashimaSpatialCameraAdapter() {
  const { camera } = useThree();
  const smoothedNudge = useRef(0);
  const smoothedDuck = useRef(0);
  const smoothedRoll = useRef(0);
  const prevPos = useRef(new THREE.Vector3());

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    const persp = camera as THREE.PerspectiveCamera;
    if (!persp.isPerspectiveCamera) return;

    if (persp.fov !== 55) {
      persp.fov = 55;
      persp.updateProjectionMatrix();
    }

    const pos = camera.position;
    const speed =
      Math.hypot(pos.x - prevPos.current.x, pos.z - prevPos.current.z) /
      Math.max(0.001, d);
    prevPos.current.copy(pos);

    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const yaw = Math.atan2(-fwd.x, -fwd.z);

    const feetY =
      pos.y - (camera.userData.investigatorCrouched ? 1.05 : 1.62);
    const tight = queryTightSpace(pos.x, pos.z, feetY, yaw);

    // 1. Tighter near plane when squeezing past walls or rubble (0.08 -> 0.045)
    const targetNear = THREE.MathUtils.lerp(
      0.045,
      0.08,
      THREE.MathUtils.clamp((tight.minWallDist - 0.25) / 0.5, 0, 1),
    );
    if (Math.abs(persp.near - targetNear) > 0.002) {
      persp.near = THREE.MathUtils.damp(persp.near, targetNear, 14, d);
      persp.updateProjectionMatrix();
    }

    // 2. Subtle wall-centering clearance micro-nudge (max 0.065m) in narrow passages (< 1.35m)
    let targetNudge = 0;
    if (tight.passageWidth < 1.35 && tight.minWallDist < 0.55) {
      targetNudge = THREE.MathUtils.clamp(
        (tight.rightDist - tight.leftDist) * 0.12,
        -0.065,
        0.065,
      );
    }
    smoothedNudge.current = THREE.MathUtils.damp(
      smoothedNudge.current,
      targetNudge,
      12,
      d,
    );
    if (Math.abs(smoothedNudge.current) > 0.001) {
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(
        camera.quaternion,
      );
      right.y = 0;
      right.normalize();
      camera.position.addScaledVector(right, smoothedNudge.current);
    }

    // 3. Gentle moving-only shoulder-slip roll (<= 0.022 rad / 1.25°), damped to 0 when stationary
    let targetRoll = 0;
    if (speed > 0.35 && tight.minWallDist < 0.55) {
      const wallSide = tight.rightDist < tight.leftDist ? -1 : 1;
      const intensity = THREE.MathUtils.clamp(
        (0.55 - tight.minWallDist) / 0.35,
        0,
        1,
      );
      targetRoll = wallSide * intensity * 0.022 * Math.min(1.0, speed / 1.8);
    }
    smoothedRoll.current = THREE.MathUtils.damp(
      smoothedRoll.current,
      targetRoll,
      10,
      d,
    );
    if (Math.abs(smoothedRoll.current) > 0.0005) {
      camera.rotation.z += smoothedRoll.current;
    }

    // 4. Low-passage / doorway eye duck when passing through tight doorways or rubble scrambles
    let targetDuck = 0;
    if (tight.onRubble || (tight.passageWidth < 1.25 && tight.frontDist < 0.8)) {
      targetDuck = -0.06;
    }
    smoothedDuck.current = THREE.MathUtils.damp(
      smoothedDuck.current,
      targetDuck,
      10,
      d,
    );
    if (Math.abs(smoothedDuck.current) > 0.001) {
      camera.position.y += smoothedDuck.current;
    }
  }, 1);

  return null;
}

function SceneLifecycle({
  walker,
}: {
  walker: React.RefObject<TerrainWalkerHandle | null>;
}) {
  const { scene, gl, camera } = useThree();
  const frameStats = useRef({ calls: 0, triangles: 0 });
  useFrame(() => gl.info.reset(), -100);
  useFrame(() => {
    frameStats.current.calls = gl.info.render.calls;
    frameStats.current.triangles = gl.info.render.triangles;
  }, 2);
  useEffect(() => {
    const previousAutoReset = gl.info.autoReset;
    gl.info.autoReset = false;
    const diagnostics = new URLSearchParams(location.search).has(
      "fieldDiagnostics",
    );
    const w = window as unknown as {
      __hashima?: unknown;
      __hashimaDisposal?: unknown;
    };
    if (diagnostics)
      w.__hashima = {
        scene,
        pose: (
          x: number,
          z: number,
          yaw: number,
          pitch = 0,
          elevation = 0,
          floor?: number,
        ) => walker.current?.setPose(x, z, yaw, pitch, elevation, floor),
        floor: WALKER_CONFIG.height,
        landmarks: LANDMARKS,
        visibility: (name: string, visible: boolean) => {
          const object = scene.getObjectByName(name);
          if (object) object.visible = visible;
          return Boolean(object);
        },
        stats: () => ({
          structuralRoots: scene.getObjectsByProperty(
            "name",
            "hashima-static-structures",
          ).length,
          sourceFootprints: BLOCKS.length,
          calls: frameStats.current.calls,
          triangles: frameStats.current.triangles,
          geometries: gl.info.memory.geometries,
          textures: gl.info.memory.textures,
          programs: gl.info.programs?.length,
          position: camera.position.toArray(),
          fov: (camera as THREE.PerspectiveCamera).fov,
        }),
        camera,
        gl,
        capture: () => {
          gl.render(scene, camera);
          return gl.domElement.toDataURL("image/png");
        },
        photo: (
          position: [number, number, number],
          target: [number, number, number],
          fov = 50,
        ) => {
          const inspection = new THREE.PerspectiveCamera(
            fov,
            gl.domElement.width / gl.domElement.height,
            0.1,
            16000,
          );
          inspection.position.fromArray(position);
          inspection.lookAt(...target);
          inspection.updateMatrixWorld();
          gl.render(scene, inspection);
          return gl.domElement.toDataURL("image/png");
        },
        orthographic: (
          position: [number, number, number],
          target: [number, number, number],
          width = 230,
        ) => {
          const aspect = gl.domElement.width / gl.domElement.height;
          const inspection = new THREE.OrthographicCamera(
            -width / 2,
            width / 2,
            width / aspect / 2,
            -width / aspect / 2,
            0.1,
            16000,
          );
          inspection.position.fromArray(position);
          if (
            Math.abs(position[0] - target[0]) +
              Math.abs(position[2] - target[2]) <
            0.01
          )
            inspection.up.set(0, 0, -1);
          inspection.lookAt(...target);
          inspection.updateMatrixWorld();
          gl.render(scene, inspection);
          return gl.domElement.toDataURL("image/png");
        },
      };
    return () => {
      gl.info.autoReset = previousAutoReset;
      if (diagnostics) delete w.__hashima;
      deepDisposeScene(scene, gl, undefined, "case-09");
      if (diagnostics)
        w.__hashimaDisposal = {
          remainingUploadedGeometry: gl.info.memory.geometries,
        };
    };
  }, [scene, gl, camera, walker]);
  return null;
}
function RenderedReadiness({ onReady }: { onReady: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    if (frames.current++ === 4) onReady();
  });
  return null;
}
function SettledWarmup({ onComplete }: { onComplete: () => void }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return mounted ? (
    <ScenePrecompileWarmup
      environmentKey="case-09"
      freezeStaticMatrices={false}
      onWarmupComplete={onComplete}
    />
  ) : null;
}
export default function HashimaShell({ onReady }: { onReady?: () => void }) {
  const [compiled, setCompiled] = useState(false),
    [ready, setReady] = useState(false),
    [map, setMap] = useState(false),
    [target, setTarget] = useState<string | null>(null);
  const walker = useRef<TerrainWalkerHandle | null>(null),
    targetRef = useRef<string | null>(null),
    previousFocus = useRef<HTMLElement | null>(null);
  const returnToArchive = withdrawExpedition;
  const finish = useCallback(() => {
    setReady(true);
    onReady?.();
  }, [onReady]);
  const onPose = useCallback((x: number, z: number, yaw: number) => {
    let nearest: string | null = null,
      range = 4;
    for (const l of LANDMARKS) {
      const dx = l.x - x,
        dz = l.z - z,
        d = Math.hypot(dx, dz);
      if (
        d < range &&
        (d < 1.5 || (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / d > 0.25)
      ) {
        nearest = l.id;
        range = d;
      }
    }
    if (nearest !== targetRef.current) {
      targetRef.current = nearest;
      setTarget(nearest);
    }
  }, []);
  const leave = useCallback(() => {
    document.exitPointerLock?.();
    returnToArchive();
  }, [returnToArchive]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!e.repeat && inputManager.settings.bindings.survey.includes(e.code)) {
        const ctx = inputManager.getContext();
        const allowed = map
          ? ctx === "SURVEY"
          : ctx === "EXPLORATION" || ctx === "AWAITING_POINTER_LOCK" || ctx === "LOADING";
        if (allowed) {
          e.preventDefault();
          setMap((v) => !v);
        }
      }
      if (e.code === "Escape") setMap(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [map]);
  useEffect(() => {
    if (map) {
      inputManager.setContext("SURVEY");
      previousFocus.current = document.activeElement as HTMLElement;
      return;
    }
    if (inputManager.getContext() === "SURVEY") {
      inputManager.setContext(
        document.pointerLockElement ? "EXPLORATION" : "AWAITING_POINTER_LOCK",
      );
    }
    previousFocus.current?.focus();
  }, [map]);
  const label = LANDMARKS.find((l) => l.id === target)?.name;
  return (
    <main className={styles.shell} aria-label="Hashima Island exploration">
      <ErrorBoundary fallbackTitle="Hashima field connection interrupted">
        <Canvas
          shadows={{ type: THREE.PCFShadowMap }}
          dpr={[1, 1.5]}
          camera={{
            position: [54, 5.95, 137],
            fov: 55,
            near: 0.08,
            far: 16000,
          }}
          gl={{ antialias: true, powerPreference: "high-performance" }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.NoToneMapping;
            gl.toneMappingExposure = 1;
          }}
        >
          <Suspense fallback={null}>
            <HashimaEnvironment />
            <TerrainLocomotion
              config={WALKER_CONFIG}
              blocked={!ready || map}
              diagnosticRef={walker}
              onPose={onPose}
              onUse={() => {
                if (targetRef.current === "hashima-lamp") leave();
              }}
            />
            <group
              position={LAMP_POSITION}
              onClick={(e) => {
                e.stopPropagation();
                if (ready && !map) leave();
              }}
              userData={{ interactable: "hashima-lamp" }}
            >
              <StElmoRecurringVictorianLamp />
            </group>
            <FlashlightRig
              {...DEFAULT_FLASHLIGHT_CONFIG}
              enabled={compiled}
              gripOffset={[0.14, -0.105, -0.16]}
              waterInteraction={false}
              obstacleRootName="hashima-gameplay-colliders"
            />
            <InvestigatorSurfaceAudio scene="hashima" volume={0.65} />
            <HashimaAmbience />
            <SharedPostProcessing preset="hashima" multisampling={2} />
            <SettledWarmup onComplete={() => setCompiled(true)} />
            {compiled && <RenderedReadiness onReady={finish} />}
            <SceneLifecycle walker={walker} />
            <HashimaSpatialCameraAdapter />
          </Suspense>
        </Canvas>
      </ErrorBoundary>
      <header className={styles.heading}>
        <small>FIELD CASE 09 · HASHIMA ISLAND</small>
        <h1>端島 · Gunkanjima</h1>
        <p>NAGASAKI PREFECTURE, JAPAN</p>
      </header>
      <span className={styles.status}>COASTAL SURVEY · CIRCA 2013</span>
      <div className={styles.reticle} />
      {ready && target && !map && (
        <div className={styles.prompt}>
          {target === "hashima-lamp" ? "E · " : ""}
          {label}
        </div>
      )}
      <nav className={styles.controls} aria-label="Field controls">
        <button
          onClick={() => {
            document.exitPointerLock?.();
            setMap(true);
          }}
        >
          M · Island sheet
        </button>
        <button onClick={leave}>Return to Archive</button>
        <ControlHints variant="lamp" />
      </nav>
      {map && <HashimaIslandSheet onClose={() => setMap(false)} playerPose={walker.current?.getPose()} />}
      {!ready && (
        <div className={styles.loading} role="status" aria-live="polite">
          <small>ARCHIVE FIELD CONNECTION · CASE 09</small>
          <h1>Hashima Island</h1>
          <p>Preparing the island, field equipment and coastal atmosphere</p>
        </div>
      )}
    </main>
  );
}
