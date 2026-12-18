# Case 15: St Kilda — Phase 1 Scale Correction Report

## 1. Audit & Root Cause of Miniature Appearance

Inspection of `components/case15/stKildaLayout.ts`, `components/case15/StKildaArchitecture.ts`, and the live scene on `http://localhost:3000/?fieldDiagnostics=1` revealed **two compounding causes**:

1. **Broken `mergeGeometries()` eliminated all village house walls (`StKildaArchitecture.ts`)**:
   - `pushBox()` generated indexed `BoxGeometry` walls, while `gableTriangleGeometry()` generated a **non-indexed** `BufferGeometry`.
   - Merging them into the `village:croftStone` batch threw:
     `THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index 352. All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them.`
   - `mergeGeometries()` returned `null`, causing **all 18 houses, the church, the school, and the manse walls to disappear completely**. Only the floating `slate` roof prisms, low `rubbleStone` slabs, and the scattered **`1.1–1.5 m` tall cleits** rendered—making the entire valley look populated by miniature houses.
2. **Undersized & thin placeholder cottage proportions (`stKildaLayout.ts`, `StKildaArchitecture.ts`)**:
   - Even with walls restored, the Phase 1 houses were `8.0–9.6 × 4.2–5.0 m` with `0.45 m` walls, no interior partition, single-chimney boxes, and no street-front kailyard dykes.

## 2. Player & Architectural Scale Reference

- **Player scale (`TerrainLocomotion` / `INVESTIGATOR_BODY`)**: `1.68 m` standing eye height, `1.80 m` body height, `0.35 m` collider radius.
- **Research references**: `docs/environments/case15/ST_KILDA_RESEARCH.md` & `ST_KILDA_SPATIAL_PRODUCTION_PLAN.md` (1862 *tighean geala* cottages along the Village Bay crescent street, church at NE end, school & manse seaward SW, drystone byres behind alternate houses, ~1,260 cleits on Hirta, `0.6×` geographic island compression with real `1:1` metres for architecture).

## 3. Dimensions: Before vs. After Correction

| Structure / Feature | Before (Phase 1) | After (Corrected) |
| --- | --- | --- |
| Village Houses (`house-1..18`) | `8.0–9.6 × 4.2–5.0 m`, `2.6 m` walls, `0.45 m` thick (invisible due to merge failure) | `9.8–11.6 × 5.0–5.65 m`, `2.70 m` eaves, `0.60 m` thick stone walls |
| Cottage Interior & Openings | Hollow box, `1.0 × 2.05 m` door | `1.05 × 2.08 m` street door, `0.85 × 1.05 m` deep-reveal windows, internal `0.42 m` "but and ben" stone partition with `1.05 × 2.05 m` doorway |
| Roofed Cottages (`house-16..18`, School, Manse) | Non-indexed `slate` + `gableTriangle` (broke merge), 1 chimney | Indexed `gablePrismGeometry` (`+2.10 m` ridge) + indexed `0.60 m` `gableTriangleGeometry` + twin gable-end stone chimneys |
| Plot / Street Integration | Bare walls on hillside, `5.5–8.0 m` gaps | `0.90 m` high drystone kailyard front walls with `1.6 m` street gates, `4.4–6.6 m` gaps |
| Church (`church`) | `9.0 × 15.0 m`, `4.2 m` walls (invisible) | `9.6 × 15.6 m`, `4.4 m` walls, `0.60 m` thick |
| School & Manse | `10.0 × 6.0 m` / `9.0 × 6.0 m`, `2.8 m` walls (invisible) | `11.5 × 6.4 m` / `10.5 × 6.2 m`, `3.0 m` walls, `0.60 m` thick, pitched slate roofs + twin chimneys |
| Byres (`byre-1..6`) | `11.0 × 3.4 m`, `1.6 m` walls | `11.4 × 3.8 m`, `1.6 m` walls (`z = -14.8`) |
| Cleits (kept distinct) | `2.2–3.6 × 1.4–2.0 × 1.1–1.5 m` | Unchanged (`2.2–3.6 × 1.4–2.0 × 1.1–1.5 m` drystone storage huts) |

## 4. Files Changed

- `components/case15/StKildaArchitecture.ts`: Fixed `gablePrismGeometry()` and `gableTriangleGeometry()` to emit indexed `BufferGeometry` compatible with `BoxGeometry` merging; upgraded `buildHouse()` to `0.60 m` thick stone walls, `2.70 m` eaves, `1.05 × 2.08 m` doors, deep-reveal windows, internal two-room stone partition, kailyard street walls, and twin gable chimneys; updated `buildChurch()` to read `pad.w` / `pad.d`.
- `components/case15/stKildaLayout.ts`: Updated `buildVillagePads()` to full-scale St Kilda cottage footprints (`9.8–11.6 × 5.0–5.65 m`), church (`9.6 × 15.6 m`), school (`11.5 × 6.4 m`), manse (`10.5 × 6.2 m`), byres (`11.4 × 3.8 m`), and Gleann Mor ruins.
- `docs/environments/case15/ST_KILDA_PHASE1_SCALE_CORRECTION_REPORT.md`: This report.

## 5. Browser Verification & Screenshots

Verified against `http://127.0.0.1:3000/?fieldDiagnostics=1`:
- **Console errors**: **0** (`mergeGeometries()` error completely eliminated).
- **Interior doorway traversal**: Walking forward (`KeyW`) from outside `house-17` (`z = -2.6`) entered the threshold cleanly (`afterZ = -3.51`, `feetY = 14.88`, `grounded = true`).
- **Screenshots** (`artifacts/captures/verification/case15-p1/`):
  - `01-representative-house-exterior.png`, `02-house-beside-player-scale.png`, `03-house-entrance-and-interior.png`, `04-village-street.png`, `05-settlement-wider-view.png`, `06-settlement-and-village-bay.png`, `07-cleit-landscape.png`.

## 6. Validation Results

- `npx tsc --noEmit -p tsconfig.json`: **PASS** (0 errors across the entire project)
- `npm test`: **382 / 382 PASS**
- `npm run build`: **PASS**
- `npm run verify:movement`: **85 / 85 PASS**
- `npm run verify:advanced`: **57 / 57 PASS**
- `npm run verify:terrain`: **10 / 10 PASS**

## 7. Remaining Uncertainties

- House-by-house positions along the Village Bay crescent and exact interior partition layouts remain Class B reconstructions pending any future RCAHMS measured site plan import.
- Detailed cottage interiors (hearths, furniture, lintel dressed stone) are intentionally deferred to architectural production phases.
