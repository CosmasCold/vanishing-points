# Reproducing Archive performance measurements

Read [the persistent report](./REPORT.md) and [raw CPU results](./results/).
No new dependencies are required. All times are milliseconds unless specified.

## CPU and lifecycle checks

```powershell
npm run perf:archive:test
npm run perf:archive:cpu -- --baseline
npm run perf:archive:cpu
```

The baseline scheduler is loaded from commit
`10461cddb018c6a32f1233a2a226b916df1ceb07`; this requires that Git object locally.
The raycast fixture uses 32 aligned meshes of 2,976 triangles each, including
distant geometry and near hits. It benchmarks the old unlimited ray plus reach
filter against the actual optimized query. This stresses far rejection; it is
**not** the live Archive scene or a projected FPS improvement. The 300 raw per-query
samples and a forced-GC capture-retention check are saved under [results](./results/).
`--expose-gc` is required to verify release of the 16 MiB captured payload.

Tests cover duplicate waiters, cancelled tasks, failure propagation, remounts,
old running work, StrictMode effect replay, asynchronous unmounts, and identical
interaction hits including the reach boundary, nested roots, and transformed meshes.
The mocked warmup tests do not compile real GPU shaders.

## Real browser baseline and candidate

Use the same browser version, GPU, foreground window, viewport, device pixel ratio,
build mode, asset-cache state, and power mode. Close other GPU workloads. Do not
compare development HMR recordings with production. Record those conditions with
each capture. Build and serve production using `npm run build` and `npm run start`;
use a separate port or stop a server before rebuilding its output.

Enter the Archive, wait for readiness **and** environment capture/background warmup
to complete, then open DevTools. Load the opt-in module:

```javascript
var archivePerf = await import('/diagnostics/archive-benchmark.mjs');
var baseline = await archivePerf.captureArchive({
  label: 'baseline-carrel-01', build: 'production', seconds: 30, gpu: false
});
archivePerf.downloadReport(baseline);
```

The module is never imported by the application. It adds no observer, GPU query,
React update, animation callback, or render wrapper to normal production gameplay.
`stop()` restores all patched methods and releases engine references; it is safe
to call twice. Keep report JSONs, not scene/renderer objects, between transitions.

Repeat at least five runs per view and condition. Save baseline JSONs **before**
applying an optimization and candidate JSONs after rebuilding, with identical
profiling settings. Existing pre-remediation CPU results cannot replace a browser
baseline. For the raycast change, the parent revision's component calls can be
restored in a separate comparison checkout; do not revert unrelated in-progress
work to manufacture a baseline.

Use these existing camera debug controls for reproducible stationary views:

```javascript
// Fixed view; changes the test pose only. Let exposure settle for ten seconds.
window.__archiveCameraControls.teleport(0.9, 1.9484, 4.2, 0, 0); // Carrel
window.__archiveCameraControls.teleport(0, 1.9484, 8.3, Math.PI, 0); // Repository
window.__archiveCameraControls.teleport(6, 1.9484, 10.2, -Math.PI / 2, 0); // Corridor
```

Capture each view stationary, during ordinary WASD movement, and during slow and
rapid mouse turns. For movement, existing `setKeys({KeyW:true})` / `setKeys({KeyW:false})`
can reproduce timed input. Always release keys in `finally`. Test real navigation,
closed/open doors, chair sit/stand transitions, lamp, drawer, dossier, terminal,
and case selection independently. Teleporting does not validate collision paths.
Record the same input route, duration, door/lamp state, and camera pose in both builds.

Run GPU capture **separately** with `gpu:true`; compare with another GPU capture,
not an uninstrumented run. Where supported, timer queries are asynchronous and
bounded to 64 pending results. Disjoint, missing, unresolved, and context-lost
measurements stay excluded/null. No synchronous `readPixels`, query wait, or `finish`
is used. GPU numbers cover timed rendering/composer calls, excluding presentation
and GPU work outside those calls. CPU composer and renderer durations overlap.

```powershell
npm run perf:archive:compare -- baseline-carrel-01.json after-carrel-01.json
```

The comparator rejects different resolutions, projection/poses, pass lists,
scene counts, GPUs, build modes, invalid visibility/context/unmounts, truncated
captures, and captures shorter than 120 frames. It reports median/P95/P99 deltas
without claiming statistical significance. Establish scene budgets from repeated
target-hardware measurements and their observed variability; no guessed FPS or
memory budget is committed here.

## Loading, memory, and CPU profiling

Before clicking Enter Archive:

```javascript
var loading = archivePerf.observeArchiveLoading();
// Enter normally. Then:
archivePerf.downloadReport(await loading, 'archive-loading.json');
```

Loading timings are relative to the call, not navigation start. Existing warmup
timings measure API/readiness intervals, not GPU compilation duration. Resource
timings measure network transfer, not image decode or GPU upload. Record cold and
warm cache runs separately; use Chrome Performance recordings to inspect image
decodes, compiler stalls, long tasks, GC pauses, and initial camera turns.

Capture transition checkpoints without a running capture (a running profiler must
temporarily own the renderer it is observing):

```javascript
var checkpoints = [archivePerf.archiveCheckpoint('archive-before')];
// Travel normally to a case; wait until old Archive teardown finishes.
checkpoints.push(archivePerf.archiveCheckpoint('case-after-archive-teardown'));
// Return normally, settle, and repeat at least five complete round trips.
checkpoints.push(archivePerf.archiveCheckpoint('archive-return-01'));
archivePerf.downloadReport({checkpoints}, 'archive-transitions.json');
```

Use browser heap snapshots after the same idle/GC conditions to examine retained
roots. Heap bytes do not include VRAM/decoded-image memory. Renderer counts measure
objects, not memory bytes; a new renderer has a new counter domain. Compare equivalent
mounted scenes, and explicitly inspect old renderer retention in heap snapshots.
Do not label the highest Chrome process memory number as JavaScript heap.

For a saved Chrome snapshot, print shortest renderer retainer paths (including
minified production constructors) with:

```powershell
node scripts/performance/heap-retainers.mjs snapshot.heapsnapshot WebGLRenderer retainers.json
```

The helper skips weak edges but is not a dominator/retained-byte analyzer. Inspect
reported engine/ephemeron paths in DevTools before attributing a leak.

Use Chrome Performance's main-thread flame chart for JavaScript/GC/animation callback
attribution, and React Profiler in a development recording for reconciliation.
The executable harness reports RAF cadence, synchronous renderer/composer/matrix/
interaction costs, draw/triangle counters, target switches, shader/texture/geometry
counts, compile API intervals, long tasks, supported long animation frames, and
optional GPU timings. It does **not** directly measure React rendering, individual
R3F callbacks, total main-thread utilization, GC duration, texture bytes, overdraw,
or image decoding; capture those with the browser profilers instead of estimating.

## Visual gate before extending scope

At each fixed pose, record lamp/door state, FOV, viewport, environment readiness,
and exposure settling time. Save before/after screenshots with browser capture
tools; exclude HUD/DevTools from image comparisons. Dynamic grain/dither and breathing
can differ between frames, so inspect spatial/material/shadow differences separately
from temporal noise. Verify object transforms, fog, lighting, density, texture mapping,
projection, and all affected interactions. This pass changes no render settings,
geometry, shaders, materials, lights, or camera math.

Only after Archive captures and visual/functional gates pass, profile shared systems
and each case, including repeated travel back to the Archive. Do not disable effects,
shrink assets, or reduce density to meet a budget.
