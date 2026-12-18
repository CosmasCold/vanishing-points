# Case 10 — Goli Otok: Phase 3 Report

**Phase:** Harbour Works, Old Wire Camp, and Prison Compound Blockout  
**Primary References:** `docs/environments/case10/GOLI_OTOK_RESEARCH.md`, `docs/environments/case10/GOLI_OTOK_SPATIAL_PRODUCTION_PLAN.md`

---

## 1. Files Created and Modified

- **Created:**
  - `components/case10/goliOtokPhase3Architecture.ts` (Phase 3 architectural specs, colliders, and per-section geometry builders)
  - `scripts/verification/goli-otok-phase3.test.mjs` (road clearance, gate traversal, material differentiation, and streaming disposal tests)
  - `docs/environments/case10/GOLI_OTOK_PHASE3_REPORT.md` (this report)
- **Modified:**
  - `components/case10/goliOtokLayout.ts` (spatial audit pad adjustments + appended `buildPhase3Colliders(groundHeight)`)
  - `components/case10/GoliOtokBlockout.tsx` (expanded `GoliFinish` / `GOLI_PALETTE` with Phase 3 material vocabularies + `buildBouldersGeometries`)
  - `components/case10/GoliOtokStreamingSections.ts` (registered the 4 `P3_SECTIONS` + `boulders` section)
  - `components/case10/GoliOtokStreamedStructures.tsx` (mounted `p3-harbour-works`, `p3-old-wire-camp`, `p3-prison-compound`, `p3-quarry-works`, and `boulders`)

## 2. Spatial Audit and Corrections

Before adding Phase 3 architecture, all 10 Phase 2 `PADS` were audited against `ROADS` and `groundHeight`:
- **Elevation flatness:** All pads were already graded within `0.03 m` across their corners.
- **Road conflicts resolved:**
  1. `goli-pad-old-wire-barracks-1` (`(126, -48)`) and `goli-pad-old-wire-barracks-2` (`(124, -132)`) straddled `road-old-wire-spur`. Timber barracks were placed on the west and east flanks of the spur with `7.0 m` north/south perimeter wire gates aligned to the road.
  2. `goli-pad-prison-compound-main` was adjusted from `(265, -20)` (`68 × 50 m`) to `(268, -52)` (`60 × 36 m`) so `road-harbour-quarry-spine` passes cleanly south of its enclosure while its south gatehouse opens directly onto the road.
  3. `goli-pad-south-industrial` was shifted east from `(222, 146)` to `(242, 146)` so `road-south-industrial` passes cleanly along its west gate.
  4. Lower Quarry east cut-rock face (`x = 441`) was shortened to `z: -59..-39` so the NE spine road to the Upper Quarry remains unobstructed.

## 3. Harbour Works (`p3-harbour-works`)

- Stepped coastal limestone retaining wall along the eastern Tatinja landing edge (`x = 14.5`, `9.0 m` wide opening for the harbour-to-road spine).
- Developed 1956–1988 harbour service/storage shell (`11 × 7.5 m`, doorway facing the quay) and a shipped-water cistern plinth (`(13.5, 24.5)`), reflecting the documented absence of on-island freshwater.

## 4. Old Wire Construction (`p3-old-wire-camp`, 1949–1956)

- Built as a distinct early camp vocabulary (`barrackTimber`, `wireFence`, `roughStone`) across four pads:
  - *Stara žica* landing trace (`(52, -26)`): wire perimeter + `9 × 5.5 m` landing hut.
  - Old Wire Terrace A (`(126, -48)`): wire/post perimeter with N/S spur gates + 3 timber barracks on rough stone footings.
  - Old Wire North Terrace B (`(124, -132)`): wire perimeter with N/S spur gates + 2 timber barracks.
  - Early Stonework Yard (`(175, -82)`): wire perimeter + rough dry-stone dividing wall.

## 5. Later Prison Construction (`p3-prison-compound`, 1956–1988)

- Built with heavier mortared limestone (`prisonMasonry`) and concrete (`prisonConcrete`):
  - **Main Walled Penal Compound (`(268, -52)`, `60 × 36 m`):** `4.1 m` enclosure walls, 4 corner watch-post plinths (`5.1 m`), `4.4 m` south gatehouse, and 3 internal two-storey-scale penal block shells around a central yard.
  - **Penal-Industrial Workshops & Admin (`(252, 66)`):** Walled north frontage with `4.2 m` gate + 2 workshop/administrative shells.
  - **Southern Industrial Enclosure (`(242, 146)`):** West enclosure wall + `4.2 m` gate + `18 × 11 m` workshop shell.

## 6. Quarry Blockout (`p3-quarry-works`)

- **Lower Limestone Quarry (`(415, -60)`):** Pale fresh-cut limestone faces (`cutLimestone`, `6.2–6.8 m` high), `quayStone` loading ramp (`(396, -48)`), and `quarryRubble` stockpiles.
- **Upper Quarry Bench (`(525, -135)`):** `7.2 m` eastern cut-limestone face and rubble/block piles.

## 7. Materials and Geometry

| Section | Triangles | Finishes |
| --- | --- | --- |
| `p3-harbour-works` | 132 | `quayStone` (24), `prisonConcrete` (36), `prisonMasonry` (72) |
| `p3-old-wire-camp` | 1,488 | `wireFence` (264), `roughStone` (348), `barrackTimber` (876) |
| `p3-prison-compound` | 744 | `prisonMasonry` (552), `prisonConcrete` (192) |
| `p3-quarry-works` | 96 | `cutLimestone` (36), `quayStone` (12), `quarryRubble` (48) |
| **Total Phase 3** | **2,460** | 10 distinct period/functional finishes |

## 8. Collision and Streaming

- **Colliders:** `165` Phase 3 colliders appended to `COLLIDERS` (`175` total layout colliders). All 3 roads (`road-harbour-quarry-spine`, `road-old-wire-spur`, `road-south-industrial`) are verified unobstructed, and all compound/barrack gates are passable.
- **Streaming:** All 4 `P3_SECTIONS` stream via `GoliOtokStreamingSections.ts` (`loadRadius = 280 m`, `unloadRadius = 440 m`).

## 9. Browser Traversal and Screenshots

Verified in-browser against `next start -p 3199` (`artifacts/captures/verification/case10-p3/report.json`, `errors: []`):
- `old-wire-entry`: walked `(121, -28)` → `(121, -31.65)` through the Old Wire south gate (`grounded: true`, `state: "walk"`).
- `prison-compound-entry`: walked `(268, -26)` → `(268, -29.99)` through the Main Compound south gatehouse (`grounded: true`, `state: "walk"`).
- `returnedToArchive: true`.
- **Screenshots (`artifacts/captures/verification/case10-p3/`):** `p3-harbour-works.png`, `p3-old-wire-camp.png`, `p3-prison-compound-gate.png`, `p3-workshops-admin.png`, `p3-quarry-works.png`.

**Project Verification Results (post-final edit):**
- `npx tsc --noEmit -p tsconfig.json`: passed
- `npm test`: 376/376 passed, 0 failed (including `goli-otok-phase2.test.mjs` and `goli-otok-phase3.test.mjs`)
- `npm run build`: passed
- `npm run verify:movement`: passed
- `npm run verify:advanced`: 57/57 passed
- `npm run verify:terrain`: 10/10 passed
- `verify-expedition.mjs`: 35/35 passed
- `verify-adapters.mjs`: 30/30 passed (`<no console messages found>`)

## 10. Documented vs. Inferred Details

- **Documented:** Tatinja cove harbour + shipped-water dependency, 1949–1956 *Stara žica* timber/wire/early-stonework character, 1956–1988 walled penal-industrial prison + quarry production, ~12 km road spine.
- **Inferred / reconstructed:** Individual barrack counts/dimensions (`8.5 × 16 m` etc.), exact compound wall lengths (`60 × 36 m`), gate widths (`4.2–7.0 m`), and quarry bench wall heights (`6.2–7.2 m`).

## 11. Defects and Recommended Phase 4

- **Limitations:** Interior building shells remain unfurnished and unlit inside; no archaeological/historical evidence items or Survey Tablet cartography entries are registered for Case 10 yet.
- **Recommended Phase 4:** Add Case 10 historical/spatial evidence items (distinguishing documented history from any future fictional adaptation), integrate Goli Otok into the Survey Tablet (`surveyMapping.ts`), and add coastal rock/weathering and quarry-track surface classification (`surfaceClassification.ts`).
