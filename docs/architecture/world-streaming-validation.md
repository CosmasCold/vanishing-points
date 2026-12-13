# Wittenoom streaming validation (Phase 1.1)

This note records measured results for the three Wittenoom modes. It changes
no code and no visual settings. The Archive rollback and all other working
tree changes are untouched.

## Modes

- **A — original:** `?noStream`, all-at-once `WittenoomEnvironment`.
- **B — streaming:** normal proximity streaming (13 of 54 sections loaded at
  spawn).
- **C — forced full load:** `?streamAll`, all 54 sections loaded.

## Methodology

- Same dev server (`http://127.0.0.1:3200/`), same browser tab, window set to
  1280x720 CSS pixels, device pixel ratio 1.5, drawing buffer 1920x1080.
- Same pose in every mode: `window.__wittenoom.pose(225, -220, PI/2)`, so the
  camera sits at `[225, 0.94, -220]`.
- Same graphics: `wittenoom` post-processing preset, ACES tone mapping,
  PCF shadows, `dpr [1, 1.5]`. Nothing was tuned between runs.
- Each mode ran for 60 seconds after the scene had settled (shaders compiled,
  initial sections loaded). Frame times come from `requestAnimationFrame`
  timestamps in the page; draw calls and triangles come from
  `renderer.info` with `autoReset` off, read and reset once per frame.
  Reported frame time is the gap between successive presented frames. It
  includes the browser's own frame pacing, so it is an end-to-end measure,
  not GPU time.
- No GPU memory figure is reported: the browser does not expose one here.
  `geometries`/`textures` are Three.js uploaded-resource counts, and heap
  is the JavaScript heap (`performance.memory`), both labelled as such.
- A first measurement pass used a 50 ms timer and is discarded: the frame
  times it produced only measured the timer. All numbers below use the
  frame-callback sampler. Two runs were also lost to a wedged page and a
  dev-server restart; the numbers below are from clean re-runs.

## Results (60 s each, stationary at spawn, after warm-up)

| Metric | A `?noStream` | B streaming | C `?streamAll` |
| --- | --- | --- | --- |
| Sections loaded | n/a (all at once) | 13 of 54 | 54 of 54 |
| Frames sampled | 9,911 | 7,414 | 10,284 |
| Avg frame time | 7.15 ms | 9.38 ms | 6.98 ms |
| Avg fps (from frame gaps) | 139.9 | 106.6 | 143.2 |
| Median frame time | 6.1 ms | 11.9 ms | 6.1 ms |
| p95 frame time | 12.2 ms | 12.3 ms | 12.2 ms |
| p99 frame time | 12.3 ms | 18.1 ms | 12.3 ms |
| 1% low fps | 79.2 | 41.9 | 78.5 |
| Worst frame | 18.2 ms | 41.6 ms | 18.4 ms |
| Draw calls / frame (median) | 126 | 81 | 126 |
| Triangles / frame (median) | 342,494 | 201,454 | 342,494 |
| Geometries uploaded | 44 | 38 | 44 |
| Textures uploaded | 55 | 55 | 55 |
| Shader programs | 40 | 36 | 36 |
| Meshes / instanced meshes in scene | 154 / 106 | ~60 / ~24 (13 loaded) | 154 / 106 |
| JS heap (end of run) | 543.7 MB | 663.9 MB | 630.6 MB |

Notes on the numbers:

- **Draw calls and triangles:** B submits about 36% fewer draw calls and
  about 41% fewer triangles than A and C at spawn. C matches A exactly
  (same scene content through the streaming path), which confirms the
  streamed builders reproduce the original build.
- **Frame time:** B is slower per frame in this test despite fewer draw
  calls, and its worst frame is worse (41.6 ms vs 18 ms). The camera is
  stationary, so most time is post-processing and fixed scene cost, which
  streaming does not reduce. The streaming driver also runs per frame, and
  B's run happened after the longest session (higher heap, more GC
  pressure). Treat B's frame-time numbers as "no measured frame-time win
  at spawn", not as a regression proof: the runs were sequential in one
  tab, not interleaved. A and C agree with each other, which suggests the
  order effect is small between fresh loads.
- **Memory:** uploaded geometry count is the clearest streaming win
  (38 vs 44 at spawn, and only ~13 sections resident). Texture count is
  identical (55) because textures are shared and stay resident. JS heap
  differs by run order and includes the stress-test history in B's session;
  do not read it as a streaming cost.

## Screenshots and pixel comparison

All three at the same pose, 1280x720 window:

- `artifacts/captures/streaming/case04-original-60s.png` (A)
- `artifacts/captures/streaming/case04-streamed-60s.png` (B)
- `artifacts/captures/streaming/case04-streamall-60s.png` (C)
- `artifacts/captures/streaming/case04-far-west.png` (B after teleport)

Exact pixel differences (mean absolute channel difference, all pixels):

| Pair | Mean abs diff | Pixels differing by >10 | Pixels differing by >30 | Max diff |
| --- | --- | --- | --- | --- |
| A vs C | 0.027 | 0.000% | 0.000% | 8 |
| A vs B | 0.355 | 1.857% | 0.000% | 25 |
| B vs C | 0.331 | 1.730% | 0.000% | 25 |

A vs C is effectively identical: max channel difference 8 of 255, no pixel
differs by more than 10. That remaining noise is frame-to-frame renderer
variation (post-processing), not content.

A vs B and B vs C differ on ~1.8% of pixels, all by at most 25. No pixel
differs by more than 30. This is **not** pixel-perfect parity, and this
note does not claim it. The difference is small and bounded, and the
streamed scene at spawn shows the same terrain, roads, buildings,
vegetation, lighting and post-processing. One real cause is known: the
streamed terrain tiles render only the loaded 512 m tiles plus the coarse
outer ring, so distant ground detail differs slightly from the all-at-once
build. That is the design trade of streaming, and at ≤25/255 per channel
it is not visible as missing terrain.

## Stress tests (mode B)

All in one session, via `window.__wittenoom.pose(...)` teleports and a
streaming event listener. No page errors were recorded.

1. **Distant teleport** spawn → (-600, 400): 10 sections unloaded, 10 new
   loads completed, 0 failed. Both critical sections (`shared`,
   `terrain-core`) stayed loaded. Screenshot `case04-far-west.png` shows
   terrain and horizon intact.
2. **Return teleport** → spawn: 14–15 sections loaded, 0 failed, critical
   sections intact, shared texture still valid (terrain renders with the
   gravel texture).
3. **Tile boundary** (-512, 0), on the corner of four 512 m tiles: all
   four tiles and the two vegetation chunks containing the point loaded.
   No missing terrain around the player.
4. **Rapid reverse:** 12 teleports spawn ↔ (-900, -400) at 450 ms
   intervals, during active loading. Result: 88 load starts, 88
   completes, 88 unloads, 0 failures, 0 duplicate starts (no section
   started twice), 0 late disposals. No stale load ever published.
5. **Stationary at boundary:** 60 s at (-512, 0). No further loads after
   settling (the 8 completions in the window were the arrival loads), no
   oscillation, no errors.
6. **Leave and return:** travel to the Archive and back to case-04.
   Streaming re-activated, sections reloaded (13 → 15 loaded), shared
   resources valid, no errors.

Checks with no defect found: visible popping (none seen in screenshots or
event flow; content loads before it is needed and stays active until
unload), missing terrain (none; boundary test plus far-west screenshot),
missing vegetation (none seen; chunks load with the same seeded data),
collision gaps (none possible from streaming: floor height is the analytic
`groundHeight` function shared by all modes, not section geometry),
duplicate objects (none; event check found no double starts, and scene
mesh counts match loaded sections), stale asynchronous loads (none
published; cancelled loads are disposed on settle, `lateDisposals` 0
throughout), unhandled errors (none recorded).

## Resource lifecycle

- **Shared geometry/texture:** owned by the critical `shared` section
  (gravel texture + vegetation geometries). It loaded once, never
  unloaded during ~140 load/unload cycles, and remained valid after every
  teleport and after leaving/returning. Terrain kept its texture.
- **Unload release:** each terrain section disposes the geometry it built,
  exactly once (manager guarantee, covered by unit tests). Uploaded
  geometry count tracks residence: 38 at spawn (13 sections), 42–44 after
  moving, 49–51 after the full stress session with 13–15 sections loaded.
- **Re-entry:** repeated entry never duplicated a section (event check
  above). Removing a section removes its mesh; counts return to the same
  band.
- **Residue:** after the stress session the uploaded geometry count sits
  ~12 above the spawn value while the scene holds 39 unique geometries
  across 63 meshes. The extra uploaded entries are not in the live scene
  graph. They match resources from a previous mount (the session crossed
  world switches) and from the shared post-processing path, both of which
  are outside the streaming manager's ownership. It did not grow across
  repeated cycles in the session, so it does not look like a per-cycle
  leak in streaming. It is recorded here as an open item, not proven
  benign.

## Defects found and fixed

None in the streaming code. One measurement defect was found and fixed in
method (timer-based sampler replaced by frame-callback sampling); the
first pass numbers are discarded above. Two browser wedges during forced
full-load runs were handled by reload/dev-server restart; server logs show
no application error, only the known Archive warmup cost on the main
thread.

## Checks

- `npx tsc --noEmit` — pass.
- `npm run build` — pass.
- `npm test` — 213/213 pass (includes the 11 streaming unit tests).
- `npm run verify:movement` — 85/85. `verify:advanced` — 57/57.
  `verify:terrain` — 10/10.
- Streaming unit tests: 11/11.

## Verdict

Streaming gives a **measurable resource benefit, not a frame-time win, in
Wittenoom**: about one third fewer draw calls and about 40% fewer
triangles at spawn, fewer uploaded geometries (38 vs 44), and only the
nearby sections resident. Average fps did not improve in this stationary
test (the fixed post-processing cost dominates), and B's worst frame was
worse. The benefit will show where content cost dominates — larger
environments, lower-end hardware, or views where most resident sections
are off-screen.

Reliability: in this session the implementation survived distant
teleports, boundary stops, 12 rapid reversals during loading, and a
leave/return cycle with zero failed loads, zero duplicate starts, zero
late disposals and zero page errors. Visual parity: forced full load is
pixel-equivalent to the original within renderer noise (max diff 8/255);
normal streaming differs on under 2% of pixels by at most 25/255, from
the coarse outer ring standing in for unloaded distant tiles. That is
small, bounded, and by design, but it is not pixel-perfect.

**Stable enough to become the standard for the remaining cases, with
conditions:** keep the critical core (sky, lighting, buildings, roads,
outer terrain) always resident; give each environment its own radii
instead of reusing Wittenoom's; keep the `?noStream` fallback per case;
and re-run this comparison per case, because the frame-time result here
says the win is case-dependent.

## Remaining limitations

- One environment validated. Larger or denser cases (Archive interior,
  forest cases) are unproven.
- Frame-time comparison is sequential, not interleaved; B ran in the
  longest-lived session. Re-run interleaved before quoting fps deltas.
- No GPU memory measurement is available in this browser.
- Uploaded geometry count keeps a small residue (~12) after world
  switches; owner and growth over long sessions are unproven.
- Walking-speed boundary crossing was covered by teleports and rapid
  reversals, not by a long continuous walk. A scripted walk across the
  town is still worth doing before the Archive migration.
- Buildings are not streamed in Wittenoom; the pattern does not yet cover
  merged-batch content.
