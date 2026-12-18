# Voron-2 performance recovery V3

## Result

V3 found that V1/V2 were optimising the wrong resource. Voron is **fragment/fill-rate bound**, not geometry- or draw-call bound. It was fixed by removing provably-zero per-fragment lighting work rather than by changing vegetation.

Measured on the NVIDIA GeForce RTX 4050 Laptop GPU (ANGLE, Direct3D 11, WebGL 2, 1920 × 1080, DPR 1, `EXT_disjoint_timer_query_webgl2` available), in a production build, with identical camera poses, warm shaders and repeated samples:

| View | FPS before → after | Median frame | P95 | P99 | Draw calls | Submitted triangles |
| --- | --- | --- | --- | --- | --- | --- |
| Checkpoint Approach | 8 → **10** | 122.2 → 96.7 ms | 127.5 → 99.1 ms | 131.0 → 102.0 ms | 6,058 → 6,058 | 78,628,253 → 78,628,253 |
| Reachable roadside forest | 8 → **10** | 123.4 → 97.3 | 128.3 → 100.9 | 128.6 → 101.9 | 6,245 → 6,245 | 79,215,429 → same |
| Dense woodland | 10 → **13** | 98.6 → 78.4 | 102.6 → 83.0 | 108.7 → 85.8 | 5,039 → 5,039 | 59,638,180 → same |
| Main radar from distance | 7 → **10** | 134.4 → 100.5 | 147.5 → 108.4 | 152.9 → 109.5 | 4,253 → 4,253 | 53,359,515 → same |
| Beneath the main array | 52 → **76** | 19.3 → 13.0 | 20.7 → 14.6 | 21.5 → 16.1 | 625 → 625 | 4,145,790 → same |
| Technical compound | 18 → **34** | 54.0 → 29.0 | 58.0 → 32.1 | 62.2 → 32.6 | 2,175 → 2,175 | 19,176,968 → same |
| Receiver hall interior | 28 → **47** | 35.9 → 21.6 | 42.1 → 23.4 | 43.8 → 24.3 | 1,790 → 1,790 | 12,653,260 → same |
| Underground B1 | 35 → **42** | 28.6 → 24.2 | 32.2 → 25.9 | 33.5 → 29.0 | 1,834 → 1,834 | 13,903,454 → same |

Draw calls, submitted triangles, 33,212 vegetation instances, 2,326 vegetation meshes, 386 shadow casters and 229 texture objects are byte-for-byte identical before and after. Nothing was hidden, removed, re-LODed or rescaled.

## The confirmed bottleneck

A controlled resolution test at the checkpoint, same scene and camera:

| Configuration | GPU time per frame |
| --- | --- |
| 1920 × 1080 | 121.6 ms |
| 480 × 270 (16× fewer fragments, identical geometry) | 50.4 ms |
| 30.3 m fewer triangles, same fragments | no change (128.3 ms) |
| All vegetation shadow casters disabled (8.7 m fewer triangles) | no change (127.5 ms) |

Sixteen times fewer fragments saved 71 ms; thirty million fewer triangles saved nothing. Voron is fill-bound.

A second isolation removed vertex and fragment work in turn:

| Configuration | GPU time per frame |
| --- | --- |
| All 58 point lights visible | 121.5 ms |
| All point lights hidden | **59.5 ms** |
| Nearest 16 point lights visible | 74.0 ms |

**Northern half of the frame time was the global point-light loop.** The facility declares 57 point lights with 16–55 m attenuation radii, and three.js uploads every visible point light to every standard material. Every foliage, terrain and building fragment therefore evaluated 57 lights, most of which reach exactly zero at that fragment. This also explains why V1 and V2 reduced triangles by 10–44 m and produced no reproducible frame-time gain: the removed geometry was not the cost.

GPU render time at the checkpoint on the final build is 99 ms against a 24 ms CPU submission cost, so the limit remains GPU fragment work.

## Implemented optimisation

`components/case14/VoronLightBudget.tsx` and `components/case14/voronLightSelection.ts`.

A point light with `distance` D contributes exactly zero beyond D: three's distance attenuation reaches 0 at the cutoff. A light whose influence sphere misses the camera frustum therefore cannot change any rendered pixel. Each decision tick the controller:

1. Builds the camera frustum and tests every point light's attenuation sphere against it.
2. Keeps every light that can reach the view, unmodified in intensity, colour, distance and decay.
3. Excludes underground-complex lights while the player is on the surface, and includes them when the player is below ground.
4. Pins the visible count to one of two fixed budgets — 12 or 36 lights — padding any shortfall with the nearest out-of-frustum lights. Because the padded lights cannot reach the frustum, the padding is invisible; because the count is pinned, the renderer sits on two shader variants instead of compiling a new one whenever the light count changes.
5. Pre-compiles both variants with `gl.compileAsync` while the case is still loading, so no gameplay frame compiles a program.

Decisions run at most every 120 ms and only when the camera has moved or turned, in a priority −100 `useFrame`. A typical look drops from 57 lights to 12; the checkpoint (33 lights genuinely reach the wide 55° frustum) drops to 36; the receiver hall drops to 12.

Causal A/B on the same build, alternating forced budgets with GPU timer queries, three rounds each:

| Pose | 12 lights, GPU | 56 lights, GPU | Delta |
| --- | --- | --- | --- |
| Technical compound | 26.3 ms | 38.2 ms | −11.9 ms |
| Checkpoint approach | 75.8 ms | 106.5 ms | −30.7 ms |
| Receiver hall | 22.2 ms | 30.5 ms | −8.3 ms |

## Why the vegetation architecture was not re-batched

V3 asked for the V2 draw-call regression to be corrected with better grouping. The measurements removed the premise:

- **Where the draw calls come from.** Each source GLB is 3–11 independently rendered primitives with distinct materials and distinct textures (Norway spruce: 11 primitives, 10 materials, 20 images; small tree: 3 primitives; bush: 3). V2's per-chunk partitioning multiplies that: 2,326 vegetation instanced meshes = ~92 Norway chunks × 11 parts + ~86 black-spruce chunks × 9 + ~78 small-tree chunks × 3 + bushes + grass. Vegetation is 1,926 of 6,058 draws.
- **Why merging is not available.** No two primitives in any tree share a material *and* texture atlas (verified by parsing the GLB JSON chunks, `scripts/performance/voron-glb-audit.mjs`). Merging them would either change the material response or produce the same number of material-group draws.
- **Why fewer calls would not pay.** Removing 1,446 vegetation draws and 30.3 m triangles (mid tier hidden) changed GPU time by 0 ms in the controlled test above. The frame is not submission-bound; CPU time inside renderer calls is 24 ms against a 99 ms GPU frame.

Reducing draw calls here would have traded visual risk for no measurable frame time. It was rejected on evidence rather than left undone by accident. The V1/V2 sound changes — spatial radar partitioning, survey throttling, cached flashlight reference, corrected sampling, the sparse-cell fix and conservative shadow-caster bounds — are untouched.

## Shadow pass

Vegetation casts shadows into the moon map only. At the checkpoint that is 12.3 m effective triangles, measured live. Disabling every vegetation shadow caster changed frame time by −0.5 ms (within run-to-run noise) while removing the shadows from the image, so the shadow pass is not the cost and no shadow work was altered. V2's conservative caster selection (48 m view-frustum margin, wind-aware bounds) is unchanged and still correct: offscreen casters whose projected shadow can enter the view remain enabled.

## Visual equivalence

Matched A/B screenshots at identical poses, same build, one with the budget forced to all 56 lights and one with the live budget — the only difference is the culled point lights:

- `docs/environments/case14/v2/v3-lights/fence-line-{all-lights,budgeted}.png` — 44 lights removed; lamp pools, gatehouse lighting, fence highlights and snow contours identical.
- `docs/environments/case14/v2/v3-lights/checkpoint-{all-lights,budgeted}.png`
- `docs/environments/case14/v2/v3-lights/compound-{all-lights,budgeted}.png`
- `docs/environments/case14/v2/v3-lights/receiver-interior-{all-lights,budgeted}.png`
- `docs/environments/case14/v2/v3-lights/underground-{all-lights,budgeted}.png`

Before/after captures from the benchmark: `docs/environments/case14/v2/v3-before/*.png` against `docs/environments/case14/v2/v3-final2/*.png`.

A 16-step 360° rotation at the checkpoint kept a stable shader program count, showed no light popping (a culled light's pool is always off-screen when it is culled, so the toggle cannot be seen) and no new stalls; worst frames in the sweep match the scene's own content cost. On the final build the flashlight toggled on → off → on with the profiler flag following and draw calls unchanged at 6,058, archive return and Voron re-entry both succeeded, and the facility survey opens. The survey's live-position marker was verified in the V2 run (`translate(-60, -50)` → `translate(-32, -160)`); in this V3 pass only that it opens was re-checked, because the marker selector used by the probe did not match. Vegetation remained 33,212 instances throughout.

## Memory accounting

`components/case14/perf/voronAssetRegistry.ts` previously summed each geometry wrapper's buffers, so every spatial chunk re-counted the same shared vertex arrays. It now collects unique `BufferAttribute`/index arrays and sums each once (`uniqueBufferArrays`), and its note states that shared chunk wrappers are not counted repeatedly.

| Estimate | Before | After |
| --- | --- | --- |
| Reported asset estimate | 1,924.6 MB | 651.8 MB |
| Geometry buffers | inflated by chunk duplication | 46.4 MB across 6,710 unique arrays |
| Texture estimate | 605.4 MB | 605.4 MB |

These are decoded-size estimates (RGBA8 + mipmap allowance). Browser WebGL does not expose driver VRAM, and no VRAM figure is claimed.

## Validation

- `npx tsc --noEmit` — clean.
- `npm run build` — production build succeeds.
- `voron-array-engineering.test.mjs` — 13/13 pass.
- `voron-spatial-partition.test.mjs`, `voron-v2-culling.test.mjs`, `voron-v3-rendering.test.mjs` — 10/10 pass. New V3 tests cover lossless frustum rejection, sphere-touch conservatism, exact budget pinning without duplicate indices, large-budget selection, underground gating, and shared-buffer counting.
- Runtime on the final build: flashlight toggle (on → off → on, 6,058 calls unchanged), 360° rotation sweep, facility survey opens, archive return and re-entry (`scripts/performance/voron-v3-survey-probe.mjs`).

## Remaining bottlenecks

1. **Vegetation overdraw is now the largest cost.** The checkpoint still spends about 60 ms of GPU time on vegetation fragments: alpha-tested, double-sided leaf geometry with heavy depth complexity. Reducing it means changing foliage shading, which V3's visual rules forbid, so it is left untouched.
2. **The checkpoint still runs 36 lights** because 33 attenuation spheres genuinely intersect its wide frustum. Per-object or clustered light assignment (forward+ / tiled lighting) would remove the remaining zero-contribution work inside that set, and is the next highest-impact optimisation. It needs a custom light loop rather than three.js's global light list.
3. **Two extra shader variants** (12 and 36 point lights) raise the program count from 63 to 159. They are compiled during loading and cached; the cost is memory and load time, not frame time.
4. **60 FPS is not reached outdoors.** The checkpoint is 10 FPS; the interior and underground views are now 42–76 FPS.
5. **Weather/asset residency, KTX2 textures and sector streaming** were explicitly out of scope for V3 and remain unaddressed.
