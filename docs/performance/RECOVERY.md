# Rendering recovery log — 2026-11-09

## Preserved state
Before recovery edits, saved a 10,329,126,912-byte project archive outside the repository at `C:/Users/gfrei/OneDrive/Desktop/vanishing-points-recovery-20261109/project.tar`. It includes tracked, untracked and ignored project contents, including assets and previous diagnostic evidence. Exclusions: reproducible `node_modules`, `.next`, and `.git`. Git history is separately preserved in `history.bundle`; tracked working and staged changes in `working-tree.patch` and `index.patch`; inventory in `status.txt`. No reset, stash application or discarded changes. HEAD: `10461cd`. Existing changes cannot reliably be attributed to individual agents from Git metadata.

## Live baseline
Chrome DevTools MCP connected to user-requested http://localhost:3000. Archive entered through UI. Dense cyan/magenta/white speckles reproduced on ceiling, shelving, desk and chair. Browser warning stack identifies CarrelPlaque material construction in ArchiveCarrelZone. Composer contains a disabled abstract SensorResolveBoundary pass. Its inherited render method throws `Render method not implemented!`; the reported exception has not yet occurred in this fresh session, so the actual gameplay caller remains unconfirmed. No shader link errors observed yet.

Temporary isolation: removing the scene environment map does not remove speckles (increases their coverage); restored afterward. This excludes environment lighting alone as sufficient cause. Further isolation in progress. No rendering signoff or performance acceptance claimed.

## Confirmed repairs in this continuation
- Shared grade: signed TPDF dither can produce negative near-black RGB. Highlight shoulder used negative luminance divided by positive epsilon; multiplying signed RGB by that negative, large ratio generated false bright cyan/magenta/white pixels. Restoring only dither reproduced the corruption. Clamp the shoulder's radiance input to nonnegative values. Keep dither, grain, bloom, exposure, lighting and all optical effects enabled. This defective shoulder is absent from HEAD; current uncommitted authorship is not attributable from Git.
- Composer: replaced the disabled abstract `Pass("SensorResolveBoundary")` with the installed `EffectGroup`, which owns a real `EffectPass`. The original pass's inherited render method throws the reported exception when called. No natural recurrence or historical caller stack was captured in this fresh browser session; do not present this source finding as a captured historical exception stack. The replacement preserves explicit bloom-before-grade resolution and eliminates that abstract pass from the runtime graph.
- Plaque: browser stack locates the undefined-map warning in CarrelPlaque. Use `null` until its deferred CanvasTexture exists; retain the intended texture afterward. Fresh navigation no longer reports this warning.
- Collision: camera chose Repository branch using proposed Z, jumping from the Carrel side past a closed divider. Select side by current position at the physical Z=6 divider; enforce the Repository-side 6.05 clearance consistently. Repeated approaches tested from both sides; open doorway passes, wall outside opening blocks.
- PMREM lifetime: remove global caching of a final texture whose owning target was disposed on exit; preserve/dispose the initial fallback target instead of losing its ownership. All environment targets now belong to one entry/renderer.
- Shader scheduling: production trace found separate 14.015 s and 10.485 s RunTasks during cube/final environment preparation. CPU profiles include shader-source generation/unrolling and first-use uniform/program queries. `compileAsync` performs its submission synchronously. Yield submission in 6 ms/16-object slices using original renderables and original scene lighting context, preserving parallel compilation. A diagnostic serial-await version was rejected after excessive loading latency. No private renderer patches or geometry/lighting reduction.
- Readiness: await actual final PMREM shader variant and a rendered frame; permit cube faces through the loading gate while holding only the main-camera view. The earlier ready timestamp preceded large probe tasks and was not a stable-playability measurement.
- Renderer accumulation: two production Archive→St. Elmo cycles retained both outgoing Archive renderers after heap snapshots. Heap path: module-level Records Room brass material → dispose listener array → Three renderer closure. The delayed traversal runs after React removes scene children; primitive meshes/module resources survive. Added reference-counted ownership of all persistent Records Room materials/geometries, disposing GPU associations/listeners after the final owner exits while preserving original source arrays/material recipes. Post-fix browser verification pending.

## Measurements so far
Fixed-pose production diagnostic A/B changes only the shoulder formula, with all effects enabled, DPR 1.5, canvas 1554×1275, FOV 47, logical position (0.9,1.9484,4.2), yaw/pitch 0.211/-0.055, two 8-second captures, trace/GPU query profiling off. Broken/fixed: 219/219 draw calls; 534860/534860 triangles; renderer CPU median 4.4/4.4 ms; frame P95 18.3/18.3 ms; P99 18.4/18.3 ms. Median cadence 18.0/12.3 ms is refresh-quantized and not a demonstrated sustained speedup. Separate fixed GPU sample: median14.77, P95 15.22, P99 15.48 ms (388 resolved observations, profiling overhead applies).

Matched production screenshots, excluding HUD/footer, contain cyan threshold pixels 2191→0 and magenta78→1. Threshold counts are supporting evidence, not an exhaustive visual correctness metric. Full pipeline restored after each diagnostic.

Yielded production entry: readiness55.15s (new stricter criterion), critical warmup17.44s, cube interval17.35s, final-environment warmup14.82s. Intervals overlap and must not be added. Longest observed task1.503s, initial upload/PMREM tasks0.951/0.846s. This remains slow; comparison with old9.48s ready timestamp is invalid because it exposed later14s/10.5s stalls. No cold-cache performance acceptance claimed.

Development screenshots sampled all four environments; additional production screenshots sampled the Archive; no colored speckles or shader-link errors in sampled views. Case-wide navigation/visual signoff remains incomplete. Existing FBX unsupported-map warnings and a St. Elmo404 were observed. No new cinematic feature tuning was performed during recovery.


## Photographic request continuation
User approved photographic grading/movement and spatial/specular AA while keeping
texture assets unchanged. Source snapshot before this request is in
`vanishing-points-recovery-20261109/visual-request/source.tar` plus `before.patch`.
New finish/motion/wind modules, restrained reference grade, supported4×HDR MSAA,
SMAA Ultra and derivative GGX filtering are implemented; see latest REPORT section.
No temporal AA/reprojection claim.29 tests and production build pass. Matched
production AA diagnostic costs about2.54ms median GPU at1695×1275 with identical
225draws/535020triangles. All264 sampled Archive standard/physical materials are
filtered. Bodie shader declaration/uniform defect found during actual rendering
and repaired; fresh production programs report no shader failures.

PMREM placeholder layout now matches the final128cube; prepared production entry
13.11s/max long task362ms in one sample, versus earlier55.15s/max1.503s; caches
prevent treating this as a controlled cold-load speedup. Entry after cases38.88s.
Moving-view renderer stalls12.28s/37.27s remain confirmed. Renderer retention
also remains after targeted cache disposal, with later heap paths through Fiber
state/engine callbacks. No leak-free or full navigation/visual signoff. No further
speculative enhancements should obscure these open acceptance issues.

## Coherence implementation in progress
User extended authorization to all scenes, AW2/RE4-inspired realism, common outdoor
flashlight/model with lens-correct origin, all Carrel sconce/ceiling/cabinet anchors.
Snapshot before edits: external recovery directory `coherence/source.tar` and
`before.patch`. No texture asset changes. Current changes not yet final-verified:
- Measured local fixture anchors; source meshes tested by four horizontal rays.
- Sconces clone/isolate emission; source loader material no longer multiplied per
  fixture. Ceiling light follows fixture sway and uses a cached shadow map.
- Existing disconnected ceiling globe receives a distinct opal emissive material;
  triangle groups only, every source triangle/vertex/UV retained.
- Archive blanket matte/transmission stripping removed. Desk authored physical
  recipe restored; corridor clones preserve original material properties.
- Shared coupling horizon reflection math corrected, instance/normal transforms
  corrected. Production sampled first variant; final bulb finish pending.
- Shared flashlight pose now negative-Z forward, lens position drives beam/cone;
  shared settings all exterior scenes, Borovsko model enabled. Motes use actual
  light position/direction. Bubble/water settings remain environment-specific.
- Flashlight bounce vector alias fixed; battery changes no longer write exposure;
  unit flicker multiplier respects live intensity changes, including underwater.
- Existing flashlight albedo canvas now tagged sRGB; scalar roughness/metalness1
  preserve its existing maps. Handhelds excluded from world wetness reassignment.
- Shared grade saturation boost restrained; bloom extraction0.8 across profiles,
  shared specular filtering for wet surfaces, Borovsko uses authoritative preset.
34 tests passed before the latest model color-space/disposal edit. Production
build/complete browser sweep, flashlight alignment in all three cases, final
Carrel screenshots/performance, regression tests and report completion pending.
Do not claim completion or improved performance from this work-in-progress entry.

### St. Elmo emergency HDR recovery, continuation

Preserved the mixed working tree and external snapshots. Production now runs on
localhost3000. Prior coherence/weather/optics implementation and limitations are
recorded in REPORT.md under "Coherence, practical fixtures and shared weather".

Reproduced full-screen colored corruption. Native full-buffer reads traced sparse
NaNs to the organic forest-floor material before postprocessing. Fractional pow
of unbounded diffuse RGB in WetSurfaceModifier is already present in HEAD10461cd.
Two12-frame original/corrected cycles produced114/93 invalid components vs0/0.
Bound reflectance input at zero without clipping HDR or replacing maps; bumped
cache identity. Repaired a separate zero-vector foliage highlight and guarded
GPU exposure history. Neither alone was sufficient for the reproduced failure.

Fresh production build/TypeScript and37 tests pass. Matched before/after images
saved.50 HDR/bloom buffers,23 rotating-camera scene buffers and8 actual moving
scene buffers all finite; WebGL error0. Diagnostics restored. All effects/AA stay
enabled. No visual-quality cuts or texture-asset changes. Fullscreen failure
cleared at sampled poses; remaining project-wide acceptance is not complete.
Dense forest GPU performance remains poor (P50 60.5ms,285 calls,70.57M triangles);
do not compare it against the earlier different coast view. Full source/evidence
and remaining warnings are documented in REPORT.md. Next priority is measuring
the dynamic-shadow/scene workload while preserving the now-correct rendering.

### Rain, boundary fog and maintenance shed, 2026-11-10

Refined rain with varied physical streak dimensions, subpixel coverage filtering,
non-additive blending and actual flashlight response. Retained1500 rain instances.
Localized360 of1500 mist instances into six banks. Darkened fog to#141818 and
increased distance extinction. Found native fog attached to Group, not Scene;
fixed ownership/restoration in StElmoEnvironment and verified scene.fog density.026.
Shared height fog retains nearby detail and a background aerosol floor.

Removed a legacy pine placement inside the shed via final footprint rejection,
before all dependent instancing/decals/grass. Verified zero remaining trunks inside.
Shed windows receive opaque mottled/runoff grime, retaining existing maps and
normal maps. No new overlay geometry, fullscreen pass or texture assets.

Production build/TypeScript and38 tests pass. Live localhost3000 is development;
nine sampled HDR buffers finite, glError0, no failed program diagnostics. Screenshots
and scalar validation saved under raw; details and limitations in REPORT.md.
No full production performance, memory-transition or every-boundary acceptance
claim. Earlier expensive shadow/forest workload remains open.

## 2026-11-10 — Borovsko immersion and continuity

Preserved the mixed working tree; initial underwater source copies are in the
external vanishing-underwater-20261110-093222 recovery snapshot. Implemented
depth-aware water optics, single scene-fog ownership, realistic-scale sediment,
stronger drowning presentation and instanced refractive 3D bubbles. Earlier live
development checks confirmed drowning return, rescue cancellation, drawing-buffer
capture dimensions and sampled glError0. Saved scalar evidence in raw.

Subsequent user requests added bridge recess/underside grime, continuous approach
height/material blending, curled physically lit elm leaves with independent
instance colors, and removal of the camera-following dust motes. The reported
waterline band traced to a fictitious 35cm screen split and forced full coverage;
replaced with near-plane ray/medium coverage and removed the background swap.

Final production build/TypeScript and41 regression tests pass. Browser skill
connection now returns no browsers; final rendered crossing/leaf/junction checks
remain pending. REPORT.md distinguishes earlier live evidence from unverified
latest revisions. No final production performance or memory acceptance claim.

## 2026-11-10 — Archive travel and shadows

Saved five current source files to external recovery snapshot
vanishing-archive-travel-20261110-101337. Removed the map's exact-OBSERVED evidence
gate (present in HEAD) and prevented pointer-lock requests after entering
inspection. Restored practical shadow casting with renderer-level cached updates;
corrected the desk spot's per-light refresh blocking and explicit toggle updates.
Production build/TypeScript and42 tests pass, including actual modal event and
all three destination confirmation handlers across five evidence states.
Browser connection has no available browsers; live return, physical map clicking,
shadow appearance and frame cost remain unverified. See REPORT.md for files and
precise limitations. No changes to Borovsko or other case environments in this pass.

## 2026-11-10 — Local-shadow recovery and final carrel finish

Confirmed missing objects were failed GL program links after practical shadow
additions exceeded 16 fragment samplers. Temporary shadow isolation restored them;
permanent local sampler/coordinate selection retains the lights. Oversized static
receivers are spatially partitioned with original surface planes/UVs/groups intact;
empty parents use unlit materials during warmup. Mesh-only room visibility keeps
light counts stable. Added practical shadows across corridor/Records/stairs.
Darkened plaster and window wood; strengthened original material sheen per user
feedback. Removed overhead globe light and emissive glow while retaining fixture.

Final Chrome MCP development carrel: 366 programs, zero failed links; fixture has
no Light descendants and zero globe emission. Screenshot saved in raw/. Actual
canvas interaction handler opens map modal and all three choices via synthetic
mousedown. Final build, TypeScript, and47 tests pass. Final standalone carrel
frame P50/P95/P99 24.2/30.3/36.4ms at1695x1275, 239 samples; HUD233 calls,
547872 triangles. This differs from earlier viewport; no controlled production
improvement claim. Full-route visuals, cold compile stalls, round-trip retention,
collision acceptance and production profiling remain open. See REPORT.md.

## 2026-11-10 — Matte textiles and perceptual SMAA

Separated carrel rug, corridor runners and bindings from hard-surface sheen;
authored roughness0.92/0.86/0.94 restored and pile floor0.82 retained after maps.
Confirmed active4x HDR MSAA/ULTRA SMAA in browser. SMAA color edge sampling was
linear although its reference threshold expects gamma-corrected contrast. Shared
edge-only sRGB transfer corrects this without recoloring the image or adding passes.
Readback of400x500 window/frame region:3772 vs12251 detected edge pixels.
Final camera sweep180 frames, no link/console errors or shader-count growth.
Stationary90-frame A/B median24.2ms for both modes.49 tests, TypeScript and build
pass. See REPORT.md for captures, full distributions and remaining limitations.

## 2026-11-10 — Breathing/motion shimmer follow-up

The spatial SMAA correction did not resolve the user's temporal shimmer.
Implemented a real depth-reprojected HDR history pass before bloom/optics, with
metric-depth disocclusion rejection, neighborhood variance clipping, reactive
weighting and camera-cut/resize/long-gap reset. No projection jitter, breathing
removal, texture/roughness/light reductions. Added2 full-screen draws/33MiB history
at1695x1275. Repeated native-breathing readbacks show77%/65% lower consecutive-frame
RMS variation on bookshelf rail/terminal regions; not an all-Archive zero-shimmer
claim.240-frame no-readback A/B median24.3ms andP9530.3ms in both modes.

Fixed a development hot-reload disposal issue caught during turn testing; fresh
load/turns/Repository/corridor render correctly with no link/console errors.
50 tests, TypeScript and production build pass. Initial corridor warmup still
spiked19.3s and remains open. See REPORT.md and results/archive-temporal-20261110.json
for exact methodology, captures and limits.
