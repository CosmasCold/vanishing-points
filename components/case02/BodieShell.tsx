"use client";

import ErrorBoundary from "@/components/shell/ErrorBoundary";
import FlashlightRig, { DEFAULT_FLASHLIGHT_CONFIG } from "@/components/shared/FlashlightRig";
import React, { useState, useCallback, useRef, useEffect, Suspense } from "react";
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useGameStore } from "@/stores/gameStore";
import { recordPhysicalInteraction } from "@/lib/investigation/physicalInteraction";
import { deepDisposeScene } from "@/lib/sceneDisposer";
import { getSharedInteractionManager } from "@/lib/framework/InteractionManager";
import { applyShadowOptimization } from "@/hooks/useShadowOptimization";
import ScenePrecompileWarmup from "@/components/shared/ScenePrecompileWarmup";
import BodieNightPostFX from "./BodieNightPostFX";
import { inputManager } from "@/lib/input/InputManager";
import SharedPostProcessing from "@/components/shared/SharedPostProcessing";
import BodieCamera from "./BodieCamera";
import BodiePerfOverlay from "./BodiePerfOverlay";
import { BodiePerfCollector } from "./BodiePerfCollector";
import BodieInspectionModal from "./BodieInspectionModal";
import BodieLoadingOverlay from "./BodieLoadingOverlay";
import {
  useBodieMaterials,
  BodieTerrain,
  BodieTownFabric,
  BodieSchoolhouse,
  BodieResidence,
  BodieMainStreetBuildings,
  BodieMiningSilhouette,
  BodieSagebrushScatter,
  BodieReturnVehicle,
  BODIE_RESIDENCE_POSITION,
  BODIE_SCHOOLHOUSE_POSITION,
} from "./BodieEnvironment";
import { InvestigatorSurfaceAudio } from "@/components/shared/InvestigatorSurfaceAudio";
import FlashlightTyndallMotes from "@/components/shared/FlashlightTyndallMotes";

const BODIE_GLB_PATHS = [
  "/objects/case02/vegetation/realistics_grass_06.glb",
  "/objects/case02/vegetation/realistic_hd_rosemary_willow_1499.glb",
  "/objects/case02/vegetation/dry_realistic_grass_lods_1.glb",
];

// Tiny R3F component that detects the first rendered frame and calls a callback.
// This is the authoritative readiness signal for the loading overlay: the render
// loop is live, the scene graph is mounted, and the player can interact.
function BodieReadinessRelay({
  onFirstFrame,
}: {
  onFirstFrame?: React.RefObject<(() => void) | undefined>;
}) {
  const firstFrameRef = useRef(true);

  useFrame(() => {
    if (firstFrameRef.current && onFirstFrame?.current) {
      firstFrameRef.current = false;
      onFirstFrame.current();
    }
  });

  return null;
}

interface BodieShellProps {
  onReady?: () => void;
}

const BODIE_FLASHLIGHT_CONFIG = DEFAULT_FLASHLIGHT_CONFIG;

function BodieStarSky() {
  const texture = useLoader(
    HDRLoader,
    "/hdri/sunflowers_puresky_2k.hdr"
  );

  const { camera } = useThree();
  const skyRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.MeshBasicMaterial>(null);

  useEffect(() => {
    texture.mapping = THREE.UVMapping;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.needsUpdate = true;
  }, [texture]);

  useEffect(() => {
    const material = materialRef.current;
    if (!material) return;

    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
         vec3 bodieHdr = max(diffuseColor.rgb, vec3(0.0));
         // Compress highlights further and heavily reduce the tint to drastically darken the sky
         bodieHdr = bodieHdr / (vec3(1.0) + bodieHdr * 28.0);
         diffuseColor.rgb = bodieHdr * vec3(0.015, 0.025, 0.06);`
      );
    };

    material.customProgramCacheKey = () =>
      "bodie-sunflowers-hdr-night-grade-v3";

    material.needsUpdate = true;
  }, [texture]);

  useFrame(() => {
    if (skyRef.current) {
      skyRef.current.position.copy(camera.position);
    }
  });

  return (
    <mesh
      ref={skyRef}
      renderOrder={-1000}
      frustumCulled={false}
    >
      <sphereGeometry args={[390, 60, 40]} />
      <meshBasicMaterial
        ref={materialRef}
        map={texture}
        side={THREE.BackSide}
        depthWrite={false}
        depthTest
        toneMapped={false}
        fog={false}
      />
    </mesh>
  );
}

function BodieScene({
  onInteractableChange,
  onInteract,
  inputBlocked,
  onZoneChange,
  onReturnToArchive,
}: {
  onInteractableChange: (id: string | null) => void;
  onInteract: (id: string) => void;
  inputBlocked: boolean;
  onZoneChange: (zone: string) => void;
  onReturnToArchive: () => void;
}) {
  const materials = useBodieMaterials();

  return (
    <>
      <BodieStarSky />

      <fog attach="fog" args={["#050914", 58, 235]} />

      <directionalLight
        position={[-35, 65, 30]}
        intensity={0.30}
        color="#b7c6d6"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={180}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
        shadow-bias={-0.0003}
      />

      <hemisphereLight
        color="#455b83"
        groundColor="#08090e"
        intensity={0.24}
      />

      <ambientLight color="#0b0f19" intensity={0.12} />

      <BodieTerrain materials={materials} />
      <BodieTownFabric materials={materials} />
      <BodieSchoolhouse materials={materials} />
      <BodieResidence materials={materials} />
      <BodieMainStreetBuildings materials={materials} />
      <BodieMiningSilhouette materials={materials} />
      <BodieSagebrushScatter materials={materials} />

      <BodieReturnVehicle
        materials={materials}
        onReturn={onReturnToArchive}
      />


      <BodieCamera
        onInteractableChange={onInteractableChange}
        onInteract={onInteract}
        inputBlocked={inputBlocked}
        onZoneChange={onZoneChange}
      />

      <FlashlightRig {...BODIE_FLASHLIGHT_CONFIG} waterInteraction={false} />

      {/* Stage 6: dry alkali grit on the road, hollow timber on raised planks. */}
      <InvestigatorSurfaceAudio
        scene="bodie"
        plankZones={[
          {
            x: BODIE_RESIDENCE_POSITION.x,
            z: BODIE_RESIDENCE_POSITION.z,
            halfX: 4.45,
            halfZ: 3.85,
          },
          {
            x: BODIE_RESIDENCE_POSITION.x + 5.49,
            z: BODIE_RESIDENCE_POSITION.z,
            halfX: 1.26,
            halfZ: 3.85,
          },
          {
            x: BODIE_SCHOOLHOUSE_POSITION.x,
            z: BODIE_SCHOOLHOUSE_POSITION.z,
            halfX: 4.3,
            halfZ: 6.1,
          },
        ]}
      />
      <FlashlightTyndallMotes preset="bodie" />
    </>
  );
}

function BodieSceneDisposer() {
  const { scene, gl } = useThree();
  useEffect(() => {
    return () => {
      try {
        deepDisposeScene(scene, gl);
      } catch (err) {
        console.warn("[Bodie Disposal] Error during scene cleanup:", err);
      }
    };
  }, [scene, gl]);
  return null;
}

export default function BodieShell({ onReady }: BodieShellProps) {
  const [interactableId, setInteractableId] =
    useState<string | null>(null);

  const [activeModalTarget, setActiveModalTarget] =
    useState<string | null>(null);

  const [activeZone, setActiveZone] = useState(
    "Arrival Trail / South Road"
  );

  // Loading lifecycle state (for loading overlay)
  const [lifecycleStage, setLifecycleStage] = useState<"loading" | "ready" | "error">("loading");
  const [lifecycleProgress, setLifecycleProgress] = useState(0);
  const [lifecycleMessage, setLifecycleMessage] = useState<string>("Preparing Bodie Ghost Town");
  const [lifecycleErrorDetail, setLifecycleErrorDetail] = useState<string | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [overlayOpacity, setOverlayOpacity] = useState(1);

  // Dismiss the loading overlay once the Bodie scene is genuinely ready.
  // The authoritative signal is the first R3F frame rendering inside the Canvas.
  const overlayDismissRef = useRef<() => void | undefined>(undefined);
  useEffect(() => {
    overlayDismissRef.current = () => {
      setLifecycleStage("ready");
      setOverlayOpacity(0);
    };
    return () => {
      overlayDismissRef.current = undefined;
    };
  }, []);

  const setPhase = useGameStore((s) => s.setPhase);

  useEffect(() => {
    onReady?.();

    (window as unknown as { __bodieReady: boolean }).__bodieReady =
      true;
  }, [onReady]);

  useEffect(() => {
    return () => {
      window.setTimeout(() => {
        const session = useGameStore.getState().session;
        if (session.phase === "case" && session.currentCaseId === "case-02-bodie") {
          return;
        }
        BODIE_GLB_PATHS.forEach((path) => {
          try {
            useGLTF.clear(path);
          } catch {}
        });
      }, 0);
    };
  }, []);

  const handleInteract = useCallback(
    (id: string) => {
      // Phase 6: a physical interaction is recorded when the object is
      // physically used, before its examination interface opens. Evidence
      // discovery stays in the modal's examination action.
      recordPhysicalInteraction(id, "case-02");
      if (id === "bodie-return-vehicle") {
        setPhase("archive");
      } else {
        setActiveModalTarget(id);
      }
    },
    [setPhase]
  );

  const handleInteractableChange = useCallback((id: string | null) => {
    getSharedInteractionManager().setFocusedTarget(id);
    setInteractableId(id);
  }, []);

  useEffect(() => {
    // Phase 6: register this world's examination targets on the shared
    // manager (BodieShell is currently unrouted; Falkenruh is the live
    // case-02 shell). Dispatch/cleanup follow the St Elmo pattern.
    const interactions = getSharedInteractionManager();
    interactions.setActiveWorld("case-02");
    const unregisters: Array<() => void> = [];
    const registerTarget = (id: string, evidenceId: string | null) => {
      unregisters.push(interactions.register({
        id,
        worldId: "case-02",
        label: id,
        examination: evidenceId
          ? { kind: "examine", evidenceId, caseId: "case-02" }
          : { kind: "exit", caseId: "case-02" },
        onInteract: () => handleInteract(id),
      }));
    };
    registerTarget("bodie-surveyor-recording", "E-202");
    registerTarget("bodie-schoolhouse-slate", "E-204");
    registerTarget("bodie-closure-survey-1943", "E-201");
    registerTarget("bodie-internal-weathering-sample", "E-203");
    registerTarget("bodie-return-vehicle", null);
    return () => {
      for (const unregister of unregisters) unregister();
      interactions.setActiveWorld(null);
    };
  }, [handleInteract]);

  const handleReturnToArchive = useCallback(() => {
    setActiveModalTarget(null);
    setPhase("archive");
  }, [setPhase]);

  const getPromptText = () => {
    if (!interactableId) return null;

    switch (interactableId) {
      case "bodie-surveyor-recording":
        return "[E] EXAMINE SURVEYOR RECORDING";
      case "bodie-schoolhouse-slate":
        return "[E] INSPECT LESSON SLATE";
      case "bodie-closure-survey-1943":
        return "[E] EXAMINE UNSERVED DOMESTIC SETTING";
      case "bodie-internal-weathering-sample":
        return "[E] EXAMINE INTERNAL WEATHERING SAMPLE";
      case "bodie-return-vehicle":
        return "[E] RETURN TO GREATER ARCHIVE";
      default:
        return "[E] INTERACT";
    }
  };

  const promptText = getPromptText();

  return (
    <ErrorBoundary fallbackTitle="Case 02 · Bodie Ghost Town">
      <div
        style={{
          position: "relative",
          width: "100vw",
          height: "100vh",
          background: "#0c0a08",
          overflow: "hidden",
        }}
        onClick={(e) => {
          if (!activeModalTarget) {
            const canvas = e.currentTarget.querySelector("canvas");
            if (canvas) inputManager.requestGameplayPointerLock(canvas);
          }
        }}
      >
        <BodiePerfOverlay />

        <Canvas
          shadows={{ enabled: true, type: THREE.PCFSoftShadowMap }}
          dpr={[1, 1.5]}
          gl={{
            antialias: true,
            powerPreference: "high-performance",
            alpha: false,
            toneMapping: THREE.NoToneMapping,
          }}
          onCreated={({ gl }) => {
            gl.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
            gl.toneMapping = THREE.NoToneMapping;
            gl.toneMappingExposure = 1.0;
            applyShadowOptimization(gl);
          }}
          camera={{ fov: 58, near: 0.1, far: 400 }}
        >
          {/* First-frame readiness relay: dismisses the loading overlay once the
              WebGL render loop is actually running, which is the authoritative
              signal that the scene is live and the player can interact. */}
          <BodieReadinessRelay onFirstFrame={overlayDismissRef} />
          <BodieSceneDisposer />
          <ScenePrecompileWarmup freezeStaticMatrices={true} />

          <Suspense fallback={null}>
            <BodiePerfCollector activeZone={activeZone} />

            <BodieScene
              onInteractableChange={handleInteractableChange}
              onInteract={handleInteract}
              inputBlocked={!!activeModalTarget}
              onZoneChange={setActiveZone}
              onReturnToArchive={handleReturnToArchive}
            />

            <BodieNightPostFX />
          </Suspense>
        </Canvas>

        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            width: 4,
            height: 4,
            borderRadius: "50%",
            background: promptText
              ? "#e4c278"
              : "rgba(255, 255, 255, 0.45)",
            boxShadow: promptText ? "0 0 6px #e4c278" : "none",
            pointerEvents: "none",
            zIndex: 9998,
          }}
        />

        {promptText && (
          <div
            style={{
              position: "absolute",
              top: "calc(50% + 22px)",
              left: "50%",
              transform: "translateX(-50%)",
              padding: "6px 12px",
              background: "rgba(18, 14, 10, 0.85)",
              border: "1px solid rgba(212, 185, 140, 0.35)",
              borderRadius: 3,
              color: "#f5ece0",
              fontFamily: "Arial, sans-serif",
              fontSize: "11px",
              fontWeight: 700,
              letterSpacing: "0.12em",
              pointerEvents: "none",
              zIndex: 9998,
              boxShadow: "0 4px 12px rgba(0,0,0,0.6)",
            }}
          >
            {promptText}
          </div>
        )}

        <BodieInspectionModal
          targetId={activeModalTarget}
          onClose={() => setActiveModalTarget(null)}
          onReturnToArchive={handleReturnToArchive}
        />

        {/* Bodie Loading Overlay */}
        <BodieLoadingOverlay
          lifecycleStage={lifecycleStage}
          lifecycleProgress={lifecycleProgress}
          lifecycleMessage={lifecycleMessage}
          lifecycleErrorDetail={lifecycleErrorDetail}
          reduceMotion={reduceMotion}
          overlayOpacity={overlayOpacity}
        />
      </div>
    </ErrorBoundary>
  );
}
