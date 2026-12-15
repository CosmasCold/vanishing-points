/**
 * @deprecated Historical profile data. No renderer imports this module.
 *
 * The effective post-processing registry is POST_PROFILES in
 * components/shared/SharedPostProcessing.tsx. The values here disagree with it
 * for several cases. See lib/rendering/postProfileAudit.ts for the audit.
 * Keep this file only as a record; do not import it from a renderer.
 */

export type ScenePostPreset = "archive" | "stElmo" | "keeper" | "bodie" | "borovsko" | "wittenoom" | "sedlec" | "canfranc" | "vallencourt" | "roccavela" | "hashima" | "nara-dreamland" | "veyrsk" | "voron" | "kalyra" | "falkenruh" | "gedi" | "goli-otok" | "st-kilda";

export interface ScenePostProfile {
  name: ScenePostPreset;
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

  lensDistortion?: {
    enabled: boolean;
    distortion: number;
    distortionCubic: number;
    dispersion: number;
    radialModulation: number;
  };

  vignette: {
    enabled: boolean;
    offset: number;
    darkness: number;
  };

  ssr?: {
    enabled: boolean;
    intensity: number;
    maxDistance: number;
    stepSize: number;
    thickness: number;
    roughnessCutoff: number;
    halfRes?: boolean;
  };

  volumetricLight?: {
    enabled: boolean;
    density: number;
    scattering: number;
    maxRayDistance: number;
    dustMotesIntensity: number;
    lightPosition: [number, number, number];
    lightColor: [number, number, number] | string;
  };

  contactShadows?: {
    enabled: boolean;
    intensity: number;
    contactRadius: number;
    penumbraSoftness: number;
    depthThreshold: number;
    shadowColor: [number, number, number] | string;
  };

  depthOfField?: {
    enabled: boolean;
    focusDistance: number;
    focalLength: number;
    bokehScale: number;
    dynamicPulling: boolean;
  };

  taa?: {
    enabled: boolean;
    feedback: number;
    stationaryFeedback: number;
  };

  eyeAccommodation?: {
    enabled: boolean;
    baseExposure: number;
    minExposure: number;
    maxExposure: number;
    adaptationDuration: number;
  };
}

export const ArchivePostProfile: ScenePostProfile = {
  name: "archive",
  exposure: 1.10,
  contrast: 1.08,
  saturation: 1.06,
  shadowTint: [0.96, 0.98, 1.03],    // Cool ink-slate deep shadows
  midtoneTint: [1.03, 1.00, 0.95],   // Grounded warm mahogany & aged oak
  highlightTint: [1.12, 1.02, 0.90], // Warm tungsten brass practicals & lamps
  grainIntensity: 0.014,
  ditherIntensity: 0.95,
  lensSmudgeIntensity: 0.038,
  noirVignetteStrength: 0.20,
  ao: {
    enabled: true,
    aoRadius: 0.85,
    intensity: 1.65,
    distanceFalloff: 1.4,
    halfRes: true,
    color: "#120e0a",
  },
  bloom: {
    enabled: true,
    intensity: 0.22,
    luminanceThreshold: 0.38,
    luminanceSmoothing: 0.42,
    radius: 0.62,
  },
  chromaticAberration: {
    enabled: true,
    offset: [0.00050, 0.00050],
    modulationOffset: 0.48,
  },
  lensDistortion: {
    enabled: true,
    distortion: 0.022,
    distortionCubic: 0.014,
    dispersion: 0.0024,
    radialModulation: 1.15,
  },
  vignette: {
    enabled: true,
    offset: 0.32,
    darkness: 0.32,
  },
  ssr: {
    enabled: true,
    intensity: 0.48, // Polished mahogany desk & brass trim reflections
    maxDistance: 7.5,
    stepSize: 0.20,
    thickness: 0.38,
    roughnessCutoff: 0.75,
  },
  volumetricLight: {
    enabled: true,
    density: 0.32, // Banker's lamp and window shaft with dust motes
    scattering: 0.68,
    maxRayDistance: 12.0,
    dustMotesIntensity: 0.22,
    lightPosition: [0.2, 1.65, -0.9],
    lightColor: [1.12, 0.94, 0.72],
  },
  contactShadows: {
    enabled: true,
    intensity: 1.65, // Firmly anchors books, folders, and desk furniture
    contactRadius: 3.2,
    penumbraSoftness: 0.60,
    depthThreshold: 0.040,
    shadowColor: [0.12, 0.10, 0.08],
  },
  depthOfField: {
    enabled: true,
    focusDistance: 0.72,
    focalLength: 0.052,
    bokehScale: 0.4,
    dynamicPulling: true,
  },
  taa: {
    enabled: true,
    feedback: 0.88,
    stationaryFeedback: 0.93,
  },
  eyeAccommodation: {
    enabled: true,
    baseExposure: 1.10,
    minExposure: 0.55,
    maxExposure: 1.95,
    adaptationDuration: 0.55,
  },
};

export const StElmoPostProfile: ScenePostProfile = {
  name: "stElmo",
  exposure: 1.06,
  contrast: 1.10,
  saturation: 1.00,
  shadowTint: [0.92, 0.97, 1.05],    // Cold Oregon downpour storm-cyan shadows
  midtoneTint: [0.98, 1.00, 1.01],   // Damp coastal slate & wet cedar midtones
  highlightTint: [1.04, 1.04, 1.06], // Crisp lighthouse beam & wet speculars
  grainIntensity: 0.016,
  ditherIntensity: 0.95,
  lensSmudgeIntensity: 0.040,
  noirVignetteStrength: 0.22,
  ao: {
    enabled: true,
    aoRadius: 1.1,
    intensity: 1.65,
    distanceFalloff: 1.3,
    halfRes: true,
    color: "#0a0e14",
  },
  bloom: {
    enabled: true,
    intensity: 0.24,
    luminanceThreshold: 0.36,
    luminanceSmoothing: 0.40,
    radius: 0.64,
  },
  chromaticAberration: {
    enabled: true,
    offset: [0.00055, 0.00055],
    modulationOffset: 0.42,
  },
  lensDistortion: {
    enabled: true,
    distortion: 0.026,
    distortionCubic: 0.018,
    dispersion: 0.0030,
    radialModulation: 1.20,
  },
  vignette: {
    enabled: true,
    offset: 0.30,
    darkness: 0.34,
  },
  ssr: {
    enabled: true,
    intensity: 0.58, // Rain-slicked wet slate & tide puddles
    maxDistance: 9.0,
    stepSize: 0.22,
    thickness: 0.45,
    roughnessCutoff: 0.80,
  },
  volumetricLight: {
    enabled: true,
    density: 0.38, // Sweeping coastal fog and lighthouse beam scattering
    scattering: 0.72,
    maxRayDistance: 20.0,
    dustMotesIntensity: 0.15,
    lightPosition: [0.0, 5.0, -10.0],
    lightColor: [0.95, 1.05, 1.15],
  },
  contactShadows: {
    enabled: true,
    intensity: 1.35,
    contactRadius: 3.8,
    penumbraSoftness: 0.65,
    depthThreshold: 0.050,
    shadowColor: [0.08, 0.10, 0.14],
  },
  depthOfField: {
    enabled: true,
    focusDistance: 2.5,
    focalLength: 0.045,
    bokehScale: 0.3,
    dynamicPulling: true,
  },
  taa: {
    enabled: true,
    feedback: 0.86,
    stationaryFeedback: 0.92,
  },
  eyeAccommodation: {
    enabled: true,
    baseExposure: 1.06,
    minExposure: 0.72,
    maxExposure: 1.45,
    adaptationDuration: 0.55,
  },
};

export const KeeperPostProfile: ScenePostProfile = {
  name: "keeper",
  exposure: 1.08,
  contrast: 1.08,
  saturation: 1.08,
  shadowTint: [0.95, 0.97, 1.02],    // Deep warm cedar shadow
  midtoneTint: [1.04, 1.00, 0.94],   // Aged wallpaper, warm timber, vintage rug
  highlightTint: [1.14, 1.04, 0.88], // Warm amber kerosene glow & lamp light
  grainIntensity: 0.015,
  ditherIntensity: 0.95,
  lensSmudgeIntensity: 0.042,
  noirVignetteStrength: 0.22,
  ao: {
    enabled: true,
    aoRadius: 0.95,
    intensity: 1.70,
    distanceFalloff: 1.4,
    halfRes: true,
    color: "#140f0b",
  },
  bloom: {
    enabled: true,
    intensity: 0.24,
    luminanceThreshold: 0.36,
    luminanceSmoothing: 0.42,
    radius: 0.65,
  },
  chromaticAberration: {
    enabled: true,
    offset: [0.00050, 0.00050],
    modulationOffset: 0.45,
  },
  lensDistortion: {
    enabled: true,
    distortion: 0.020,
    distortionCubic: 0.012,
    dispersion: 0.0022,
    radialModulation: 1.10,
  },
  vignette: {
    enabled: true,
    offset: 0.32,
    darkness: 0.32,
  },
  ssr: {
    enabled: true,
    intensity: 0.45,
    maxDistance: 6.5,
    stepSize: 0.20,
    thickness: 0.35,
    roughnessCutoff: 0.75,
  },
  volumetricLight: {
    enabled: true,
    density: 0.30,
    scattering: 0.65,
    maxRayDistance: 10.0,
    dustMotesIntensity: 0.25,
    lightPosition: [0.0, 2.2, -1.0],
    lightColor: [1.14, 0.96, 0.70],
  },
  contactShadows: {
    enabled: true,
    intensity: 1.55,
    contactRadius: 3.2,
    penumbraSoftness: 0.60,
    depthThreshold: 0.045,
    shadowColor: [0.12, 0.09, 0.07],
  },
  depthOfField: {
    enabled: true,
    focusDistance: 1.8,
    focalLength: 0.050,
    bokehScale: 0.35,
    dynamicPulling: true,
  },
  taa: {
    enabled: true,
    feedback: 0.88,
    stationaryFeedback: 0.93,
  },
  eyeAccommodation: {
    enabled: true,
    baseExposure: 1.08,
    minExposure: 0.60,
    maxExposure: 1.65,
    adaptationDuration: 0.55,
  },
};

export const BodiePostProfile: ScenePostProfile = {
  name: "bodie",
  exposure: 1.06,
  contrast: 1.12,
  saturation: 1.02,
  shadowTint: [0.94, 0.95, 1.04],    // High-desert deep indigo night shadows
  midtoneTint: [1.01, 0.99, 0.98],   // Silver moonlight weathered timber & red earth
  highlightTint: [1.12, 1.02, 0.90], // Golden kerosene lantern flame & moonlit horizon
  grainIntensity: 0.018,
  ditherIntensity: 0.95,
  lensSmudgeIntensity: 0.038,
  noirVignetteStrength: 0.22,
  ao: {
    enabled: true,
    aoRadius: 1.2,
    intensity: 1.70,
    distanceFalloff: 1.3,
    halfRes: true,
    color: "#0e0d12",
  },
  bloom: {
    enabled: true,
    intensity: 0.20,
    luminanceThreshold: 0.38,
    luminanceSmoothing: 0.38,
    radius: 0.60,
  },
  chromaticAberration: {
    enabled: true,
    offset: [0.00050, 0.00050],
    modulationOffset: 0.45,
  },
  lensDistortion: {
    enabled: true,
    distortion: 0.020,
    distortionCubic: 0.012,
    dispersion: 0.0022,
    radialModulation: 1.10,
  },
  vignette: {
    enabled: true,
    offset: 0.30,
    darkness: 0.34,
  },
  ssr: {
    enabled: true,
    intensity: 0.38,
    maxDistance: 8.0,
    stepSize: 0.25,
    thickness: 0.40,
    roughnessCutoff: 0.70,
  },
  volumetricLight: {
    enabled: true,
    density: 0.26, // Lantern haze through dry desert air
    scattering: 0.62,
    maxRayDistance: 15.0,
    dustMotesIntensity: 0.30,
    lightPosition: [0.5, 2.0, -2.5],
    lightColor: [1.10, 0.92, 0.70],
  },
  contactShadows: {
    enabled: true,
    intensity: 1.35, // Grounding boardwalks and foundation stones
    contactRadius: 3.5,
    penumbraSoftness: 0.62,
    depthThreshold: 0.045,
    shadowColor: [0.10, 0.09, 0.12],
  },
  depthOfField: {
    enabled: true,
    focusDistance: 3.0,
    focalLength: 0.048,
    bokehScale: 0.35,
    dynamicPulling: true,
  },
  taa: {
    enabled: true,
    feedback: 0.88,
    stationaryFeedback: 0.94,
  },
  eyeAccommodation: {
    enabled: true,
    baseExposure: 1.06,
    minExposure: 0.72,
    maxExposure: 1.45,
    adaptationDuration: 0.55,
  },
};

export const BorovskoPostProfile: ScenePostProfile = {
  name: "borovsko",
  exposure: 1.10,
  contrast: 1.08,
  saturation: 1.06,
  shadowTint: [0.94, 0.97, 1.02],    // Deep mist reservoir slate shadows
  midtoneTint: [0.98, 1.01, 0.99],   // Submerged concrete, vibrant pine, autumn moss
  highlightTint: [1.06, 1.03, 0.96], // Flashlight beam & water specular reflections
  grainIntensity: 0.016,
  ditherIntensity: 0.95,
  lensSmudgeIntensity: 0.035,
  noirVignetteStrength: 0.20,
  ao: {
    enabled: true,
    aoRadius: 1.1,
    intensity: 1.65,
    distanceFalloff: 1.2,
    halfRes: true,
    color: "#0c1012",
  },
  bloom: {
    enabled: true,
    intensity: 0.20,
    luminanceThreshold: 0.40,
    luminanceSmoothing: 0.38,
    radius: 0.58,
  },
  chromaticAberration: {
    enabled: true,
    offset: [0.00012, 0.00012],
    modulationOffset: 0.45,
  },
  lensDistortion: {
    enabled: true,
    distortion: 0.018,
    distortionCubic: 0.010,
    dispersion: 0.0020,
    radialModulation: 1.10,
  },
  vignette: {
    enabled: true,
    offset: 0.32,
    darkness: 0.32,
  },
  ssr: {
    enabled: true,
    intensity: 0.62, // Murky water surface and bridge pillars
    maxDistance: 12.0,
    stepSize: 0.25,
    thickness: 0.50,
    roughnessCutoff: 0.85,
  },
  volumetricLight: {
    enabled: true,
    density: 0.35, // Thick river mist and overcast shafts
    scattering: 0.65,
    maxRayDistance: 18.0,
    dustMotesIntensity: 0.12,
    lightPosition: [0.0, 6.0, -8.0],
    lightColor: [0.92, 1.00, 1.02],
  },
  contactShadows: {
    enabled: true,
    intensity: 1.35,
    contactRadius: 4.0,
    penumbraSoftness: 0.68,
    depthThreshold: 0.055,
    shadowColor: [0.06, 0.10, 0.11],
  },
  depthOfField: {
    enabled: true,
    focusDistance: 3.5,
    focalLength: 0.042,
    bokehScale: 0.3,
    dynamicPulling: true,
  },
  taa: {
    enabled: true,
    feedback: 0.88,
    stationaryFeedback: 0.93,
  },
  eyeAccommodation: {
    enabled: true,
    baseExposure: 1.10,
    minExposure: 0.75,
    maxExposure: 1.45,
    adaptationDuration: 0.55,
  },
};

export const WittenoomPostProfile: ScenePostProfile = {
  name: "wittenoom",
  // Phase 10.7 deep-twilight grade for Ani (was blue-night): slightly
  // higher exposure, neutral-warm shadows, marginally lower saturation.
  exposure: 1.06,
  contrast: 1.04,
  saturation: 0.85,
  shadowTint: [0.10, 0.095, 0.105],
  midtoneTint: [0.95, 0.92, 0.88],
  highlightTint: [0.98, 0.96, 0.92],
  grainIntensity: 0.038,
  ditherIntensity: 0.024,
  lensSmudgeIntensity: 0.025,
  noirVignetteStrength: 0.15,
  ao: {
    enabled: true,
    aoRadius: 1.8,
    intensity: 1.4,
    distanceFalloff: 0.85,
    halfRes: false,
    color: "#0a0c10",
  },
  bloom: {
    enabled: true,
    intensity: 0.28,
    luminanceThreshold: 0.82,
    luminanceSmoothing: 0.35,
    radius: 0.65,
  },
  chromaticAberration: {
    enabled: true,
    offset: [0.0006, 0.0006],
    modulationOffset: 0.45,
  },
  lensDistortion: {
    enabled: true,
    distortion: 0.015,
    distortionCubic: 0.008,
    dispersion: 0.0018,
    radialModulation: 1.05,
  },
  vignette: {
    enabled: true,
    offset: 0.32,
    darkness: 0.35,
  },
};

// Gedi (case-07): humid coastal-forest twilight — Ani twilight family with
// greener, heavier air: cooler shadow tint, slightly lower exposure and
// saturation, a touch more grain, softer bloom.
export const GediPostProfile: ScenePostProfile = {
  ...WittenoomPostProfile,
  name: "gedi",
  exposure: 1.04,
  contrast: 1.05,
  saturation: 0.8,
  shadowTint: [0.09, 0.105, 0.1],
  midtoneTint: [0.94, 0.94, 0.88],
  highlightTint: [0.98, 0.97, 0.92],
  grainIntensity: 0.042,
  ditherIntensity: 0.026,
  lensSmudgeIntensity: 0.03,
  bloom: { ...WittenoomPostProfile.bloom, intensity: 0.24 },
};

export const SedlecPostProfile: ScenePostProfile = {
  name: "sedlec",
  exposure: 1.02,
  contrast: 1.09,
  saturation: .95,
  shadowTint: [.99, .99, 1.01],
  midtoneTint: [1.02, 1, .97],
  highlightTint: [1.04, 1.02, .96],
  grainIntensity: .011,
  ditherIntensity: .95,
  lensSmudgeIntensity: .008,
  noirVignetteStrength: .10,
  ao: {
    enabled: true,
    aoRadius: .6,
    intensity: 1.5,
    distanceFalloff: 1.1,
    halfRes: true,
    color: "#25231d",
  },
  bloom: {
    enabled: true,
    intensity: .08,
    luminanceThreshold: 1.2,
    luminanceSmoothing: 0.4,
    radius: .5,
  },
  chromaticAberration: {
    enabled: false,
    offset: [0,0],
  },
  lensDistortion: {
    enabled: false,
    distortion: 0,
    distortionCubic: 0,
    dispersion: 0,
    radialModulation: 1.1,
  },
  vignette: {
    enabled: true,
    offset: .38,
    darkness: .16,
  },
};

export const CanfrancPostProfile: ScenePostProfile = {
  name: "canfranc",
  exposure: 1.02,
  contrast: 1.12,
  saturation: 0.94,
  shadowTint: [0.10, 0.11, 0.14],
  midtoneTint: [0.98, 0.97, 0.94],
  highlightTint: [1.04, 1.02, 0.96],
  grainIntensity: 0.032,
  ditherIntensity: 0.022,
  lensSmudgeIntensity: 0.028,
  noirVignetteStrength: 0.18,
  ao: {
    enabled: true,
    aoRadius: 1.6,
    intensity: 1.55,
    distanceFalloff: 0.85,
    halfRes: false,
    color: "#0a0c10",
  },
  bloom: {
    enabled: true,
    intensity: 0.24,
    luminanceThreshold: 0.82,
    luminanceSmoothing: 0.38,
    radius: 0.62,
  },
  chromaticAberration: {
    enabled: true,
    offset: [0.0005, 0.0005],
    modulationOffset: 0.45,
  },
  lensDistortion: {
    enabled: true,
    distortion: 0.014,
    distortionCubic: 0.007,
    dispersion: 0.0016,
    radialModulation: 1.04,
  },
  vignette: {
    enabled: true,
    offset: 0.32,
    darkness: 0.34,
  },
};

export const VallencourtPostProfile: ScenePostProfile = {
  name: "vallencourt",
  exposure: 1.04,
  contrast: 1.09,
  saturation: 0.89,
  shadowTint: [0.10, 0.12, 0.16],
  midtoneTint: [1.00, 0.99, 0.95],
  highlightTint: [1.03, 1.01, 0.96],
  grainIntensity: 0.028,
  ditherIntensity: 0.024,
  lensSmudgeIntensity: 0.026,
  noirVignetteStrength: 0.18,
  ao: {
    enabled: true,
    aoRadius: 1.5,
    intensity: 1.55,
    distanceFalloff: 0.9,
    halfRes: true,
    color: "#090b10",
  },
  bloom: {
    enabled: true,
    intensity: 0.16,
    luminanceThreshold: 0.84,
    luminanceSmoothing: 0.36,
    radius: 0.58,
  },
  chromaticAberration: {
    enabled: true,
    offset: [0.0003, 0.0003],
    modulationOffset: 0.45,
  },
  lensDistortion: {
    enabled: true,
    distortion: 0.004,
    distortionCubic: 0.001,
    dispersion: 0.0008,
    radialModulation: 1.02,
  },
  vignette: {
    enabled: true,
    offset: 0.34,
    darkness: 0.32,
  },
};

export const RhyolitePostProfile: ScenePostProfile = {
  name: "roccavela",
  exposure: 1.05,
  contrast: 1.15,
  saturation: 0.96,
  shadowTint: [0.10, 0.12, 0.18],
  midtoneTint: [1.02, 0.98, 0.92],
  highlightTint: [1.08, 0.98, 0.88],
  grainIntensity: 0.035,
  ditherIntensity: 0.024,
  lensSmudgeIntensity: 0.030,
  noirVignetteStrength: 0.22,
  ao: {
    enabled: true,
    aoRadius: 1.7,
    intensity: 1.6,
    distanceFalloff: 0.85,
    halfRes: false,
    color: "#080a10",
  },
  bloom: {
    enabled: true,
    intensity: 0.28,
    luminanceThreshold: 0.80,
    luminanceSmoothing: 0.35,
    radius: 0.65,
  },
  chromaticAberration: {
    enabled: true,
    offset: [0.0005, 0.0005],
    modulationOffset: 0.45,
  },
  lensDistortion: {
    enabled: true,
    distortion: 0.006,
    distortionCubic: 0.002,
    dispersion: 0.001,
    radialModulation: 1.02,
  },
  vignette: {
    enabled: true,
    offset: 0.34,
    darkness: 0.38,
  },
};

export const POST_PROFILES: Record<ScenePostPreset, ScenePostProfile> = {
  hashima:{...CanfrancPostProfile,name:"hashima",exposure:1.02,contrast:1.09,saturation:.91,shadowTint:[.96,.99,1.025],midtoneTint:[1.015,1.01,.98],highlightTint:[.99,1.01,1.02],grainIntensity:.01,lensSmudgeIntensity:.008,chromaticAberration:{enabled:false,offset:[0,0]}},
  "goli-otok":{...CanfrancPostProfile,name:"goli-otok",exposure:1.0,contrast:1.08,saturation:.89,shadowTint:[.95,.99,1.03],midtoneTint:[1.015,1.008,.98],highlightTint:[1.0,1.01,1.01],grainIntensity:.011,lensSmudgeIntensity:.01,chromaticAberration:{enabled:false,offset:[0,0]}},
  "st-kilda":{...CanfrancPostProfile,name:"st-kilda",exposure:0.98,contrast:1.07,saturation:.84,shadowTint:[.94,.99,1.04],midtoneTint:[1.01,1.008,.985],highlightTint:[1.0,1.01,1.012],grainIntensity:.012,lensSmudgeIntensity:.01,chromaticAberration:{enabled:false,offset:[0,0]}},
  archive: ArchivePostProfile,
  stElmo: StElmoPostProfile,
  keeper: KeeperPostProfile,
  bodie: BodiePostProfile,
  borovsko: BorovskoPostProfile,
  wittenoom: WittenoomPostProfile,
  gedi: GediPostProfile,
  sedlec: SedlecPostProfile,
  canfranc: CanfrancPostProfile,
  vallencourt: VallencourtPostProfile,
  roccavela: RhyolitePostProfile,
  "nara-dreamland": {
    ...CanfrancPostProfile,
    name: "nara-dreamland",
    exposure: 1.08,
    contrast: 1.12,
    saturation: 0.92,
    shadowTint: [0.90, 0.95, 1.06],
    midtoneTint: [0.97, 0.99, 1.03],
    highlightTint: [1.02, 1.02, 1.00],
    grainIntensity: 0.015,
    lensSmudgeIntensity: 0.016,
    chromaticAberration: { enabled: false, offset: [0, 0] },
  },
  veyrsk: {
    ...CanfrancPostProfile,
    name: "veyrsk",
    exposure: 1.04,
    contrast: 1.14,
    saturation: 1.02,
    shadowTint: [0.91, 0.95, 1.07],
    midtoneTint: [1.00, 1.01, 0.99],
    highlightTint: [1.08, 1.05, 0.92],
    grainIntensity: 0.016,
    lensSmudgeIntensity: 0.032,
    chromaticAberration: { enabled: true, offset: [0.00014, 0.00014] },
  },
  voron: {
    ...CanfrancPostProfile,
    name: "voron",
    exposure: 1.02,
    contrast: 1.16,
    saturation: 0.90,
    shadowTint: [0.90, 0.97, 1.06],
    midtoneTint: [1.00, 1.00, 0.97],
    highlightTint: [1.05, 1.03, 0.97],
    grainIntensity: 0.020,
    lensSmudgeIntensity: 0.034,
    chromaticAberration: { enabled: true, offset: [0.00011, 0.00011] },
  },
  kalyra: {
    ...CanfrancPostProfile,
    name: "kalyra",
    exposure: 1.04,
    contrast: 1.12,
    saturation: 1.04,
    shadowTint: [0.91, 0.96, 1.05],
    midtoneTint: [1.02, 1.00, 0.98],
    highlightTint: [1.10, 1.04, 0.92],
    grainIntensity: 0.014,
    lensSmudgeIntensity: 0.026,
    chromaticAberration: { enabled: true, offset: [0.00012, 0.00012] },
  },
  falkenruh: {
    ...CanfrancPostProfile,
    name: "falkenruh",
    exposure: 1.02,
    contrast: 1.10,
    saturation: 0.94,
    shadowTint: [0.93, 0.97, 1.05],
    midtoneTint: [1.00, 1.01, 0.98],
    highlightTint: [1.04, 1.03, 1.00],
    grainIntensity: 0.018,
    lensSmudgeIntensity: 0.030,
    chromaticAberration: { enabled: true, offset: [0.00010, 0.00010] },
    ao: {
      enabled: true,
      aoRadius: 0.85,
      intensity: 1.75,
      distanceFalloff: 1.5,
      halfRes: true,
      color: "#0a0d12",
    },
  },
};
