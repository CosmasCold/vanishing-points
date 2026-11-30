// PostProcessProfile defines per‑scene overrides for the shared rendering foundation.
// All fields are optional – the shared component supplies sensible defaults.

export interface PostProcessProfile {
  /** Global enable flags */
  enableAO?: boolean;
  enableBloom?: boolean;
  enableVignette?: boolean;
  enableChromaticAberration?: boolean;
  enableFilmGrain?: boolean;
  enableSSR?: boolean;
  enableVolumetricLight?: boolean;
  enableContactShadows?: boolean;
  enableTAA?: boolean;
  enableEyeAccommodation?: boolean;
  enableLensDistortion?: boolean;

  /** Quality tier – determines resolution of AO, bloom, etc. */
  quality?: "high" | "balanced";

  /** Exposure applied by the shared ToneMapping pass (linear exposure value). */
  exposure?: number;
  contrast?: number;
  saturation?: number;
  shadowTint?: [number, number, number] | string;
  midtoneTint?: [number, number, number] | string;
  highlightTint?: [number, number, number] | string;

  /** Bloom configuration */
  bloom?: {
    intensity?: number;
    threshold?: number;
    luminanceThreshold?: number;
    smoothing?: number;
    luminanceSmoothing?: number;
    radius?: number;
    mipmapBlur?: boolean;
    enabled?: boolean;
  };

  /** Vignette configuration */
  vignette?: {
    offset?: number;
    darkness?: number;
    useBuiltIn?: boolean;
    enabled?: boolean;
  };

  /** Chromatic Aberration & Radial Lens Distortion */
  chromaticAberration?: {
    offset?: [number, number] | number;
    modulationOffset?: number;
    radialModulation?: boolean;
    enabled?: boolean;
  };

  lensDistortion?: {
    enabled?: boolean;
    distortion?: number;
    distortionCubic?: number;
    dispersion?: number;
    radialModulation?: number;
  };

  /** Film grain & temporal dithering */
  grainIntensity?: number;
  ditherIntensity?: number;
  lensSmudgeIntensity?: number;

  /** Ambient Occlusion & Grounding settings */
  ao?: {
    radius?: number;
    aoRadius?: number;
    intensity?: number;
    distanceFalloff?: number;
    quality?: "low" | "medium" | "high";
    halfRes?: boolean;
    color?: string;
    enabled?: boolean;
  };

  /** Screen-Space Reflections (SSR) */
  ssr?: {
    enabled?: boolean;
    intensity?: number;
    maxDistance?: number;
    stepSize?: number;
    thickness?: number;
    roughnessCutoff?: number;
    fadeEdge?: number;
    halfRes?: boolean;
  };

  /** Half-Res Volumetric Fog & Light Scattering (God Rays) */
  volumetricLight?: {
    enabled?: boolean;
    density?: number;
    scattering?: number;
    maxRayDistance?: number;
    dustMotesIntensity?: number;
    lightPosition?: [number, number, number];
    lightColor?: [number, number, number] | string;
  };

  /** Contact Hardening Shadows & Micro-Penumbra Softening */
  contactShadows?: {
    enabled?: boolean;
    intensity?: number;
    contactRadius?: number;
    penumbraSoftness?: number;
    depthThreshold?: number;
    shadowColor?: [number, number, number] | string;
  };

  /** Cinematic Depth of Field */
  depthOfField?: {
    enabled?: boolean;
    focusDistance?: number;
    focalLength?: number;
    bokehScale?: number;
    dynamicPulling?: boolean;
  };

  /** Temporal Anti-Aliasing (TAA) */
  taa?: {
    enabled?: boolean;
    feedback?: number;
    stationaryFeedback?: number;
  };

  /** Dynamic Exposure Adaptation (Eye-Accommodation) */
  eyeAccommodation?: {
    enabled?: boolean;
    baseExposure?: number;
    minExposure?: number;
    maxExposure?: number;
    adaptationDuration?: number;
    keyFactor?: number;
  };
}
