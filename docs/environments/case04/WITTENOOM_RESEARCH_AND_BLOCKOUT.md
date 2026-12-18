# Case 04 — Wittenoom

> **Status (Phase 9.2): SUPERSEDED as a canonical identity.** The definitive campaign roster (`docs/narrative/game-bible.md` §0) assigns Case 04 to **Ani, Türkiye** (research: `ANI_RESEARCH.md` in this folder). Wittenoom is a retired identity; this document and the existing Wittenoom environment are retained as implementation history pending a separate technical disposition decision. The serialized technical identifiers (`case-04`, location `"wittenoom"`, scene `case-04-arrival`) remain unchanged for now because they are persisted save data — see the identifier-mismatch note in `docs/architecture/case-environments.md`.

## Implemented scope

Archive → four-destination field atlas → Wittenoom dossier → confirmed departure → playable Case 04 → Archive. `REMOVED` and `NO ACTIVE MUNICIPAL RECORD` describe the dossier status; travel remains enabled. Identifier **WIT-001**, scene **case-04-arrival**, location **wittenoom**. No evidence recovery, municipal-seal solution or additional story events have been invented.

**Visual date: circa 2010.** This is after degazettal in 2007 and before the final 2023 demolition programme. Six residential survivors, an illustrative closed postal building, civic wall remnant, workshop and former foundations establish that period. This is an evidence-informed architectural blockout, not a surveyed reconstruction of the 2010 building inventory. No individual building footprint has yet been verified against a dated cadastral aerial. Surviving postal/civic fabric is a deliberate narrative allowance.

## Historical research and decisions

All research was remote. Wittenoom is on Banjima Country. The real asbestos contamination, illness and public-health closure are factual; the municipal-erasure investigation is fiction. Nothing in this case suggests that the health grounds for closure were fabricated. No collectible asbestos or handling activity is implemented.

| Primary / contextual source | What it establishes; implementation consequence |
|---|---|
| [WA Government: hazards and contaminated sites](https://www.wa.gov.au/government/document-collections/state-land-hazards-and-contaminated-sites) | Mining and contamination history, closure and extensive contaminated area. No operational mine or inhabited service town. |
| [WA Government: June 2007 announcement](https://www.wa.gov.au/government/media-statements/Carpenter%20Labor%20Government/New-report-into-Wittenoom%27s-asbestos-risks-20070620) | Degazettal and very small remaining population. A sparse remnant settlement is more defensible than a complete 1950s town. |
| [Town Planning Scheme 7, Map 6](https://www.wa.gov.au/system/files/2022-10/Map6-Wittenoom-Townsite.pdf) | Government road/lot plan, gazetted 2004, plotted 2019. Reviewed at full resolution: Munjina approaches the northern grid from the east; Carey and Beasley cross streets; numbered avenues; Bolitho toward the southwest. Road topology and oblique grid inform the blockout. This is a planning map, not evidence of buildings surviving in 2010. |
| [SLWA staff quarters, 149123PD, circa 1957](https://purl.slwa.wa.gov.au/slwa_b5918095_5) | Photograph visually inspected: low light-coloured corrugated gables, verandahs, sparse broadleaf trees, wide unpaved streets and separated lots. Used for building types and proportions, not for claims about 2010 survival. |
| [SLWA town / mine series BA2951](https://purl.slwa.wa.gov.au/slwa_b5918095) | Catalogued historic houses, hotel/café, gorge and mining views. Establishes the distinct town and up-gorge industrial contexts. |
| [SLWA aerial 270569PD, circa 1991](https://purl.slwa.wa.gov.au/slwa_b2462872_1) | Dated aerial reference identified. High-resolution image access was blocked in the automated browser; it was not used to claim measured footprints. A dated georeferenced aerial remains necessary. |
| [SLWA: asbestos history](https://exhibitions.slwa.wa.gov.au/s/mewa/page/asbestos) | Historic mining photographs/film and the human consequences. Industrial structures are inactive and distant, with no supernatural treatment. |
| [WA Museum: Wittenoom Gorge postal registration label](https://collections.museum.wa.gov.au/collection/hanekamp-postal-collection/object/79) | Postal identity existed; does not establish the postal building's location or its 2010 survival. Fixture and mounting are explicitly reconstructed. |
| [GHD / Parsons Brinckerhoff, government summary, November 2006](https://www.wa.gov.au/system/files/2021-04/CL-GHD_PB_Report_Management_of_asbestos_contamination_in_Wittenoom.pdf) | Separate town, floodplain and gorge contamination; former mines, tailings and power withdrawal. Supports the separation between town and former mining landscape. |
| [DBCA library regional natural-history account](https://library.dbca.wa.gov.au/FullTextFiles/914462.pdf) | Hamersley geology, horizontal strata, roughly 244m escarpment relief, spinifex and regional eucalypts. Terrain uses broad benches cut by a gorge, not conical desert mountains. |
| [WA Government: closure legislation, March 2022](https://www.wa.gov.au/government/media-statements/McGowan-Labor-Government/Wittenoom-to-be-closed-permanently-with-passing-of-bill-through-State-Parliament-20220324) | Acquisition and removal of remaining infrastructure. Incompatible with presenting surviving buildings as a current-day reconstruction. |
| [WorkSafe demolition presentation](https://www.worksafe.wa.gov.au/system/files/migrated/sites/default/files/atoms/files/breathe-easy_powerpoint.pdf) | 2023 demolition work and road access controls. Chosen period deliberately predates final demolition. |
| [Cleanup Wittenoom: local history](https://www.cleanupwittenoom.com/history-of-wittenoom) | Banjima Country, continuing cultural and health consequences. Community/advocacy context, distinguished from government survey evidence. |

Photographs are research references only. No SLWA or aerial photograph is redistributed, embedded as a texture or used as the destination image. The atlas image is captured from the implemented scene.

## Spatial reconstruction and uncertainty

One world unit is one metre. Origin is representative town centre, approximately **22°14′26″S, 118°20′12″E**, not a surveyed control point. Local **X follows the ESE street grid, approximately 22° south of east; Z points SSW**. The overhead sheet shows geographic north obliquely. Coordinates below are local scene coordinates, not GIS coordinates.

The initial town core occupies about 500 × 450m. It simplifies a portion of the larger original grid; omitted avenues and outer lots should be expanded after georeferencing a historical aerial. Road widths are plausible reconstruction values (6–9m); the plan does not establish their historical running-surface widths. Building-to-road setbacks and footprints are illustrative placements on this grid. Do not use this blockout as a historical site map.

| Landmark / interaction ID | X, Z (m) | Evidence class |
|---|---:|---|
| A — `wit-arrival` | 225, -220 | Reconstructed field arrival on Munjina approach |
| B — `wit-erased-sign` | 190, -210 | Fictional layered-paint investigation surface |
| C — `wit-postal-remnant` | 42, -20.8 | Postal history verified; fixture, building and placement reconstructed |
| D — `wit-civic-remnant` | -47, 22.8 | Plausible civic wall/foundation; no verified office footprint |
| E — `wit-uv-surface` | -42, 24.7 | Fictional, unlit seal-examination placeholder |
| F — `wit-mine-view` | 92, 455 | Controlled viewpoint; geographically informed, not a measured historical lookout |
| G — `wit-return` | 220, -226 | Fictional Archive connection; persistent on-screen return also available |

The escarpment begins about 850m beyond the scene origin and rises approximately 244m above the plain, with stepped benches, lateral erosion and a sinuous gorge. Former industrial shed massing sits around Z=2450–2500m, separated from the town, with an indicative inactive narrow-gauge rail/cart remnant. The terrain is a procedural reconstruction, **not a DEM**. Mine-building coordinates, shed forms and haulage geometry are indicative, not verified industrial archaeology. The controlled viewpoint uses an approximately 18m alluvial rise to preserve sightlines to distant roofs; this rise is a reconstruction. No access to the distant contaminated industrial site is playable.

Houses measure approximately 9–11 × 10m with 2.7m walls; postal massing is 11 × 9m, 2.8m walls; civic pad 15 × 10m; workshop 15 × 24m, 4.5m walls. Doors are 0.94 × 2.04m; roofs use a 15° pitch and 170mm corrugation; verandahs extend about 2.5m. Openings, sills, roof gables, posts and pads are geometry rather than arbitrary window decals. Building pads blend into the terrain. Closed buildings have solid footprint collision; civic walls have separate colliders and an accessible open side.

## Rendering and movement

- New shared terrain adapter uses the existing `BiomechanicalLocomotionSolver`, unified speeds, eye heights, crouch response, footfall events and `updateCameraWithKeystone`. Case 04 supplies terrain, bounds and collision data; the existing cases' cameras are unchanged.
- Acceleration and braking, collision after motion, 20cm substeps and axis sliding. WASD, Shift, C/Ctrl, mouse look, E examination, M route sheet. Pointer lock releases for panels and travel. Examination panel restores focus and traps Tab.
- Arrival has stable ground clearance. Procedural grit footsteps reuse the shared audio system with a new scene key. A daytime flashlight is not added to this blockout.
- Sixteen cached 512m terrain tiles with 64 subdivisions each, plus a coarse 16km ring; boundary vertices match the ring. Materials cover dusty earth/gravel, stratified rock, concrete, faded walls/wood, oxidized metal, corrugated sheet and dusty glass.
- Structures merge by material. Seeded spinifex/eucalypts instance in 300m chunks and exclude roads/sites. Geometry/material variants remain stable. No runtime model downloads, render targets or postprocessing chain in Case 04. Dry sky, directional sun, hemisphere fill and weak distance haze establish daylight.
- Shadow map 2048², 220m-wide near-player footprint; updates when the player crosses a 30m shadow-grid cell. Shader compilation and texture upload finish beneath the loading overlay, followed by rendered frames before readiness. Texture cleanup occurs on unmount; Canvas owns its renderer lifecycle.
- The street grid, scene data, interactions, collision and route diagram share one layout source. Diagnostic pose/capture/stats exist only when explicitly opened with `?fieldDiagnostics=1`.

## Verification and captures

See [verification.json](./verification.json) for browser measurements and [overhead-layout.svg](./overhead-layout.svg) for the layout. Screenshots are 1440 × 900 Chrome DevTools MCP captures:

1. [Archive dossier](./screenshots/00-archive-dossier.png)
2. [Arrival road](./screenshots/01-arrival.png)
3. [Town approach](./screenshots/02-town-approach.png)
4. [Primary street](./screenshots/03-primary-street.png)
5. [Civic remnant](./screenshots/04-civic-remnant.png)
6. [Mining viewpoint](./screenshots/05-mining-viewpoint.png)
7. [Elevated overview](./screenshots/06-elevated-overview.png)

Automated layout checks: `node --test scripts/performance/wittenoom-layout.test.mjs` — **5 passed**. Covers explicit routes/invalid IDs, spawn/solid collision/open civic side, flood-fill approaches to all seven interaction locations, finite terrain/graded pads/Hamersley relief, and generation of the shared-data overhead sheet. The clearance search uses a conservative 0.7m radius, exceeding the gameplay radius of 0.32m. This establishes route connectivity, not a substitute for later manual testing of final art.

Final validation (16 November 2026):

| Check | Result |
|---|---|
| TypeScript `tsc --noEmit --pretty false` | Passed |
| Production `npm run build` | Passed; all six static pages generated |
| Four cards / keys 1–4 | Passed; selected IDs 01, 02, 03, 04 |
| Forward/backward wrap | 04 → 01 and 01 → 04 |
| Exact status / enabled departure / Tab trap | Passed |
| Actual dossier departure | `case-04`, `case-04-arrival`, phase `case` |
| Three real Archive return/re-entry cycles | Passed; old progress/evidence retained |
| Building collision | Jogging toward the postal fixture stopped at Z=-20.263; no penetration |
| Crouch | Eye reduction 0.670m; shared standing/crouched heights preserved |
| Examination | Civic remnant panel opened via E and closed correctly |
| All seven approaches / mine roof sightlines | Passed conservative clearance search; roofs clear sampled intervening terrain by >0.5m |
| Save compatibility | Version 2 retained; Case 02 progress and observed E-01 survived reload with Case 04 progress present and no Case 01 travel flag |
| Final field performance | 240 frames, camera rotated: median **6.1ms**, p95 **6.3ms**, maximum **6.9ms**; headless development Chrome, 1440×900, DPR capped at 1.5 |
| Final renderer inventory | 9 shader programs throughout the six captures; 7 active textures; 55–83 visible draw calls depending on viewpoint |
| Resource isolation, three additional unmount/remount passes | Each disposed 42 owned geometries, 145 materials and 4 owned textures; **0 uploaded geometries remained**; shader/texture counts stable after remount |
| Final field console | No errors or shader-link failures; existing R3F `THREE.Clock` deprecation warning remains. Case 04 uses supported PCF shadows. |

Frame timings are browser frame intervals, not a GPU timer benchmark or a guarantee for another machine. The initial Archive-inclusive pass had increasing uncollected JS heap totals (approximately 274→575→599MB), with different camera visibility and the Archive's global asset caches involved. Those totals do not establish a Case 04 memory leak; the additional controlled checks explicitly verify disposal of its uploaded geometry and owned resources. The other three destinations were checked in the selector and route registry; their full environments were not rebenchmarked or exhaustively played through.

## Exact files for this implementation

Created:

- `lib/caseRoutes.ts`
- `components/shared/TerrainLocomotion.tsx`
- `components/shared/terrainCollision.ts`
- `components/case04/wittenoomLayout.ts`
- `components/case04/WittenoomShell.tsx`
- `components/case04/WittenoomShell.module.css`
- `components/case04/WittenoomEnvironment.tsx`
- `components/case04/WittenoomTerrain.tsx`
- `components/case04/WittenoomBlockout.tsx`
- `components/case04/WittenoomVegetation.tsx`
- `components/case04/WittenoomCamera.tsx`
- `components/case04/WittenoomLoadingOverlay.tsx`
- `scripts/performance/wittenoom-layout.test.mjs`
- `scripts/performance/wittenoom-browser.mjs`
- `public/images/wittenoom-field-atlas.png`
- This document, `docs/environments/case04/overhead-layout.svg`, `docs/environments/case04/verification.json`, and the seven screenshots listed above.

Modified:

- `components/archive/ArchiveFieldTravel.tsx` — fourth dossier, derived selection count/types, status and enabled travel.
- `components/archive/ArchiveFieldTravel.module.css` — four-card spacing and 2×2 narrow layout.
- `components/archive/Case01ArchiveInitiation.tsx` — shared four-case selection type.
- `components/shell/GameShell.tsx` — explicit route lookup and dynamically loaded Case 04 shell.
- `stores/gameStore.ts` — validated route/location pairs; preserve all persisted case progress during hydration instead of clearing it when Case 01 has not travelled.
- `components/shared/InvestigatorSurfaceAudio.ts` — additive Wittenoom scene key using dry grit; existing scene profiles unchanged in this implementation.

`SceneTransition.tsx` was inspected: its string scene identifiers and readiness callback already support the new scene. No changes were needed. Existing case modules and their scene art were not changed for Case 04. Earlier Borovsko work and unrelated pre-existing workspace changes are outside this file list. Scratch research renders and helper dependencies are not deliverables.

## Remaining visual / historical work

1. Georeference a dated aerial and survey street dimensions, civic/postal footprints, original mine infrastructure and building survival around 2010. Current evidence does not support presenting exact building locations as verified.
2. Replace typological survivor buildings with researched final assets, interiors and period-specific weathering. Civic/UV placements need narrative approval before full investigation work.
3. Replace coarse canopy clusters with regional eucalypt art, add species-specific shrubs/spinifex variation and authored erosion/debris. Current vegetation is deliberately low-cost blockout geometry.
4. Refine the escarpment/gorge against terrain data; distant shed massing is only an industrial context marker. Improve the actual mining landscape's recognition from the controlled viewpoint after that survey.
5. Add authored daytime field equipment if required. Implement recovery/reconstruction/interpretation in a later narrative stage; current examination descriptions identify placeholders without granting evidence.
