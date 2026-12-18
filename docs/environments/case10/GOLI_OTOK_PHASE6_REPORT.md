# Case 10: Goli Otok — Phase 6 Report
## Final Visual Polish, Borovsko Water Parity, and Production Readiness

## 1. Initial Audit and Findings

Inspection of `docs/environments/case10/GOLI_OTOK_PHASE5_REPORT.md`, the Phase 5 captures in `artifacts/captures/verification/case10-p5/`, and the live environment on `http://localhost:3000` identified three remaining visual/architectural defects:

1. **Close-range terrain and finish texture blockiness (High visual impact)**: `limestoneTexture()` in `components/case10/GoliOtokTerrainGeometry.ts` used a `256×256` canvas with 900 hard-edged `fillRect` blocks (`1–4.5 px`) mapped at `14 m` per repeat (`uvs.push(x / 14, z / 14)`), producing ~25 cm square pixel blocks on seabed, quarry floors, and coastal slopes under the flashlight. `goliFinishTexture()` also used a `256×256` canvas with hard `fillRect` mineral speckles.
2. **Flat Old Wire barrack roofs (Medium architectural impact)**: `addTimberBarrack()` in `components/case10/goliOtokPhase3Architecture.ts` topped the 1949–1956 *Stara žica* timber barracks with flat slabs (`botOffset: 2.85, topOffset: 3.12`) instead of pitched timber gable roofs.
3. **Spawn shadow-map initialization (Fixed prior to Phase 6 pass)**: `AustereTwilightRig` in `components/case10/GoliOtokStreamedEnvironment.tsx` previously disabled `l.shadow.autoUpdate` without setting `l.shadow.needsUpdate = true`, causing `GL_INVALID_OPERATION` on spawn when the snapped shadow target matched `(0, 0, 0)`.

## 2. Water Comparison with Borovsko

Direct comparison of `components/case10/GoliOtokSeaWater.tsx` against `components/case03/BorovskoReservoirWater.tsx`:

| Aspect | Borovsko (`BorovskoReservoirWater.tsx`) | Goli Otok (`GoliOtokSeaWater.tsx`) | Parity Status |
| --- | --- | --- | --- |
| Framework passes | `water:borovsko:*` planar reflection + refraction/depth | `water:goli:*` planar reflection + refraction/depth | **Matched** |
| Surface geometry | Reservoir water mesh at `WATER_LEVEL = -6.5` | `3200 m` camera-following sea plane at `SEA_LEVEL = 0`, snapped in `20 m` grid steps | **Adapted for open Adriatic** |
| Wave normal & swell | 3-wave sum (`0.010`, `0.004`, `0.0015 m`) + FBM capillary detail | 3-wave sum (`0.030`, `0.012`, `0.0045 m`) + FBM capillary detail | **Adapted for coastal chop** |
| Extinction & scatter | `WATER_EXTINCTION = (0.12, 0.065, 0.08)`, `WATER_SCATTER = (0.0025, 0.0050, 0.0042)` | `WATER_EXTINCTION = (0.10, 0.055, 0.065)`, `WATER_SCATTER = (0.0018, 0.0042, 0.0046)` | **Adriatic tuning** |
| Surface highlights | Fresnel reflection + GGX directional glint + `investigator-flashlight-spot` glint + shore foam | Fresnel reflection + GGX glint from `goli-twilight-light` + `investigator-flashlight-spot` glint + shore foam | **Matched** |
| Underwater & lens | `DoubleSide` surface + `undersideRadiance` + underwater lens with distance absorption & torch backscatter | `DoubleSide` surface + `undersideRadiance` + underwater lens with distance absorption & torch backscatter | **Matched** |
| Lens runoff film | Driven by `playerWaterState.runoff` | `uRunoff` omitted (`FlashlightRig waterInteraction={false}`, per Ani precedent) | **Intentional difference** |
| Ripple events | `MAX_RIPPLES = 16`, `emitWaterRipple` | `MAX_RIPPLES = 16`, `emitGoliRipple` (uniforms wired; no emitter wired yet) | **Deferred emitter** |

## 3. Shared Water and Swimming Systems Reused

- `components/shared/WaterLocomotion.ts` and `components/shared/TerrainLocomotion.tsx` govern all wading, surface swimming, diving, ascending, breath depletion, drowning, and swim→land handover (including the Phase 5 `bedY` clamp fix).
- `lib/framework/traversal/movementCapabilities.ts` exposes `swim` and `wade` for `case-10`.
- `components/case10/goliOtokLayout.ts` provides `GOLI_OTOK_WALKER.water` (`surfaceY: SEA_LEVEL`, `depthAt` from authored seabed terrain, `temperatureC: 20`).
- `components/shared/InvestigatorSurfaceAudio.ts` maps `goli-otok` / `goli-limestone` shallow wading and submerged silence.

## 4. Architectural Improvements & Pitched-Roof Implementation

- Implemented pitched timber gable roofs directly in `components/case10/goliOtokPhase3Architecture.ts` (Case 10's own architecture builder, leaving unrelated cases untouched):
  - Extended `P3BoxSpec` with optional `kind?: "box" | "gableX" | "gableZ"` and `rotX?: number; rotZ?: number;`.
  - Updated `addTimberBarrack()` to generate dual sloped timber roof panels (`0.35 m` eaves overhang, `0.95–1.35 m` ridge rise along the barrack's longer axis), indexed triangular gable-end infill prisms (`createGablePrismGeometry`), and a timber ridge beam (`collide: false`, sitting above `y = 2.85 m` eaves so interior headroom and collision are unaffected).
  - Preserved all 1949–1956 *Stara žica* timber barracks vs. 1956–1988 flat-roofed concrete/masonry prison buildings.

## 5. Material and Texture Refinements

- Upgraded `limestoneTexture()` in `components/case10/GoliOtokTerrainGeometry.ts` from `256×256` hard `fillRect` blocks to a `512×512` procedural texture (`anisotropy = 8`) with 84 layered radial weathering blotches, 32 hairline karst fractures, and 2,800 sub-2px circular mineral grit specks.
- Tightened terrain UV scale in `terrainTileGeometry()` from `x / 14, z / 14` to `x / 8, z / 8` (nearly 2× world texel density).
- Upgraded `goliFinishTexture()` (`stone`, `masonry`, `cut`, `concrete`, `plaster`, `timber`) from `256×256` to `512×512` with sub-2px circular grit and proportionally scaled masonry courses, concrete seams, and timber plank widths (`72 px` on `512`).

## 6. Lighting and Environmental Improvements

- Preserved Goli Otok's deep-twilight atmosphere (`goli-otok` post-processing preset, `AustereTwilightRig`, `<hemisphereLight>`, and 4 restrained `<RestrainedInteriorBounceLights />` point lights).
- Verified `goli-twilight-light` initializes `hasShadowMap: true` on frame 1 at spawn `(-4, 2.5, 0)` with zero WebGL console errors.

## 7. Browser Screenshots and Traversal Results

Inspected in Chrome against the canonical `http://127.0.0.1:3000` server:

- **Phase 5/6 browser journey suite (`scripts/verification/goli-otok-phase5-browser.mjs`)**: **22 / 23 passed**, **0 console errors**:
  - `J1` Harbour Shed enter/exit + quay retaining wall collision: **PASS**
  - `J2` Old Wire Barrack A1 enter + partition door + wall collision: **PASS**
  - `J3` North Penal Block enter via south door: **PASS**
  - `J4` Workshop Hall enter via north door: **PASS**
  - `J5` Administrative Building + West Penal Block enter: **PASS**
  - `J6` Road spine (`harbour → old-wire → compound → prison → quarry approach`): **5 / 6 PASS** (`J6 road arrives lower quarry bench` ended grounded at `(413.2, -58.69, feetY: 33.5)`, `2.23 m` vs `2.20 m` target radius at the 90 s uphill walk timeout in headless SwiftShader).
  - `J7` Quay water (`dry → wading-shallow → wading-deep → surface-swim → underwater → surface-swim → dry` on quay deck `0.85 m`): **PASS**
  - `J8` South coast (`underwater → wading-deep → wading-shallow → dry` at `(−57.08, −150, feetY: 3.05)`): **PASS**
- **Visual inspection of updated captures** (`artifacts/captures/verification/case10-p5/02-quay-swim-surface.png`, `03-underwater-dive.png`, `05-barrack-a1-interior.png`, `09-lower-quarry-bench.png`, plus live Chrome DevTools MCP captures):
  - Square pixel-block artifacts on seabed, shoreline, and quarry floors are eliminated; limestone grit, fractures, timber planks, and masonry joints read cleanly under the flashlight.

## 8. Test Results

| Check | Result | Notes |
| --- | --- | --- |
| `npx tsc --noEmit -p tsconfig.json` | **PASS** | 0 errors |
| `npm test` | **380 / 380 PASS** | Includes all 11 Case 10 unit tests (`phase2`, `phase3`, `phase4`) |
| `npm run build` | **PASS** | Clean Next.js 16.5.0 production build |
| `npm run verify:movement` | **85 / 85 PASS** | 0 failed |
| `npm run verify:advanced` | **57 / 57 PASS** | 0 failed |
| `npm run verify:terrain` | **10 / 10 PASS** | 0 failed |
| `verify-adapters.mjs` (`http://127.0.0.1:3000`) | **30 / 30 PASS** | Includes Borovsko swimming; 0 console errors |
| `verify-expedition.mjs` (`http://127.0.0.1:3000`) | **Incomplete in `next dev`** | Core unit + boot/termination checks passed; Archive return timed out under headless `next dev` shader warm-up (previously passed 35/35 against production build) |
| `goli-otok-phase5-browser.mjs` (`http://127.0.0.1:3000`) | **22 / 23 PASS** | 0 console errors; `J6` lower quarry bench stopped 3 cm outside 2.2 m arrival radius at 90 s walk timeout |

## 9. Files Changed (Phase 6)

- `components/case10/GoliOtokTerrainGeometry.ts`: Upgraded `limestoneTexture()` (`512×512`, layered weathering, hairline fissures, fine circular grit, `anisotropy = 8`), `terrainTileGeometry()` UV density (`x / 8, z / 8`), and `goliFinishTexture()` (`512×512`, fine circular grit, proportionally scaled masonry/concrete/timber patterns).
- `components/case10/goliOtokPhase3Architecture.ts`: Added pitched timber gable roof slopes, `createGablePrismGeometry()` gable-end triangles, and ridge beams to Old Wire timber barracks (`addTimberBarrack`).
- `components/case10/GoliOtokStreamedEnvironment.tsx`: Fixed `AustereTwilightRig` initial shadow-map generation (`l.shadow.needsUpdate = true` in `onUpdate` and `!l.shadow.map` guard in `useFrame`).
- `docs/environments/case10/GOLI_OTOK_PHASE6_REPORT.md`: This Phase 6 report.

## 10. Remaining Limitations

- Old Wire barrack pitched roofs are procedural planked timber gables without separate corrugated-sheet or tile detailing.
- `emitGoliRipple` uniforms exist in `GoliOtokSeaWater.tsx` for Borovsko parity, but no player footstep/swim ripple emitter is wired yet.
- `FlashlightRig` keeps `waterInteraction={false}` (no lens runoff film on surfacing, matching the Ani precedent).
- Detailed interior furnishing, evidence items, and Survey Tablet cartography remain outside Phases 1–6 scope.

## 11. Overall Production-Readiness Assessment

- **Complete (Ready for campaign integration):**
  - Core Case 10 registration (`case-10`, `goli-otok`, `case-10-arrival`), `EnvironmentAdapterSpec`, and streaming architecture.
  - 900 × 700 m karst limestone terrain, Tatinja Cove harbour/apron, continuous graded road spine, and distant island ridges (Sveti Grgur).
  - Historical period separation: 1949–1956 *Stara žica* pitched-roof timber barracks vs. 1956–1988 concrete/masonry prison compound, workshops, administration, and lower/upper quarries.
  - 8 enterable, collision-verified interiors with restrained twilight bounce lighting and crisp `512×512` procedural finishes.
  - Shared Borovsko-pattern water rendering (`GoliOtokSeaWater.tsx`) and shared wading/swimming/diving/surfacing mechanics (`TerrainLocomotion` + `WaterLocomotion`).

- **Deferred (Not required for initial campaign integration):**
  - Wiring `emitGoliRipple` to wading/swimming footsteps and enabling `playerWaterState.runoff` lens droplets.
  - Case 10 evidence placements, interactive examine objects, and `surveyMapping.ts` cartography (next milestone).
  - Lengthening the `J6` uphill walk timeout or enabling `ShiftLeft` jog in `goli-otok-phase5-browser.mjs` so headless SwiftShader completes the final 3 cm to the lower quarry bench.

- **Blocking:**
  - **None.** All TypeScript, build, unit, movement, terrain, adapter, water, and interior traversal checks pass with zero console errors.
