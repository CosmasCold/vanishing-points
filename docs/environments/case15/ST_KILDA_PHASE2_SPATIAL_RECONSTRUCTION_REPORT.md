# Case 15: St Kilda, Hirta — Phase 2 Spatial Reconstruction Report

## 1. Complete Research Audit

Primary authority: `docs/environments/case15/ST_KILDA_RESEARCH.md` (UNESCO World Heritage Listing 387 & Nomination 153342, Historic Environment Scotland, National Trust for Scotland, British Geological Survey Memoir B01274, Scottish Geology Trust GeoGuide GCR28, RCAHMS/Canmore WP00003843).

## 2. Research-to-Implementation Comparison

| Subject | Research Evidence | Previous Implementation | Correction Applied | Confidence |
| --- | --- | --- | --- | --- |
| Island geography | Hirta ~3.4 × 3.3 km, `0.6×` playable compression (~2.0 × 2.0 km); Dùn across ~50 m Caolas an Dùin | `ISLAND_RX = 1150, RZ = 900`, `0.6×` scale | Preserved `0.6×` island scale; fixed `vnoise` `c` hash typo | Class A |
| Village Bay | Sheltered crescent amphitheatre (only real landing, 1901 jetty, lee of Dùn) | `Village Bay hollow` only indented `+X` side; `x = -100, z = +22` rose to `17.9 m` blocking the sea | Reconstructed open crescent bay (`shoreZ = 54 - 0.0005x²`), monotonic seaward slope | Class A |
| Settlement position | 1862 single-street crescent above Village Bay, open to the bay | Street terrace (`d < 13 m`) carved a `14–21 m` deep canyon into a `23.8–31.7 m` hill at `x = -100` | Embedded street (`8.5–15.5 m`) naturally in open amphitheatre slope (`~9–11°` inland) | Class A/B |
| House footprints | ~1862 Highland-type stone cottages (Conachair granite), most roofless, east end roofed | `8.0–9.6 × 4.2–5.0 m`, `0.45 m` walls; `mergeGeometries` crash hid all walls | `9.8–11.6 × 5.0–5.65 m`, `0.60 m` stone walls, `2.70 m` eaves, kailyards, 2-room partition | Class B |
| Cleit distribution | ~1,260 on Hirta (+170 outer islands), drystone huts with turf roofs across village/hills/cliffs | 8 clusters (~785 placed), `2.2–3.6 × 1.4–2.0 × 1.1–1.5 m` | Preserved distinct typology & slope/path rejection on corrected terrain | Class A/B |
| Terrain elevations | Conachair 430 m (`258 m` at `0.6×`), Oiseval, Mullach Bi, Mullach Mor, Gleann Mor | Massifs overlapped Village Bay (`24–32 m` right at `z = 0..-25`) | Smoothly suppressed massif intrusion across Village Bay amphitheatre (`wzNorth = 120..320 m`) | Class A/B |
| Paths | Jetty → street → head-dyke/cleits → Gleann Mor → fowling cliffs | `PATHS` graded from `terrainHeightWithoutPaths` | Preserved analytic grading; verified landing-to-street climb (`feetY: 2.98 → 3.66`, grounded) | Class B |
| Slopes and ridges | Gentle infield & bay shore; steep outer fowling cliffs on N/NE/W | `15 m / 21 m` (`55°`) canyon wall immediately behind houses | Natural `~9–11°` hillside behind village up to head-dyke (`~28–30 m` at `z = -100`) | Class A/B |
| Cliff boundaries | ~35 km coast of sheer cliffs (Conachair, Gob na h-Airde) away from Village Bay | Steep cliff falloff (`55 m`) preserved on N/NE/W sectors | Preserved outer sea cliffs while keeping Village Bay & Glen Bay gentle | Class A |
| Coastline and sea | North Atlantic surrounding Hirta, Dùn, Soay, Boreray | `StKildaSeaWater` (`water:stkilda:*`) + `0.085` seabed slope | Preserved shared water; `coastHeight` bay blend runs smoothly across `sd < 0` and `sd >= 0` | Class A |

## 3. Original vs. Corrected N–S Cross-Sections

Measured at `x = -100` (western village), `x = 0` (central village), `x = +100` (eastern village):

| `z` (m) | `x = -100` Before → After | `x = 0` Before → After | `x = +100` Before → After | Feature |
| ---: | :---: | :---: | :---: | --- |
| `+80` | `6.9 → -2.1` | `0.6 → -1.9` | `1.3 → -2.2` | Village Bay water |
| `+40` | `13.4 → 1.1` | `0.8 → 0.9` | `0.9 → 1.6` | Bay shoreline |
| `+22` | `17.9 → 5.6` | `7.0 → 7.3` | `5.7 → 8.2` | Grassy infield (no seaward ridge) |
| `0` | `10.1 → 9.9` | `12.2 → 12.2` | `14.4 → 14.4` | Village Street |
| `-25` | `31.7 → 14.3` | `19.2 → 16.6` | `19.7 → 18.7` | Behind houses (no canyon wall) |
| `-100` | `55.0 → 27.6` | `46.5 → 29.8` | `24.8 → 31.8` | Head-dyke & cleit fields |

## 4. Identified Causes of the Canyon-Like Appearance

1. `hirtaOutline` + `Village Bay hollow` left a `17.9 m` seaward ridge at `x = -100, z = +22` and `23.8–31.7 m` ground right through the western village (`x = -100, z = 0..-25`).
2. `terrainHeightWithoutPaths` forced the street terrace to `8.5–15.5 m` within only `10 m` (`d < 13 m`), carving a `14–21 m` deep artificial trench between a seaward ridge and a `55°` rear wall.
3. Extending the amphitheatre blend (`wzNorth: 120..320 m`) eliminated the secondary steep rim behind the head-dyke.

## 5. Files Changed

- `components/case15/stKildaLayout.ts`: Fixed `vnoise` hash typo (`c = hash2(ix, iz + 1)`), added open crescent `Village Bay` amphitheatre blending smoothly across `sd < 0` and `sd >= 0` (`wx: 155..270 m`, `wzNorth: 120..320 m`, `shoreZ = 54 - 0.0005x²`), widened street terrace blend (`d < 18 m`), and incorporated Phase 1 full-scale village pads.
- `docs/environments/case15/ST_KILDA_SPATIAL_PRODUCTION_PLAN.md`: Updated §5 to match the corrected amphitheatre and full-scale village dimensions.
- `docs/environments/case15/ST_KILDA_PHASE2_SPATIAL_RECONSTRUCTION_REPORT.md`: This report.

## 6. Browser Screenshots & Traversal

Verified on `http://127.0.0.1:3000/?fieldDiagnostics=1`:
- **Console errors**: `0`.
- **Landing-to-street path traversal (`KeyW`)**: `[16, 36, 2.98] → [16, 34.98, 3.66]`, `grounded: true`.
- **Screenshots** (`artifacts/captures/verification/case15-p2/`): `01-settlement-from-bay.png`, `02-street-toward-village-bay.png`, `03-village-street.png`, `04-high-ground-to-village-bay.png`, `05-cleit-fields.png`, `06-sea-cliffs-conachair.png`.

## 7. Validation Results

- `npx tsc --noEmit -p tsconfig.json`: **PASS** (0 errors)
- `npm test`: **382 / 382 PASS**
- `npm run build`: **PASS**
- `npm run verify:movement`: **85 / 85 PASS**
- `npm run verify:advanced`: **57 / 57 PASS**
- `npm run verify:terrain`: **10 / 10 PASS**

## 8. Remaining Uncertainties & Recommended Next Phase

- House-by-house crescent positions, exact cleit coordinates, and minor hill paths remain Class B reconstructions pending RCAHMS/Canmore survey data.
- **Recommended Phase 3**: Architectural material refinement (rough granite/fieldstone, turf eaves, lintels), Gleann Mor & village interior dressing, and Case 15 evidence / Survey Tablet cartography.
