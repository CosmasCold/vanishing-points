# Rendering and performance

## Render stack

One `Canvas` in `components/shell/GameShell.tsx` hosts every scene. Shared
rendering modules in `components/shared/`:

| Module | Role |
| --- | --- |
| `SharedPostProcessing.tsx` | Effect composer mounted by environments |
| `PostProcessProfile(s).ts` | Authored grade/bloom/SSAO profiles (`PostProcessProfiles.ts` is deprecated and unimported) |
| `RobustBloom.ts` | Bloom used by the Archive and cases |
| `PerceptualSmaa.ts` | SMAA resolve |
| `TemporalAntiAliasing.tsx` | TAA path |
| `UnifiedSensorGradePass.tsx` | Camera-sensor grade |
| `ScreenSpaceReflection.tsx`, `RadialLensDistortion.tsx`, `VolumetricLightScattering.tsx` | Optional effects |
| `ScenePhotographicFinish.tsx`, `GpuEyeAdaptation.ts`, `EyeAccommodation.ts` | Photographic finish |
| `ScenePrecompileWarmup.tsx` | Shader prewarm before first frame |

Phases 4 and 4.1 add `lib/rendering/RenderingFramework.ts` (renderer
configuration, enforced frame schedule, target ownership, case profiles and
per-pass telemetry) and a compatibility binding per integrated case. See
[rendering-framework.md](rendering-framework.md). Existing cases that are not
integrated keep rendering exactly as before.

Telemetry separates the Borovsko water captures (reflection, refraction, runoff)
from the composite bucket. Shadow maps and the main scene render inside the
composer and cannot be isolated; they are reported with the composite. Frame
values and cumulative session values are separate fields. These are
software-rendered correctness numbers, not GPU performance.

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

### Archive subscene trial (2026-12-06)

Native lighting remains authoritative. The rejected hybrid production integration
is retained on `archive-hybrid-phase3-reference-2026-12-06`; normal gameplay uses
the native renderer. `?archiveSubscenes=1` enables the unfinished lifecycle trial.
It is not accepted for rollout to the remaining six regions.

The eight boundaries are Carrel/Repository, east corridor with its rooms, west
corridor with its rooms, stairwell, General Archives, Restricted Records and
Administration, Basement, and Observatory/attic. Only the first two have managed
residency. Ambient illumination, environment reflections, player, camera,
postprocessing, audio, interaction management and persisted gameplay state remain
in the shared Archive layer. Exact native fixtures remain available across a
boundary when they contribute to neighboring lighting or shadows.

The manager tracks Unloaded, Loading, Preparing, Ready, Active, Retained and
Released states. Preparation uses the existing Archive scheduler and native
shader implementation, with bounded submission and explicit readiness. Glazed
portals retain both sides; opaque doors and architectural occlusion can release
the remote region after a grace period. There is no ordinary transition screen
or input barrier.

Released regions are detached from the render scene and evict unshared GPU
geometry and textures. Their CPU object construction and loader source cache are
retained for reuse; this is not a claim of CPU-memory reclamation. Native program
and shader-stage leases preserve already-created compatible programs until the
Archive itself exits. Shared resources and retained native fixtures are excluded
from region disposal. All leases are released on Archive teardown.

Verification uses [the lifecycle harness](../../scripts/performance/archive-subscene-lifecycle.mjs)
and the fixed-pose capture harness below. Run managed and fallback measurements
against the same production build, viewport and fresh browser profile. Older
servers and their startup timings are not a valid comparison. Geometry byte
counters describe source ArrayBuffers, not measured GPU allocation savings.
Acceptance still requires matched native captures, repeat traversal without
unexpected program creation, expedition departure/return, and demonstrated
performance benefit. Existing closed-room cold preparation and return stalls
must be reported rather than hidden by the functional harness's pass status.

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
- Case 14 (Voron) performance history: `docs/environments/case14/PERFORMANCE_BASELINE.md`
  and `docs/performance/`.
