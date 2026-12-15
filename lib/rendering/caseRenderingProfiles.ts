/**
 * Authored rendering profiles for the integrated cases.
 *
 * A profile records the visual identity a case already implements. It is not a
 * preset that other cases inherit, and nothing here is applied on top of the
 * scene: post-processing still reads its own preset, water still owns its
 * shaders, fog and lights stay in the environment components.
 *
 * Values come from the source of each case:
 *  - Wittenoom: `WittenoomEnvironment` / `WittenoomStreamedEnvironment`
 *    (EXP2 fog #11161b 0.000065, shader gradient night sky, 2048 moonlight
 *    shadow, hemisphere fill, ACES set then superseded by the shared authority).
 *  - Borovsko: `BorovskoEnvironment` (HDRI environment, linear fog #263647
 *    0.0036, reservoir mist, water at -6.5 with reflection/refraction and the
 *    underwater lens).
 *
 * The Archive is deliberately absent: Phase 4 does not modify or register it.
 */

import type { CaseRenderingProfile } from "./RenderingFramework";
import { EFFECTIVE_POST_PROFILE_REGISTRY } from "./postProfileAudit";

export const WITTENOOM_RENDERING_PROFILE: CaseRenderingProfile = {
  caseId: "case-04",
  label: "Wittenoom field",
  postPreset: "wittenoom",
  post: {
    preset: "wittenoom",
    gradingOwner: EFFECTIVE_POST_PROFILE_REGISTRY,
    exposure: 1.08,
    colorSpace: "srgb",
  },
  lighting: {
    key: {
      id: "wittenoom-moonlight",
      kind: "directional",
      color: "#b8c5d0",
      intensity: 0.18,
      castsShadow: true,
      shadowMapSize: [2048, 2048],
    },
    ambient: [
      { id: "wittenoom-hemisphere", kind: "hemisphere", intensity: 0.12 },
    ],
  },
  shadows: {
    type: "PCF",
    autoUpdate: false,
    strategies: [
      "directional shadow camera follows the player in 30 m steps",
      "shadow.needsUpdate driven by the follow step",
      "terrain receives, structures and vegetation cast",
    ],
  },
  fog: {
    kind: "exp2",
    color: "#11161b",
    density: 0.000065,
  },
  sky: {
    kind: "shader",
    description: "inset back-side sphere, zenith #070b13 to horizon #171b20",
  },
  atmosphere: {
    notes: "dry Pilbara night; distant terrain fades through EXP2 fog",
  },
  localEffects: [
    "terrain and vegetation shadow reception",
    "streamed terrain and vegetation cells",
    "shared flashlight rig",
  ],
  notes: "Dry, dusty night. No water volume. Streaming must not change fog or sky.",
};

export const BOROVSKO_RENDERING_PROFILE: CaseRenderingProfile = {
  caseId: "case-03",
  label: "Borovsko bridge and reservoir",
  postPreset: "borovsko",
  post: {
    preset: "borovsko",
    gradingOwner: EFFECTIVE_POST_PROFILE_REGISTRY,
    exposure: 1.08,
    colorSpace: "srgb",
  },
  lighting: {
    key: {
      id: "borovsko-key",
      kind: "directional",
      color: "#b9c7d4",
      castsShadow: true,
      shadowMapSize: [2048, 2048],
    },
    ambient: [],
  },
  shadows: {
    type: "PCF",
    autoUpdate: false,
    strategies: [
      "static shadow maps cached with event-driven invalidation",
      "bridge and terrain cast; vegetation near cells cast",
      "flashlight spot shadow paced by movement",
    ],
  },
  fog: {
    kind: "linear",
    color: "#263647",
    density: 0.0036,
    dynamic: "underwater lerp to #090b06 at density 0.46",
  },
  sky: {
    kind: "hdri",
    description: "autumn HDRI environment and graded sky",
  },
  atmosphere: {
    volumetricMist: true,
    scattering: true,
    notes: "multi-layer reservoir mist with bridge and water fade",
  },
  water: {
    surfaceY: -6.5,
    reflection: true,
    refraction: true,
    underwaterLens: true,
    notes: "reflection 0.8 viewport (max 1024x576), refraction at capped DPR, runoff capture; Beer-Lambert extinction",
  },
  localEffects: [
    "reservoir reflection and refraction captures",
    "underwater lens and runoff film",
    "volumetric mist and sun Mie scattering",
    "wind-animated vegetation, falling leaves and midges",
  ],
  notes: "Cold autumn reservoir. Water and underwater presentation are case-owned.",
};

export const GEDI_RENDERING_PROFILE: CaseRenderingProfile = {
  caseId: "case-07",
  label: "Gedi field",
  postPreset: "gedi",
  post: {
    preset: "gedi",
    gradingOwner: EFFECTIVE_POST_PROFILE_REGISTRY,
    exposure: 1.04,
    colorSpace: "srgb",
  },
  lighting: {
    key: {
      id: "gedi-twilight-light",
      kind: "directional",
      color: "#cbb59a",
      intensity: 1.05,
      castsShadow: true,
      shadowMapSize: [2048, 2048],
    },
    ambient: [
      { id: "gedi-hemisphere", kind: "hemisphere", intensity: 1.15 },
    ],
  },
  shadows: {
    type: "PCF",
    autoUpdate: false,
    strategies: [
      "directional shadow camera follows the player in 30 m steps",
      "shadow.needsUpdate driven by the follow step",
      "terrain receives, structures and vegetation cast",
    ],
  },
  fog: {
    kind: "exp2",
    color: "#474c42",
    density: 0.0011,
  },
  sky: {
    kind: "shader",
    description: "inset back-side sphere, zenith #1d2833 to horizon #5d5a4c with west glow #7d6248",
  },
  atmosphere: {
    notes: "humid coastal-forest twilight; EXP2 haze fades the forest margin",
  },
  localEffects: [
    "terrain and vegetation shadow reception",
    "streamed terrain, wall sections and vegetation cells",
    "shared flashlight rig",
  ],
  notes: "Deep twilight under forest canopy. No daylight. Streaming must not change fog or sky.",
};

export const GOLI_OTOK_RENDERING_PROFILE: CaseRenderingProfile = {
  caseId: "case-10",
  label: "Goli Otok field",
  postPreset: "goli-otok",
  post: {
    preset: "goli-otok",
    gradingOwner: EFFECTIVE_POST_PROFILE_REGISTRY,
    exposure: 1.0,
    colorSpace: "srgb",
  },
  lighting: {
    key: {
      id: "goli-twilight-light",
      kind: "directional",
      color: "#cfd6dc",
      intensity: 1.15,
      castsShadow: true,
      shadowMapSize: [2048, 2048],
    },
    ambient: [
      { id: "goli-hemisphere", kind: "hemisphere", intensity: 0.95 },
    ],
  },
  shadows: {
    type: "PCF",
    autoUpdate: false,
    strategies: [
      "directional shadow camera follows the player in 30 m steps",
      "shadow.needsUpdate driven by the follow step (autoUpdate stays false until the first follow step)",
      "terrain receives, structures and vegetation cast",
    ],
  },
  fog: {
    kind: "exp2",
    color: "#3c464d",
    density: 0.0012,
  },
  sky: {
    kind: "shader",
    description: "back-side sphere r=10000, zenith #162029 to horizon #444f57 with west glow #736555",
  },
  atmosphere: {
    notes: "overcast Adriatic dusk; EXP2 haze over the sea and karst slopes",
  },
  localEffects: [
    "terrain and vegetation shadow reception",
    "streamed terrain, structures and vegetation cells",
    "shared flashlight rig",
    "Adriatic sea surface (GoliOtokSeaWater: reflection/refraction captures, underwater lens)",
  ],
  notes: "Austere twilight, no daylight. Swimming/wading is owned by the shared terrain controller via the walker water volume.",
};

export const ST_KILDA_RENDERING_PROFILE: CaseRenderingProfile = {
  caseId: "case-15",
  label: "St Kilda field",
  postPreset: "st-kilda",
  post: {
    preset: "st-kilda",
    gradingOwner: EFFECTIVE_POST_PROFILE_REGISTRY,
    exposure: 1.0,
    colorSpace: "srgb",
  },
  lighting: {
    key: {
      id: "stkilda-twilight-light",
      kind: "directional",
      color: "#c3ccd4",
      intensity: 1.1,
      castsShadow: true,
      shadowMapSize: [2048, 2048],
    },
    ambient: [
      { id: "stkilda-hemisphere", kind: "hemisphere", intensity: 0.95 },
    ],
  },
  shadows: {
    type: "PCF",
    autoUpdate: false,
    strategies: [
      "directional shadow camera follows the player in 30 m steps",
      "shadow.needsUpdate driven by the follow step (autoUpdate stays false until the first follow step)",
      "terrain receives, structures and vegetation cast",
    ],
  },
  fog: {
    kind: "none",
    color: "#000000",
  },
  sky: {
    kind: "shader",
    description: "back-side sphere r=10000, zenith #131a20 to horizon #3e474d with west glow #6b6156",
  },
  atmosphere: {
    notes: "exposed Atlantic twilight; no fog, sea-mist or haze; sea and island stay clear",
  },
  localEffects: [
    "terrain and vegetation shadow reception",
    "streamed terrain, structures and vegetation cells",
    "shared flashlight rig",
    "North Atlantic sea surface (StKildaSeaWater: reflection/refraction captures, underwater lens)",
  ],
  notes: "Austere twilight, no daylight. Swimming/wading is owned by the shared terrain controller via the walker water volume.",
};

export const VILLA_EPECUEN_RENDERING_PROFILE: CaseRenderingProfile = {
  caseId: "case-11",
  label: "Villa Epecuén lagoon margin",
  postPreset: "villa-epecuen",
  post: {
    preset: "villa-epecuen",
    gradingOwner: EFFECTIVE_POST_PROFILE_REGISTRY,
    exposure: 1.0,
    colorSpace: "srgb",
  },
  lighting: {
    key: {
      id: "villa-morning-light",
      kind: "directional",
      color: "#c6d0d4",
      intensity: 1.0,
      castsShadow: true,
      shadowMapSize: [2048, 2048],
    },
    ambient: [
      { id: "villa-hemisphere", kind: "hemisphere", intensity: 1.0 },
    ],
  },
  shadows: {
    type: "PCF",
    autoUpdate: false,
    strategies: [
      "directional shadow camera follows the player in 30 m steps",
      "shadow.needsUpdate driven by the follow step",
      "terrain receives, structures and dead trees cast",
    ],
  },
  fog: {
    kind: "exp2",
    color: "#2f363b",
    density: 0.0013,
  },
  sky: {
    kind: "shader",
    description: "back-side sphere r=10000, zenith #161d22 to horizon #48525a with west glow #7a6f58",
  },
  atmosphere: {
    notes: "still pre-dawn over the salt lagoon; EXP2 haze flattens the far shore",
  },
  water: {
    surfaceY: 0,
    reflection: false,
    refraction: false,
    underwaterLens: false,
    notes:
      "Phase 1 depth-clipped shallow lake surface (VillaEpecuenLake): the mesh follows the real bed, fades to transparent at the waterline, and does not yet own Borovsko reflection/refraction captures",
  },
  localEffects: [
    "terrain, structure and vegetation shadow reception",
    "streamed terrain, building groups and vegetation cells",
    "shared flashlight rig",
    "shallow saline lake surface",
  ],
  notes:
    "Dark pre-dawn, no daylight. The lagoon margin is shallow brine; the shared terrain controller owns wading via the walker water volume.",
};

export const CASE_RENDERING_PROFILES: Record<string, CaseRenderingProfile> = {
  "case-03": BOROVSKO_RENDERING_PROFILE,
  "case-11": VILLA_EPECUEN_RENDERING_PROFILE,
  "case-04": WITTENOOM_RENDERING_PROFILE,
  "case-07": GEDI_RENDERING_PROFILE,
  "case-10": GOLI_OTOK_RENDERING_PROFILE,
  "case-15": ST_KILDA_RENDERING_PROFILE,
};
