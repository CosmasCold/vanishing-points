"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import React, { Suspense, useEffect, useRef } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useGameStore } from "@/stores/gameStore";import { SMAA } from "@react-three/postprocessing";
import { SMAAPreset, EdgeDetectionMode } from "postprocessing";
import ErrorBoundary from "@/components/shell/ErrorBoundary";
import SharedPostProcessing from "@/components/shared/SharedPostProcessing";
import RenderingFrameworkBinding from "@/components/shared/RenderingFrameworkBinding";
import WorldAssetBinding from "@/components/shared/WorldAssetBinding";
import { createBorovskoWorld } from "./borovskoWorld";
import { deepDisposeScene } from "@/lib/sceneDisposer";
import { pruneEnvironmentAssets, retainEnvironmentAsset } from "@/lib/engine/engineLifecycle";
import { applyShadowOptimization } from "@/hooks/useShadowOptimization";
import BorovskoInitialRenderGate from "./lifecycle/BorovskoInitialRenderGate";
import BorovskoPrecompileWarmup from "./lifecycle/BorovskoPrecompileWarmup";
import { borovskoLifecycle } from "./lifecycle/BorovskoLifecycleStore";

import BorovskoEnvironment from "./BorovskoEnvironment";
import BorovskoStreamedTerrainVegetation from "./BorovskoStreamedTerrainVegetation";
import { useBorovskoStreaming } from "./BorovskoStreamingRuntime";
import WorldStreamingDriver from "@/components/shared/WorldStreamingDriver";
import { getTraversalManager } from "@/lib/framework/TraversalManager";
import StreamingDiagnostics, {
  streamingDiagnosticsEnabled,
} from "@/components/shared/StreamingDiagnostics";
import BorovskoCamera from "./BorovskoCamera";
import BorovskoPerfOverlay from "./BorovskoPerfOverlay";
import { BorovskoPerfCollector } from "./BorovskoPerfCollector";
import { playerWaterState } from "@/components/shared/PlayerWaterState";
import BorovskoDrowning from "./BorovskoDrowning";
import BorovskoDrowningBubbles from "./BorovskoDrowningBubbles";
import { drowningPresentation } from "./BorovskoDrowningState";
import { getExpeditionSettings } from "@/lib/expedition/settings";
import { inputManager } from "@/lib/input/InputManager";
import BorovskoLoadingOverlay from "./BorovskoLoadingOverlay";
import { InvestigatorSurfaceAudio } from "@/components/shared/InvestigatorSurfaceAudio";

export const BOROVSKO_GLTF_PATHS = [
  "/objects/case03/realistic_hd_norway_spruce_343.glb",
  "/objects/case03/lod/spruce_norway_medium.glb",
  "/objects/case03/lod/spruce_norway_far.glb",
  "/objects/case03/realistic_hd_black_spruce_238.glb",
  "/objects/case03/lod/spruce_black_medium.glb",
  "/objects/case03/lod/spruce_black_far.glb",
  "/objects/case03/bush-01.glb",
  "/objects/case03/lod/bush_medium.glb",
  "/objects/case03/lod/bush_far.glb",
  "/objects/case03/fur_grass.glb",
  "/objects/case03/lod/fur_grass_medium.glb",
  "/objects/case03/lod/fur_grass_far.glb",
  "/objects/case03/lod/tree_elm_clean.glb",
  "/objects/case03/lod/tree_elm_medium.glb",
  "/objects/case03/lod/tree_elm_far.glb",
  "/objects/case03/tree_elm.glb",
  "/objects/case03/lod/tree_small_02_clean.glb",
  "/objects/case03/lod/tree_small_02_medium.glb",
  "/objects/case03/lod/tree_small_02_far.glb",
];

function BorovskoUnderwaterAudio() {
  const nodes = useRef<{
    context: AudioContext;
    gain: GainNode;
    filter: BiquadFilterNode;
    gurgle: GainNode;
  } | null>(null);

  useEffect(() => {
    const AudioContextConstructor =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextConstructor) return;

    const context = new AudioContextConstructor();
    const oscillator = context.createOscillator();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 68;
    filter.type = "lowpass";
    filter.frequency.value = 180;
    filter.Q.value = 0.45;
    gain.gain.value = 0;
    oscillator.connect(filter).connect(gain).connect(context.destination);
    oscillator.start();
    const noiseBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    let pressure = 0;
    for (let i=0;i<samples.length;i++) {
      pressure = pressure * 0.94 + (Math.random()*2-1)*0.06;
      samples[i] = pressure * 3;
    }
    const bubbles = context.createBufferSource(); bubbles.buffer = noiseBuffer; bubbles.loop = true;
    const bubbleFilter = context.createBiquadFilter(); bubbleFilter.type = "bandpass";
    bubbleFilter.frequency.value = 320; bubbleFilter.Q.value = 0.8;
    const gurgle = context.createGain(); gurgle.gain.value = 0;
    bubbles.connect(bubbleFilter).connect(gurgle).connect(context.destination); bubbles.start();
    nodes.current = { context, gain, filter, gurgle };

    const resume = () => {
      if (context.state === "suspended") void context.resume();
    };
    window.addEventListener("pointerdown", resume, { passive: true });
    window.addEventListener("keydown", resume);
    return () => {
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
      oscillator.stop();
      bubbles.stop(); bubbles.disconnect(); bubbleFilter.disconnect(); gurgle.disconnect();
      oscillator.disconnect();
      filter.disconnect();
      gain.disconnect();
      void context.close();
      nodes.current = null;
    };
  }, []);

  useFrame(() => {
    const current = nodes.current;
    if (!current) return;
    const presentation = drowningPresentation(playerWaterState.oxygen, playerWaterState.underwater, playerWaterState.drowningElapsed);
    const target = playerWaterState.underwaterBlend * 0.045 * (1 - presentation.blackout);
    const active = inputManager.getContext() === "EXPLORATION" && !document.hidden && document.hasFocus();
    const distressVolume = active ? getExpeditionSettings().distressAudioIntensity : 0;
    current.gurgle.gain.setTargetAtTime(presentation.airRelease * 0.13 * distressVolume, current.context.currentTime, 0.025);
    current.gain.gain.setTargetAtTime(active ? target : 0, current.context.currentTime, 0.18);
    current.filter.frequency.setTargetAtTime(
      180 - playerWaterState.underwaterBlend * 45,
      current.context.currentTime,
      0.22,
    );
  });

  return null;
}

function BorovskoOxygenHud() {
  const [oxygen, setOxygen] = React.useState(playerWaterState.oxygen);
  const [visible, setVisible] = React.useState(false);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setOxygen(playerWaterState.oxygen);
      setVisible(playerWaterState.underwater && !playerWaterState.drowning);
    }, 120);
    return () => window.clearInterval(timer);
  }, []);
  if (!visible) return null;
  const critical = oxygen <= 10;
  const warning = oxygen <= 20;
  return (
    <div
      style={{
        position: "fixed",
        left: "50%",
        bottom: "8%",
        transform: "translateX(-50%)",
        width: 150,
        color: critical ? "#c97868" : warning ? "#b9a477" : "#b7d1c5",
        fontFamily: "monospace",
        fontSize: 11,
        letterSpacing: "0.12em",
        opacity: 0.78,
        pointerEvents: "none",
        textAlign: "center",
      }}
    >
      <div style={{ marginBottom: 5 }}>BREATH {Math.ceil(oxygen)}s</div>
      <div style={{ height: 2, background: "rgba(160,190,180,.2)" }}>
        <div
          style={{
            height: "100%",
            width: `${Math.max(0, (oxygen / playerWaterState.oxygenDuration) * 100)}%`,
            background: critical ? "#b35f54" : warning ? "#aa9567" : "#8eaea1",
            transition: "width .15s linear",
          }}
        />
      </div>
    </div>
  );
}

// Tiny R3F component that detects the first rendered frame and calls a callback.
// This is the authoritative readiness signal for the loading overlay: the render
// loop is live, the scene graph is mounted, and the player can interact.
function BorovskoReadinessRelay({
  onFirstFrame,
}: {
  onFirstFrame?: React.RefObject<(() => void) | undefined>;
}) {
  const firstFrameRef = React.useRef(true);

  useFrame(() => {
    if (firstFrameRef.current && onFirstFrame?.current) {
      firstFrameRef.current = false;
      onFirstFrame.current();
    }
  });

  return null;
}

interface BorovskoShellProps {
  onReady?: () => void;
}

function BorovskoSceneDisposer() {
  const { scene, gl } = useThree();
  useEffect(() => {
    for (const path of BOROVSKO_GLTF_PATHS) retainEnvironmentAsset("case-03", path);
    return () => {
      try {
        pruneEnvironmentAssets("case-03");
        deepDisposeScene(scene, gl, BOROVSKO_GLTF_PATHS, "case-03");
      } catch (err) {
        console.warn("[Borovsko Disposal] Error during scene cleanup:", err);
      }
    };
  }, [scene, gl]);
  return null;
}

export default function BorovskoShell({ onReady }: BorovskoShellProps) {
  const streaming = useBorovskoStreaming();
  // Loading lifecycle state (for loading overlay)
  const [lifecycleStage, setLifecycleStage] = React.useState<"loading" | "ready" | "error">("loading");
  const [lifecycleProgress, setLifecycleProgress] = React.useState(0);
  const [lifecycleMessage, setLifecycleMessage] = React.useState<string>("Preparing the Borovsko Reservoir");
  const [lifecycleErrorDetail, setLifecycleErrorDetail] = React.useState<string | null>(null);
  const [reduceMotion, setReduceMotion] = React.useState(false);
  const [overlayOpacity, setOverlayOpacity] = React.useState(1);

  // Detect reduced-motion preference
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(mediaQuery.matches);
    const handler = (e: MediaQueryListEvent) => setReduceMotion(e.matches);
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handler);
      return () => mediaQuery.removeEventListener("change", handler);
    } else if (typeof mediaQuery.addListener === "function") {
      mediaQuery.addListener(handler);
      return () => mediaQuery.removeListener(handler);
    }
  }, []);

  const reportedReadyRef = React.useRef(false);

  // Reset before the child preparation effect runs. The store is module-level,
  // so without this an immediate repeat visit would inherit the previous
  // visit's readiness and release the overlay onto an unprepared scene.
  React.useLayoutEffect(() => {
    borovskoLifecycle.reset();
    reportedReadyRef.current = false;
  }, []);

  // Dismiss the loading overlay once Borovsko shader warmup, texture pre-upload,
  // and render target preparation are complete and the first playable frame is ready.
  React.useEffect(() => {
    const applySnapshot = () => {
      const snap = borovskoLifecycle.getSnapshot();
      setLifecycleProgress(snap.progress);
      setLifecycleMessage(snap.message);
      if (snap.isPlayableReady) {
        setLifecycleStage("ready");
        setOverlayOpacity(0);
        if (!reportedReadyRef.current) {
          reportedReadyRef.current = true;
          onReady?.();
        }
      } else if (snap.stage === "error") {
        setLifecycleStage("error");
        setLifecycleErrorDetail(
          snap.errorDetail ?? snap.message ?? "Borovsko preparation failed",
        );
      }
    };
    const unsub = borovskoLifecycle.subscribe(applySnapshot);
    // The store is module-level and may already be ready if this shell mounted
    // during the transition fade; a subscription alone would never be notified.
    applySnapshot();

    // No timer fallback: readiness is only published once Borovsko's shared
    // warmup has actually completed. A timeout must never drop the overlay
    // onto an unprepared scene.
    return () => {
      unsub();
    };
  }, [onReady]);

  React.useEffect(() => {
    return () => {
      window.setTimeout(() => {
        const session = useGameStore.getState().session;
        if (
          session.phase === "case" &&
          (session.currentCaseId === "case-03" || session.currentCaseId === "case-03-borovsko")
        ) {
          return;
        }
        BOROVSKO_GLTF_PATHS.forEach((path) => {
          try {
            useGLTF.clear(path);
          } catch {}
        });
      }, 0);
    };
  }, []);

  return (
    <ErrorBoundary fallbackTitle="Borovsko Bridge">
      <main
        style={{
          width: "100vw",
          height: "100vh",
          backgroundColor: "#081314",
          overflow: "hidden",
          position: "relative",
        }}
      >
        <BorovskoPerfOverlay />
        {streaming && streamingDiagnosticsEnabled() && (
          <StreamingDiagnostics snapshot={streaming.snapshot} />
        )}
        
        <Canvas
          camera={{ fov: 55, near: 0.1, far: 500 }}
          shadows={{ enabled: true, type: THREE.PCFSoftShadowMap }}
          gl={{
            antialias: true,
            powerPreference: "high-performance",
            toneMapping: THREE.NoToneMapping,
            toneMappingExposure: 1.0,
          }}
          dpr={[1, 1.5]}
          onCreated={({ gl }) => {
            gl.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
            gl.toneMapping = THREE.NoToneMapping;
            gl.toneMappingExposure = 1.0;
            applyShadowOptimization(gl);
          }}
        >
          <RenderingFrameworkBinding caseId="case-03" />
          <WorldAssetBinding worldId="case-03" createWorld={createBorovskoWorld} />
          <BorovskoInitialRenderGate />
          <BorovskoSceneDisposer />
          <Suspense fallback={null}>
            <BorovskoPrecompileWarmup />
            <BorovskoPerfCollector />
            <BorovskoCamera />
            {streaming ? (
              <>
                <WorldStreamingDriver
                  world={streaming.runtime.world}
                  traversal={getTraversalManager()}
                  onSnapshot={
                    streamingDiagnosticsEnabled() ? streaming.setSnapshot : undefined
                  }
                />
                <BorovskoEnvironment
                  terrain={<BorovskoStreamedTerrainVegetation streaming={streaming} />}
                />
              </>
            ) : (
              <BorovskoEnvironment />
            )}
            <InvestigatorSurfaceAudio scene="borovsko" />
            <BorovskoUnderwaterAudio />
            <BorovskoDrowningBubbles />
            <SharedPostProcessing preset="borovsko" />
          </Suspense>
        </Canvas>
        <BorovskoOxygenHud />
        <BorovskoDrowning />

        {/* Borovsko Loading Overlay */}
        <BorovskoLoadingOverlay
          lifecycleStage={lifecycleStage}
          lifecycleProgress={lifecycleProgress}
          lifecycleMessage={lifecycleMessage}
          lifecycleErrorDetail={lifecycleErrorDetail}
          reduceMotion={reduceMotion}
          overlayOpacity={overlayOpacity}
        />
      </main>
    </ErrorBoundary>
  );
}
