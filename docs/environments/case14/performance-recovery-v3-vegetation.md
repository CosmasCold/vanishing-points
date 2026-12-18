# Voron-2 vegetation performance recovery V3: measured follow-up

## Outcome

The proposed sparse-cell batching architecture was **rejected** after a same-build production comparison. It removed draw calls but raised submitted triangles and made several views slower. A 128 m mid-tier cell trial also had no reproducible frame-time gain, so ordinary gameplay retains the V2 60/96/160 m grouping. The accepted rendering correction replaces the 30% inflation of every vegetation chunk's culling radius with a 1 m world-space wind margin. It removes some unnecessary main and shadow submissions without changing geometry, density, materials, lighting, resolution, or wind amplitude. Its measured frame-time gain is **small**, and the requested substantial recovery is **not complete**.

The existing [V3 lighting report](./performance-recovery-v3.md) describes a separate light-budget optimization already present when this follow-up began. The results below isolate vegetation grouping and bounds on top of that code.

## Method and device

- Production `next build` and `next start`, isolated headless Chrome, WebGL 2, 1920 × 1080 viewport and drawing buffer, DPR 1. `WEBGL_debug_renderer_info` identified **NVIDIA GeForce RTX 4050 Laptop GPU / ANGLE Direct3D 11**, not software rendering. `EXT_disjoint_timer_query_webgl2` was available.
- The three grouping modes ran in the **same production bundle**: 60 warmed frames and 60 measured frames per pose, flashlight on, one browser at a time. Their camera positions, orientation, FOV, resolution and settings were identical. The ten-view [V1-style grouping](./v3-vegetation/v1/metrics.json), [V2 grouping](./v3-vegetation/v2/metrics.json), and [sparse adaptive grouping](./v3-vegetation/adaptive/metrics.json) data include matching screenshots.
- V1-style mode here reconstructs **only its vegetation grouping** in the current build; it is not a full historical V1 build. The roadside and dense-forest requested positions are clamped by gameplay to `(0, 1.95, 258)` and `(-215, 2.79, 258)` in every mode.
- A second same-build comparison toggled [legacy](./v3-vegetation/v2-legacy/metrics.json) versus [tight](./v3-vegetation/v2-tight/metrics.json) bounds. An [alternating three-round A/B](./v3-vegetation/bounds-ab.json) used one warmed scene at four poses to reduce between-session drift.
- GPU activity varied substantially. The GPU reached 85°C and 100% utilization; identical 96 m builds varied by several milliseconds across [first](./v3-vegetation/v2-tight/metrics.json) and [second](./v3-vegetation/v2-tight-final96/metrics.json) runs. Treat small standalone FPS differences as uncertain.

## Why V2 increased draw calls

The source Norway spruce contains 11 separately rendered mesh/material parts, black spruce 9, and the small tree 3. Every visible spatial cell multiplies those parts into draw submissions. [Live inventories](./v3-vegetation/v2-legacy/inventory.json) measured:

| Grouping | Vegetation chunks | Vegetation mesh objects | Distinct vegetation instances | Checkpoint calls | Checkpoint triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| V1-style sparse fast path | 366 | 2,038 | 8,650 | 5,255 | 88.7m |
| V2 fine cells | 402 | 2,326 | 8,650 | 6,058 | 78.6m |
| Sparse adaptive merge | 371 | 2,083 | 8,650 | 5,521 | 78.9m |

V1's broad sparse-tree bounds submit many offscreen trees. V2 fixes that, but the extra 36 cells create 288 more mesh objects and more visible draws at the checkpoint. [GLB material inspection](../../scripts/performance/voron-glb-audit.mjs) found no compatible tree primitives with the same material and texture that could safely collapse into one draw. Merging incompatible materials would change bark/foliage appearance or still require separate material-group draws.

The trial adaptive method combined neighbouring fine cells only when their total occupancy stayed below a mesh-part/triangle cost threshold. It preserved every transform and tint but expanded some visible bounds. [The full comparison](./v3-vegetation/) showed that lower call counts alone did not improve frame time:

| Pose | V1-style median / P95 | V2 median / P95 | Adaptive median / P95 | V2 → adaptive calls | V2 → adaptive triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Checkpoint | 99.5 / 102.9 ms | **96.7 / 100.6** | 98.3 / 104.3 | 6,058 → 5,521 | 78.6m → 78.9m |
| Dense woodland | 82.2 / 87.6 | **80.5 / 84.7** | 84.4 / 89.1 | 5,039 → 4,652 | 59.6m → 61.8m |
| Beneath main array | 19.4 / 21.2 | **13.1 / 14.5** | 13.6 / 15.4 | 625 → 622 | 4.1m → 5.3m |
| Technical compound | 40.0 / 42.2 | **29.6 / 32.0** | 32.9 / 36.6 | 2,175 → 2,135 | 19.2m → 26.4m |
| Receiver interior | 35.7 / 37.8 | **23.1 / 25.6** | 25.5 / 28.8 | 1,790 → 1,807 | 12.7m → 19.5m |

V2 grouping also won the roadside, radar approach, between-array, building entrance, and underground median comparisons. The adaptive mode remains available only with `?voronPerf=1&floraGrouping=adaptive` to reproduce the diagnostic; normal gameplay uses V2 grouping. Strict and coarse front-to-back vegetation ordering were also rejected after [alternating trials](./v3-vegetation/depth-order-64m-ab.json) showed no stable gain and strict ordering regressed the checkpoint.

## Accepted culling correction

[FloraInstancedSystem.tsx](../../components/shared/FloraInstancedSystem.tsx) previously expanded an instanced mesh's bounding sphere by `radius × 1.30 + 1 m`, and inflated its geometry bound again. The wind shader's maximum world-space trunk sway is below 0.60 m and combined leaf displacement below 0.18 m at peak gust. A `base radius + 1 m` sphere therefore still encloses every animated instance but avoids applying a 30% margin to the full width of a large cluster. Meshes and shadow casters are only rejected when their full wind-aware sphere is outside the relevant frustum.

At the checkpoint, with identical V2 cells:

| Metric | Legacy bound | Tight bound |
| --- | ---: | ---: |
| Draw calls | 6,058 | 5,955 |
| Submitted triangles, all passes | 78,628,253 | 74,511,480 |
| Shadow-map calls | 693 | 668 |
| Shadow-map triangles | 15,370,033 | 13,391,154 |
| Shadow-map GPU time, 20-frame timer query | 4.72 ms | 4.44 ms |
| Whole-render GPU time, separate 20-frame queries | 97.5 ms | 96.4 ms |
| CPU time inside renderer calls | 25.8 ms | 24.9 ms |
| Shader programs after warmup | 163 | 163 |

The [shadow pass data](./v3-vegetation/shadow-legacy/shadow-pass.json) and [tight result](./v3-vegetation/shadow-tight/shadow-pass.json) include every shadow caster, not just vegetation. The shadow-map resolution and foliage depth material are unchanged. At the other nine views, tight bounds saved 29–216 calls and 0.25–2.9m triangles. The separate full-view FPS windows varied in both directions. In the alternating same-scene A/B, three-round **median frame time** was 104.2 → 100.9 ms at the checkpoint, 89.6 → 88.2 ms in dense forest, 32.1 → 31.2 ms in the compound, and 13.7 → 13.6 ms beneath the array. This supports a modest gain, not a large recovery.

The tallest measured tree in the [live inventory](./v3-vegetation/v2-tight/inventory.json) was 25.3 m. The moon's horizontal-to-vertical light ratio is about 1.27, projecting a shadow under 33 m including the 1 m wind margin. The existing 48 m caster-view margin therefore still includes offscreen trees able to shadow the visible region. The flashlight and moon shadow settings were not changed.

## Other cell widths

A 128 m mid-tier trial, keeping 60 m near and 160 m far cells, cut checkpoint calls from 5,955 to 5,335 but raised roadside submissions from 77.5m to 81.2m triangles and building-entrance submissions from 18.1m to 20.0m. The [first 128 m run](./v3-vegetation/v2-tight-mid128/metrics.json) looked faster; the [repeat](./v3-vegetation/v2-tight-mid128-repeat/metrics.json) lost that advantage and was slower at the building entrance. Adjacent checkpoint GPU timer queries were 98.5 ms at 96 m and 96.6 ms at 128 m, while CPU renderer time varied abnormally at 52.7 versus 47.3 ms. This evidence does not establish a reliable 128 m improvement, so it is **not** the gameplay default. The diagnostic mode is `?voronPerf=1&floraMidCell=128`. The code preserves the original 96 m wind phase indices even in that mode.

## Visual and instance checks

- [V1-style](./v3-vegetation/v1/inventory.json), [V2](./v3-vegetation/v2-legacy/inventory.json), [adaptive](./v3-vegetation/adaptive/inventory.json), and [tight-bound](./v3-vegetation/v2-tight/inventory.json) inventories have identical SHA-256 hashes for every model group's matrix and paired tint data: exactly **2,800 trees, 1,650 shrubs and 4,200 grass clumps**. The original GLBs, materials, texture objects, foliage translucency, wind amplitude, shadow-map resolution and radar geometry are unchanged.
- Matched ten-view screenshots were captured for every grouping and both bound modes. [Checkpoint legacy](./v3-vegetation/v2-legacy/checkpoint.png) / [tight](./v3-vegetation/v2-tight/checkpoint.png) and [forest legacy](./v3-vegetation/v2-legacy/dense-forest.png) / [tight](./v3-vegetation/v2-tight/dense-forest.png) show the same tree density, silhouettes and array detail. [Image differences](./v3-vegetation/image-diff.json) average below 3/255 per RGB channel in nine of ten views. The close forest view differs more because wind advanced between screenshots; manual inspection found no missing foliage. This comparison does not prove frame-perfect animated shadow equivalence.

## Memory accounting

The existing asset audit already deduplicated vertex/index arrays shared by chunk geometry wrappers. [voronAssetRegistry.ts](../../components/case14/perf/voronAssetRegistry.ts) now also counts each unique **instance matrix, instance color, morph and interleaved buffer resource** once. The corrected live decoded-asset estimate is **659.68 MB**: 54.3 MB geometry/instance buffers plus about 605.4 MB textures. It is the same across all grouping modes; fewer chunk objects do not eliminate instance data. This is **not measured VRAM** and omits render targets and driver overhead. The renderer reported 235 texture objects after warmup; the asset audit found 199 scene-owned textures, with the rest outside that scene-material walk.

## Validation and remaining work

The production build and TypeScript check passed. The focused Voron engineering, spatial, culling, light-selection and new flora-preservation/buffer-accounting tests passed. Final-build browser gameplay and multi-angle traversal results are recorded below when complete.

V3's requested **substantial** vegetation frame-time recovery remains unverified. The current checkpoint still runs near 10 FPS, and the dominant remaining cost is foliage fragment work and global point-light evaluation, as the [earlier V3 isolation](./performance-recovery-v3.md) demonstrated. A safe next step would be an early-depth or per-object lighting experiment with exact alpha-to-coverage, wind and shadow matching. Merely reducing triangles or merging chunks further is unsupported by these measurements.
