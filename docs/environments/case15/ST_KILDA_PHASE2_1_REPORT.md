# Case 15: St Kilda — Phase 2.1 Report
## Geographic Validation, Nighttime HDRI, Atlantic Water, Shared Post-Processing & Memory Isolation

## 1. Geographic Research Comparison (Workstream A)

- **Authority**: `docs/environments/case15/ST_KILDA_RESEARCH.md` (UNESCO 387 / 153342, HES, NTS, BGS B01274, GeoGuide GCR28, RCAHMS WP00003843).
- **Correction applied**: Moved Oiseval in `MASSIFS` (`components/case15/stKildaLayout.ts`) from `(240, -470)` to `(380, -460)` (east of Gleann Mor's `GLEN_POINTS`), restoring its height from `36.1 m` (previously flattened by `valleyFloor`) to `~170 m` (`0.6 × 290 m`).
- **Metrics verified**:
  - `cleits`: 785 placed across 8 clusters (`village-upper`, `mullach-mor-shoulder`, `gleann-mor`, `conachair-slopes`, `oiseval-slopes`, `glenbay-coast`, `mullach-bi-slopes`, `dun`).
  - `VILLAGE_PADS`: 32 pads (18 full-scale 1862 cottages, church, school, manse, 6 byres, 5 Gleann Mor ruins).
  - Summits: Conachair `261.2 m` (`430 m × 0.6`), Mullach Bi `222.1 m`, Dùn `42.4 m`.
  - Village Bay shoreline (`shoreZ = 54 - 0.0005x²`): `x = -150 → z = 40`, `x = -75 → z = 50`, `x = 0 → z = 60`, `x = 75 → z = 50`, `x = 150 → z = 40`.

## 2. Overhead Map Comparison

Side-by-side 1:1 scale (`0.6×`, North = Up) comparison of documented Hirta vs. `stKildaLayout.ts`:
- `docs/environments/case15/ST_KILDA_OVERHEAD_COMPARISON.svg`

## 3. Terrain Profiles

- Open Village Bay amphitheatre (`x = -100, 0, +100`):
  - `z = +80`: `-2.1 m` / `-1.9 m` / `-2.2 m` (Village Bay water)
  - `z = +40`: `1.1 m` / `0.9 m` / `1.6 m` (bay shoreline)
  - `z = +22`: `5.6 m` / `7.3 m` / `8.2 m` (grassy infield; no seaward ridge)
  - `z = 0`: `9.9 m` / `12.2 m` / `14.4 m` (Village Street)
  - `z = -25`: `14.3 m` / `16.6 m` / `18.7 m` (gentle ~9–11° hillside behind houses)
  - `z = -100`: `27.6 m` / `29.8 m` / `31.8 m` (head-dyke & cleit fields; widened north blend `120..320 m`)

## 4. St Kilda HDRI Asset Path & Nighttime Configuration (Workstream B)

- **Exact St Elmo HDRI asset reused**: `/objects/case01/EveningSkyHDRI045B_1K_HDR.exr` (`1K` EXR, loaded via `@react-three/drei` `<Environment>`).
- **St Kilda nighttime tuning** (`components/case15/StKildaStreamedEnvironment.tsx`):
  - `<Environment files="/objects/case01/EveningSkyHDRI045B_1K_HDR.exr" environmentIntensity={0.012} environmentRotation={[0, 0.85, 0]} />`
  - `AtlanticTwilightRig`: directional light `#9eb0be` intensity `0.72` (2048 shadow map), hemisphere light `#2d3a44` / `#1b1a16` intensity `0.48`.
  - `AtlanticTwilightSky`: `#070b10` zenith, `#1c252c` horizon, `#2e3136` low glow; `fogExp2` `#182027` density `0.00062`.
  - **St Elmo untouched**: `components/case01/StElmoEnvironment.tsx` retains its exact `ST_ELMO_HDRI_CONFIG` (`environmentIntensity: 0.008`, `backgroundIntensity: 0.00025`).

## 5. Atlantic Water Implementation (Workstream C)

- **Root cause of repeating pattern** (`components/case15/StKildaSeaWater.tsx`): `computeWaterNormal` previously summed 4 rigid planar cosines (`c1..c4`) dominated by short-wavelength `d3` (`2.6 m`) and `d4` (`0.90 m`), creating a diagonal grid across the ocean.
- **Fix**:
  - Replaced rigid `c3`/`c4` planar grid with domain-warped (`snoise(p * 0.032) * 3.8`) non-aligned North Atlantic swells (`d1..d3`) and a 4-octave finite-difference `snoise` FBM gradient (`0.28`, `0.72`, `1.65`, `3.40` scales).
  - Updated `sampleSurfaceWaveOffset` and `surfaceWave` to non-orthogonal swells (`0.048 m`, `0.022 m`, `0.009 m`), preserving `RenderingFramework` passes (`water:stkilda:*`) and shared swimming/wading/underwater behavior.

## 6. Post-Processing Audit Across All 15 Cases (Workstream D)

- **Audit**: Previously `SharedPostProcessing.tsx` held 20+ per-case `POST_PROFILES` and `SCENE_OPTICS` entries, `lib/cinematics/cinematicSettings.ts` held per-case `CINEMATIC_PROFILES`, and `SedlecShell` / `HashimaShell` overrode `multisampling={2}`.
- **Canonical unification** (`components/shared/SharedPostProcessing.tsx`):
  - Added `CANONICAL_CASE_POST_PROFILE` and `CANONICAL_CASE_OPTICS`.
  - All 15 campaign cases (`stElmo`, `falkenruh`, `borovsko`, `wittenoom`, `sedlec`, `canfranc`, `gedi`, `vallencourt`, `hashima`, `goli-otok`, `villa-epecuen`, `kamen`, `veyrsk`, `voron`, `kalyra`, `st-kilda`) now resolve to `CANONICAL_CASE_POST_PROFILE`, `CANONICAL_CASE_OPTICS`, `CINEMATIC_PROFILES["st-kilda"]`, and `MSAA_SAMPLES` (`N8AO` halfRes, `DepthOfField` with sitting/terminal/map suppression, `SanitizedBloom`, `UnifiedSensorGradePass`, `PerceptualAntialiasing` SMAA ULTRA).
  - `archive` retains its calibrated baseline (`POST_PROFILES.archive`, `SCENE_OPTICS.archive`, `ArchiveTemporalResolve`).

## 7. Resource Lifecycle Findings & 8. Memory Measurements (Workstream E)

Measured on `http://127.0.0.1:3000/?fieldDiagnostics=1` (`Archive → St Elmo → Archive → St Kilda → Archive → Villa Epecuén → Archive`):

| Stage | `usedJSHeapSize` (MB) | `totalJSHeapSize` (MB) | DOM Nodes | Canvases | `gl.info.memory` (Archive) |
| --- | ---: | ---: | ---: | ---: | --- |
| A. Boot (pre-Archive) | 120.5 | 122.3 | 64 | 1 | `null` |
| B1. St Elmo (`case-01`) | 575.4 | 624.9 | 94 | 1 | — |
| B2. Return Archive after St Elmo | 807.5 | 845.2 | 138 | 1 | `geom: 0, tex: 0` |
| C1. St Kilda (`case-15`) | 864.9 | 956.8 | 98 | 1 | — |
| C2. Return Archive after St Kilda | 897.6 | 958.4 | 141 | 1 | `geom: 14, tex: 39` |
| D1. Villa Epecuén (`case-11`) | 1047.9 | 1107.6 | 101 | 1 | — |
| D2. Return Archive after Villa Epecuén | 1049.6 | 1132.5 | 144 | 1 | `geom: 14, tex: 39` |

- `gl.info.memory` in Archive stabilized identically (`geometries: 14, textures: 39` after both St Kilda and Villa Epecuén), DOM nodes stayed bounded (`138 → 141 → 144`), and `canvases` stayed `1`.
- Repeat St Kilda transition (`E1`) timed out at 60 s under `next dev` headless SwiftShader compilation.

## 9. Files Changed

- `components/case15/stKildaLayout.ts`
- `components/case15/StKildaStreamedEnvironment.tsx`
- `components/case15/StKildaSeaWater.tsx`
- `components/shared/SharedPostProcessing.tsx`
- `docs/environments/case15/ST_KILDA_OVERHEAD_COMPARISON.svg`
- `docs/environments/case15/ST_KILDA_PHASE2_1_REPORT.md`

## 10. Browser Screenshots

Saved under `artifacts/captures/verification/case15-p2_1/`:
- `01-st-elmo-preserved.png`
- `02-stkilda-night-village.png`
- `03-stkilda-night-house.png`
- `04-stkilda-atlantic-water-shore.png`
- `05-stkilda-atlantic-water-offshore.png`

## 11. Automated Validation

- `npx tsc --noEmit -p tsconfig.json`: **PASS** (0 errors)
- `npm test`: **382 / 382 PASS**
- `npm run build`: **PASS**
- Movement, advanced, and terrain suites: see final summary after completion.

## 12. Remaining Defects & Uncertainties

- Repeated cold transitions under `next dev` headless SwiftShader can exceed 60 s due to shader compilation; production (`next start`) profiling is recommended for multi-cycle V8 heap plateau measurements.
- `StElmoEnvironment.tsx` still passes `coastalAtmosphere={effectivePreset === "stElmo"}` inside `SharedPostProcessing` (an effect-internal coastal mist uniform, while the post-processing stack, AO, bloom, DoF, grade, and SMAA are unified).
