# Case 11: Villa Epecuén — Phase 3 Report
## Water, Shoreline, Environmental Integration, and Memory Isolation

## 1. Water Framework Reuse

- Upgraded `components/case11/VillaEpecuenLake.tsx` from the Phase 1 placeholder surface to the shared `RenderingFramework` planar reflection + refraction/depth architecture (`components/case03/BorovskoReservoirWater.tsx` pattern, also used by `components/case10/GoliOtokSeaWater.tsx`).
- Registered `water:villa:reflection` (`reflection` stage) and `water:villa:refraction` (`refraction` stage) via `useRenderingFrameworkPasses("water:villa", ..., "case-11")`, and registered both `WebGLRenderTarget`s (including `DepthTexture`) via `framework.registerTarget(...)`.

## 2. Lagoon Material and Rendering Changes

- **Planar reflection & refraction**: Captures reflected sky/ruins and refracted lakebed + scene depth at half viewport resolution (`max(256, floor(size * 0.5))`).
- **Lagoon tuning**:
  - Restrained inland swell (`sampleLagoonWaveOffset` / `surfaceWave`: `0.010 m` broad, `0.004 m` wind chop, `0.0015 m` cross ripple) + 4-octave FBM capillary normal detail.
  - Hypersaline sediment optics (`WATER_EXTINCTION = vec3(0.28, 0.22, 0.24)`, `WATER_SCATTER = vec3(0.0065, 0.0085, 0.0072)`) and subtle mineral/salt shoreline foam at `0.01–0.16 m` depth.
  - Pre-dawn GGX directional glint from `villa-morning-light`, flashlight glint from `investigator-flashlight-spot`, and `DoubleSide` rendering with `undersideRadiance` refraction.

## 3. Terrain and Depth Consistency

- Retained `villaLakeGeometry()`, which samples `Math.max(0, LAKE_LEVEL - groundHeight(x, z))` at every vertex and omits triangles where `depth <= 0.006`.
- Water depth, surface clipping, and `VILLA_EPECUEN_WALKER.water` (`villaEpecuenTraversal.ts`) all derive from the single authoritative `groundHeight(x, z)` function, ensuring no dry terrain is concealed and wading transitions match visible water depth.

## 4. Underwater Integration

- Added full-screen `underwaterLensMaterial` (`DoubleSide` + `renderOrder={999}`) that activates when `camera.position.y < LAKE_LEVEL + waveH`, applying `waterTransmit` distance absorption and subtle saline sediment backscatter in the flashlight cone.

## 5. Shoreline and Salt Refinements

- Smoothed vertex-color transitions in `components/case11/VillaEpecuenTerrainGeometry.ts` (`villaTerrainTileGeometry`) using `smoothstep` across `y = -0.18..0.04 m` (submerged bed → wet brine-stained mud) and `y = 0.18..0.62 m` (wet margin → dry polygonal salt crust), eliminating the previous hard elevation steps at `y = 0.02` and `y = 0.42`.

## 6. Water Resource Lifecycle

- On unmount, `VillaEpecuenLake.tsx` releases `water:villa:reflection` and `water:villa:refraction` via `getRenderingFramework().releaseTarget(...)` and disposes `waterGeometry`, `lensGeometry`, `waterMaterial`, `lensMaterial`, and `lagoonSkyTexture()`.
- Paired with Part A fixes (`deferredGltfClears` in `sceneDisposer.ts` + `SceneTransition.tsx`, and `AssetLifecycle.deactivateWorld()` in `WorldAssetBinding.tsx`).

## 7. Screenshots and Browser Results

Verified in headless Chrome against `http://127.0.0.1:3000/?fieldDiagnostics=1` via `scripts/verification/verify-cross-case-memory.mjs`:
- `villa-lagoon-surface` (`26,260` triangles) and `villa-lagoon-underwater-lens` mounted cleanly.
- Shallow shoreline wading verified at `x = -320`: `feetY = -0.28`, `water = "wading-shallow"`, `depth = 0.28`.
- Captures saved in `artifacts/captures/verification/case11-p3/` (`05-shallow-wading.png`, `06-underwater-lens.png`, `08-hotel-foundations.png` visually inspected; note `01`/`03`/`04` caught a transient Next.js HMR overlay from unrelated `case15/stKildaWorld.ts` that cleared before `05`–`08`).

## 8. Performance Observations

- `VillaEpecuenLake` renders two half-resolution (`0.5×`) water passes (`reflection` + `refraction`) only when mounted, matching Borovsko and Goli Otok's framework pattern.

## 9. Test Results

- `npm test`: **382 / 382 PASS** (includes `scripts/verification/cross-case-isolation.test.mjs`)
- `npm run verify:movement`: **85 / 85 PASS**
- `npm run verify:advanced`: **57 / 57 PASS**
- `npm run verify:terrain`: **10 / 10 PASS**
- `tsc --noEmit`: 0 errors in `components/case11/`, `lib/`, `components/shared/`, `components/shell/` (pre-existing errors exist in unrelated `components/case15/StKildaStructures.tsx`).

## 10. Files Changed

- `components/case11/VillaEpecuenLake.tsx`
- `components/case11/VillaEpecuenTerrainGeometry.ts`
- `lib/sceneDisposer.ts`
- `components/shell/SceneTransition.tsx`
- `lib/assets/AssetLifecycle.ts`
- `components/shared/WorldAssetBinding.tsx`
- `scripts/verification/cross-case-isolation.test.mjs`
- `scripts/verification/verify-cross-case-memory.mjs`
- `docs/testing/CROSS_CASE_MEMORY_AUDIT.md`
- `docs/environments/case11/VILLA_EPECUEN_PHASE3_REPORT.md`

## 11. Remaining Issues

- Cycle 3 (`Archive → Case 11 → Case 10`) in `verify-cross-case-memory.mjs` timed out at 60 s under `next dev` headless SwiftShader compilation; `verify-adapters.mjs` and `verify-expedition.mjs` were not re-run separately in this pass.
- `FlashlightRig` keeps `waterInteraction={false}` (no lens runoff droplets).

## 12. Recommended Next Phase

- Add Case 11 discoverable evidence items, Survey Tablet cartography (`lib/expedition/surveyMapping.ts`), and profile multi-cycle memory in a production `next start` build.
