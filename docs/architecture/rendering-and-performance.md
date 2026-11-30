# Rendering and performance

## Render stack

One `Canvas` in `components/shell/GameShell.tsx` hosts every scene. Shared
rendering modules in `components/shared/`:

| Module | Role |
| --- | --- |
| `SharedPostProcessing.tsx` | Effect composer mounted by environments |
| `PostProcessProfile(s).ts` | Authored grade/bloom/SSAO profiles |
| `RobustBloom.ts` | Bloom used by the Archive and cases |
| `PerceptualSmaa.ts` | SMAA resolve |
| `TemporalAntiAliasing.tsx` | TAA path |
| `UnifiedSensorGradePass.tsx` | Camera-sensor grade |
| `ScreenSpaceReflection.tsx`, `RadialLensDistortion.tsx`, `VolumetricLightScattering.tsx` | Optional effects |
| `ScenePhotographicFinish.tsx`, `GpuEyeAdaptation.ts`, `EyeAccommodation.ts` | Photographic finish |
| `ScenePrecompileWarmup.tsx` | Shader prewarm before first frame |

Archive-specific rendering lives in `components/archive/`: `ArchivePostProcessing`,
`ArchiveEnvironmentProbe`, `ArchiveIndirectLighting`, `room/ArchiveSurfaceResponse.ts`,
`room/ArchiveWoodFinish.ts`, `room/ArchiveZoneCulling.ts`, `shaders/`.

## Materials and lighting rules

- Wood is described by role in `ArchiveWoodFinish.ts`
  (`panel` / `trim` / `desk` / `floor`) with per-material jitter.
  `ArchiveSurfaceResponse.ts` applies those targets only to wood; non-wood
  materials keep their authored values, and glass/textile are excluded.
- Do not reintroduce global roughness/clearcoat amplifiers.
- Frosted glass, textiles, CRT surfaces and painted metal own their values in
  `PhysicalMaterialFinish.ts` and the case material modules.
- Lighting is baked into authored light rigs per environment; shared helpers are
  `ArchiveIndirectLighting.tsx`, `components/shared/ContactShadowsEffect.tsx`,
  `hooks/useShadowOptimization.ts`.

## Performance baseline

Measurement harness: `scripts/performance/archive-realism-shots.mjs` captures 19
fixed Archive poses into an output directory, writes per-pose summary JSON
(triangles, draw calls, shader programs, mean luma) and a contact sheet.

Reference values (1280×720, warm dev server):

| Pose | Mean luma |
| --- | ---: |
| Carrel map wall | 25.4 |
| Archive entry | 13.1 |
| Carrel sconce | 22.7 |
| Repository desk | 18.8 |
| Repository doors | 16.9 |
| Repository east | 13.5 |
| Repository west | 15.7 |
| Records room | 11.6 |
| Stairwell | 5.3 |

Shader programs: **413**. Interaction blur is intentionally absent (DOF
disabled; `--vp-interaction-backdrop` removed).

Rules:

- Structural work must not change these numbers beyond ±1.2 luma and must not
  change triangle/draw-call counts.
- Any visual or performance change requires before/after captures in
  `artifacts/captures/` and a note in the commit message.
- Benchmark scripts: `scripts/performance/` (`archive-*`, `voron-*`,
  `flashlight-*`). Voron probes are diagnostics, not gates.
- Case 14 (Voron) performance history: `docs/cases/case14/PERFORMANCE_BASELINE.md`
  and `docs/performance/`.
