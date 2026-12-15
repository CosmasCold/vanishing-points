export type CinematicScene = "archive" | "stElmo" | "keeper" | "bodie" | "falkenruh" | "borovsko" | "wittenoom" | "sedlec" | "canfranc" | "vallencourt" | "roccavela" | "hashima" | "kamen" | "nara-dreamland" | "veyrsk" | "voron" | "kalyra" | "gedi" | "goli-otok" | "villa-epecuen" | "st-kilda";

/** Standard baseline vertical FOV for natural first-person perspective projection without edge stretching. */
export const SHARED_CAMERA_FOV = 55.0;

/** Linear-light optical controls. Camera values never affect collision or FOV. */
export interface CinematicSettings {
  halationIntensity: number;
  halationThreshold: number;
  halationWarmth: number;
  halationSpread: number;
  vignetteFalloff: number;
  dirtThreshold: number;
  distortion: number;
  tonalSeparation: number;
  highlightShoulder: number;
  grainResponse: number;
  peripheralSoftness: number;
  shadowDepth: number;
  shadowToe: number;
  cornerDepth: number;
  rotationalResponse: number;
  positionalResponse: number;
  inertiaRotation: number;
  inertiaPosition: number;
  focusBreathing: number;
  focusResponse: number;
}

export const CINEMATIC_DEFAULTS: Readonly<CinematicSettings> = Object.freeze({
  halationIntensity: 0.06, halationThreshold: 1.1, halationWarmth: 0.8, halationSpread: 1.5,
  vignetteFalloff: 2.4, dirtThreshold: 0.9, distortion: 0.018,
  tonalSeparation: 1, highlightShoulder: 0.16, grainResponse: 0.55,
  // Two depth-aware radial taps in the outer frame only; profiled as negligible.
  peripheralSoftness: 0.22,
  // Shape the lower midtones; the protected toe keeps navigation detail.
  shadowDepth: 0.24, shadowToe: 0.012, cornerDepth: 0.18,
  rotationalResponse: 38, positionalResponse: 32,
  inertiaRotation: 0.12, inertiaPosition: 0.0008,
  focusBreathing: 0.008, focusResponse: 5,
});

/**
 * Per-environment photographic character. These are grading values only: the
 * shader, composer and camera architecture is identical in every scene.
 */
export const CINEMATIC_PROFILES: Record<CinematicScene, Readonly<CinematicSettings>> = {
  hashima:{...CINEMATIC_DEFAULTS,halationIntensity:.025,halationWarmth:.45,distortion:.004,shadowDepth:.18,cornerDepth:.12,peripheralSoftness:.12},
  "goli-otok":{...CINEMATIC_DEFAULTS,halationIntensity:.02,halationWarmth:.4,distortion:.004,shadowDepth:.16,cornerDepth:.11,peripheralSoftness:.11},
  "st-kilda":{...CINEMATIC_DEFAULTS,halationIntensity:.02,halationWarmth:.4,distortion:.004,shadowDepth:.17,cornerDepth:.11,peripheralSoftness:.12},
  "villa-epecuen":{...CINEMATIC_DEFAULTS,halationIntensity:.02,halationWarmth:.5,distortion:.004,shadowDepth:.17,cornerDepth:.12,peripheralSoftness:.10,grainResponse:.6},
  kamen: {...CINEMATIC_DEFAULTS, halationIntensity:.03, halationWarmth:.5, distortion:.005, shadowDepth:.20, cornerDepth:.14, peripheralSoftness:.14},
  archive: {
    ...CINEMATIC_DEFAULTS,
    halationIntensity: 0.045, halationWarmth: 0.9, halationSpread: 1.5,
    grainResponse: 0.6, peripheralSoftness: 0.12, distortion: 0.008,
    shadowDepth: 0.30, cornerDepth: 0.24,
  },
  stElmo: {
    ...CINEMATIC_DEFAULTS,
    halationIntensity: 0.045, halationWarmth: 0.55,
    shadowDepth: 0.26, cornerDepth: 0.20, peripheralSoftness: 0.20,
  },
  keeper: {
    ...CINEMATIC_DEFAULTS,
    halationWarmth: 0.95, grainResponse: 0.6,
    shadowDepth: 0.28, cornerDepth: 0.22, peripheralSoftness: 0.24,
  },
  bodie: {
    ...CINEMATIC_DEFAULTS,
    halationIntensity: 0.04, halationWarmth: 0.7,
    shadowDepth: 0.24, cornerDepth: 0.16, peripheralSoftness: 0.22,
  },
  falkenruh: {
    ...CINEMATIC_DEFAULTS,
    halationIntensity: 0.038, halationWarmth: 0.62,
    shadowDepth: 0.25, cornerDepth: 0.18, peripheralSoftness: 0.20,
  },
  borovsko: {
    ...CINEMATIC_DEFAULTS,
    halationIntensity: 0.04, halationWarmth: 0.5,
    shadowDepth: 0.25, cornerDepth: 0.18, peripheralSoftness: 0.20,
  },
  wittenoom: {
    ...CINEMATIC_DEFAULTS,
    halationIntensity: 0.05, halationWarmth: 0.75,
    shadowDepth: 0.26, cornerDepth: 0.18, peripheralSoftness: 0.18,
  },
  gedi: {
    ...CINEMATIC_DEFAULTS,
    halationIntensity: 0.05, halationWarmth: 0.7,
    shadowDepth: 0.28, cornerDepth: 0.2, peripheralSoftness: 0.2,
  },
  sedlec: {
    ...CINEMATIC_DEFAULTS,
    halationIntensity: 0.025, halationWarmth: 0.7, distortion: 0,
    shadowDepth: 0.18, cornerDepth: 0.14, peripheralSoftness: 0.12,
  },
  canfranc: {
    ...CINEMATIC_DEFAULTS,
    halationIntensity: 0.044, halationWarmth: 0.65,
    shadowDepth: 0.28, cornerDepth: 0.22, peripheralSoftness: 0.20,
  },
  vallencourt: {
    ...CINEMATIC_DEFAULTS,
    halationIntensity: 0.045, halationWarmth: 0.62,
    shadowDepth: 0.34, cornerDepth: 0.28, peripheralSoftness: 0.16,
  },
  roccavela: {
    ...CINEMATIC_DEFAULTS,
    halationIntensity: 0.048, halationWarmth: 0.78,
    shadowDepth: 0.32, cornerDepth: 0.24, peripheralSoftness: 0.18,
  },
  "nara-dreamland": {
    ...CINEMATIC_DEFAULTS,
    halationIntensity: 0.035, halationWarmth: 0.55, distortion: 0.005,
    shadowDepth: 0.22, cornerDepth: 0.16, peripheralSoftness: 0.14,
  },
  veyrsk: {
    ...CINEMATIC_DEFAULTS,
    halationIntensity: 0.038, halationWarmth: 0.60, distortion: 0.006,
    shadowDepth: 0.28, cornerDepth: 0.22, peripheralSoftness: 0.16,
  },
  voron: {
    ...CINEMATIC_DEFAULTS,
    halationIntensity: 0.03, halationWarmth: 0.45, distortion: 0.007,
    shadowDepth: 0.30, cornerDepth: 0.22, peripheralSoftness: 0.18,
    grainResponse: 0.66,
  },
  kalyra: {
    ...CINEMATIC_DEFAULTS,
    halationIntensity: 0.035, halationWarmth: 0.85, distortion: 0.006,
    shadowDepth: 0.22, cornerDepth: 0.16, peripheralSoftness: 0.14,
    grainResponse: 0.52,
  },
};

export type CinematicFeature = "halation" | "vignette" | "dirt" | "distortion" |
  "tonalSeparation" | "highlightShoulder" | "grain" | "peripheralSoftness" |
  "inertia" | "focusBreathing" | "shadows" | "corners";

// Debug overrides live outside React. Changing a uniform never rebuilds shaders.
const disabled = new Set<CinematicFeature>();
const overrides: Partial<CinematicSettings> = {};
export function cinematicFeatureEnabled(feature: CinematicFeature) {
  return process.env.NODE_ENV !== "development" || !disabled.has(feature);
}
export function cinematicValue<K extends keyof CinematicSettings>(settings: CinematicSettings, key: K): number {
  return process.env.NODE_ENV === "development" ? overrides[key] ?? settings[key] : settings[key];
}

export const cinematicDiagnostics = {
  setEnabled(feature: CinematicFeature, enabled: boolean) {
    if (process.env.NODE_ENV !== "development") return;
    if (enabled) disabled.delete(feature); else disabled.add(feature);
  },
  configure(values: Partial<CinematicSettings>) {
    if (process.env.NODE_ENV !== "development") return;
    for (const key of Object.keys(values) as (keyof CinematicSettings)[]) {
      const value = values[key];
      if (!(key in CINEMATIC_DEFAULTS) || typeof value !== "number" || !Number.isFinite(value)) continue;
      const maximum = key.endsWith("Response") ? 100 : key === "halationSpread" ? 8 : key === "halationThreshold" || key === "dirtThreshold" ? 20 : key === "vignetteFalloff" ? 8 : 1;
      overrides[key] = Math.max(0, Math.min(maximum, value));
    }
  },
  reset() { disabled.clear(); for (const key of Object.keys(overrides) as (keyof CinematicSettings)[]) delete overrides[key]; },
};
