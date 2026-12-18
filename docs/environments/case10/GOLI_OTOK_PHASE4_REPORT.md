# Case 10: Goli Otok — Phase 4 Report
## Architectural Access and Interior Blockout

## 1. Files Created and Modified

- `components/case10/goliOtokPhase3Architecture.ts`: Replaced single-gate wall builder with `addWallWithOpenings` supporting multiple doorways and windowed bays (`sillBot` solid lower collider + `lintelBot` non-colliding lintel header); added interior floors, timber rafters/partitions, concrete structural columns/beams, and multi-door access to representative Phase 3 structures; opened a `3.4 m` access gap (`z = 21.0`) in the Tatinja harbour east retaining wall (`x = 14.5`) leading directly to the Harbour Shed.
- `components/case10/GoliOtokBlockout.tsx`: Added `barrackFloor` (`#574634`) and `interiorPlaster` (`#8d8a80`) materials to `GOLI_PALETTE`.
- `components/case10/GoliOtokStreamedEnvironment.tsx`: Added `<RestrainedInteriorBounceLights />` providing 4 low-intensity interior bounce `pointLight` sources (`intensity: 0.45–0.65`, `distance: 11–14`) inside the primary enterable buildings.
- `scripts/verification/goli-otok-phase4.test.mjs`: Added 4 Phase 4 unit tests covering Old Wire Barrack 1 & 2 through-traversal, North Penal Block corridor/cell-bay traversal, Workshop Hall/Administrative Building/Harbour Shed interiors, and streaming-section containment.
- `docs/environments/case10/GOLI_OTOK_PHASE4_REPORT.md`: This Phase 4 completion report.

## 2. Structures Made Enterable

| Period / Zone | Structure | Centre `(x, z)` | Footprint (m) | Access Openings | Streaming Section |
| --- | --- | --- | --- | --- | --- |
| Harbour Works | Harbour Service / Storage Shed | `(22, 22)` | `11 × 7.5` | West door (`x = 16.5`, facing quay opening at `x = 14.5, z = 21.0`) + windows | `p3-harbour-works` |
| 1949–1956 Old Wire | Terrace A Barrack 1 | `(112, -48)` | `8.5 × 16` | East & South doors (through-traversable) + windows | `p3-old-wire-camp` |
| 1949–1956 Old Wire | Terrace A Barrack 2 | `(139, -52)` | `8.5 × 14` | West & South doors (through-traversable) + windows | `p3-old-wire-camp` |
| 1949–1956 Old Wire | Terrace B Barrack 1 | `(111, -132)` | `8 × 15` | East door + windows | `p3-old-wire-camp` |
| 1956–1988 Prison | North Penal Block | `(268, -62)` | `26 × 8.5` | South, East, and West doors + windows | `p3-prison-compound` |
| 1956–1988 Prison | West Penal Block | `(248, -50)` | — | East door + windows | `p3-prison-compound` |
| 1956–1988 Prison | Industrial Workshop Hall | `(244, 62)` | `22 × 10` | North, South, and East loading doors + industrial windows | `p3-prison-compound` |
| 1956–1988 Prison | Administrative Building | `(265, 72)` | `16 × 12` | West and North doors + windows | `p3-prison-compound` |

## 3. Interior Geometry and Layout

- **Old Wire Timber Barracks (`1949–1956`)**: `barrackFloor` timber plank flooring, exposed overhead timber rafters, window apertures letting twilight sky light into the bays, and reconstructed internal timber partitions (`partitionZ = -43` in Terrace A Barrack 1; `partitionZ = -47.5` in Barrack 2) with clear internal doorways.
- **North Penal Block (`1956–1988`)**: `interiorPlaster` floor, longitudinal internal corridor (`z = -63.4`) separating the southern circulation passage from northern cell bays, with 3 cell-bay doorways at `x = 260, 268, 276` and solid dividing partitions between bays.
- **Industrial Workshop Hall (`1956–1988`)**: `prisonConcrete` work floor, wide North/South/East industrial doors, 4 structural concrete columns (`x = [239, 249], z = [59.5, 64.5]`), and transverse overhead beams.
- **Administrative Building (`1956–1988`)**: `interiorPlaster` floor, N–S reception partition (`x = 263`) with 2 office doorways (`z = 69, 75`), and E–W partition (`z = 72`, `x = 263..272.6`) dividing the NE and SE offices.
- **Geometry & Collider Counts**:
  - `p3-harbour-works`: 144 triangles
  - `p3-old-wire-camp`: 2,244 triangles
  - `p3-prison-compound`: 1,968 triangles
  - `p3-quarry-works`: 96 triangles
  - **Total Phase 3/4 structural triangles**: 4,452
  - **Phase 3/4 colliders**: 263 (`COLLIDERS` total: 273)

## 4. Material and Lighting Work

- Added `barrackFloor` (`#574634`) and `interiorPlaster` (`#8d8a80`) to `GOLI_PALETTE` in `GoliOtokBlockout.tsx`, keeping the 1949–1956 timber barracks materially distinct from the 1956–1988 concrete/plaster prison and workshop interiors.
- Preserved Goli Otok's deep-twilight exterior atmosphere and existing post-processing; natural twilight enters through real door and window cutouts.
- Added `<RestrainedInteriorBounceLights />` (`4` low-intensity `pointLight`s at `[112, 24.8, -48]`, `[268, 41.2, -62]`, `[244, 41.0, 62]`, `[265, 41.0, 72]`, intensity `0.45–0.65`, distance `11–14`) so enclosed bays remain readable without flat daylight illumination.

## 5. Collision and Doorway Verification

- All exterior walls and internal partitions with openings are decomposed into solid pier colliders beside doors, solid lower sill colliders (`sillBot`) beneath windows, and non-colliding lintel headers (`collide: false`).
- `scripts/verification/goli-otok-phase4.test.mjs` verifies unobstructed line-of-sight (`pathClear`) through doorways and internal partitions, as well as solid collider hits (`hitsCollider`) on dividing partitions and structural columns.

## 6. Streaming Behavior

- All 8 enterable buildings remain embedded within their existing Phase 3 streaming sections (`p3-harbour-works`, `p3-old-wire-camp`, `p3-prison-compound`).
- `goli-otok-phase4.test.mjs` confirms every enterable interior centre lies inside its owning streaming section bounds so interiors stay resident while the investigator is inside.

## 7. Browser Traversal Results and Screenshots

Headless Chrome traversal against `npx next start -p 3200` (`?fieldDiagnostics=1`, shared `InputManager` + `KeyW` movement):

- **Harbour Shed exterior → interior**: `PASS` (`(12.5, 21.8) → (19.19, 21.8)`, `6.69 m`, `feetY = 0.52`)
- **Old Wire Barrack 1 exterior → interior**: `PASS` (`(119, -48) → (112.61, -48)`, `6.39 m`, `feetY = 22.87`)
- **North Penal Block exterior → corridor**: `PASS` (`(268, -55.5) → (268, -62.22)`, `6.72 m`, `feetY = 41.88`)
- **Workshop Hall north → interior**: `PASS` (`(244, 54.5) → (244, 61.25)`, `6.75 m`, `feetY = 38.53`)
- **Administrative Building west → reception**: `PASS` (`(255, 72) → (260.78, 72)`, `5.78 m`, `feetY = 38.53`)
- **Console errors**: `PASS` (0 console errors)
- **Return to Archive in browser script**: Timed out at 45s waiting for `vp:scene-ready === 'archive'` after clicking `Return to Archive` in headless SwiftShader (archive return lifecycle is separately verified by `verify-expedition.mjs` passing 35/35).

Captured screenshots (`artifacts/captures/verification/case10-p4/`):
- `01-harbour-shed-exterior.png`, `02-harbour-shed-interior.png`
- `03-old-wire-barrack1-exterior.png`, `04-old-wire-barrack1-interior.png`
- `05-penal-block-exterior.png`, `06-penal-block-interior.png`
- `07-workshop-interior.png`, `08-admin-interior.png`

## 8. Documented vs. Reconstructed Interior Details

- **Documented / Grounded**: Historical separation between the 1949–1956 *Stara žica* timber camp and 1956–1988 masonry penal-industrial compound, presence of barrack dormitories, penal cell blocks, industrial workshop, administrative offices, and Tatinja harbour service structures (`docs/environments/case10/GOLI_OTOK_RESEARCH.md`, `GOLI_OTOK_SPATIAL_PRODUCTION_PLAN.md`).
- **Reconstructed**: Exact internal partition coordinates, cell-bay widths, window placements, roof rafter spacing, column grid positions, and interior doorway widths are architectural blockout reconstructions pending site-specific architectural survey plans.

## 9. Test and Build Results

- `npx tsc --noEmit -p tsconfig.json`: **PASS** (0 errors)
- `npm test`: **380 / 380 PASS** (including all 4 `goli-otok-phase4.test.mjs` tests)
- `npm run build`: **PASS**
- `npm run verify:movement`: **85 / 85 PASS**
- `npm run verify:advanced`: **57 / 57 PASS**
- `npm run verify:terrain`: **10 / 10 PASS**
- `node --import ./scripts/verification/resolve-ts.mjs scripts/verification/verify-expedition.mjs`: **35 / 35 PASS**
- `verify-adapters.mjs`: **22 / 23 PASS** (`FAIL Borovsko: swimming controls still exposed` — pre-existing; 0 console errors)

## Recommended Phase 5

- Introduce period-authentic architectural dressing, furniture/equipment blockouts (bunks, workbenches, archive/admin desks, quarry tooling), and Case 10 discoverable evidence / Survey Tablet cartography integration (`lib/expedition/surveyMapping.ts`) without violating the 1949–1956 vs. 1956–1988 period separation.
