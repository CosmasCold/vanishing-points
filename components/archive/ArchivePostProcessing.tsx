"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { EffectComposerContext } from "@react-three/postprocessing";
import type { EffectComposer } from "postprocessing";
import SharedPostProcessing, { MSAA_SAMPLES, ScenePostProfile } from "@/components/shared/SharedPostProcessing";
import { triggerShadowUpdate } from "@/hooks/useShadowOptimization";
import { archiveLifecycle } from "./room/ArchiveLifecycleStore";

function EffectComposerReadinessProbe() {
  const renderedRef = useRef(false);
  const frameCountRef = useRef(0);
  const composerContext = React.useContext(EffectComposerContext);
  
  // Pure initial ref value; populated cleanly inside useEffect
  const probeStartRef = useRef(0);

  useEffect(() => {
    if (typeof performance !== "undefined" && probeStartRef.current === 0) {
      probeStartRef.current = performance.now();
    }

    archiveLifecycle.setStage(
      "initializing-postprocessing",
      "Post-processing pipeline mounted...",
      0.65,
    );
    if (composerContext?.composer) {
      (window as unknown as { __archiveEffectComposer?: unknown }).__archiveEffectComposer =
        composerContext.composer;
      archiveLifecycle.reportComponentReady("post-processing");
      const win = window as unknown as Record<string, unknown>;
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      if (!win.__archivePostProcessingInstrumentation) {
        win.__archivePostProcessingInstrumentation = {
          effectComposerMountedAt: now,
          probeStartedAt: probeStartRef.current,
        };
      } else {
        (win.__archivePostProcessingInstrumentation as Record<string, unknown>).effectComposerMountedAt = now;
      }
    }
    return () => {
      delete (window as unknown as { __archiveEffectComposer?: unknown })
        .__archiveEffectComposer;
    };
  }, [composerContext]);

  useFrame(() => {
    if (renderedRef.current) return;
    if (!archiveLifecycle.isWarmupComplete()) return;
    if (!archiveLifecycle.getSnapshot().readyComponents["environment-probe"]) return;

    frameCountRef.current++;
    if (frameCountRef.current >= 2) {
      renderedRef.current = true;
      const win = window as unknown as Record<string, unknown>;
      const instr = win.__archivePostProcessingInstrumentation as Record<string, unknown> | undefined;
      if (instr && typeof performance !== "undefined") {
        instr.firstPostProcessedFrameAt = performance.now();
        instr.framesToReady = frameCountRef.current;
        instr.readyDurationMs = +(
          performance.now() -
          Number(instr.effectComposerMountedAt || instr.probeStartedAt || performance.now())
        ).toFixed(1);
        instr.note = "JS/API timing - GPU completion not measured";
      }
      archiveLifecycle.setPostProcessingReady();
      archiveLifecycle.setReady();
      triggerShadowUpdate();

      if (win) {
        const warmupInstr = win.__archiveWarmupInstrumentation as { criticalDurationMs?: number; criticalPrograms?: number; criticalTextures?: number } | undefined;
        win.__archiveInitializationMetrics = {
          timeToFirstPlayableFrameMs: +(
            performance.now() - (probeStartRef.current || performance.now())
          ).toFixed(2),
          criticalWarmupDurationMs: warmupInstr?.criticalDurationMs ?? 0,
          criticalPrograms: warmupInstr?.criticalPrograms ?? 0,
          criticalTextures: warmupInstr?.criticalTextures ?? 0,
          readyTimestamp: performance.now(),
        };
      }

      console.log(
        "[ArchivePostProcessing] Unified post-processing pipeline validated. Final processed frame ready.",
      );
    }
  });

  return null;
}

export interface ArchivePostProcessingProps {
  enableAO?: boolean;
  enableBloom?: boolean;
  enableVignette?: boolean;
  focusActive?: boolean;
  focusDistance?: number;
  activeZone?: "repository" | "corridor";
}

export default function ArchivePostProcessing({
  enableAO = true,
  enableBloom = true,
  enableVignette = true,
  focusActive: propFocusActive = false,
  focusDistance: propFocusDistance = 0.72,
}: ArchivePostProcessingProps) {
  const [active, setActive] = useState(true);
  const [pauseDuringBoot, setPauseDuringBoot] = useState(
    () =>
      !(
        archiveLifecycle.isWarmupComplete() &&
        archiveLifecycle.getSnapshot().readyComponents["environment-probe"] === true
      ),
  );
  const [msaa, setMsaa] = useState(() => Math.min(MSAA_SAMPLES, 2));
  const [ao, setAo] = useState(enableAO);
  const [bloom, setBloom] = useState(enableBloom);
  const [smaa, setSmaa] = useState(true);

  const [inspecting, setInspecting] = useState(propFocusActive);
  const [inspectDistance, setInspectDistance] = useState(propFocusDistance);

  useEffect(() => {
    setInspecting(propFocusActive);
    setInspectDistance(propFocusDistance);
  }, [propFocusActive, propFocusDistance]);

  useEffect(() => {
    const handleInspectionStart = (e: CustomEvent<{ distance?: number }>) => {
      setInspecting(true);
      if (e.detail?.distance) setInspectDistance(e.detail.distance);
    };
    const handleInspectionEnd = () => {
      setInspecting(false);
    };

    window.addEventListener("archive:inspection-start", handleInspectionStart as EventListener);
    window.addEventListener("archive:inspection-end", handleInspectionEnd as EventListener);
    return () => {
      window.removeEventListener("archive:inspection-start", handleInspectionStart as EventListener);
      window.removeEventListener("archive:inspection-end", handleInspectionEnd as EventListener);
    };
  }, []);

  useEffect(() => {
    const syncBootPause = () => {
      const readyToCompose =
        archiveLifecycle.isWarmupComplete() &&
        archiveLifecycle.getSnapshot().readyComponents["environment-probe"] === true;
      setPauseDuringBoot((prev) => (prev === !readyToCompose ? prev : !readyToCompose));
    };
    syncBootPause();
    return archiveLifecycle.subscribe(syncBootPause);
  }, []);

  useEffect(() => {
    const win = window as unknown as { __archiveComposerActive?: boolean };
    win.__archiveComposerActive = !pauseDuringBoot;
    if (!pauseDuringBoot) {
      window.dispatchEvent(new Event("archive:composer-active"));
    }
    return () => {
      win.__archiveComposerActive = false;
    };
  }, [pauseDuringBoot]);

  useEffect(() => {
    (window as unknown as { __archivePostProcessing?: unknown }).__archivePostProcessing = {
      setActive,
      setMsaa,
      setAo,
      setBloom,
      setSmaa,
      setInspecting,
      setInspectDistance,
    };
    return () => {
      delete (window as unknown as { __archivePostProcessing?: unknown }).__archivePostProcessing;
    };
  }, []);

  const composerRef = useRef<EffectComposer | null>(null);

  useFrame(() => {
    if (composerRef.current && !(window as unknown as { __archiveEffectComposer?: unknown }).__archiveEffectComposer) {
      (window as unknown as { __archiveEffectComposer?: unknown }).__archiveEffectComposer = composerRef.current;
    }
  });

  const archiveOverrides = useMemo<Partial<ScenePostProfile>>(
    () => ({
      ao: {
        enabled: ao,
        halfRes: true,
        aoRadius: inspecting ? 0.28 : 0.85,
        distanceFalloff: inspecting ? 1.4 : 1.4,
        intensity: inspecting ? 2.2 : 1.65,
        color: "#120e0a",
      },
      chromaticAberration: {
        enabled: true,
        offset: inspecting ? [0.0012, 0.0012] : [0.00050, 0.00050],
        modulationOffset: inspecting ? 0.38 : 0.48,
      },
    }),
    [ao, inspecting],
  );

  return (
    <SharedPostProcessing
      preset="archive"
      enabled={active}
      pauseRendering={pauseDuringBoot}
      enableAO={ao}
      enableBloom={bloom}
      enableVignette={enableVignette}
      enableSMAA={smaa}
      multisampling={msaa}
      overrides={archiveOverrides}
      composerRef={composerRef}
      depthOfField={{
        // Interaction zoom (sitting, CRT terminals, dossiers, surveys) used to
        // enable a 2.6 bokeh pass on inspection-start. The room stays as sharp
        // while reading as it is while walking, so no depth of field is driven
        // by interaction state; the archive profile's own exploration lens is
        // unchanged.
        enabled: false,
        focusDistance: inspectDistance,
        focalLength: 0.052,
        bokehScale: 0,
      }}
      postPasses={<EffectComposerReadinessProbe />}
    />
  );
}
