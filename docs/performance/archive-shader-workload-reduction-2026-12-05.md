# Archive shader compilation workload reduction — December 5, 2026

No production shader change was integrated. The reverted, stable production
implementation is retained unchanged. Six isolated source transformations of the
three captured expensive local-shadow programs produced no repeatable reduction
in compilation wall time, and the one diagnostic that did reduce it removes the
shadow sampling itself. This report records the repaired traversal harness, the
isolated experiment and the reason the workload cannot be reduced by rewriting
shader source.

## 1. Automated traversal harness

The existing Chrome MCP harness (`scripts/performance/archive-lighting-traversal.mjs`
with `scripts/performance/archive-traversal-browser.mjs`) was exercised against the
running production build (`http://127.0.0.1:3187/`). It uses the shared
`InputManager` (`window.__vpInputManager`, real DOM keyboard listeners), genuine
gameplay pointer lock on the real canvas, and continuous movement through the
normal camera controller. No player flags, pointer-lock properties, collision
rules or scene visibility are overridden; `initializeTraversal` throws unless
`canGameplayInput()` is true and the player stands through ordinary Space input.

One repair was required: the production build mounts the F10 steady-state
recorder only with `?archiveDiagnostics=1` (`diagnosticsEnabled()` in
`ArchiveSteadyStateRecorder.tsx`), so the recorder keys were previously inert
against production and `production-recording.json` was silently missing. The
runner now requests diagnostics explicitly, warns when no recording arrives, and
accepts a leg filter (`ARCHIVE_LEGS`) for focused re-verification.

Full five-leg run, `artifacts/captures/archive-traversal-verification-2026-12-05/`:

| Leg | Frames | Distance | Elapsed | p95 | Max frame | Programs | Results |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| carrel-to-repository | 408 | 11.49 m | 150,986 ms | 55.2 ms | 71,274 ms | 83 → 151 | door action at 49.6 s |
| repository-across | 768 | 6.10 m | 9,010 ms | 16.1 ms | 36.7 ms | 151 | no interaction |
| corridor-east | 858 | 17.70 m | 68,115 ms | 25.6 ms | 46,660 ms | 176 | — |
| corridor-west | 908 | 17.70 m | 41,153 ms | 22.4 ms | 28,045 ms | 200 | — |
| carrel-perimeter | 570 | 5.93 m | 15,108 ms | 27.2 ms | 8,206 ms | 204 | door action |

Every recorded frame carried `locked: true` and `inputActive: true`, including the
frames spanning each multi-second stall, so the frozen interval is sampled rather
than skipped (the stall appears as one oversized `frameMs`). Position changed on
every leg and the runner rejects zero-movement acceptance. PNG capture through
in-frame `readPixels` produced five non-uniform 1280×720 images (mean luma 5.1,
1.8, 57.5, 26.1, 5.5; min/max spans up to 0–121), and page console errors were
empty. A focused production re-run of one leg with diagnostics enabled wrote a
579 KB `production-recording.json`; that leg again captured a 116.9 s frame, which
confirms the transition freeze is recorded by the harness rather than lost.

The harness therefore meets the required contract: shared input authority,
genuine pointer lock, continuous movement, verified position change, complete
frame coverage and a verified PNG path. It is the only player dataset used here;
no manual benchmarking was performed.

## 2. Isolated workload experiment

Controls are the captured, complete production GLSL sources for the Repository
floor, corridor wainscot and radiator (`archive-native-parameter-validation/all-programs.json`,
matched through `source-comparison.json`). Each replay compiles one unchanged
vertex source plus exactly one transformed fragment source in a fresh isolated
Chrome instance on the RTX 4050 / ANGLE D3D11 path, with shader disk and program
caches disabled. Three counterbalanced trials per variant (creation order
reversed on alternate trials), three rendering scenarios, RGBA readback per
scenario and `EXT_disjoint_timer_query_webgl2` steady-state samples. Original
sources are retained beside every variant as reference controls
(`workload-2026-12-05/*-reference.frag|vert`).

Transformations, each tested in isolation:

| Variant | Change |
| --- | --- |
| `control` | unmodified captured source |
| `comments` | comments and blank lines stripped; calibrates experiment noise |
| `shadow-taps` | hoist the shared IGN phase and the five Vogel taps out of every PCF call |
| `normal-frame` | hoist the projected specular tangent frame and its derivative variance |
| `material-global` | one fragment-private `PhysicalMaterial` instead of a struct copy per inline expansion |
| `derivative-reuse` | reuse the material setup's `dNdx`/`dNdy` instead of recomputing `dFdx/dFdy(normal)` |

### Results

Compilation wall time is the program submit → `KHR_parallel_shader_compile`
completion interval; it includes ANGLE translation, driver compile, link and
validation, exactly as the production first-use stall does. Median of 3 trials.

| Program | Variant | Median | Range | vs control | Fragment HLSL | HLSL equal | Pixels identical |
| --- | --- | ---: | --- | ---: | ---: | --- | --- |
| floor | control | 3622.2 ms | 3283.1–3799.6 | — | 150,681 | — | — |
| floor | comments | 3681.3 ms | 3307.2–3729.8 | +1.6% | 150,681 | yes | yes |
| floor | shadow-taps | 3595.2 ms | 3185.0–3713.4 | −0.7% | 151,845 | no | yes |
| floor | normal-frame | 3541.9 ms | 2964.1–3628.3 | −2.2% | 153,905 | no | yes |
| floor | material-global | 3608.9 ms | 3309.1–3891.7 | −0.4% | 146,701 | no | yes |
| floor | derivative-reuse | 3624.8 ms | 3234.6–4313.6 | +0.1% | 150,469 | no | yes |
| wainscot | control | 3674.8 ms | 3402.2–4462.2 | — | 150,334 | — | — |
| wainscot | comments | 3733.8 ms | 3119.6–3849.5 | +1.6% | 150,334 | yes | yes |
| wainscot | shadow-taps | 3528.2 ms | 3496.3–3676.9 | −4.0% | 151,498 | no | yes |
| wainscot | normal-frame | 3685.9 ms | 3129.0–3755.6 | +0.3% | 153,558 | no | yes |
| wainscot | material-global | 3781.9 ms | 3075.0–4219.0 | +2.9% | 146,050 | no | yes |
| wainscot | derivative-reuse | 3783.6 ms | 3245.9–3831.0 | +3.0% | 150,122 | no | yes |
| radiator | control | 2202.0 ms | 1812.3–2220.8 | — | 140,251 | — | — |
| radiator | comments | 2185.2 ms | 1792.5–2185.7 | −0.8% | 140,251 | yes | yes |
| radiator | shadow-taps | 2233.5 ms | 2046.3–2238.5 | +1.4% | 141,415 | no | yes |
| radiator | normal-frame | 2040.1 ms | 2012.3–2063.3 | −7.4% | 143,039 | no | yes |
| radiator | material-global | 2148.5 ms | 1982.3–2173.4 | −2.4% | 136,477 | no | yes |
| radiator | derivative-reuse | 2110.7 ms | 2077.1–2215.1 | −4.1% | 140,039 | no | yes |

### What the generated code shows

The redundant GLSL is real. Each captured fragment repeats the interleaved
gradient noise phase and five Vogel taps in every PCF receiver, evaluates seven
`getShadow` and four to five `getPointShadow` bodies over the same material, and
computes `dFdx/dFdy(normal)` three times.

None of it survives into the compiler input in a reducible form:

- `comments` produces **byte-identical** HLSL (150,681 / 150,334 / 140,251 bytes)
  for all three programs, yet appears 0.8–1.6% faster. A single earlier trial of
  the same byte-identical pair reported −8.7% and a separate single trial of
  `shadow-taps` reported −22%; with three counterbalanced trials those apparent
  wins vanish. Run-to-run spread of the control alone is 31% (wainscot
  3402–4462 ms), so medians of three trials cannot resolve effects below roughly
  5%.
- `shadow-taps` makes the emitted HLSL **larger** (151,845 vs 150,681 bytes) with
  unchanged `cos`/`sin`/`sqrt` counts: the translator and D3D compiler already
  share those expressions, so hoisting only adds temporaries.
- `material-global` removes 4 KB of HLSL (2.7%) and moves compilation by −0.4%,
  −2.4% and +2.9%. `derivative-reuse` removes exactly two derivative instructions
  from the emitted HLSL (`ddx` 22 → 20) and moves compilation by +0.1%, +3.0% and
  −4.1%. HLSL size itself is not the cost driver.
- The sign of every effect differs between programs, which is the signature of
  noise rather than a systematic transform.

### Diagnostic bound

To locate the workload, `diagnostic-no-shadow` replaces every shadow-sampling
call with an unshadowed result (diagnostic only; it destroys shadows and cannot
be integrated). Three trials each:

| Program | Control HLSL | Diagnostic HLSL | Change in HLSL | Compile change |
| --- | ---: | ---: | ---: | ---: |
| floor | 150,681 | 133,583 | −11.3% | −10.0% |
| wainscot | 150,334 | 132,431 | −11.9% | −3.8% |
| radiator | 140,251 | 123,239 | −12.1% | −12.9% |

Deleting every shadow lookup in the program — the single largest removable block
of work — buys only 4–13% of compilation time. The remaining ~3.2–3.5 s is the
irreducible cost of the program's overall shape: 40–44 expanded direct-light
evaluations, a physical material with transmission and clearcoat, shadow uniforms
per receiver and the resulting optimization graph. No source rearrangement that
keeps those terms can recover a substantial share.

### Steady-state cost

All variants rendered pixel-identical output across the three scenarios
(roughness 0.20 / 0.55 with shadows, 0.85 without), interface hashes unchanged
except where a uniform name set legitimately moved. GPU timer medians stayed
within 0.61–0.71 ms (floor), 0.65–0.71 ms (wainscot) and 0.44–0.47 ms (radiator);
no variant demonstrates a GPU improvement or regression at this resolution. The
`derivative-reuse` variant is the only candidate with a genuine instruction-count
reduction (two finite-difference evaluations) and it is pixel-identical, but it
does not reduce compilation, which is the defect being addressed.

## 3. Conclusion

- No transformation meets the acceptance bar of a substantial, repeatable
  compilation reduction with compatible rendering. Nothing was integrated; the
  stable production implementation and the retained native parameter patch are
  untouched.
- The apparent large wins in earlier single-trial runs were measurement noise.
  The transform engine now writes per-trial controls, HLSL hashes and a summary,
  so this cannot be mistaken again.
- This rules out source-level shader rewriting as the lever for the Archive
  freezes. The measured bound (all shadow sampling removed: 4–13%) is smaller
  than the run-to-run spread of a single program. Reducing the workload requires
  fewer program variants or a smaller per-program shape, not cheaper GLSL text —
  and the previously rejected bounded-loop, numerical light texture, bulk startup
  preparation, neighbouring-zone speculation and geometry changes remain
  rejected. Production pose encounters remain unresolved.

## Reproduction

```bash
# Traversal harness (needs a running build; production requires diagnostics opt-in,
# which the runner now adds itself)
ARCHIVE_URL=http://127.0.0.1:3187/ node scripts/performance/archive-lighting-traversal.mjs artifacts/captures/out
ARCHIVE_URL=http://127.0.0.1:3187/ ARCHIVE_LEGS=repository-across node scripts/performance/archive-lighting-traversal.mjs artifacts/captures/out

# Isolated workload experiment: 3 programs x 6 variants x 3 counterbalanced trials
node scripts/performance/archive-shader-workload-replay.mjs --trials 3 \
  --out artifacts/captures/archive-shader-workload-validation/workload-2026-12-05

# Diagnostic bound (destroys shadows; measurement only)
node scripts/performance/archive-shader-workload-replay.mjs --trials 3 \
  --variants control,diagnostic-no-shadow \
  --out artifacts/captures/archive-shader-workload-validation/diagnostic-no-shadow
```

## Limitations

- Compilation time is the measured submit → completion interval, which combines
  ANGLE translation, driver compilation, linking and validation. It is not an
  isolated driver-compile number, and NVIDIA driver caches are not cleared.
- Three trials per variant resolve ~5% effects at best. The conclusion relies on
  all six transforms being smaller than that and on the shadow-removal bound.
- Per-variant GPU timing uses a single fullscreen triangle with synthetic
  uniforms at 512×512; it compares variants against each other, not the Archive
  scene's steady-state frame cost.
- No visual comparison of a transformed shader in a production pose is claimed,
  because no transform was integrated.
- The five-leg traversal run is one cold session; the 71.3 s and 46.7 s stalls are
  reproduced, not eliminated.
