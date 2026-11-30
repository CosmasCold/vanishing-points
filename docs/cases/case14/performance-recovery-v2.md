# Voron-2 performance recovery V2

## Result and limits

V1 now has a real production-browser baseline on the **NVIDIA GeForce RTX 4050 Laptop GPU**, using ANGLE Direct3D 11 and WebGL 2. V2 removes a confirmed vegetation culling defect: groups of at most 48 instances previously bypassed spatial partitioning even when their trees were scattered across hundreds of meters. It also culls vegetation from shadow rendering when its expanded cluster bound cannot cast into the camera view. Tree models, positions, density, materials, wind, lighting, shadow-map resolution, and post-processing remain intact.

The optimization **verifiably reduces submitted triangles** in every sampled view, by 10.1 million at the checkpoint and 26.9–44.0 million in the inner facility. A 60-frame warmup run made the technical compound, receiver interior, underground, and beneath-array views faster. The final exact-source runs were disturbed by other GPU activity, so the checkpoint and forest FPS improvement is **not verified**. The 60 FPS target remains unmet.

## Measurement method

- Production build: `npm run build`, served with `next start -p 3002`. An isolated headless local Chrome used a 1920 × 1080 viewport, DPR 1, and a 1920 × 1080 WebGL drawing buffer. `WEBGL_debug_renderer_info` reported `ANGLE (NVIDIA, NVIDIA GeForce RTX 4050 Laptop GPU ... Direct3D11 ...)`; `EXT_disjoint_timer_query_webgl2` was available.
- At each camera pose: 60 animation frames of warmup, profiler reset, then 60 measured frames plus the profiler's final publish delay. The flashlight was on for the eight-view comparison. Shader programs remained at 63. Submitted triangles and calls include the scene, shadow maps, and composer rendering.
- The road and dense-forest requests were clamped by gameplay bounds. Roadside requested `(0, 1.7, 320)` but measured `(0, 1.95, 258)`; dense forest requested `(-330, 1.7, 270)` but measured `(-215, 2.79, 258)`. These are the actual poses in both builds. The former samples the reachable roadside near the checkpoint, not the far road.
- No committed pre-V1 checkpoint contains the current Voron scene. The ~8 FPS and 95.9 million triangle reading in [V1](./performance-recovery-v1.md) is historical and **non-equivalent**. V2's “before” build was reconstructed directly from the V1 source, benchmarked, then the exact V2 source was restored and rebuilt.

## Required checkpoint comparison

The table uses [before-steady](./v2/before-steady/metrics.json) and the [final exact-source run](./v2/final-clear/metrics.json). The latter had significant concurrent GPU activity, so its frame times cannot establish a clean FPS gain or loss. The renderer submission counts are stable across repeated V2 runs.

| Metric | Before V2 | After V2 |
| --- | ---: | ---: |
| Average FPS | 7.8 | 6.9, GPU-contended run |
| Median frame time | 127.2 ms | 142.6 ms, GPU-contended run |
| P95 frame time | 131.8 ms | 168.5 ms, GPU-contended run |
| P99 frame time | 134.1 ms | 168.9 ms, GPU-contended run |
| Worst stall in window | 141.8 ms | 170.0 ms, GPU-contended run |
| Draw calls | 5,256 | 6,058 |
| Submitted triangles | 88,717,597 | 78,628,253 |
| Geometry objects | 1,686 | 1,966 |
| Shader programs | 63 | 63 |
| Texture objects | 229 | 229 |
| Asset memory estimate reported by current HUD | 1,448 MB | 1,925 MB |
| Checkpoint GPU render time, separate 20-frame query | 127.2 ms | 124.9 ms on the immediately preceding V2 build |
| CPU time inside renderer calls, same query window | 23.1 ms/frame | 24.7 ms/frame on the immediately preceding V2 build |

**Memory caveat:** the HUD asset estimator counts shared vertex arrays once per geometry wrapper. More spatial chunks create more wrappers, so its apparent 476 MB increase is largely duplicate accounting, **not a measured VRAM increase**. Browser WebGL exposes no driver VRAM usage here. The exact additional GPU buffer allocation remains unmeasured. The newer build also has more independent culling objects and draw submissions.

## All sampled views

These are two real, 60-frame-window production measurements. The V2 frame-time ranges across [an earlier steady run](./v2/final-steady/metrics.json), [the final-source run](./v2/final-source/metrics.json), and [the later final-source run](./v2/final-clear/metrics.json) demonstrate GPU-load variation. Do not interpret a small FPS delta as a code effect.

| View | V1 avg FPS / P95 | V2 final avg FPS / P95 | Calls V1 → V2 | Triangles V1 → V2 |
| --- | ---: | ---: | ---: | ---: |
| Checkpoint Approach | 7.8 / 131.8 ms | 6.9 / 168.5 ms | 5,256 → 6,058 | 88.7m → 78.6m |
| Reachable roadside forest | 7.4 / 146.2 ms | 6.7 / 167.0 ms | 5,429 → 6,245 | 90.7m → 79.2m |
| Dense forest | 8.8 / 125.7 ms | 8.4 / 142.1 ms | 4,517 → 5,039 | 82.8m → 59.6m |
| Main radar from distance | 6.7 / 158.1 ms | 6.4 / 184.5 ms | 3,743 → 4,253 | 73.1m → 53.4m |
| Beneath main array | 34.9 / 33.5 ms | 43.4 / 29.5 ms | 763 → 625 | 31.1m → 4.1m |
| Technical compound | 14.2 / 76.6 ms | 11.6 / 87.5 ms | 2,175 → 2,175 | 61.7m → 19.2m |
| Receiver hall interior | 19.5 / 55.9 ms | 26.3 / 42.3 ms | 1,859 → 1,790 | 56.7m → 12.7m |
| Underground B1 | 23.1 / 48.3 ms | 33.7 / 32.9 ms | 1,903 → 1,834 | 57.4m → 13.9m |

In the earlier V2 run before the final 1 m wind-bound margin, the same eight-view method returned 7.6, 7.4, 9.1, 6.8, 48.8, 17.2, 25.2, and 34.2 average FPS in table order. The wind-bound margin changed checkpoint submissions by only 348 triangles. The large FPS variation came alongside high activity in another Chrome GPU process and VS Code; `nvidia-smi` observed 87°C and 100% GPU use. This prevents a clean causal FPS claim for the final exact-source comparison.

## Bottleneck isolation

The [live scene isolation audit](./v2/isolation.json) temporarily hid or disabled one system at a time in a disposable production browser session, then restored it. Its early frame times include compilation stalls, so **only the stable submission differences** are used for ranking.

| Checkpoint diagnostic | Calls | Submitted triangles | Difference from baseline |
| --- | ---: | ---: | ---: |
| Full V1 scene | 5,256 | 88,717,597 | — |
| Vegetation hidden | 2,526 | 5,310,210 | −83.4m triangles |
| Vegetation shadows disabled | 5,114 | 64,971,504 | −23.7m triangles |
| All shadows disabled | 4,873 | 64,868,086 | −23.8m triangles |
| Main radar hidden | 5,103 | 86,818,561 | −1.9m triangles |
| Secondary radar hidden | 5,153 | 87,722,017 | −1.0m triangles |
| Radar shadows disabled | 5,248 | 88,681,261 | −0.04m triangles |
| Terrain hidden | 5,030 | 87,924,273 | −0.8m triangles |

Vegetation is the **confirmed dominant rendering system**. Its V1 live scene held 2,038 mesh parts, with 33,212 mesh-part instance references, 43.4m single-pass effective triangles, and 12.3m effective shadow-caster triangles. This includes 2,800 distinct trees, 1,650 shrubs, and 4,200 grass clumps. The detailed near tier contains 39 Norway spruces at 143,190 triangles each, 22 black spruces at 79,355 each, and 19 small trees at 202,448 each. The [final instance audit](./v2/final-source/instances.json) confirms their chunk distribution without relying on source counts alone.

The 48 m radar cells hold 133 mesh parts and 1.43m effective single-pass triangles, including 0.94m in the low array and 0.49m in the high array. Radar shadows account for only about 36,000 effective triangles in the live inventory. This is much smaller than vegetation; changing radar cell width was not selected.

GPU timer queries on the checkpoint measured 127.2 ms/frame before and 124.9 ms/frame on the immediately preceding V2 build, with 23.1 and 24.7 ms/frame respectively inside CPU renderer calls. This supports a GPU rendering limit rather than a primarily JavaScript frame-work limit. It does **not** by itself separate vertex work from fragment work. [Pass timing](./v2/final-source/pass-timing.json) measured 117.1 ms/frame in the scene RenderPass, which includes shadows, and 5.9 ms/frame combined across the subsequent composer passes. The shadow isolation implicates vegetation in nearly all shadow-map triangle submissions; per-light GPU time was not separated.

## Source correction

- [FloraInstancedSystem.tsx](../../components/shared/FloraInstancedSystem.tsx): use the single-draw fast path for groups of at most 48 instances only when all transforms occupy the same spatial cell. Sparse near-tree pools now split into local chunks. Preserve shared geometry/material buffers and every original instance. Expand the instanced bounding sphere by an extra 1 m to cover the shader's world-space wind movement for tiny foliage.
- [floraSpatialPartition.ts](../../components/shared/floraSpatialPartition.ts): pure cell-occupancy decision used by the shared flora system.
- [VoronVegetation.tsx](../../components/case14/VoronVegetation.tsx) and [voronShadowCulling.ts](../../components/case14/voronShadowCulling.ts): conservative per-cluster shadow caster selection, with a 48 m view-frustum margin for projected moon shadows and animated movement. The main color-pass geometry and all material/shadow settings remain unchanged.
- [VoronPerfCollector.tsx](../../components/case14/VoronPerfCollector.tsx): removed duplicate flashlight declarations and an obsolete frame-recording call that prevented TypeScript compilation in this workspace.

An experiment reducing near chunks from 60 m to 30 m was rejected: it barely reduced triangles and substantially increased draw calls. The production source retains V1's 60/96/160 m base chunk widths.

## Visual and gameplay validation

The paired screenshots at identical requested and actual poses show no missing radar members, changed tree density, altered foliage materials, or premature lattice disappearance: [checkpoint V1](./v2/before-steady/checkpoint.png) / [checkpoint V2](./v2/final-clear/checkpoint.png), [forest V1](./v2/before-steady/dense-forest.png) / [forest V2](./v2/final-clear/dense-forest.png), [radar V1](./v2/before-steady/radar-distance.png) / [radar V2](./v2/final-clear/radar-distance.png), and [beneath array V1](./v2/before-steady/beneath-radar.png) / [beneath array V2](./v2/final-clear/beneath-radar.png). Wind and temporal rendering prevent pixel-exact image matching. A multi-angle camera rotation check kept 63 shader programs and visible array structure. Shadow discontinuity was not observed in these views; a full animated, pixel-difference shadow audit was not performed.

The [runtime check](./v2/final-steady/runtime.json) toggled the flashlight off and back on. The [flashlight-off capture](./v2/final-steady/flashlight-off.png) shows the beam removed and the profiler flag changed; no checkpoint triangle delta was measured between on and off. Archive return and Voron reentry succeeded. The [survey check](./v2/final-steady/survey.json) confirmed that its live player SVG marker moved from `translate(-60, -50)` to `translate(-32, -160)` after teleporting. The game's collision system clamped the two out-of-bounds forest requests consistently.

TypeScript passed, the final production build completed, and the existing Voron engineering/spatial tests plus the new sparse-cell and shadow-bound tests passed **17/17**. The build tool repeatedly warned that Next.js 16.4.2 has a known security vulnerability; it allowed the build on retry. No dependency upgrade was made during this performance pass.

## Remaining work

The largest remaining cost is still vegetation in the main RenderPass. At the checkpoint, V2 submits 78.6m triangles and about 6,058 calls; FPS remains around 7–8 in the less-contended runs. The new small-cell split trades more draw calls for fewer triangles, so its cost should be tuned only with a controlled GPU load. The next highest-impact opportunity is more precise main-pass vegetation visibility for the detailed tree pools, validated against close silhouettes, foliage opacity, wind, and shadows at actual transition distances. Any distance representation that changes ordinary gameplay appearance should be rejected. A separate GPU timing study should split moon and flashlight shadow costs and correct the asset-memory estimator's shared-buffer overcount before making memory claims.
