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

export const CASE_RENDERING_PROFILES: Record<string, CaseRenderingProfile> = {
  "case-03": BOROVSKO_RENDERING_PROFILE,
  "case-04": WITTENOOM_RENDERING_PROFILE,
};
