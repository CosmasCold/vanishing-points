# Centralized rendering framework (Phases 4 and 4.1)

Phase 4 gave the renderer, its passes, its resources and its per-case identity a
single framework-level owner. Phase 4.1 moved the parts that can be scheduled
safely into that owner: pass execution order is now enforced, reflection targets
are acquired through the framework, and every render call is attributed to one
pass. The existing Three.js / React Three Fiber stack still draws every pixel,
and each case keeps its own water, fog, sky, lights and post-processing preset.

No case visual was redesigned. The matching-pose comparison below shows the
same output before and after Phase 4.1.

## Rendering architecture audit

| Responsibility | Current owner | Finding |
| --- | --- | --- |
| Renderer creation | Each case shell's `<Canvas gl onCreated>` plus `SharedPostProcessing` | Borovsko declared `NoToneMapping` / exposure `1.0`; Wittenoom declared `ACESFilmic` / `0.9`; the shared authority then set `NoToneMapping` / `1.08` in both. The declared values were dead. |
| Render loop | R3F `useFrame`; optional per-case collectors | One loop. The framework adds frame boundaries at priorities -1000, 0.5 and 2; it adds no render. |
| Renderer diagnostics | `BorovskoPerfCollector`, Wittenoom collectors, Archive collectors | Several collectors with different reset rules. Kept. The framework counts the same calls without double counting. |
| Shadow maps | `Canvas shadows`, `useShadowOptimization`, per-light settings | Borovsko: PCF, `autoUpdate` off, event-driven invalidation. Wittenoom: canvas PCF, moonlight in 30 m steps. Shadow draws happen inside a scene render, so they cannot be separated from it. |
| Water | `BorovskoReservoirWater` | Owns reflection, refraction, runoff and the underwater lens. Reflection is now framework-owned; the other two targets stay case-owned with identical options. |
| Reflections / refractions | Same water component | Reflection 0.8x viewport capped at 1024x576; refraction at capped DPR; separate runoff capture. No shared equivalent existed; none was invented. |
| Environment maps / sky | `BorovskoEnvironment` HDRI; Wittenoom shader night sky | Case identity; retained. |
| Fog / atmosphere | Borovsko linear fog and volumetric mist; Wittenoom EXP2 fog | Distinct models with different units and colours; retained. |
| Post-processing | `SharedPostProcessing` with `POST_PROFILES` | One composer per scene. The second registry (`PostProcessProfiles.ts`) was never imported by a renderer. It is now marked deprecated and guarded by a test. |
| Depth of field / motion blur | `SharedPostProcessing`, `UnifiedSensorGradePass` | DoF is opt-in per case; motion blur is part of the grade pass. Unchanged. |
| Underwater lens | `BorovskoReservoirWater` | Case-owned full-screen lens; declared as an overlay pass. |
| Render targets | Water component, `TemporalAntiAliasing`, `GpuEyeAdaptation`, Archive instruments | Water's reflection target is framework-owned; refraction and runoff remain case-owned. Others keep their owners. |
| Shader warm-up | `ScenePrecompileWarmup`, case warm-ups | Unchanged. |
| Case pipelines | Borovsko water/shell; Wittenoom terrain/streaming shell | Integrated through the binding and profile registry. |

## Orchestration

### Frame schedule

One `useFrame` clock drives the schedule. Priorities are part of the contract:

| Priority | Work | Owner | Enforcement |
| --- | --- | --- | --- |
| -1000 | `beginFrame()` | Framework binding | Resets executed/skipped sets, clears violations, opens attribution. Only the active renderer drives frame state. |
| 0 | Water captures: reflection, refraction, runoff | `BorovskoReservoirWater` through `runPass("water:borovsko:captures")` | The framework checks the resolved order, duplicates and dependencies. A refused call does not run and is recorded. |
| 0.5 | `claimComposite()` | `SharedPostProcessing` | Closes the pre-render window. A required framework pass that has not run becomes a violation. Claims the `composite` telemetry bucket. |
| 1 | Scene + shadow maps + all post effects | `EffectComposer` (local) | R3F skips its default render while the composer owns priority 1. The composer's call order is unchanged. |
| 2 | `endFrame()` | Framework binding | Verifies required passes and the composite claim, then publishes frame and cumulative totals. |

The stage order is `environment → shadow → reflection → refraction → scene →
post → overlay`. Declared dependencies refine it. A cycle or missing dependency is
reported by `resolvePasses`, never hidden by reordering.

### What runs centrally, and what stays local

Central (moved in 4.1):

- **Water reflection, refraction and runoff captures.** They are one callable
  step (`water:borovsko:captures`) registered with `execution: "framework"` and
  `maySkip: true`. The framework runs it at priority 0 and refuses a duplicate or
  late call. The step runs the same code as before.
- **Frame boundaries and schedule verification.**
- **Target acquisition for the reflection buffer.**

Local, with an explicit contract:

- **Main scene, shadow maps, post effects and final compositing.** They run
  inside `EffectComposer` at priority 1. The framework cannot split a composer
  render into scene and effect sub-calls without instrumenting the effect library
  and adding a pass, which the brief forbids. The contract is: claim the composite
  before composer work, and end the frame after it. `claimComposite` and
  `endFrame` enforce that sequence and report a frame that ends without a claim,
  or a claim made before a required capture.
- **Wittenoom has no executable framework pass.** Its schedule is the composite
  claim only. This is recorded, not inferred.
- **Water surface and underwater lens.** They are scene meshes, not separate
  render operations. They are declared as local pass nodes for order and
  diagnostics.

`runPass` returns false instead of silently reordering when a pass is unknown, is
declared local, runs twice, runs after a later pass, or misses a framework
dependency. `skipPass` records why an optional pass was absent. `endFrame`
reports any required pass that did not run.

## Resource ownership model

| Class | Resource | Owner | Lifecycle |
| --- | --- | --- | --- |
| Framework-owned | Borovsko reflection `WebGLRenderTarget` | `RenderingFramework` by id `water:borovsko:reflection` | `acquireTarget` creates or reuses; resize disposes and replaces; release disposes on the last reference; case teardown force-releases. |
| Case-owned | Borovsko refraction target and its depth texture | `BorovskoReservoirWater` | Created in `useMemo`, disposed on unmount, registered for accounting only. |
| Case-owned | Borovsko runoff target | `BorovskoReservoirWater` | Created once at 1x1, resized while runoff is active, disposed on unmount. |
| Shared, reference-counted | Targets acquired by id and size | Framework | Same id and size returns the same object and increments the count. Release decrements; disposal happens at zero. |
| Frame-scoped temporary | None today | n/a | The API supports release with or without disposal; no pass currently needs a per-frame temporary. |
| Composer-owned | Effect composer buffers | `@react-three/postprocessing` | Unchanged, including resize handling. |

Validation covered by tests and the live run:

- **Allocation and disposal:** factory options match the previous allocation;
  the old target is disposed on resize.
- **Reference counting:** duplicate acquisition returns the same target and
  increments the count; release keeps it alive until the last reference.
- **Duplicate acquisition:** React StrictMode acquires the reflection target
  twice, so the live count is 2. The water cleanup releases every reference it
  holds; the live remount check shows three targets, not four.
- **Case switching:** teardown removes the case's targets and passes; the next
  case registers one copy.
- **Resize:** at 1000x640 the reflection target becomes 800x512 and refraction
  1000x640; restoring 1280x720 returns reflection to 1024x576. No duplicate ids.
- **Failed initialization:** a throwing factory increments `targetFailures`,
  leaves the registry empty and rethrows.
- **Unmount and remount:** repeated Wittenoom/Borovsko travel leaves exactly
  three targets and one copy of each pass.
- **No stale references:** registry counts and ids were checked after every step.

`replaceOnResize` is set only for the single-owner reflection id. It drops all
references to the old allocation, including the StrictMode duplicate lease.
Without it, a resize with two references is refused rather than corrupting a
shared buffer.

## Post-processing registry reconciliation

Two registries described the same cases. `SharedPostProcessing` resolves every
mounted composer from `POST_PROFILES` in its own module; no renderer imported
`PostProcessProfiles.ts`. The only two imports (St Elmo and Bodie) were unused:
both composers pass `preset` instead. The legacy values never affected a pixel.

The intended source of truth is therefore
`POST_PROFILES in components/shared/SharedPostProcessing.tsx`. The legacy file is
kept as historical data, marked deprecated, and a test scans every source folder
to prove no renderer imports it. `lib/rendering/postProfileAudit.ts` records every
discrepancy that matters.

| Case | Field | Effective (used) | Legacy (unused) |
| --- | --- | --- | --- |
| Borovsko | exposure / contrast / saturation | 0.88 / 1.10 / 1.00 | 1.10 / 1.08 / 1.06 |
| Borovsko | bloom intensity / threshold | 0.10 / 1.0 | 0.20 / 0.40 |
| Borovsko | noir vignette | 0.22 | 0.20 |
| Borovsko | shadow / midtone / highlight tint | `0.94,0.96,1.02` / `0.99,1.02,0.98` / `1.08,1.04,0.94` | `0.94,0.97,1.02` / `0.98,1.01,0.99` / `1.06,1.03,0.96` |
| Wittenoom | contrast / saturation | 1.08 / 0.92 | 1.05 / 0.88 |
| Wittenoom | grain / dither / lens smudge / noir | 0.018 / 0.95 / 0.035 / 0.22 | 0.038 / 0.024 / 0.025 / 0.15 |
| Wittenoom | AO radius / intensity / half-res | 1.2 / 1.65 / true | 1.8 / 1.4 / false |
| Wittenoom | bloom intensity | 0.20 | 0.28 |
| Wittenoom | chromatic aberration offset | 0.00014 | 0.0006 |
| Wittenoom | shadow / midtone / highlight tint | `0.92,0.95,1.02` / `1.01,0.99,0.95` / `1.08,1.04,0.92` | `0.08,0.10,0.14` / `0.95,0.92,0.88` / `0.98,0.96,0.92` |
| St Elmo | exposure / contrast / bloom threshold | 1.08 / 1.12 / 0.80 | 1.06 / 1.10 / 0.36 |
| St Elmo | chromatic aberration offset / noir | 0.00012 / 0.24 | 0.00055 / 0.22 |
| Bodie | contrast / bloom threshold | 1.14 / 0.80 | 1.12 / 0.38 |
| Bodie | chromatic aberration offset / noir | 0.00012 / 0.24 | 0.00050 / 0.22 |

The legacy entries also carry lens distortion, SSR, volumetric light, contact
shadows, DoF, TAA and eye adaptation data. The shared profile type never read
those fields for these cases, so they are recorded as legacy-only, not merged.
Depth of field, motion blur, colour grading and exposure were not changed.

Archive is out of scope for Phase 4.1 and was not inspected for integration.

## Telemetry

Every `renderer.render` call is attributed to the innermost active pass. The
binding's wrapper reads the delta of `renderer.info` around the call and handles
both `autoReset` modes, so a composer that resets per render is still counted
correctly. The frame total is the sum of the calls; each call lands in exactly one
bucket.

Per frame (`frame`):

| Field | Meaning |
| --- | --- |
| `passes[]` | `water:borovsko:captures`, `water:borovsko:reflection`, `water:borovsko:refraction`, `water:borovsko:runoff`, `composite`; skipped passes have zeroes and a reason. |
| `drawCalls`, `triangles` | Frame totals from all render calls. Equal to the sum of the buckets plus `unattributed`. |
| `unattributed` | Calls outside every pass. Zero in the live run. |
| `programs`, `frameMs` | Program count and R3F frame interval, not GPU time. |

Cumulative (`totals.passes[id]`): draw calls, triangles, summed render-call time
and frame count since the renderer attached. Cumulative fields are never mixed
with the latest frame.

Not isolatable:

- **Shadow rendering.** Shadow map draws happen inside a scene render. On Borovsko
  they are included in the capture bucket when the capture triggers a shadow
  update, and in `composite` for the main view. There is no separate shadow count.
- **Main scene vs post-processing.** The composer renders scene and effects in one
  priority-1 callback. Both are in the `composite` bucket. Splitting them would
  need a render pass or effect instrumentation, which the brief forbids.
- **Environment captures.** The only environment-style captures in these cases are
  the Borovsko water captures; Wittenoom has none. They are labelled as water.

These are headless, software-rendered numbers. They show correctness, not GPU
performance.

## Framework API

| Area | API | Notes |
| --- | --- | --- |
| Renderer configuration | `attachRenderer`, `applyRendererConfiguration`, `getConfiguration` | Tone mapping, exposure, colour space, DPR cap, shadow type. Values equal the former effective output. |
| Pass graph | `registerPass`, `resolvePasses`, `unregisterOwner` | Stage, dependencies, execution mode, skip policy. Cycles and missing dependencies are reported. |
| Scheduling | `beginFrame`, `runPass`, `skipPass`, `claimComposite`, `endFrame` | Order, duplicate and dependency enforcement; required-pass and composite verification. |
| Attribution | `beginPass`, `endPass`, `noteRenderCall` | Innermost pass owns the call; nested passes are supported. |
| Render targets | `registerTarget`, `acquireTarget`, `releaseTarget`, `releaseCaseTargets`, `getTarget` | Reuse by id and size; reference counts; resize replacement; failure accounting. |
| Case profiles | `registerProfile`, `getProfile`, `enterCase` | One profile per case; switching replaces, never accumulates. |
| Diagnostics | `snapshot`, `publishDiagnostics` | `window.__vpRendering.snapshot.schedule` exposes executed, skipped, composite claim and violations. |

Singleton: `globalThis` under `Symbol.for("vp.renderingFramework.v1")`, so a
second bundle chunk or HMR re-evaluation reaches the same owner.

`components/shared/RenderingFrameworkBinding.tsx` mounts once per case Canvas. It
registers the renderer, profile and scene/shadow declarations, wraps
`renderer.render` for frame totals and attribution, opens the frame at priority
-1000, and closes it at priority 2. Only the active renderer drives frame state.

`components/shared/useRenderingFrameworkPasses.ts` declares the composer's active
effects. The composer keeps its own order and objects.

## Case rendering profiles

`lib/rendering/caseRenderingProfiles.ts` describes post preset, grading owner,
exposure, key light and shadow size, shadow strategy, fog, sky, atmosphere, water
and local effects.

| Case | Post preset | Fog | Sky | Shadows | Water |
| --- | --- | --- | --- | --- | --- |
| Borovsko `case-03` | `borovsko` | linear `#263647` / 0.0036, underwater lerp | HDRI environment | PCF, cached, event-invalidated | reflection + refraction + underwater lens + runoff, surface `-6.5` |
| Wittenoom `case-04` | `wittenoom` | EXP2 `#11161b` / 0.000065 | shader gradient sphere | PCF, 2048 moonlight, follow-step updates | none |

The Archive is deliberately not registered. `CASE_RENDERING_PROFILES["archive"]`
is `undefined` and a test asserts it.

## Integration

### Borovsko

- `BorovskoShell` mounts the binding (`caseId="case-03"`).
- `BorovskoReservoirWater` wraps its capture block in
  `runPass("water:borovsko:captures")`, brackets reflection, refraction and runoff
  for telemetry, and acquires the reflection target through the framework with
  `replaceOnResize: true`. Refraction and runoff stay case-owned.
- Declared order: captures → reflection → refraction → surface, with runoff and
  the underwater lens at the overlay stage. Pass order is checked live.
- Shaders, target sizes, visibility toggles and disposal order are unchanged.

### Wittenoom

- `WittenoomShell` mounts the binding (`caseId="case-04"`).
- No executable pass. The frame records the composite claim and no violations.
- Streamed terrain and vegetation remain the same renderers.

### Shared post-processing

`SharedPostProcessing` reads renderer configuration from the framework, claims the
composite before the composer's priority-1 callback, declares its active effects,
and otherwise composes the same objects in the same order.

## Results

### Automated tests

- `rendering-framework.test.mjs` — **12/12 pass**: singleton, renderer
  configuration, pass ordering and problems, duplicate registration, target
  reuse/counting/release, scoped teardown, profile identity and switching, frame
  vs cumulative totals, pass-cost clearing, renderer attach/detach.
- `rendering-scheduling.test.mjs` — **11/11 pass**: enforced order and duplicate
  refusal, missing dependency refusal, optional vs required skip, early composite
  claim, single attribution and bucket-sum invariant, unattributed calls, duplicate
  acquisition, resize replacement and disposal, failed allocation, teardown, post
  audit and no legacy imports.
- Total focused rendering tests: **23/23**.
- Full `npm test`: see the regression section below.

### Live verification

`node scripts/verification/verify-rendering-orchestration.mjs` — **17/17 checks
pass** on the dev server (headless Chromium, 1280x720, software-rendered).

| Check | Live result |
| --- | --- |
| Wittenoom schedule | composite claimed, no violations, no executable pass |
| Wittenoom telemetry | 81 calls, 81 in buckets, 0 unattributed |
| Wittenoom cumulative | composite totals grow; frame and session stay separate |
| Borovsko captures | `water:borovsko:captures` executes before composite |
| Water telemetry | reflection 545 calls, refraction 542 calls at the reservoir pose |
| Frame invariant | 1,776 calls, 1,776 in buckets, 0 unattributed |
| Reflection target | framework-owned, one registry entry, count 2 from StrictMode |
| Resize 1000x640 | reflection 800x512, refraction 1000x640, no duplicates, no failures |
| Resize restore | reflection 1024x576 |
| Underwater | captures scheduled, no violations |
| Camera movement | frames advance, schedule clean |
| Two switch cycles | 3 targets, one copy of each pass, clean schedule |
| Archive | still not registered |

The pre-existing Phase 4 script (`verify-rendering-runtime.mjs`) also passes,
**18/18**, against the same framework and pass ids.

### Visual comparison

Before = Phase 4 state (pre-4.1). After = Phase 4.1. Same server, viewport,
poses and diagnostics.

| Pose | Mean luma before → after | Mean absolute difference | Pixels changed >16/255 |
| --- | --- | --- | --- |
| Wittenoom arrival | 13.50 → 13.51 | 0.06 / 255 | 0.03% |
| Wittenoom town | 8.60 → 8.55 | 0.05 / 255 | 0.00% |
| Borovsko reservoir | 3.82 → 3.36 | 0.79 / 255 | 0.13% |

All three are inside tolerance (luma ±1.2, mean difference ≤6/255, changed
pixels ≤8%). The difference is animated water, mist and vegetation at different
capture moments. Captures are in `artifacts/captures/phase4-before/` and
`artifacts/captures/phase4.1-after/`.

Compatibility checks covered scene load, camera movement, water and underwater
views, travel/streaming transitions, case switching, window resizing (1000x640 and
back), and repeated mounting. No quality setting was reduced.

## Limits

- **Archive is not integrated.** Its rollback and rendering path are untouched.
- **Main scene, shadows and post work are one local composite.** They cannot be
  split without a new pass; the telemetry reports them together and says so.
- **Shadow draws are not separately countable** with the current renderer APIs.
- **Frame time is the R3F interval**, not measured GPU time. The live numbers are
  software-rendered.
- **Post effects stay inside the composer.** The framework verifies the composite
  boundary, not the order of individual effects. Effect order is declared and
  unchanged.
- **StrictMode duplicate acquisition** leaves a live count of 2 for the reflection
  target. Cleanup releases every reference; the UI shows no leak, but the count is
  not reduced to 1.
- **Two post registries still exist on disk.** The legacy one is deprecated and
  provably unimported; it is not deleted because the project rules forbid source
  deletion without an explicit request.
- **Per-pass time** is summed render-call time, not GPU execution time.
