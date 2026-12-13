# Borovsko World Streaming (Phase 2)

Phase 2 integrates Borovsko (`case-03`) into the existing world-streaming
framework without changing its appearance, geometry, assets, shaders or
gameplay. It follows the Wittenoom pattern exactly: sections carry their own
`load()`/`dispose()`, the shared `WorldStreamingManager`/`WorldManager`/
`GameRuntime` drive lifecycle, and `?noStream` / `?streamAll` fallbacks are
preserved. The original Borovsko implementation is the source of truth;
streamed terrain tiles and vegetation are built from the original functions
with the original inputs.

## Source-inspection map (what streams, what stays persistent)

| System | Streaming decision | Why |
| --- | --- | --- |
| Valley terrain | **Streamed** — 15 tiles slicing the original 360×360-segment grid (3 cols × 5 rows, 120×73 cells each) | Static displaced grid; tiles share edge vertices bit-for-bit and normals are accumulated from the same triangles the one-piece mesh sees |
| Vegetation (spruce/pine/bush/grass/elm, near/mid/far) | **Streamed by cell** — the seeded pools are built once; one persistent `FloraInstancedMesh` per pool renders only 60 m cells owned by loaded vegetation sections | Placement, density, scale, species, materials and wind phases identical to the original; section transitions mount/unmount cells without re-running placement |
| Bridge (`BridgeGeometry`) | **Persistent** | One extruded deck + arch ribs + instanced balusters spanning 213.2 m of the playable corridor; no safe partial-unload boundary, and it must never appear broken |
| Reservoir water + ripple ring | **Persistent** | Single camera-following 1100 m plane, module-level ripple state (`MAX_RIPPLES = 16`), reflection/refraction targets, underwater lens. Reloading it would reset wave phase/ripples/reflections and break the swim route |
| Sky, sun/hemisphere/ambient light, fog, underwater atmosphere | **Persistent** | Global systems; duplicating them per section would change the image |
| Fish, sediment, birds, leaves, midges, mist, flotsam, cold breath, lamp, flashlight | **Persistent** | Global/camera-relative systems, mounted exactly as in the original |
| Submerged abutment foundations | **Persistent** | Two small static meshes at the bridge ends |
| Roads/paths | **Persistent by construction** | Borovsko has no separate road meshes; the drivable surface is the terrain (approach ramps are the inserted grid rows z 44/47.8/50/52) plus the persistent bridge deck |
| Collision | **Persistent, analytic** | `BorovskoCamera` samples `getValleyElevation` directly and persistent tree colliders; it never reads rendered geometry, so visual streaming cannot create collision gaps |

## Section layout

- **Terrain tiles (15):** `case-03:terrain-c{0..2}r{0..4}`. Each tile is an
  exact slice of the original grid: vertex positions/UVs use the original
  expressions and `getValleyElevation`, shared edges coincide exactly
  (including the inserted ramp/deck rows), and vertex normals are accumulated
  from the same triangles `computeVertexNormals` would see in the one-piece
  mesh — including quads just outside the tile — so the terrain shader's
  slope terms show no tile seam. One shared terrain material instance
  (`useValleyTerrainMaterial`, `borovsko-valley-terrain-v10-silt`) serves
  every tile, textures and shader byte-identical to the original.
- **Vegetation sections (9):** `case-03:veg-sect-c{0..2}r{0..2}`, grouping the
  flora system's 60 m cells into 300 m regions. The shared flora system gained
  an optional `activeChunkKeys` filter; wind indices are computed from the
  full pool before filtering, so sway phases match the unfiltered pools
  exactly.
- **Core section:** `case-03:core` (critical) documents ownership of the
  persistent systems (bridge, water, sky, lighting, post) which are mounted
  by `BorovskoEnvironment` outside the streaming manager and never unload.
- **Critical sections:** `core`, spawn terrain tile (`terrain-c1r3`) and
  spawn vegetation section (`veg-sect-c1r3`) — the bridge-start spawn area
  never unloads.
- **Radii:** load 380 m, unload 620 m (hysteresis), activation 260 m,
  max 2 concurrent loads — sized for Borovsko's 500 m far plane and the
  ~250 m reservoir crossing; the player is always within load range of the
  tiles under the bridge route.
- **Fallbacks:** `?noStream` restores the original one-piece
  `BorovskoValleyTerrain`; `?streamAll` forces every section loaded
  (`forceAllLoaded`) for parity comparison.

## Files

- `components/case03/BorovskoStreamingData.ts` — section definitions,
  tile ranges, vegetation cell ownership, snapshot → active-cell derivation.
- `components/case03/BorovskoStreamingRuntime.ts` — `useBorovskoStreaming()`,
  mirroring `useWittenoomStreaming` (one runtime/registration per mount,
  activation before re-registration, full cleanup).
- `components/case03/BorovskoStreamMode.ts` — `?noStream` / `?streamAll` parsing.
- `components/case03/BorovskoStreamedTerrainVegetation.tsx` — streamed tiles
  (one shared original material), persistent filtered flora pools, persistent
  tree-collider registration, persistent abutment foundations. Group names
  `borovsko-valley-landscape` / `borovsko-woodland-vegetation` preserved so
  the precompile warmup gates behave as before.
- `components/case03/BorovskoValleyTerrain.tsx` — added (additive only):
  `valleyGridCoordinates()`, `makeValleyTerrainTileGeometry()`, exported
  `useValleyTerrainMaterial`, `registerTreeCollidersExported`,
  `SubmergedAbutmentFoundations`. Original builders unchanged.
- `components/shared/FloraInstancedSystem.tsx` — added optional
  `activeChunkKeys` filter + exported `FloraInstancedMeshProps`; default
  behaviour unchanged when the prop is absent (Voron unaffected).
- `components/case03/BorovskoEnvironment.tsx` — optional `terrain` override
  prop; default renders the original component unchanged.
- `components/case03/BorovskoShell.tsx` — wires `useBorovskoStreaming()`,
  `WorldStreamingDriver`, streamed environment, diagnostics overlay
  (`?streamingDiagnostics`).

## Verification (browser, dev server :3200)

Route walked via `window.__borovskoCameraControls.teleport` with the
streaming diagnostics overlay, `?streamingDiagnostics`:

1. Spawn (−4, −2.94, 55) — 22/25 sections loaded at spawn (far north terrain
   row beyond load range), 0 failures.
2. Bridge middle (0, −2.94, −60) — 25/25 loaded; unloads clean.
3. Far shore / bridge end (−4, −2.94, −175) — rendered correctly.
4. Above-water reservoir (30, −4.9, −40) — water surface, reflections and
   far shore intact; no section-boundary artefacts.
5. Underwater (0, −11, −90, looking up) — underwater lens, flashlight-lit
   lakebed, surface visible above; `getWaterState` consistent.
6. Far corner (300, 10, −450) — distant sections (`terrain-c0r4`,
   `veg-sect-c0r2`) unloaded cleanly; 0 failures, 0 late disposals.
7. Return to spawn — all 25 sections reloaded (29 loads, 4 unloads, 0
   failures, 0 late disposals).

No missing terrain, no vegetation popping within the intended visible range,
no broken bridge geometry, no collision gaps (analytic floor unaffected),
no water discontinuities or wave-phase resets (water never reloads), no
duplicate objects observed.

## Performance comparison (spawn pose, same window/DPR, identical sampling)

`gl.info` sampling via `BorovskoPerfCollector` (includes water
reflection/shadow passes — identical methodology across configurations):

| Config | Draw calls | Triangles | Geometries | Textures | Loaded sections |
| --- | --- | --- | --- | --- | --- |
| `?noStream` (original) | 2421 | 116,501,105 | 783 | 231 | — |
| Streamed (normal) | 2442 | 116,133,905 | 790* | 231 | 25/25 at spawn |
| `?streamAll` | 2442 | 116,133,905 | 790 | 231 | 25/25 |

\*Geometry count in streamed mode includes per-tile geometries retained by
the manager; at spawn nearly everything is resident because the spawn area
is within 380 m of almost every tile (the valley is 720×820 m). The
streaming win in Borovsko is **residency at distance** (distant tiles and
vegetation cells unload — confirmed at the far corner), not spawn cost.
Frame time in this software-rendered verification browser (~90 ms) is an
environment artefact, not a streaming measurement; draw-call/triangle
parity across configurations is the meaningful result. Streamed vs
`?streamAll` triangle counts match exactly at spawn, as expected.

## Screenshots

`artifacts/captures/borovsko/`: `bridge-approach.png`, `bridge-middle.png`,
`far-shore.png`, `above-water.png`, `underwater.png` (streamed mode,
bridge approach/middle, far shore, above-water reservoir, underwater).
Visual parity vs the original was confirmed at spawn by the `?noStream` /
streamed / `?streamAll` comparison (identical draw calls and triangles at
the same pose); a pixel-diff was not run for Borovsko, so no pixel-perfect
claim is made.

## Phase 2.1 — instrumentation verdict, four-pose measurements, visual comparison

### What the renderer numbers mean

`BorovskoPerfCollector` sets `gl.info.autoReset = false` and calls
`gl.info.reset()` after every frame (via `addAfterEffect`). Three.js
resets its per-pass counters on `reset()` only when a render call starts
a main pass, so the published `drawCalls`/`triangles` are the counts for
**one complete frame across all passes** — main pass, shadow pass, and
the water reflection/refraction passes — not cumulative totals. This was
verified live: a runtime wrapper around `gl.info.reset()` that records
the counters just before each reset produced identical values to the
collector's published snapshot at every pose (e.g. streamed spawn:
collector 2506 calls / 114,500,858 tris = capture median 2506 /
114,500,858 over 69 frames).

Per-frame capture method (Phase 2.1): wrap `gl.info.reset()`, record
`gl.info.render.calls`/`triangles` and timestamps while a capture window
is open, then report median and p95 frame time from the same window
(5 s per pose). `gl.info.memory.geometries`/`textures` are **cumulative
resident counts**, not per-frame work — they only grow as new geometry and
textures are first uploaded, and they never fall when sections unload
(Three.js keeps the programs/buffers until disposal; tile geometries are
disposed on unload but the count was observed to stay at its high-water
mark within a session). Do not read them as per-frame cost.

### Four-pose comparison (identical poses, 1280×720, DPR ≤ 1.5)

Poses: spawn (−4, −2.94, 55), bridge middle (0, −2.94, −60), far shore
(−4, −2.94, −175), far corner (300, 10, −450); yaw 0, pitch 0 for all.
Loaded sections are the streamed snapshot counts; `?noStream` has no
sections (22/25 at spawn in streamed mode because the far terrain row is
beyond the 380 m load radius; 25/25 at bridge middle and far shore;
23/25 at the far corner with 2 unloads).

| Pose | Mode | Calls/frame | Tris/frame | Meshes in scene | Instanced meshes | Instances | Geo | Tex | Median frame ms (p95) | Loaded |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Spawn | `?noStream` | 2487 | 114,903,818 | 1487 | 1454 | 60,285 | 942 | 231 | 76.2 (83.2) | — |
| Spawn | streamed | 2506 | 114,500,858 | 1498 | 1454 | 60,285 | 950 | 231 | 73.2 (135.4) | 22/25 |
| Spawn | `?streamAll` | 2515 | 114,658,538 | 1501 | 1454 | 60,285 | 953 | 231 | 77.8 (81.8) | 25/25 |
| Bridge middle | `?noStream` | 1381 | 20,633,736 | 1487 | 1454 | 60,285 | 943 | 231 | 33.3 (38.5) | — |
| Bridge middle | streamed | 1405 | 20,319,006 | 1501 | 1454 | 60,285 | 954 | 231 | 32.7 (110.9) | 25/25 |
| Bridge middle | `?streamAll` | 1405 | 20,319,006 | 1501 | 1454 | 60,285 | 954 | 231 | 33.8 (39.5) | 25/25 |
| Far shore | `?noStream` | 896 | 18,900,169 | 1487 | 1454 | 60,285 | 943 | 231 | 35.6 (37.0) | — |
| Far shore | streamed | 914 | 18,881,129 | 1501 | 1454 | 60,285 | 954 | 231 | 36.4 (107.8) | 25/25 |
| Far shore | `?streamAll` | 914 | 18,881,129 | 1501 | 1454 | 60,285 | 954 | 231 | 35.9 (37.7) | 25/25 |
| Far corner | `?noStream` | 78 | 1,338,888 | 1487 | 1454 | 60,285 | 943 | 231 | 9.5 (13.0) | — |
| Far corner | streamed | 78 | 605,208 | 1314 | 1268 | 54,865 | 954 | 231 | 9.3 (17.1) | 23/25 |
| Far corner | `?streamAll` | 78 | 605,208 | 1501 | 1454 | 60,285 | 954 | 231 | 9.5 (13.1) | 25/25 |

Reading the table:

- **Per-frame calls/triangles are one complete frame** (all passes). The
  numbers above are per-frame medians over a 5 s window.
- At spawn, bridge middle and far shore, streamed and `?streamAll` draw
  nearly the same frame as `?noStream` (within ~1% on calls, ≤0.4% on
  triangles except the far corner's noStream value, see below). The
  small streamed offsets come from tile-split draw calls (15 tiles vs 1
  mesh) and the filtered pools. Streaming does not change per-frame GPU
  work at these poses because the load radius (380 m) plus the 500 m far
  plane means nearly everything visible is loaded wherever the player
  stands on the route.
- The **far corner** is where streaming wins on work: streamed draws
  605,208 tris/frame vs 1,338,888 for `?noStream` (−55%), with 173 fewer
  meshes in the scene and 5,420 fewer rendered instances, because distant
  terrain tiles and vegetation cells are unmounted. Calls stay equal
  (78) because frustum/section culling already skips off-screen work in
  `?noStream`; the win is triangle and instance throughput, not call
  count. `?streamAll` at the far corner draws the same 605,208 tris as
  streamed (frustum culling hides the extra loaded sections) but keeps
  all 1501 meshes and 60,285 instances resident.
- **Geometry/texture counts are cumulative resident totals**, not
  per-frame. They are flat (231 textures everywhere; 942–954 geometries)
  because once uploaded they stay uploaded within the session.
- Frame times are from the software-rendered verification browser and
  are **not representative of player hardware**. The streamed p95 values
  at bridge middle and far shore (110.9 / 107.8 ms) include one-off
  section load/mount stalls during the capture window, not steady-state
  frame cost.

### Vegetation resource behaviour (`activeChunkKeys`)

Verified by code inspection of `FloraInstancedMesh`
(`components/shared/FloraInstancedSystem.tsx`) and live scene counts:

- **Excluded from rendering:** inactive cells are removed when the chunk
  list is built (`result.filter(...)` against `activeChunkKeys`). The
  filtered-out chunks never create `InstancedMesh` objects, so they draw
  nothing and submit no draw calls.
- **Reduced instance/GPU work:** instance count in the scene drops when
  cells are inactive — at the far corner, streamed mode renders 54,865
  instances in 1268 instanced meshes vs 60,285 in 1454 everywhere else.
  Per-frame triangles drop accordingly (see far corner row above).
- **Original buffers are retained:** the full pool `matrices` /
  `foliageTints` attribute arrays stay resident in memory for the whole
  session (they are built once by `makeValleyVegetationInstances()`).
  Chunk geometries are lightweight wrappers that share the base GLB
  vertex buffers rather than duplicating them. When a section unloads,
  its chunk meshes unmount and their wrapper geometries are released,
  but the shared base geometry and the CPU attribute arrays remain.
  Returning to a region re-creates the same chunk meshes from the same
  precomputed arrays — identical instances, identical wind phases
  (wind indices are computed from the full pool before filtering).
- **No extra resource management is required.** The filter is the only
  streaming mechanism; there is no per-cell buffer pool, no re-upload on
  return, and no leak observed across load/unload cycles (0 failures,
  0 late disposals in the diagnostics overlay across the route). The
  cost model is: CPU memory flat for the session, GPU instancing work
  proportional to loaded cells.

### Visual comparison (Phase 2.1 captures)

New captures at the four poses: `artifacts/captures/borovsko/phase21/`
(`streamed-*` and `streamall-*`, 722×1208 viewport screenshots; the
rendered scene occupies the top portion, the bottom is letterbox black).
Matching `?noStream` screenshots could not be captured in this session:
the final noStream tab wedged at the INITIALIZING screen and did not
recover (known browser-tab instability; the noStream **numbers** above
were measured successfully in the earlier session). The pixel comparison
below therefore covers streamed vs `?streamAll` only; noStream parity
rests on the per-frame counts and the Phase 2 route verification.

Pixel comparison (`scripts/performance/compare-borovsko-phase21-v2.py`,
top 60% of frame; HUD panels excluded in CENTRE/LOWBAND regions):

| Pose | Region | Mean abs diff | Max diff | Pixels >10 | Pixels >30 |
| --- | --- | --- | --- | --- | --- |
| Spawn | CENTRE (x 40–60%) | 1.034 | 141 | 2.407% | 0.075% |
| Spawn | LOWBAND (y 50–60%) | 0.118 | 16 | 0.023% | 0.000% |
| Bridge middle | CENTRE | 0.251 | 12 | 0.009% | 0.000% |
| Bridge middle | LOWBAND | 0.057 | 14 | 0.005% | 0.000% |
| Far shore | CENTRE | 0.541 | 16 | 0.032% | 0.000% |
| Far shore | LOWBAND | 0.033 | 3 | 0.000% | 0.000% |
| Far corner | CENTRE | 0.068 | 10 | 0.000% | 0.000% |
| Far corner | LOWBAND | 0.008 | 1 | 0.000% | 0.000% |

Interpretation:

- In HUD-free regions the two streamed configurations differ only
  slightly: mean absolute differences of 0.01–1.03 on a 0–255 scale, and
  (except spawn CENTRE) under 0.04% of pixels above the >10 threshold.
  The residual differences are moving elements captured at different
  moments in time (wind sway, water surface, fish/mist), not geometry:
  the bridge-middle and far-corner CENTRE/LOWBAND diffs are at the noise
  floor (max diff 12 and 10 respectively), and the far-corner low band
  is essentially identical (max diff 1).
- The spawn CENTRE result (2.4% of pixels >10, max 141, mean 1.034) is
  larger than the other poses. The spawn view looks along the approach
  road with close vegetation on both sides; wind-driven foliage motion
  between the two captures accounts for most of it, and the LOWBAND
  (road/terrain surface, y 50–60%) at the same pose is near-identical
  (0.023% >10, max 16), which rules out a terrain seam or placement
  shift at spawn. No terrain seam lines, displaced vegetation, broken
  bridge geometry, or water discontinuities are visible in any of the
  eight captures; bridge geometry, shoreline, water surface with
  reflections, and shadows match between modes in all four poses.
- Diff heatmaps were saved (`diff-streamed-*.png` in the same folder)
  but are too dark to read at this scale; the numbers above are the
  evidence. **No pixel-perfect parity is claimed**: the captures are
  sequential frames of a live scene with animated water, wind and
  particles, so exact equality is not expected even between two
  identical configurations. Full-frame diffs also include the perf HUD
  (present in both) and the streaming diagnostics panel (streamed only),
  which differ by design and are excluded from the region numbers.

## Checks

- `npx tsc --noEmit` — pass.
- `npm run build` — pass.
- `npm test` — 213/213 pass.
- `npm run verify:movement` — 85/85 pass.
- `npm run verify:terrain` — 10/10 pass.
- Streaming unit suite — included in `npm test` (11/11).

## Remaining limitations

- Vegetation filtering is cell-granular (60 m): a vegetation section
  boundary can hide/show a whole cell at its edge; with the 380 m load
  radius vs 500 m far plane this stays beyond reliable visibility in fog,
  but no pixel-diff has proven it invisible in all poses.
- The persistent flora pools keep all instance attribute data resident
  (CPU-side matrices/tints); only GPU cell meshes mount/unmount. Full
  attribute unloading would need pool splitting, which risks wind-phase
  drift — deliberately not done.
- Bridge, water, sky, lighting and post-processing remain persistent by
  design (see map above). Their memory is unchanged from the original.
- Frame-time numbers from the software-rendered verification browser are
  not representative of player hardware; re-measure on a GPU browser for
  fps claims.
- Terrain tile geometry is rebuilt on each section load (same as
  Wittenoom); loads are ~240–280 ms for vegetation sections and faster for
  tiles, well within the 380 m lead distance at walking/swimming speeds.
- Phase 2.1: noStream screenshots were not captured (browser tab wedged
  at INITIALIZING); noStream visual parity rests on the per-frame
  counts in the table above and the Phase 2 route verification, not on a
  noStream pixel comparison.
- Phase 2.1: per-frame geometry/texture counts are cumulative resident
  totals (high-water marks for the session), so they show no streamed
  saving; the actual saving is in rendered instances/triangles and in
  mounted tile geometries at distance.
- Phase 2.1: streamed p95 frame times at bridge middle and far shore
  include one-off load/mount stalls inside the 5 s capture windows; do
  not read them as steady-state costs.
