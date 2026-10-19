"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  EffectComposer,
  Bloom,
  ToneMapping,
  Vignette,
  SMAA,
  ChromaticAberration,
  DepthOfField,
  Noise,
} from "@react-three/postprocessing";
import { N8AO } from "@react-three/postprocessing";
import { ToneMappingMode, SMAAPreset } from "postprocessing";
import { ArchivalCinematicEffect } from "./shaders/ArchivalCinematicPass";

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
  activeZone = "repository",
}: ArchivePostProcessingProps) {
  const { gl } = useThree();
  const [contextHealthy, setContextHealthy] = useState(true);
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const canvas = gl.domElement;

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      setContextHealthy(false);
    };

    const handleContextRestored = () => {
      setContextHealthy(true);
    };

    canvas.addEventListener("webglcontextlost", handleContextLost, false);
    canvas.addEventListener("webglcontextrestored", handleContextRestored, false);

    // Warm-up delay to ensure scene geometry and shadow maps are bound and GL context is ready
    let timer: number;
    const checkAndArm = () => {
      if (cancelled) return;
      try {
        const ctx = gl.getContext();
        if (ctx && !ctx.isContextLost() && ctx.getContextAttributes() !== null) {
          setArmed(true);
          return;
        }
      } catch {
        // Retry on next frame if context was temporarily busy
      }
      timer = window.setTimeout(checkAndArm, 50);
    };
    timer = window.setTimeout(checkAndArm, 80);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      canvas.removeEventListener("webglcontextlost", handleContextLost, false);
      canvas.removeEventListener("webglcontextrestored", handleContextRestored, false);
    };
  }, [gl]);

  const [active, setActive] = useState(true);
  const [msaa, setMsaa] = useState(0); // Consolidated: multisampling=0 saves VRAM bandwidth; SMAA provides primary high-fidelity edge smoothing
  const [ao, setAo] = useState(enableAO);
  const [bloom, setBloom] = useState(enableBloom);
  const [smaa, setSmaa] = useState(true);

  // Dynamic interaction-driven Depth of Field state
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

    window.addEventListener("archive:inspection-start" as any, handleInspectionStart);
    window.addEventListener("archive:inspection-end" as any, handleInspectionEnd);
    return () => {
      window.removeEventListener("archive:inspection-start" as any, handleInspectionStart);
      window.removeEventListener("archive:inspection-end" as any, handleInspectionEnd);
    };
  }, []);

  const chromaticOffsetNormal = useMemo(() => new THREE.Vector2(0.0008, 0.0008), []);
  const chromaticOffsetInspecting = useMemo(() => new THREE.Vector2(0.0016, 0.0016), []);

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

  const isContextReady = useMemo(() => {
    if (!armed || !contextHealthy || !active) return false;
    try {
      const ctx = gl.getContext();
      if (!ctx || ctx.isContextLost() || ctx.getContextAttributes() === null) return false;
      return true;
    } catch {
      return false;
    }
  }, [armed, contextHealthy, active, gl]);

  if (!isContextReady) return null;

  return (
    <EffectComposer multisampling={msaa}>
      {/* 1. Ground-Truth Ambient Occlusion (N8AO) - dynamically tightens during close desk prop inspection */}
      {ao && (
        <N8AO
          halfRes={true}
          screenSpaceRadius={false}
          quality="medium"
          aoRadius={inspecting ? 0.28 : 0.76}
          distanceFalloff={inspecting ? 1.4 : 2.1}
          intensity={inspecting ? 3.2 : 2.85}
          aoSamples={16}
          denoiseSamples={6}
          denoiseRadius={12}
          color="#0e0b08"
        />
      )}

      {/* 2. Black Pro-Mist Optical Diffusion (Repurposed Bloom) */}
      {bloom && (
        <Bloom
          luminanceThreshold={0.32}
          luminanceSmoothing={0.40}
          intensity={0.14}
          radius={0.85}
          mipmapBlur={true}
        />
      )}

      {/* 3. Subtle Peripheral Chromatic Aberration (Tied to inspecting DoF, keeping center sharp) */}
      <ChromaticAberration
        offset={inspecting ? chromaticOffsetInspecting : chromaticOffsetNormal}
        radialModulation={true}
        modulationOffset={inspecting ? 0.38 : 0.52}
      />

      {/* 4. Film Grain Micro-Dither (Eliminates 8-bit banding across fog without visible noise) */}
      <ArchivalCinematicEffect
        grainIntensity={0.018}
        shadowTint="#0e0b08"
        highlightTint="#fff0d4"
      />

      {/* 5. Interaction-Driven Depth of Field */}
      <DepthOfField
        focusDistance={inspectDistance}
        focalLength={0.052}
        bokehScale={inspecting ? 2.6 : 0.0}
      />

      {/* 6. Archival Tone Mapping */}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />

      {/* 7. Peripheral Vignette (Balanced with CSS radial vignette to avoid double-dark clipping) */}
      {enableVignette && (
        <Vignette
          eskil={false}
          offset={0.42}
          darkness={0.34}
        />
      )}

      {/* 8. Subpixel Morphological Antialiasing */}
      {smaa && <SMAA preset={SMAAPreset.ULTRA} />}
    </EffectComposer>
  );
}
