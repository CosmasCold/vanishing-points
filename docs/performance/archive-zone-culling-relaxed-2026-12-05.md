# Archive relaxed floor-level zone culling — December 5, 2026

A diagnostic `?archiveZoneCulling=floor` configuration was added to
`ArchiveZoneCulling.ts` and measured against the current aggressive culling with
the repaired continuous traversal harness. **It is not adopted.** It raises
startup, compiles far more programs, concentrates the cold compile into even
longer freezes, and roughly doubles steady-state draw work and GPU time. The
aggressive implementation remains the default; the diagnostic switch stays in
place for further experiments.

## Configuration

`readArchiveZoneCullingMode()` reads `?archiveZoneCulling=floor` (or `relaxed`).
`createArchiveZoneCullingState()` defaults to the aggressive configuration, so
nothing changes unless the query parameter is present.

In relaxed mode, `updateArchiveZoneCulling` keeps the occupied storey resident:

- Every zone of the occupied storey is render-enabled regardless of proximity or
  door state (carrel, repository, both corridor networks, records, department
  rooms and all radiators), so no room-level activation or deactivation happens
  inside that floor.
- The stairwell connector and its portal are always available, so the vertical
  connection is resident from every storey.
- Floors 1, 2, 4 and the basement keep their existing portal/sightline logic and
  stay culled unless a real sightline requires them.
- `installRepositoryPortalCulling` disables its carrel-side doorway cone gate, so
  the occupied floor is no longer clipped by that per-room draw suppression.
- Ordinary Three.js object-level frustum culling is untouched: only the zone root
  flags change, so off-screen meshes are still rejected per view. `ArchiveDistanceCull`
  (far-plane-only) was left alone.
- Because roots no longer toggle, authored lights, shadow receiver bindings and
  materials stay in one configuration throughout the floor.

The mode is published in `window.__archiveVisibilityState.zoneCullingMode` and the
harness reports it in its startup snapshot. `?archiveDiagnostics=1` is added by
the harness, as before.

## Harness repairs required by this comparison

A relaxed first frame can block the main thread for longer than the DevTools
protocol call timeout (default 180 s), which aborted the first attempt with
`Runtime.callFunctionOn timed out`. The traversal harness now:

- runs the walk on the page's own animation loop (`startTraversal`), with
  `readTraversal` returning the complete sample set each poll, so a stall outliving
  a protocol call loses nothing;
- collects startup readiness (`pageMs`, first contentful paint), geometry,
  texture, program and zone counts, and JS heap before the first leg and after the
  last;
- accepts `ARCHIVE_PASSES` to repeat the full leg set;
- writes per-leg frame arrays that the comparison script re-derives statistics
  from (`scripts/performance/compare-zone-culling.mjs`).

## Method

One production build (`VORON_PERF_BUILD=1`, build `915EFv6mHhTcptpBu3ZTI`) served on
`127.0.0.1:3190`; the project's normal `.next` and the server on 3187 were left
untouched. Each run is a fresh isolated Chrome, 1280×720, F10 recorder on, the
five standard legs driven through the shared `InputManager` with genuine pointer
lock, repeated twice.

Order: aggressive (first session of this build), relaxed, aggressive again. The
NVIDIA driver shader cache cannot be cleared, so shader compilation on the second
and third sessions benefits from the first. The A/B below therefore uses the two
**warm-cache** sessions (aggressive third, relaxed second), which are on equal
footing. The first aggressive session is reported separately as the cold-session
reference.

## Results

| Metric | Aggressive | Relaxed | Change |
| --- | ---: | ---: | ---: |
| Startup to readiness | 45.3 s | 64.5 s | +19.2 s (+42%) |
| Programs at readiness | 83 | 117 | +34 |
| Geometries / textures at readiness | 118 / 285 | 444 / 449 | +326 / +164 |
| Active zones at readiness | 4 | 34 | +30 |
| Programs after two passes | 204 | 361 | +157 (+77%) |
| Geometries / textures after two passes | 347 / 449 | 612 / 710 | +265 / +261 |
| JS heap at readiness → end | 600 → 649 MB | 631 → 709 MB | +60 MB |
| Shader operations recorded | 363 | 732 | +102% |
| Resource events | 1 899 | 2 048 | +8% |
| Visibility-event signature changes | 24 | 12 | −12 |
| Room transitions | 9 | 9 | — |
| Active lights | 177 (constant) | 177 (constant) | — |

Frame delivery, two full passes (aggregate over the 10 legs):

| Metric | Aggressive | Relaxed |
| --- | ---: | ---: |
| Median frame | 10.4 ms | 11.0 ms |
| Ordinary p95 frame | 20.8 ms | 48.5 ms |
| Recorder p50 / p95 / p99 | 10.1 / 17.0 / 27.1 ms | 10.6 / 45.5 / 61.9 ms |
| Stalls > 250 ms | 14 | 3 |
| Total stalled time | 185.6 s | 337.6 s |
| Worst frame | 58.6 s | 174.8 s |
| Second-worst frame | 35.9 s | 128.2 s |
| Pass 2 stalls | 0 | 0 |
| Scene draw calls, median / p95 / max | 22 / 182 / 459 | 34 / 642 / 830 |
| Scene triangles, p95 / max | 1.09 M / 3.26 M | 4.48 M / 5.19 M |
| GPU time, median / p95 | 2.87 / 6.84 ms | 3.16 / 25.55 ms |

Cold-session reference (aggressive, first session of this build, driver cache
coldest): startup 43.5 s, 83 programs, and 185 s of stalls across the first
traversal (58.6 s, 39.9 s, 35.5 s, 21.2 s, 7.3 s, 6.3 s, …). Relaxed executed its
cold compile in three freezes of 174.8 s, 128.2 s and 34.6 s. Relaxation does not
reduce the compile work; it concentrates it, and the concentrated total is larger.

### Per-leg detail (warm A/B)

| Leg | Aggressive p95 | Relaxed p95 | Aggressive worst | Relaxed worst |
| --- | ---: | ---: | ---: | ---: |
| pass1 carrel→repository | 45.7 ms | 55.8 ms | 58.6 s | 174.8 s |
| pass1 repository across | 12.7 ms | 21.9 ms | 32.2 ms | 39.9 ms |
| pass1 corridor east | 25.4 ms | 55.8 ms | 35.9 s | 128.2 s |
| pass1 corridor west | 21.8 ms | 38.4 ms | 20.7 s | 34.6 s |
| pass1 carrel perimeter | 28.0 ms | 64.2 ms | 6.5 s | 110.9 ms |
| pass2 all legs | 13.8–22.9 ms | 17.9–56.7 ms | ≤ 40.5 ms | ≤ 89.5 ms |

The carrel-perimeter view is the clearest steady-state comparison: with the whole
floor resident it looks through the carrel into the repository and corridor and
renders at ~36 FPS (median 27.6 ms, p95 64.2 ms), against ~104 FPS (median 9.1 ms,
p95 28.0 ms) with aggressive culling. Pass 2 has no compilation at all, so this is
pure residency cost: 4.48 M scene triangles at p95 against 1.09 M, 642 draw calls
against 182, and 25.6 ms GPU p95 against 6.8 ms.

The two configurations render the same content; captured frames for the same pose
(`traverse-pass2-carrel-perimeter.png`) show the same composition in both. Full
all-floor visual equivalence was not separately established, because the
configuration is not being adopted.

## Verdict

Relaxed floor-level culling is **not** a better foundation:

- It makes cold compilation worse, not better: 337.6 s in three freezes with a
  174.8 s worst case, against 185.6 s spread over fourteen events with a 58.6 s
  worst case. "Fewer freezes" is not consistency when one freeze is three minutes.
- It compiles, draws and shades far more: +77% programs, +102% shader operations,
  +250% p95 draw calls, +310% p95 scene triangles, +274% GPU p95.
- It costs 19 s more startup and 326 more resident geometries before the player
  can move.
- Steady-state frame delivery is worse in every leg that sees more than one room,
  which contradicts the consistency goal.

The remaining cost is not caused by room activation. Keeping the floor resident
adds lighting/shadow permutations and visible geometry; the compile work it moves
earlier is larger than the work it saves. That is consistent with the isolated
shader measurements: the workload is a function of program shape and count, and
residency increases both.

## Reproduction

```bash
VORON_PERF_BUILD=1 npm run build
VORON_PERF_BUILD=1 npx next start -p 3190 --hostname 127.0.0.1

ARCHIVE_URL=http://127.0.0.1:3190/ ARCHIVE_PASSES=2 \
  node scripts/performance/archive-lighting-traversal.mjs artifacts/captures/archive-zone-culling/aggressive
ARCHIVE_URL='http://127.0.0.1:3190/?archiveZoneCulling=floor' ARCHIVE_PASSES=2 \
  node scripts/performance/archive-lighting-traversal.mjs artifacts/captures/archive-zone-culling/relaxed

node scripts/performance/compare-zone-culling.mjs \
  artifacts/captures/archive-zone-culling/aggressive \
  artifacts/captures/archive-zone-culling/relaxed
```

Raw evidence: `artifacts/captures/archive-zone-culling/{aggressive,relaxed}/`
(traversal summaries with per-frame samples, F10 recordings, per-leg PNGs, and
`zone-culling-comparison.json`).

## Limitations

- The NVIDIA driver shader cache cannot be cleared from this harness. The cold
  numbers are therefore session-order dependent; the decisive A/B uses two
  warm-cache sessions, and the cold reference is a single first session.
- One session per configuration in each cache state; no repeated cold-cache runs.
- GPU time comes from the recorder's asynchronous `EXT_disjoint_timer_query_webgl2`
  samples in the live scene; it is frame-level, not per-program.
- The relaxed mode was only exercised on the main floor's traversal route. Floors
  1, 2, 4 and the basement keep the existing logic and were not re-driven.
- Captured PNGs are one frame per leg; no image-difference suite was run because
  the configuration is not adopted.
