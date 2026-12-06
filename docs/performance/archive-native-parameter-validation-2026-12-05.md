# Archive native shader parameter validation — December 5, 2026

The receiver-local native parameter patch has a modest, measured program-creation benefit for the representative corridor wainscot shader. Retain it for that benefit; do not treat it as resolution of the Archive traversal freezes. No further shader architecture, application instrumentation, warmup, asset or lighting changes were made during this validation.

## Comparison and controls

The expensive programs were selected from `archive-steady-state-2026-12-05T15-31-03-069Z.json`: Repository floor (`p24:s16:ph2:sh3`), corridor wainscot (`p32:s12:ph3:sh3`) and radiator (`p24:s16:ph2:sh3`). They cost 2743.3, 2593.5 and 1643.8 ms respectively in that recording. Those historical times are selection evidence, not matched benchmark controls.

Both A/B states use the current authored materials, Configuration A, portal corrections and uniform-based structural bias clamp. Baseline disables only the receiver-local native parameter descriptor, restoring native counts **132/50/1/30/33/1**. Candidate supplies the receiver's counts. Holding bias fixed isolates the native parameter patch independently from the bias change; this is not a byte-for-byte reconstruction of every December 5 source file.

The repository's `ChromeMcpClient`, F10 recorder, program trace and existing asynchronous GPU query were used. Hardware: RTX 4050 Laptop GPU, Chrome ANGLE/D3D11, 1280 × 720 production viewport. Initial served build: `xf6djcDdvvXy6XcWf7Mgi`. Production shader sources and actual active uniform interfaces were captured from Three's linked programs.

The isolated replay used the captured complete GLSL sources, eight fresh isolated browser sessions and eight creations of each program in each A/B state, reversing A/B order in alternate sessions. Chrome shader-disk/program-cache disabling flags were supplied. NVIDIA's own driver caches were not cleared. These are fresh WebGL programs, not a claim that every external driver cache was cold.

## Generated source and complexity

Sizes are UTF-8 bytes; baseline → candidate.

| Program | Vertex GLSL | Fragment GLSL | Expanded direct-light evaluations | Local point / spot shadow expressions | Active uniform entries |
| --- | ---: | ---: | ---: | ---: | ---: |
| Repository floor | 21,679 → 21,671 | 96,164 → 96,149 | 40 → 40 | 2 / 3 → 2 / 3 | 282 → 282 |
| Corridor wainscot | 21,978 → 21,970 | 96,473 → 96,458 | 44 → 44 | 3 / 3 → 3 / 3 | 295 → 295 |
| Radiator | 21,706 → 21,698 | 97,560 → 97,545 | 40 → 40 | 2 / 3 → 2 / 3 | 277 → 277 |

Each selected program saves **23 bytes**, about 0.02% of its combined GLSL. Token counts, expanded BRDF calls, shadow expressions and coordinate assignments are unchanged. Across all **81 matched production program pairs**, these complexity counters and active uniform names/types/sizes match.

The replay requested ANGLE-translated source before shader deletion. All **24 paired replays** produced byte-identical vertex HLSL and byte-identical fragment HLSL. Their respective vertex/fragment sizes were floor 18,647/150,681 bytes, wainscot 19,581/150,334 and radiator 19,784/140,251. This establishes unchanged emitted HLSL complexity; GPU machine instruction counts are not exposed by this infrastructure and were not measured.

The initial capture's translated-source strings were empty after Three's shader cleanup. Those empty strings are not counted as translation equivalence evidence; the separate pre-deletion replay supplies that evidence.

## Creation, linking and first use

WebGL defers work: `compileShader` and `linkProgram` API calls measured **0–0.1 ms** each. Almost all observed blocking occurred during first-use validation/reflection (`getProgramInfoLog`, shader logs and active uniform/attribute enumeration), just as Three performs during `getUniforms()`. First `useProgram` binding measured **0–0.1 ms**. No `finish`, blocking GPU fence or shader warmup was added.

The table reports the combined compile/link/validation/reflection/binding wall time, eight trials per state. It must not be described as exclusive driver compilation time or exclusive linking time: this API does not attribute deferred work separately to those stages.

| Program | Baseline mean | Candidate mean | Change | Observed ranges, baseline / candidate |
| --- | ---: | ---: | ---: | --- |
| Repository floor | 2880.2 ms | 2826.5 ms | −1.9% | 2745.5–3083.6 / 2659.6–3415.2 ms |
| Corridor wainscot | 3400.3 ms | 3096.5 ms | **−8.9%** | 3254.1–3857.9 / 2608.1–3240.6 ms |
| Radiator | 1896.2 ms | 1852.0 ms | −2.3% | 1790.6–1972.1 / 1767.8–1965.5 ms |

The wainscot candidate was faster in **8/8 paired trials**, including both execution orders. The pooled three-program mean was 2725.6 → 2591.7 ms (**−4.9%**). The floor and radiator differences are small relative to their run variation. Identical HLSL does not explain the setup-time difference; attribution to a specific translator/linker stage would be speculation.

The actual three-pose production encounter run did **not** establish an interaction improvement: its 71 matched program-creating draws totaled **128,678.8 ms candidate versus 124,084.2 ms baseline**. Candidate ran first and baseline second, with different encounter/pass order; these totals are not counterbalanced proof of regression or improvement. No reduction in the historical 42.40-second or 27.30-second freezes is claimed. The patch is retained on the narrower, repeatable wainscot program-creation result, not on these traversal totals or a projected reduction of the historical 100 seconds.

## GPU, image, bindings and reuse

At the settled Carrel pose, existing GPU timers were sampled in candidate/baseline/candidate/baseline order, 360 animation frames per block after three seconds of settling. The first sample of each block was discarded.

| State | Valid samples | Median GPU | p95 GPU | Mean GPU |
| --- | ---: | ---: | ---: | ---: |
| Baseline | 359 | 2.490 ms | 3.423 ms | 2.684 ms |
| Candidate | 360 | 2.498 ms | 3.546 ms | 2.730 ms |

There is **no steady-state GPU improvement**. The small differences do not establish a GPU regression in this short, single-pose run. This is scene execution timing, not per-shader GPU profiling.

A synchronous native scene render into the same 640 × 360 target, with unchanged transforms/light state between the two renders, compared **921,600 RGBA channels**: **zero changed channels**, maximum and mean difference both zero. The native renderer performed its transmission pass normally. This is a controlled Carrel lighting/image equivalence check, not a 19-pose or all-floor visual acceptance claim.

All 81 paired uniform interfaces match, including **six transmission-material pairs**. Native `pointLights`, `spotLights`, `pointShadowMap` and `spotShadowMap` arrays are inactive in these local programs; their custom fixture-bound replacements remain active. No new sampler interface, array upload offset, shadow map assignment, tone-mapping rule or transmission texture binding was introduced. Native material, geometry, output-space, side, shadow-type and shadow-enable key dimensions remain intact. Retained automated tests check fixture bindings, hidden-storey light identities, compatible source sharing and separation of active material features.

Runtime reuse was checked separately after baseline and candidate programs were both encountered at the Carrel pose. Five further A/B switches forced material updates. Program count stayed **117**, recorder shader-operation count stayed **102**, program-trace count stayed **34**, and `getError()` stayed **0** on every switch. No additional compilation/linking occurred when returning to either cached state.

## Installation and reproducibility

Clean `npm ci --no-audit --no-fund` completed successfully (420 packages), and postinstall automatically reapplied both pinned dependency patches. The first attempt encountered a Windows lock on Next's SWC module; stopping the project's production and dev processes released it. Two subsequent explicit Archive patch runs were successful. The integration test confirmed unchanged source on reapplication, matching native/browser integrations and rejection of unsupported/incomplete layouts. No lockfile change was required.

Raw evidence is in [the validation captures](../../artifacts/captures/archive-native-parameter-validation/), including [the linked production sources](../../artifacts/captures/archive-native-parameter-validation/all-programs.json), [the source/interface comparison](../../artifacts/captures/archive-native-parameter-validation/source-comparison.json), [the replay timings](../../artifacts/captures/archive-native-parameter-validation/replay-timing.json), [the image comparison](../../artifacts/captures/archive-native-parameter-validation/visual.json) and [the program reuse check](../../artifacts/captures/archive-native-parameter-validation/reuse.json). The same directory contains both production traces, 48 individual replay captures and four GPU sample arrays. Disposable runners under [the temporary artifacts folder](../../artifacts/tmp/) compose the existing Chrome MCP harness; no diagnostic code was added to the application.

Finding 11 remains open. This validation supports a limited program-setup benefit and compatible bindings; it does not solve the dominant shader permutations or sign off foreground traversal performance.

After the clean install, TypeScript and all **239 tests** passed; movement **85/85**, advanced **57/57**, terrain **10/10** passed. Production build passed and the server was restarted on **port 3187**. The final HTTP response was **200**, and its HTML contains the on-disk build ID **`-OMKEJGIDmY3M39QksUMB`**. See [the served-build evidence](../../artifacts/captures/archive-native-parameter-validation/served-build.json), verified at 2026-12-05T16:07:59.116Z. Browser adapter/all-case transition checks were not rerun in this representative shader benchmark.
