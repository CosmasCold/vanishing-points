"use client";

import React, { Component, useMemo, useEffect, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Bloom,
  ChromaticAberration,
  DepthOfField,
  EffectComposer,
  N8AO,
  SMAA,
} from "@react-three/postprocessing";
import {
  EdgeDetectionMode,
  SMAAPreset,
  type BloomEffect,
  type SMAAEffect,
  type DepthOfFieldEffect,
  type EffectComposer as PostprocessingComposer,
} from "postprocessing";
import UnifiedSensorGradePass, {
  UnifiedSensorGradeEffect,
  UnifiedSensorGradeParams,
  ColorTintInput,
  resolveTintVector,
} from "./UnifiedSensorGradePass";
import { stepOpticalFocus } from "@/lib/cinematics/opticalFocus";
import CinematicDiagnostics from "./CinematicDiagnostics";
import { CINEMATIC_PROFILES, cinematicFeatureEnabled, cinematicValue, type CinematicSettings } from "@/lib/cinematics/cinematicSettings";
import { stepFocusBreathing } from "@/lib/cinematics/focusBreathing";
import ScenePhotographicFinish from "./ScenePhotographicFinish";
import { installPerceptualSmaa } from "./PerceptualSmaa";
import { installRobustBloom } from "./RobustBloom";
import ArchiveTemporalResolve from "./ArchiveTemporalResolve";
import { getRenderingFramework } from "@/lib/rendering/RenderingFramework";
import { useRenderingFrameworkPasses } from "./useRenderingFrameworkPasses";

function SanitizedBloom({
  bloomRef,
  intensity,
  luminanceThreshold,
  luminanceSmoothing,
  radius,
}: {
  bloomRef: React.RefObject<BloomEffect | null>;
  intensity: number;
  luminanceThreshold: number;
  luminanceSmoothing: number;
  radius: number;
}) {
  useLayoutEffect(() => {
    if (bloomRef.current) return installRobustBloom(bloomRef.current);
  }, [bloomRef]);

  return (
    <Bloom
      ref={bloomRef}
      mipmapBlur
      intensity={intensity}
      luminanceThreshold={luminanceThreshold}
      luminanceSmoothing={luminanceSmoothing}
      radius={radius}
    />
  );
}

function PerceptualAntialiasing() {
  const effect = useRef<SMAAEffect>(null);
  useLayoutEffect(() => {
    if (effect.current) return installPerceptualSmaa(effect.current.edgeDetectionMaterial);
  }, []);
  return <SMAA ref={effect} preset={SMAAPreset.ULTRA} edgeDetectionMode={EdgeDetectionMode.COLOR} />;
}

export { UnifiedSensorGradePass, UnifiedSensorGradeEffect, resolveTintVector };
export type { UnifiedSensorGradeParams, ColorTintInput };

export type ScenePostPreset = "archive" | "stElmo" | "keeper" | "bodie" | "falkenruh" | "borovsko" | "wittenoom" | "sedlec" | "canfranc" | "vallencourt" | "roccavela" | "hashima" | "kamen" | "nara-dreamland" | "veyrsk" | "voron" | "kalyra" | "gedi" | "goli-otok" | "villa-epecuen" | "st-kilda";

export interface ScenePostProfile {
  name?: ScenePostPreset;
  cinematic?: Partial<CinematicSettings>;
  exposure: number;
  contrast: number;
  saturation: number;
  shadowTint: [number, number, number] | string;
  midtoneTint: [number, number, number] | string;
  highlightTint: [number, number, number] | string;
  grainIntensity: number;
  ditherIntensity?: number;
  lensSmudgeIntensity: number;
  noirVignetteStrength?: number;
  ao: {
    enabled: boolean;
    aoRadius: number;
    intensity: number;
    distanceFalloff: number;
    halfRes: boolean;
    color?: string;
  };
  bloom: {
    enabled: boolean;
    intensity: number;
    luminanceThreshold: number;
    luminanceSmoothing: number;
    radius: number;
  };
  chromaticAberration: {
    enabled: boolean;
    offset: [number, number];
    modulationOffset?: number;
  };
  vignette: {
    enabled: boolean;
    offset: number;
    darkness: number;
  };
  optics?: {
    microGI?: number;
    anamorphicIntensity?: number;
    anamorphicThreshold?: number;
    aberrationStrength?: number;
    motionBlurStrength?: number;
  };
}

export const CANONICAL_CASE_OPTICS: Readonly<NonNullable<ScenePostProfile["optics"]>> = Object.freeze({
  microGI: 0.28,
  anamorphicIntensity: 0.06,
  anamorphicThreshold: 1.25,
  aberrationStrength: 0.12,
  motionBlurStrength: 0.22,
});

export const CANONICAL_CASE_POST_PROFILE: Readonly<ScenePostProfile> = Object.freeze<ScenePostProfile>({
  exposure: 1.04,
  contrast: 1.10,
  saturation: 0.95,
  shadowTint: [0.96, 0.99, 1.02],
  midtoneTint: [1.0, 1.0, 0.99],
  highlightTint: [1.01, 1.01, 1.0],
  grainIntensity: 0.014,
  ditherIntensity: 0.95,
  lensSmudgeIntensity: 0.014,
  noirVignetteStrength: 0.20,
  ao: { enabled: true, aoRadius: 1.15, intensity: 1.35, distanceFalloff: 1.25, halfRes: true, color: "#0a0b0b" },
  bloom: { enabled: true, intensity: 0.11, luminanceThreshold: 1.0, luminanceSmoothing: 0.34, radius: 0.54 },
  chromaticAberration: { enabled: false, offset: [0, 0] },
  vignette: { enabled: true, offset: 0.34, darkness: 0.26 },
});

/**
 * Per-scene optical tuning for the unified pass. All 15 campaign cases resolve
 * to CANONICAL_CASE_OPTICS; Archive retains its regression baseline.
 */
const SCENE_OPTICS: Record<ScenePostPreset, NonNullable<ScenePostProfile["optics"]>> = {
  hashima: {microGI:.24,anamorphicIntensity:.035,anamorphicThreshold:1.4,aberrationStrength:0,motionBlurStrength:.16},
  "goli-otok": {microGI:.24,anamorphicIntensity:.035,anamorphicThreshold:1.4,aberrationStrength:0,motionBlurStrength:.14},
  "st-kilda": {microGI:.24,anamorphicIntensity:.035,anamorphicThreshold:1.4,aberrationStrength:0,motionBlurStrength:.14},
  "villa-epecuen": {microGI:.26,anamorphicIntensity:.05,anamorphicThreshold:1.2,aberrationStrength:0,motionBlurStrength:.16},
  kamen: {microGI:.26,anamorphicIntensity:.06,anamorphicThreshold:1.25,aberrationStrength:0,motionBlurStrength:.22},
  archive: { microGI: 0.30, anamorphicIntensity: 0.12, anamorphicThreshold: 1.1, aberrationStrength: 0.25, motionBlurStrength: 0.25 },
  stElmo: { microGI: 0.30, anamorphicIntensity: 0.10, anamorphicThreshold: 1.1, aberrationStrength: 0.25, motionBlurStrength: 0.30 },
  keeper: { microGI: 0.36, anamorphicIntensity: 0.12, anamorphicThreshold: 1.1, aberrationStrength: 0.25, motionBlurStrength: 0.25 },
  bodie: { microGI: 0.24, anamorphicIntensity: 0.08, anamorphicThreshold: 1.2, aberrationStrength: 0.25, motionBlurStrength: 0.25 },
  borovsko: { microGI: 0.28, anamorphicIntensity: 0.10, anamorphicThreshold: 1.1, aberrationStrength: 0.25, motionBlurStrength: 0.30 },
  wittenoom: { microGI: 0.26, anamorphicIntensity: 0.10, anamorphicThreshold: 1.1, aberrationStrength: 0.25, motionBlurStrength: 0.25 },
  sedlec: { microGI: 0.28, anamorphicIntensity: 0.04, anamorphicThreshold: 1.3, aberrationStrength: 0, motionBlurStrength: 0.20 },
  canfranc: { microGI: 0.28, anamorphicIntensity: 0.10, anamorphicThreshold: 1.1, aberrationStrength: 0.25, motionBlurStrength: 0.25 },
  vallencourt: { microGI: 0.28, anamorphicIntensity: 0.08, anamorphicThreshold: 1.15, aberrationStrength: 0.18, motionBlurStrength: 0.20 },
  roccavela: { microGI: 0.30, anamorphicIntensity: 0.10, anamorphicThreshold: 1.1, aberrationStrength: 0.25, motionBlurStrength: 0.25 },
  "nara-dreamland": { microGI: 0.28, anamorphicIntensity: 0.06, anamorphicThreshold: 1.25, aberrationStrength: 0, motionBlurStrength: 0.20 },
  veyrsk: { microGI: 0.28, anamorphicIntensity: 0.08, anamorphicThreshold: 1.20, aberrationStrength: 0.20, motionBlurStrength: 0.22 },
  voron: { microGI: 0.30, anamorphicIntensity: 0.06, anamorphicThreshold: 1.25, aberrationStrength: 0.18, motionBlurStrength: 0.24 },
  kalyra: { microGI: 0.28, anamorphicIntensity: 0.07, anamorphicThreshold: 1.25, aberrationStrength: 0.16, motionBlurStrength: 0.20 },
  falkenruh: { microGI: 0.28, anamorphicIntensity: 0.06, anamorphicThreshold: 1.22, aberrationStrength: 0.18, motionBlurStrength: 0.22 },
  gedi: { microGI: 0.26, anamorphicIntensity: 0.10, anamorphicThreshold: 1.1, aberrationStrength: 0.22, motionBlurStrength: 0.24 },
};

/** Pulls the shared autofocus signal into the existing DoF effect. */
function CinematicLensDriver({ target, ao, aoIntensity, settings, autofocus, focusDistance, bokehScale }: {
  target: React.RefObject<DepthOfFieldEffect | null>;
  ao: React.RefObject<{ autoDetectTransparency?: boolean; configuration?: { transparencyAware?: boolean; intensity?: number } } | null>;
  settings: CinematicSettings;
  aoIntensity: number;
  autofocus: boolean; focusDistance: number; bokehScale: number;
}) {
  const breathing = useRef({ previousDistance: focusDistance, response: 0 });
  const camera = useThree(s => s.camera);
  useEffect(() => {
    camera.userData.cinematicSettings = settings;
    return () => { if (camera.userData.cinematicSettings === settings) delete camera.userData.cinematicSettings; };
  }, [camera, settings]);
  useFrame((_, delta) => {
    if (ao.current) {
      if (ao.current.autoDetectTransparency) {
        ao.current.autoDetectTransparency = false;
      }
      if (ao.current.configuration?.transparencyAware) {
        ao.current.configuration.transparencyAware = false;
      }
      const cornerDepth = cinematicFeatureEnabled("corners") ? cinematicValue(settings, "cornerDepth") : 0;
      const intensity = aoIntensity * (1 + cornerDepth);
      if (ao.current.configuration && ao.current.configuration.intensity !== intensity) {
        ao.current.configuration.intensity = intensity;
      }
    }
    const distance = autofocus ? stepOpticalFocus(delta) : focusDistance;
    const effect = target.current;
    if (!effect) return;
    if (typeof (effect as unknown as { focusDistance?: number }).focusDistance === "number") {
      (effect as unknown as { focusDistance: number }).focusDistance = distance;
    } else if ((effect as unknown as { cocMaterial?: { focusDistance?: number } }).cocMaterial) {
      (effect as unknown as { cocMaterial: { focusDistance: number } }).cocMaterial.focusDistance = distance;
    }
    const amount = cinematicFeatureEnabled("focusBreathing") ? cinematicValue(settings, "focusBreathing") : 0;
    effect.bokehScale = bokehScale * stepFocusBreathing(breathing.current, distance, delta, amount, cinematicValue(settings, "focusResponse"), distance < 1.2);
  });
  return null;
}

export const POST_PROFILES: Record<ScenePostPreset, ScenePostProfile> = {
  "villa-epecuen": {
    // Villa Epecuén (case-11): dusk over a salt lagoon. Low contrast, cool
    // grey shadows, pale salt midtones; no CA and restrained bloom so the
    // salt crust and shallow water stay the brightest surfaces.
    name: "villa-epecuen",
    exposure: 1.0,
    contrast: 1.07,
    saturation: 0.86,
    shadowTint: [0.94, 0.99, 1.04],
    midtoneTint: [1.02, 1.01, 0.97],
    highlightTint: [1.0, 1.0, 0.99],
    grainIntensity: 0.016,
    ditherIntensity: 0.95,
    lensSmudgeIntensity: 0.013,
    noirVignetteStrength: 0.20,
    ao: { enabled: true, aoRadius: 1.2, intensity: 1.35, distanceFalloff: 1.25, halfRes: true, color: "#0a0b0a" },
    bloom: { enabled: true, intensity: 0.10, luminanceThreshold: 1.0, luminanceSmoothing: 0.34, radius: 0.54 },
    chromaticAberration: { enabled: false, offset: [0, 0] },
    vignette: { enabled: true, offset: 0.34, darkness: 0.28 },
  },
  hashima: {
    name:"hashima",exposure:1.02,contrast:1.13,saturation:.90,
    shadowTint:[.97,.99,1.01],midtoneTint:[1.0,1.0,.995],highlightTint:[1.02,1.01,1.0],
    grainIntensity:.013,ditherIntensity:.95,lensSmudgeIntensity:.012,noirVignetteStrength:.20,
    ao:{enabled:true,aoRadius:1.15,intensity:1.35,distanceFalloff:1.25,halfRes:true,color:"#0a0b0b"},
    bloom:{enabled:true,intensity:.10,luminanceThreshold:1.0,luminanceSmoothing:.34,radius:.54},
    chromaticAberration:{enabled:false,offset:[0,0]},vignette:{enabled:true,offset:.34,darkness:.26},
  },
  "goli-otok": {
    // Goli Otok (case-10): Hashima family (concrete island at night) tuned
    // cooler and greyer for the overcast Adriatic dusk; no CA, restrained
    // bloom so the sea/flashlight glint stays the only hinge highlight.
    name:"goli-otok",exposure:1.0,contrast:1.11,saturation:.88,
    shadowTint:[.95,.99,1.03],midtoneTint:[1.01,1.005,.985],highlightTint:[1.01,1.01,1.01],
    grainIntensity:.014,ditherIntensity:.95,lensSmudgeIntensity:.012,noirVignetteStrength:.20,
    ao:{enabled:true,aoRadius:1.15,intensity:1.35,distanceFalloff:1.25,halfRes:true,color:"#0a0b0b"},
    bloom:{enabled:true,intensity:.10,luminanceThreshold:1.0,luminanceSmoothing:.34,radius:.54},
    chromaticAberration:{enabled:false,offset:[0,0]},vignette:{enabled:true,offset:.34,darkness:.26},
  },
  "st-kilda": {
    // St Kilda (case-15): exposed Atlantic twilight; same restrained
    // Hashima-family tuning pushed cooler/greyer for wet grassland and
    // Atlantic rock. No CA; restrained bloom for the flashlight glint.
    name:"st-kilda",exposure:1.0,contrast:1.11,saturation:.88,
    shadowTint:[.95,.99,1.03],midtoneTint:[1.01,1.005,.985],highlightTint:[1.01,1.01,1.01],
    grainIntensity:.014,ditherIntensity:.95,lensSmudgeIntensity:.012,noirVignetteStrength:.20,
    ao:{enabled:true,aoRadius:1.15,intensity:1.35,distanceFalloff:1.25,halfRes:true,color:"#0a0b0b"},
    bloom:{enabled:true,intensity:.10,luminanceThreshold:1.0,luminanceSmoothing:.34,radius:.54},
    chromaticAberration:{enabled:false,offset:[0,0]},vignette:{enabled:true,offset:.34,darkness:.26},
  },
  kamen: {
    name:"kamen",
    exposure:1.03,
    contrast:1.13,
    saturation:.93,
    shadowTint:[0.92,0.96,1.04],   // Cool Dinaric concrete / limestone shadow tone
    midtoneTint:[1.01,1.00,0.98],  // Weathered concrete, cold limestone, damp tunnel surfaces
    highlightTint:[1.07,1.03,0.94],// Cold alpine airfield sun & lamp spill
    grainIntensity:.015,
    ditherIntensity:.95,
    lensSmudgeIntensity:.028,
    noirVignetteStrength:.20,
    ao:{enabled:true,aoRadius:1.25,intensity:1.60,distanceFalloff:1.25,halfRes:true,color:"#0a0d0f"},
    bloom:{enabled:true,intensity:.16,luminanceThreshold:.88,luminanceSmoothing:.36,radius:.58},
    chromaticAberration:{enabled:true,offset:[0.00012,0.00012],modulationOffset:.45},
    vignette:{enabled:true,offset:.32,darkness:.32},
  },
  archive: {
    name: "archive",
    exposure: 1.04,
    contrast: 1.14,
    saturation: 1.04,
    shadowTint: [0.92, 0.97, 1.04],    // Cool corridor shadows; toe preserves near-black detail.
    midtoneTint: [1.02, 1.00, 0.97],   // Neutral aged surfaces retain their original textures.
    highlightTint: [1.09, 1.02, 0.91], // Amber room spill without a yellow cast over the whole frame.
    grainIntensity: 0.014,
    ditherIntensity: 0.95,
    lensSmudgeIntensity: 0.018,
    noirVignetteStrength: 0.22,
    ao: { enabled: true, aoRadius: 0.85, intensity: 1.65, distanceFalloff: 1.4, halfRes: true, color: "#120e0a" },
    bloom: { enabled: true, intensity: 0.20, luminanceThreshold: 0.80, luminanceSmoothing: 0.35, radius: 0.62 },
    chromaticAberration: { enabled: true, offset: [0.00050, 0.00050], modulationOffset: 0.48 },
    vignette: { enabled: true, offset: 0.32, darkness: 0.32 },
  },
  stElmo: {
    name: "stElmo",
    exposure: 1.08,
    contrast: 1.12,
    saturation: 1.00,
    shadowTint: [0.92, 0.96, 1.04],    // Cold Oregon downpour storm-cyan shadows
    midtoneTint: [0.99, 1.01, 1.00],   // Damp coastal slate & wet cedar midtones
    highlightTint: [1.06, 1.05, 1.06], // Crisp lighthouse beam & wet speculars
    grainIntensity: 0.016,
    ditherIntensity: 0.95,
    lensSmudgeIntensity: 0.040,
    noirVignetteStrength: 0.24,
    ao: { enabled: true, aoRadius: 1.1, intensity: 1.65, distanceFalloff: 1.3, halfRes: true, color: "#0a0e14" },
    bloom: { enabled: true, intensity: 0.24, luminanceThreshold: 0.80, luminanceSmoothing: 0.40, radius: 0.64 },
    chromaticAberration: { enabled: true, offset: [0.00012, 0.00012], modulationOffset: 0.42 },
    vignette: { enabled: true, offset: 0.30, darkness: 0.34 },
  },
  keeper: {
    name: "keeper",
    exposure: 1.10,
    contrast: 1.10,
    saturation: 1.02,
    shadowTint: [0.95, 0.97, 1.02],    // Deep warm cedar shadow
    midtoneTint: [1.05, 1.00, 0.93],   // Aged wallpaper, warm timber, vintage rug
    highlightTint: [1.16, 1.05, 0.86], // Warm amber kerosene glow & lamp light
    grainIntensity: 0.015,
    ditherIntensity: 0.95,
    lensSmudgeIntensity: 0.042,
    noirVignetteStrength: 0.22,
    ao: { enabled: true, aoRadius: 0.95, intensity: 1.70, distanceFalloff: 1.4, halfRes: true, color: "#140f0b" },
    bloom: { enabled: true, intensity: 0.24, luminanceThreshold: 0.80, luminanceSmoothing: 0.42, radius: 0.65 },
    chromaticAberration: { enabled: true, offset: [0.00012, 0.00012], modulationOffset: 0.45 },
    vignette: { enabled: true, offset: 0.32, darkness: 0.32 },
  },
  bodie: {
    name: "bodie",
    exposure: 1.06,
    contrast: 1.14,
    saturation: 1.02,
    shadowTint: [0.93, 0.95, 1.04],    // High-desert deep indigo night shadows
    midtoneTint: [1.02, 0.99, 0.97],   // Silver moonlight weathered timber & red earth
    highlightTint: [1.14, 1.02, 0.88], // Golden kerosene lantern flame & moonlit horizon
    grainIntensity: 0.018,
    ditherIntensity: 0.95,
    lensSmudgeIntensity: 0.038,
    noirVignetteStrength: 0.24,
    ao: { enabled: true, aoRadius: 1.2, intensity: 1.70, distanceFalloff: 1.3, halfRes: true, color: "#0e0d12" },
    bloom: { enabled: true, intensity: 0.20, luminanceThreshold: 0.80, luminanceSmoothing: 0.38, radius: 0.60 },
    chromaticAberration: { enabled: true, offset: [0.00012, 0.00012], modulationOffset: 0.45 },
    vignette: { enabled: true, offset: 0.30, darkness: 0.34 },
  },
  borovsko: {
    name: "borovsko",
    exposure: 0.88,
    contrast: 1.10,
    saturation: 1.00,
    shadowTint: [0.94, 0.96, 1.02],    // Deep mist reservoir slate shadows
    midtoneTint: [0.99, 1.02, 0.98],   // Submerged concrete, vibrant pine, autumn moss
    highlightTint: [1.08, 1.04, 0.94], // Flashlight beam & water specular reflections
    grainIntensity: 0.016,
    ditherIntensity: 0.95,
    lensSmudgeIntensity: 0.035,
    noirVignetteStrength: 0.22,
    ao: { enabled: true, aoRadius: 1.1, intensity: 1.65, distanceFalloff: 1.2, halfRes: true, color: "#0c1012" },
    bloom: { enabled: true, intensity: 0.10, luminanceThreshold: 1.0, luminanceSmoothing: 0.38, radius: 0.58 },
    chromaticAberration: { enabled: true, offset: [0.00012, 0.00012], modulationOffset: 0.45 },
    vignette: { enabled: true, offset: 0.32, darkness: 0.32 },
  },
  wittenoom: {
    name: "wittenoom",
    exposure: 0.95,
    contrast: 1.08,
    saturation: 0.92,
    shadowTint: [0.92, 0.95, 1.02],
    midtoneTint: [1.01, 0.99, 0.95],
    highlightTint: [1.08, 1.04, 0.92],
    grainIntensity: 0.018,
    ditherIntensity: 0.95,
    lensSmudgeIntensity: 0.035,
    noirVignetteStrength: 0.22,
    ao: { enabled: true, aoRadius: 1.2, intensity: 1.65, distanceFalloff: 1.3, halfRes: true, color: "#0a0c10" },
    bloom: { enabled: true, intensity: 0.20, luminanceThreshold: 0.82, luminanceSmoothing: 0.35, radius: 0.65 },
    chromaticAberration: { enabled: true, offset: [0.00014, 0.00014], modulationOffset: 0.45 },
    vignette: { enabled: true, offset: 0.32, darkness: 0.35 },
  },
  // Gedi (case-07): humid coastal-forest twilight — Ani family with
  // greener shadows, slightly lower saturation, softer bloom.
  gedi: {
    name: "gedi",
    exposure: 0.97,
    contrast: 1.09,
    saturation: 0.88,
    shadowTint: [0.90, 0.98, 1.0],
    midtoneTint: [1.0, 1.0, 0.94],
    highlightTint: [1.06, 1.04, 0.92],
    grainIntensity: 0.02,
    ditherIntensity: 0.95,
    lensSmudgeIntensity: 0.04,
    noirVignetteStrength: 0.22,
    ao: { enabled: true, aoRadius: 1.2, intensity: 1.65, distanceFalloff: 1.3, halfRes: true, color: "#0b0d0a" },
    bloom: { enabled: true, intensity: 0.18, luminanceThreshold: 0.82, luminanceSmoothing: 0.35, radius: 0.65 },
    chromaticAberration: { enabled: true, offset: [0.00014, 0.00014], modulationOffset: 0.45 },
    vignette: { enabled: true, offset: 0.32, darkness: 0.35 },
  },
  sedlec: {
    name: "sedlec",
    exposure: 1.02,
    contrast: 1.09,
    saturation: 0.95,
    shadowTint: [0.99, 0.99, 1.01],
    midtoneTint: [1.02, 1.00, 0.97],
    highlightTint: [1.04, 1.02, 0.96],
    grainIntensity: 0.011,
    ditherIntensity: 0.95,
    lensSmudgeIntensity: 0.008,
    noirVignetteStrength: 0.10,
    ao: { enabled: true, aoRadius: 0.95, intensity: 2.05, distanceFalloff: 1.25, halfRes: true, color: "#120f0c" },
    bloom: { enabled: true, intensity: 0.08, luminanceThreshold: 1.2, luminanceSmoothing: 0.40, radius: 0.5 },
    chromaticAberration: { enabled: false, offset: [0, 0] },
    vignette: { enabled: true, offset: 0.38, darkness: 0.16 },
  },
  canfranc: {
    name: "canfranc",
    exposure: 1.04,
    contrast: 1.12,
    saturation: 0.94,
    shadowTint: [0.92, 0.96, 1.04],    // High Pyrenean slate and stone shadow tone
    midtoneTint: [1.00, 1.00, 0.96],   // Weathered Beaux-Arts concrete and timber
    highlightTint: [1.10, 1.05, 0.94], // Crisp alpine morning sunlight
    grainIntensity: 0.016,
    ditherIntensity: 0.95,
    lensSmudgeIntensity: 0.032,
    noirVignetteStrength: 0.20,
    ao: { enabled: true, aoRadius: 1.3, intensity: 1.65, distanceFalloff: 1.25, halfRes: true, color: "#0a0c10" },
    bloom: { enabled: true, intensity: 0.18, luminanceThreshold: 0.82, luminanceSmoothing: 0.38, radius: 0.62 },
    chromaticAberration: { enabled: true, offset: [0.00012, 0.00012], modulationOffset: 0.45 },
    vignette: { enabled: true, offset: 0.32, darkness: 0.34 },
  },
  vallencourt: {
    name: "vallencourt",
    exposure: 1.04,
    contrast: 1.09,
    saturation: 0.89,
    shadowTint: [0.90, 0.94, 1.03],    // Overcast November slate shadows
    midtoneTint: [1.00, 0.99, 0.95],   // Weathered tuffeau limestone & damp wainscot
    highlightTint: [1.03, 1.01, 0.96], // Muted pale sky & gaslamp glow
    grainIntensity: 0.015,
    ditherIntensity: 0.95,
    lensSmudgeIntensity: 0.026,
    noirVignetteStrength: 0.18,
    ao: { enabled: true, aoRadius: 1.4, intensity: 1.55, distanceFalloff: 1.15, halfRes: true, color: "#090b10" },
    bloom: { enabled: true, intensity: 0.16, luminanceThreshold: 0.84, luminanceSmoothing: 0.38, radius: 0.58 },
    chromaticAberration: { enabled: true, offset: [0.00010, 0.00010], modulationOffset: 0.45 },
    vignette: { enabled: true, offset: 0.34, darkness: 0.32 },
  },
  roccavela: {
    name: "roccavela",
    exposure: 1.05,
    contrast: 1.15,
    saturation: 0.96,
    shadowTint: [0.90, 0.94, 1.06],    // Twilight slate-blue desert shadows
    midtoneTint: [1.02, 0.98, 0.92],   // Sun-baked desert earth & concrete
    highlightTint: [1.12, 1.02, 0.86], // Amber western horizon afterglow
    grainIntensity: 0.018,
    ditherIntensity: 0.95,
    lensSmudgeIntensity: 0.030,
    noirVignetteStrength: 0.22,
    ao: { enabled: true, aoRadius: 1.5, intensity: 1.65, distanceFalloff: 1.2, halfRes: true, color: "#080a10" },
    bloom: { enabled: true, intensity: 0.22, luminanceThreshold: 0.80, luminanceSmoothing: 0.38, radius: 0.65 },
    chromaticAberration: { enabled: true, offset: [0.00014, 0.00014], modulationOffset: 0.45 },
    vignette: { enabled: true, offset: 0.34, darkness: 0.36 },
  },
  "nara-dreamland": {
    name: "nara-dreamland",
    exposure: 1.04,
    contrast: 1.10,
    saturation: 0.94,
    shadowTint: [0.94, 0.97, 1.03],    // Cool overcast Japanese afternoon shadows
    midtoneTint: [1.02, 1.00, 0.98],   // Weathered pastel plaster & aged timber
    highlightTint: [1.04, 1.01, 0.97], // Muted daylight sky
    grainIntensity: 0.012,
    ditherIntensity: 0.92,
    lensSmudgeIntensity: 0.014,
    noirVignetteStrength: 0.16,
    ao: { enabled: true, aoRadius: 1.2, intensity: 1.35, distanceFalloff: 1.1, halfRes: true, color: "#14181a" },
    bloom: { enabled: true, intensity: 0.15, luminanceThreshold: 0.88, luminanceSmoothing: 0.32, radius: 0.55 },
    chromaticAberration: { enabled: false, offset: [0, 0] },
    vignette: { enabled: true, offset: 0.32, darkness: 0.28 },
  },
  veyrsk: {
    name: "veyrsk",
    exposure: 1.04,
    contrast: 1.14,
    saturation: 1.02,
    shadowTint: [0.91, 0.95, 1.07],    // Cold Arctic twilight blue-grey shadows with deep toe
    midtoneTint: [1.00, 1.01, 0.99],   // Aged Soviet brick, raw concrete, tundra rock
    highlightTint: [1.08, 1.05, 0.92], // Warm tungsten lantern glow & Arctic twilight horizon
    grainIntensity: 0.016,
    ditherIntensity: 0.95,
    lensSmudgeIntensity: 0.032,
    noirVignetteStrength: 0.22,
    ao: { enabled: true, aoRadius: 1.25, intensity: 1.65, distanceFalloff: 1.3, halfRes: true, color: "#0a0e14" },
    bloom: { enabled: true, intensity: 0.22, luminanceThreshold: 0.82, luminanceSmoothing: 0.38, radius: 0.62 },
    chromaticAberration: { enabled: true, offset: [0.00014, 0.00014], modulationOffset: 0.45 },
    vignette: { enabled: true, offset: 0.32, darkness: 0.34 },
  },
  voron: {
    name: "voron",
    exposure: 1.02,
    contrast: 1.16,
    saturation: 0.90,
    shadowTint: [0.90, 0.97, 1.06],    // Wet autumn forest & overcast steel-blue shadows
    midtoneTint: [1.00, 1.00, 0.97],   // Damp concrete, oxidized lattice, fallen leaf litter
    highlightTint: [1.05, 1.03, 0.97], // Flat cloud deck and wet asphalt speculars
    grainIntensity: 0.020,
    ditherIntensity: 0.95,
    lensSmudgeIntensity: 0.034,
    noirVignetteStrength: 0.24,
    ao: { enabled: true, aoRadius: 1.35, intensity: 1.70, distanceFalloff: 1.25, halfRes: true, color: "#080d0c" },
    bloom: { enabled: true, intensity: 0.18, luminanceThreshold: 0.85, luminanceSmoothing: 0.36, radius: 0.60 },
    chromaticAberration: { enabled: true, offset: [0.00011, 0.00011], modulationOffset: 0.45 },
    vignette: { enabled: true, offset: 0.32, darkness: 0.36 },
  },
  kalyra: {
    name: "kalyra",
    exposure: 1.04,
    contrast: 1.12,
    saturation: 1.04,
    shadowTint: [0.91, 0.96, 1.05],    // Cool azure Mediterranean sea/sky shadow tint
    midtoneTint: [1.02, 1.00, 0.98],   // Warm Mediterranean sand & limestone midtones
    highlightTint: [1.10, 1.04, 0.92], // Warm late afternoon golden sun highlights
    grainIntensity: 0.014,
    ditherIntensity: 0.95,
    lensSmudgeIntensity: 0.026,
    noirVignetteStrength: 0.20,
    ao: { enabled: true, aoRadius: 1.20, intensity: 1.55, distanceFalloff: 1.3, halfRes: true, color: "#0c1014" },
    bloom: { enabled: true, intensity: 0.18, luminanceThreshold: 0.85, luminanceSmoothing: 0.38, radius: 0.60 },
    chromaticAberration: { enabled: true, offset: [0.00012, 0.00012], modulationOffset: 0.42 },
    vignette: { enabled: true, offset: 0.32, darkness: 0.30 },
  },
  falkenruh: {
    name: "falkenruh",
    exposure: 1.02,
    contrast: 1.10,
    saturation: 0.94,
    shadowTint: [0.93, 0.97, 1.05],
    midtoneTint: [1.00, 1.01, 0.98],
    highlightTint: [1.04, 1.03, 1.00],
    grainIntensity: 0.018,
    ditherIntensity: 0.95,
    lensSmudgeIntensity: 0.030,
    noirVignetteStrength: 0.20,
    ao: { enabled: true, aoRadius: 1.15, intensity: 1.65, distanceFalloff: 1.35, halfRes: true, color: "#0c1014" },
    bloom: { enabled: true, intensity: 0.16, luminanceThreshold: 0.88, luminanceSmoothing: 0.35, radius: 0.55 },
    chromaticAberration: { enabled: true, offset: [0.00010, 0.00010], modulationOffset: 0.40 },
    vignette: { enabled: true, offset: 0.32, darkness: 0.32 },
  },
};

class PostFXErrorBoundary extends Component<
  { children: React.ReactNode; presetName: string },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error(
      `[SharedPostProcessing:${this.props.presetName}] Post-processing boundary caught an error:`,
      error,
    );
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function RendererToneMappingAuthority() {
  const { gl } = useThree();

  // The framework owns the effective configuration. Values are unchanged from
  // the former inline constants, so this is a single source, not new grading.
  useEffect(() => {
    getRenderingFramework().applyRendererConfiguration(gl);
  }, [gl]);

  useFrame(() => {
    const configuration = getRenderingFramework().getConfiguration();
    if (gl.toneMapping !== configuration.toneMapping) {
      gl.toneMapping = configuration.toneMapping;
    }
    if (gl.toneMappingExposure < 1.0) {
      gl.toneMappingExposure = configuration.toneMappingExposure;
    }
  });

  return null;
}

export interface SharedPostProcessingProps {
  preset?: ScenePostPreset;
  profile?: ScenePostProfile;
  enabled?: boolean;
  enableAO?: boolean;
  enableBloom?: boolean;
  enableVignette?: boolean;
  enableSMAA?: boolean;
  multisampling?: number;
  overrides?: Partial<ScenePostProfile>;
  composerRef?: React.MutableRefObject<PostprocessingComposer | null>;
  depthOfField?: {
    enabled: boolean;
    focusDistance: number;
    focalLength: number;
    bokehScale: number;
  };
  /** Drive DoF from the camera rig's centre-screen autofocus raycast. */
  autofocus?: boolean;
  prePasses?: React.ReactNode;
  postPasses?: React.ReactNode;
  children?: React.ReactNode;
}

/** Hardware MSAA level for every scene composer. Resolved at runtime to the
 * highest RGBA16F sample count the GPU exposes, so 8x is used where supported
 * and silently steps down (or off) where it is not. */
export const MSAA_SAMPLES = 8;

export default function SharedPostProcessing({
  preset,
  profile: propProfile,
  enabled = true,
  enableAO,
  enableBloom,
  enableVignette = true,
  enableSMAA = true,
  multisampling = MSAA_SAMPLES,
  overrides,
  composerRef,
  depthOfField,
  autofocus = false,
  prePasses,
  postPasses,
  children,
}: SharedPostProcessingProps) {
  const renderer = useThree(state => state.gl);
  const effectivePreset = preset ?? propProfile?.name ?? "archive";
  const isArchive = effectivePreset === "archive";
  const resolvedMultisampling = isArchive ? multisampling : MSAA_SAMPLES;
  const samples = useMemo(() => {
    if (resolvedMultisampling <= 0) return 0;
    const context = renderer.getContext() as WebGL2RenderingContext;
    const supported = context.getInternalformatParameter(context.RENDERBUFFER, context.RGBA16F, context.SAMPLES) as Int32Array | null;
    return Array.from(supported ?? []).filter(value => value <= resolvedMultisampling).sort((a,b) => b-a)[0] ?? 0;
  }, [renderer, resolvedMultisampling]);
  const dofRef = useRef<DepthOfFieldEffect | null>(null);
  const bloomRef = useRef<BloomEffect | null>(null);
  const aoRef = useRef<{ autoDetectTransparency?: boolean; configuration?: { transparencyAware?: boolean; intensity?: number } } | null>(null);
  const internalComposerRef = useRef<PostprocessingComposer | null>(null);
  const activeComposer = composerRef || internalComposerRef;

  useEffect(() => {
    (window as any).__sharedComposer = activeComposer.current;
  });

  // One canonical shared post-processing configuration across all 15 campaign cases;
  // Archive retains its calibrated regression baseline.
  const baseProfile = isArchive
    ? (propProfile ?? POST_PROFILES.archive)
    : CANONICAL_CASE_POST_PROFILE;

  const profile = useMemo<ScenePostProfile>(() => {
    if (!overrides) return baseProfile;
    return {
      ...baseProfile,
      ...overrides,
      ao: { ...baseProfile.ao, ...(overrides.ao ?? {}) },
      bloom: { ...baseProfile.bloom, ...(overrides.bloom ?? {}) },
      chromaticAberration: {
        ...baseProfile.chromaticAberration,
        ...(overrides.chromaticAberration ?? {}),
      },
      vignette: { ...baseProfile.vignette, ...(overrides.vignette ?? {}) },
    };
  }, [baseProfile, overrides]);

  const optics = useMemo(
    () => ({
      ...(isArchive ? SCENE_OPTICS.archive : CANONICAL_CASE_OPTICS),
      ...(overrides?.optics ?? {}),
    }),
    [isArchive, overrides],
  );
  const cinematic = useMemo(
    () => ({
      ...(isArchive ? CINEMATIC_PROFILES.archive : CINEMATIC_PROFILES["st-kilda"]),
      ...profile.cinematic,
    }),
    [isArchive, profile.cinematic],
  );

  const aoActive = enableAO !== undefined ? enableAO : profile.ao.enabled;
  const bloomActive = enableBloom !== undefined ? enableBloom : profile.bloom.enabled;
  const vignetteActive = enableVignette !== undefined ? enableVignette : profile.vignette.enabled;
  const smaaActive = enableSMAA !== undefined ? enableSMAA : true;

  // Local composite contract. This callback is registered before the composer's
  // own priority-1 frame callback, so the framework knows the pre-render window
  // is closed before scene and post work starts. It runs no rendering.
  useEffect(() => {
    const framework = getRenderingFramework();
    framework.setCompositeExpected(enabled);
    return () => framework.setCompositeExpected(true);
  }, [enabled]);
  useFrame(() => {
    if (!enabled) return;
    getRenderingFramework().claimComposite();
  }, 0.5);

  // Declare the active effect order to the framework. Declaration only: the
  // composer below keeps its own objects and call order.
  useRenderingFrameworkPasses(`post:${effectivePreset}`, [
    ...(aoActive ? [{ id: "ao", stage: "post" as const }] : []),
    ...(depthOfField?.enabled
      ? [{ id: "dof", stage: "post" as const, dependsOn: aoActive ? ["ao"] : [] }]
      : []),
    ...(bloomActive
      ? [
          {
            id: "bloom",
            stage: "post" as const,
            dependsOn: [
              ...(aoActive ? ["ao"] : []),
              ...(depthOfField?.enabled ? ["dof"] : []),
            ],
          },
        ]
      : []),
    {
      id: "grade",
      stage: "post" as const,
      dependsOn: bloomActive ? ["bloom"] : aoActive ? ["ao"] : [],
    },
    ...(profile.chromaticAberration.enabled
      ? [{ id: "chromatic-aberration", stage: "post" as const, dependsOn: ["grade"] }]
      : []),
    ...(smaaActive
      ? [{ id: "smaa", stage: "post" as const, dependsOn: ["grade"] }]
      : []),
  ]);

  const caOffset = useMemo(
    () => new THREE.Vector2(profile.chromaticAberration.offset[0], profile.chromaticAberration.offset[1]),
    [profile.chromaticAberration.offset],
  );

  if (!enabled) return null;

  return (
    <PostFXErrorBoundary presetName={effectivePreset}>
      <RendererToneMappingAuthority />
      <ScenePhotographicFinish samples={samples} />
      <EffectComposer
        ref={activeComposer}
        multisampling={samples}
        enableNormalPass={false}
      >
        <>
          {aoActive && (
            <N8AO
              ref={aoRef}
              aoRadius={profile.ao.aoRadius}
              intensity={profile.ao.intensity}
              distanceFalloff={profile.ao.distanceFalloff}
              color={profile.ao.color ?? "#120e0a"}
              quality="medium"
              halfRes={profile.ao.halfRes}
            />
          )}

          {prePasses}
          {children}
          <CinematicDiagnostics preset={effectivePreset as ScenePostPreset} settings={cinematic} />
          <CinematicLensDriver target={dofRef} ao={aoRef} aoIntensity={profile.ao.intensity} settings={cinematic} autofocus={autofocus}
            focusDistance={depthOfField?.focusDistance ?? 6} bokehScale={depthOfField?.bokehScale ?? 0} />

          {depthOfField?.enabled && (
            <DepthOfField
              ref={dofRef}
              focusDistance={depthOfField.focusDistance}
              focalLength={depthOfField.focusDistance < 1.0 ? 0.048 : depthOfField.focalLength}
              bokehScale={depthOfField.bokehScale}
            />
          )}

          {effectivePreset === "archive" && <ArchiveTemporalResolve />}

          {bloomActive && (
            <SanitizedBloom
              bloomRef={bloomRef}
              intensity={profile.bloom.intensity}
              luminanceThreshold={profile.bloom.luminanceThreshold}
              luminanceSmoothing={profile.bloom.luminanceSmoothing}
              radius={profile.bloom.radius}
            />
          )}

          <UnifiedSensorGradePass
            coastalAtmosphere={effectivePreset === "stElmo"}
            cinematic={cinematic}
            bloomRef={bloomRef}
            exposure={profile.exposure}
            contrast={profile.contrast}
            saturation={profile.saturation}
            shadowTint={profile.shadowTint}
            midtoneTint={profile.midtoneTint}
            highlightTint={profile.highlightTint}
            grainIntensity={profile.grainIntensity}
            ditherIntensity={profile.ditherIntensity ?? 0.95}
            lensSmudgeIntensity={profile.lensSmudgeIntensity}
            noirVignetteStrength={vignetteActive ? profile.noirVignetteStrength ?? 0.22 : 0}
            microGI={optics.microGI}
            anamorphicIntensity={optics.anamorphicIntensity}
            anamorphicThreshold={optics.anamorphicThreshold}
            aberrationStrength={profile.chromaticAberration.enabled ? 0 : optics.aberrationStrength}
            motionBlurStrength={optics.motionBlurStrength}
          />

          {profile.chromaticAberration.enabled && (
            <ChromaticAberration
              offset={caOffset}
              radialModulation
              modulationOffset={profile.chromaticAberration.modulationOffset ?? 0.42}
            />
          )}

          {postPasses}

          {smaaActive && (
            <PerceptualAntialiasing />
          )}
        </>
      </EffectComposer>
    </PostFXErrorBoundary>
  );
}
