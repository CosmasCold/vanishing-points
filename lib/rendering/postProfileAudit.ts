/**
 * Post-processing profile audit (Phase 4.1).
 *
 * Two registries used to describe the same cases:
 *
 *  - `POST_PROFILES` inside `components/shared/SharedPostProcessing.tsx`
 *  - `components/shared/PostProcessProfiles.ts`
 *
 * `SharedPostProcessing` resolves every mounted composer from the first one.
 * The second file was not imported by any renderer: the only imports (StElmo and
 * Bodie) were unused and their composers passed `preset` instead. Its entries
 * therefore never affected a pixel, but they disagreed with the effective values
 * and invited a future merge that would change the look.
 *
 * The legacy file stays in the tree as historical data, marked deprecated. No
 * renderer imports it. This module records what the discrepancies were, so the
 * decision is reviewable, and names the one effective source of truth.
 *
 * Archive is intentionally out of scope for Phase 4.1.
 */

export const EFFECTIVE_POST_PROFILE_REGISTRY =
  "POST_PROFILES in components/shared/SharedPostProcessing.tsx";

export interface PostProfileAudit {
  caseId: string;
  preset: string;
  effectiveRegistry: string;
  /** Values the mounted composer reads today. */
  effective: Record<string, string | number>;
  /** Values from the unused PostProcessProfiles.ts entry. */
  legacy: Record<string, string | number>;
  /** Present only in the legacy entry; the shared profile type never read it. */
  legacyOnly: readonly string[];
}

export const POST_PROFILE_AUDIT: readonly PostProfileAudit[] = [
  {
    caseId: "case-03",
    preset: "borovsko",
    effectiveRegistry: EFFECTIVE_POST_PROFILE_REGISTRY,
    effective: {
      exposure: 0.88,
      contrast: 1.1,
      saturation: 1.0,
      "bloom.intensity": 0.1,
      "bloom.luminanceThreshold": 1.0,
      noirVignetteStrength: 0.22,
      shadowTint: "0.94,0.96,1.02",
      midtoneTint: "0.99,1.02,0.98",
      highlightTint: "1.08,1.04,0.94",
    },
    legacy: {
      exposure: 1.1,
      contrast: 1.08,
      saturation: 1.06,
      "bloom.intensity": 0.2,
      "bloom.luminanceThreshold": 0.4,
      noirVignetteStrength: 0.2,
      shadowTint: "0.94,0.97,1.02",
      midtoneTint: "0.98,1.01,0.99",
      highlightTint: "1.06,1.03,0.96",
    },
    legacyOnly: [
      "lensDistortion",
      "ssr",
      "volumetricLight",
      "contactShadows",
      "depthOfField",
      "taa",
      "eyeAccommodation",
    ],
  },
  {
    caseId: "case-04",
    preset: "wittenoom",
    effectiveRegistry: EFFECTIVE_POST_PROFILE_REGISTRY,
    effective: {
      exposure: 0.95,
      contrast: 1.08,
      saturation: 0.92,
      grainIntensity: 0.018,
      ditherIntensity: 0.95,
      lensSmudgeIntensity: 0.035,
      noirVignetteStrength: 0.22,
      "ao.aoRadius": 1.2,
      "ao.intensity": 1.65,
      "ao.halfRes": "true",
      "bloom.intensity": 0.2,
      "chromaticAberration.offset": "0.00014,0.00014",
      shadowTint: "0.92,0.95,1.02",
      midtoneTint: "1.01,0.99,0.95",
      highlightTint: "1.08,1.04,0.92",
    },
    legacy: {
      exposure: 0.95,
      contrast: 1.05,
      saturation: 0.88,
      grainIntensity: 0.038,
      ditherIntensity: 0.024,
      lensSmudgeIntensity: 0.025,
      noirVignetteStrength: 0.15,
      "ao.aoRadius": 1.8,
      "ao.intensity": 1.4,
      "ao.halfRes": "false",
      "bloom.intensity": 0.28,
      "chromaticAberration.offset": "0.0006,0.0006",
      shadowTint: "0.08,0.10,0.14",
      midtoneTint: "0.95,0.92,0.88",
      highlightTint: "0.98,0.96,0.92",
    },
    legacyOnly: ["lensDistortion"],
  },
  {
    caseId: "case-01",
    preset: "stElmo",
    effectiveRegistry: EFFECTIVE_POST_PROFILE_REGISTRY,
    effective: {
      exposure: 1.08,
      contrast: 1.12,
      "bloom.luminanceThreshold": 0.8,
      "chromaticAberration.offset": "0.00012,0.00012",
      noirVignetteStrength: 0.24,
    },
    legacy: {
      exposure: 1.06,
      contrast: 1.1,
      "bloom.luminanceThreshold": 0.36,
      "chromaticAberration.offset": "0.00055,0.00055",
      noirVignetteStrength: 0.22,
    },
    legacyOnly: [
      "lensDistortion",
      "ssr",
      "volumetricLight",
      "contactShadows",
      "depthOfField",
      "taa",
      "eyeAccommodation",
    ],
  },
  {
    caseId: "case-02",
    preset: "bodie",
    effectiveRegistry: EFFECTIVE_POST_PROFILE_REGISTRY,
    effective: {
      exposure: 1.06,
      contrast: 1.14,
      "bloom.luminanceThreshold": 0.8,
      "chromaticAberration.offset": "0.00012,0.00012",
      noirVignetteStrength: 0.24,
    },
    legacy: {
      exposure: 1.06,
      contrast: 1.12,
      "bloom.luminanceThreshold": 0.38,
      "chromaticAberration.offset": "0.00050,0.00050",
      noirVignetteStrength: 0.22,
    },
    legacyOnly: [
      "lensDistortion",
      "ssr",
      "volumetricLight",
      "contactShadows",
      "depthOfField",
      "taa",
      "eyeAccommodation",
    ],
  },
];
