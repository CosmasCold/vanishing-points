# Archive shader completion validation — December 5, 2026

## Isolated cold-source replay

`KHR_parallel_shader_compile` is available and effective on the measured **NVIDIA GeForce RTX 4050 Laptop GPU / Chrome ANGLE Direct3D11** configuration. This does not establish production traversal acceptance.

The replay uses the existing Chrome MCP harness and captured production sources from the [native parameter validation](./archive-native-parameter-validation-2026-12-05.md). Each program/mode/trial gets a fresh isolated browser with GPU shader disk/program caching disabled. Three trials per shader per mode, alternating order, give 18 independent cold contexts. Both modes submit identical source, attribute-zero binding and link requests. The deferred mode polls only `COMPLETION_STATUS_KHR` once per animation callback before querying logs, link status, uniforms or attributes. No draw, GPU fence or blocking completion loop is used.

| Captured local-shadow shader | Immediate CPU / wall, mean | Deferred CPU, mean | Deferred wall, mean | Deferred reflection, mean | Largest animation gap, immediate / deferred |
| --- | ---: | ---: | ---: | ---: | ---: |
| Repository floor, p24/s16 | 2262.87 ms | 3.47 ms | 2436.50 ms | 0.77 ms | 2315.1 / 12.1 ms |
| Corridor wainscot, p32/s12 | 2255.83 ms | 3.20 ms | 2406.40 ms | 0.63 ms | 2309.1 / 6.3 ms |
| Radiator, p24/s16 | 1431.30 ms | 2.73 ms | 1436.83 ms | 0.77 ms | 1496.9 / 6.3 ms |

CPU is submission plus all completion polls plus reflection. Wall time includes asynchronous compiler work and polling latency. All programs linked; all shader/program logs were empty. The largest individual completion query was 0.2 ms. Deferred runs had zero animation gaps over 100 ms and hundreds of animation callbacks while compilation ran. Headless Chrome callbacks were uncapped (about 6 ms apart); these are continuity measurements, not a claim about a display refresh rate. Deferred completion does not make compiler work disappear: floor/wainscot wall time increased modestly while main-thread blocking fell by more than 99%.

Raw measurements: [replay.json](../../artifacts/captures/archive-shader-completion-validation/replay.json). Reproduce with `node scripts/performance/archive-shader-completion-replay.mjs` after generating the linked source capture; the runner composes the existing Chrome MCP client.

## Installed Three.js and preparation audit

Three.js 0.186.1 `WebGLRenderer.compileAsync` submits through `compile`, then polls `materialProperties.currentProgram.isReady()`. Its completion polling itself does not reflect uniforms/attributes or query logs/link status. However it tracks the current program of each material, rather than every native program variant produced for that material, including transparent double-sided preparation.

`WebGLProgram.isReady()` uses the extension completion query when supported. Without the extension it returns immediately; that is not evidence of asynchronous completion. `getUniforms()` and `getAttributes()` lazily invoke `onFirstUse`, which queries logs/link status and reflects the program. Normal drawing calls `getUniforms()` and will therefore synchronize if a required program is still compiling.

The shared startup binding preparation already polls readiness before reflection. Its bounded polling-round limit can leave work for first draw, but it does not itself query incomplete programs. Archive's existing critical startup warmup covers the Carrel. The native transmission pass legitimately encounters other receivers before the main color pass, making it their first blocking consumer. It must remain intact.

## Production acceptance status

The first bounded gameplay preparation prototype **failed production acceptance**. The existing traversal's settled walking summaries omitted its teleport/settling interval; the production F10 recorder captured a **96.69-second** Repository transition stall, followed by **48.70-second** east-corridor and **18.78-second** west-corridor stalls. Its 90 program-creating draws above 100 ms totaled **163.69 seconds**. No performance acceptance is inferred from smooth settled frames.

The prototype's material-owner bookkeeping was incorrect when Archive local-light preparation replaced an authored material with its fixture-bound variant. Subsequent trials corrected ownership, prioritized adjacent zones and bounds distance, reused the existing local-light preparation context, and distinguished material versions consumed by native side passes from unconsumed changes.

| Controlled pose encounter run | Program-creating draw blocking | New-program draw trace entries | Worst frame | p95 frame | Final native programs |
| --- | ---: | ---: | ---: | ---: | ---: |
| Background preparation disabled | 155.769 s | 106 | 83.423 s | 27.2 ms | 189 |
| Corrected material owner | 138.160 s | 92 | 73.251 s | 36.0 ms | 263 |
| Adjacent-zone / bounds priority | 130.398 s | 87 | 74.368 s | 36.0 ms | 265 |
| Native side-pass version bookkeeping | 154.684 s | 85 | 79.085 s | 42.8 ms | 271 |

The priority trial's draw blocking fell 16.3%, but this fixed-order comparison is not counterbalanced proof of a repeatable effect. Crucially, it still has a 74-second transition stall and worse foreground frame timing. Its native cache contains **all 189 baseline keys unchanged plus 76 additional keys** for other receivers prepared within the selected neighboring zones. This proves actual baseline program identities were preserved; it also exposes substantial preparation that this route did not use. Whole-recording GPU medians were 4.000 ms baseline versus 5.758 ms priority. Those records mix active compilation and different pose durations; they are not an isolated steady-state GPU comparison and cannot establish preserved steady-state performance.

The final bookkeeping correction did not rescue the approach: 154.684 seconds of program-creating draw blocking is essentially the disabled baseline, with a 79.085-second worst frame and 42.8 ms p95. A smaller number of newly created programs in draws is not sufficient evidence of less blocking. The candidate was reverted after this result.

### Harness limitations discovered

All five runs in these captures have identical first/last player X/Z coordinates. The existing `setKeys` bridge writes an old key ref while movement reads the shared InputManager and requires real gameplay pointer lock. These are **pose encounters, not continuous walking acceptance**. Their F10 recorder still captures genuine first-use program stalls, including the 900 ms nominal settling interval that the walking frame summaries omit. The traversal script now saves this recorder, native keys and movement checks, and fails explicitly when no movement is observed.

The original headless page screenshots are uniform background images because this canvas is not composited by that screenshot path. They provide **no visual equivalence evidence**. The script now uses the existing realism-shot method: in-frame WebGL readback, with a vertical flip into a PNG. No visual acceptance is claimed from the old captures.

### Disposition

**Rejected and reverted the gameplay preparation integration.** The native receiver-local parameter patch remains provisionally retained. The rejected prototype and its lifecycle tests are preserved only as [a reproducibility patch](../../artifacts/captures/archive-shader-completion-validation/rejected-gameplay-preparation.patch) and [test source](../../artifacts/captures/archive-shader-completion-validation/rejected-gameplay-preparation.test.mjs) alongside the evidence; neither is part of production rendering. Its bounded native-cache submission/completion lifecycle passed seven targeted tests for readiness ordering, native reuse, material-owner replacement, side variants, cancellation, context loss/restoration, unsupported extensions and link errors. Those tests do not override failed performance acceptance.

The isolated extension result is established. A production solution is **not accepted**, and finding 11 remains open. No missing geometry, inferior fallback materials, deferred portal visibility, new startup warmup, global arrays, source-loop experiments or fences were introduced into the retained production implementation.

## Final verification and served build

After reverting the prototype, TypeScript and the production build passed; **239/239 tests** passed. Movement **85/85**, advanced **57/57** and terrain **10/10** checks passed during this investigation. The expedition check reported **21/23**, failing its browser boot/runtime lookup (`__gameStore` undefined) against its default port 3000; it does not establish a shader regression. The dev-server adapter suite was not rerun. The retained harness changes pass JavaScript syntax and editor problem checks; the new movement failure guard and PNG path have not been exercised by a subsequent complete route. No continuous-traversal or visual signoff is claimed.

Production was restarted on **port 3187** after the revert. HTTP **200** HTML contains build ID **`a6HFGB8VgdCsTx5f6fY9U`**, matching disk. See [served-build.json](../../artifacts/captures/archive-shader-completion-validation/served-build.json), verified at 2026-12-05T17:18:22.313Z.
