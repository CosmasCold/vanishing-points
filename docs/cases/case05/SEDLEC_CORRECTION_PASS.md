# Sedlec architectural correction pass — 2013 target

**Historical pass, superseded:** The subsequent [reality-check implementation and verification](./SEDLEC_REALITY_CHECK_REPORT.md) includes new live captures, further corrections, and current performance measurements. The limitations below describe this earlier pass.

This is a **partial corrective implementation**, not a claim that the ossuary is complete or photogrammetrically matched. The geometry was changed after inspecting the current scene's pre-edit renders and source. The in-app browser backend was unavailable during this pass, so new screenshots, image overlays, collision-in-browser checks, and new frame-time measurements could not be obtained. The earlier [rebuild report](./SEDLEC_REBUILD_REPORT.md) and its captures are **before** evidence only.

## Dated evidence and confidence

- [Parish building description](https://www.sedlec.info/en/ossuary/) and [history](https://www.sedlec.info/en/ossuary/history/): two storeys and Santini-era alteration; high confidence for broad composition.
- [Parish restoration chronology](https://www.sedlec.info/en/ossuary/repair/): south staircase restored with original Baroque treads in 2022, north staircase restored in 2023, and the 1970s main descent removed in 2025. This makes the paired external stairs appropriate to the 2013 target, though their precise 2013 tread geometry is not surveyed here.
- [Veselá, *Dějiny sedleckého karneru*](https://theses.cz/id/kb0nlf/Dejiny_sedleckeho_karneru_-_Tereza_Vesela.pdf), pp. 27–29 and 47–48: roughly square upper nave, elongated presbytery, Baroque barrel vault in the nave, two preserved rib-vaulted chancel bays, upper windows partly filled, and historical access on both sides by nineteen steps. Architectural description is strong; our numerical dimensions are still estimated.
- [Hrady.cz dated photo gallery](https://www.hrady.cz/kostel-vsech-svatych-kostnice/galerieo/img/data_g/765/index.php?p=vox): upper interior photographs from 2008, 2010 lower-interior details, 2013 signature, and 2008 west/east elevations. The gallery establishes candidate visual comparisons; no rectified image-match was completed this pass.
- [Wikimedia exterior category](https://commons.wikimedia.org/wiki/Category:Sedlec_Ossuary_-_Exterior) and the four earlier user-supplied exterior photographs: visual evidence for the roof, upper mass, blind windows, and paired stair composition. The supplied photographs were not all dated to 2013, so restoration-era features must be distinguished when completing later comparisons.

## Discrepancy register

| Severity | Location / previous state | Reference and discrepancy | Action | Confidence / verification |
| --- | --- | --- | --- | --- |
| CRITICAL | Upper nave: no ceiling below a dark exterior roof sheet | Veselá: extant Baroque barrel vault, not the lost star vault | Added plaster barrel shell and transverse boundaries | High for vault type; curvature estimated. Roof-clearance test passes; **render not rechecked**. |
| CRITICAL | Eastern upper space was a short cap on a long, undivided nave | Veselá: approximately square nave followed by elongated chancel with two vaulted bays | Moved nave/chancel division; lengthened chancel, added chancel arch, two ribbed groin bays and separate roof planes | High for topology; bay lengths estimated. Numeric clearance test passes; **render not rechecked**. |
| CRITICAL | Only one 12-riser exterior stair, with no matching north portal | Veselá records two nineteen-step side ascents; parish documents both pre-existing/restored stair structures | Added north counterpart, nineteen risers per side, matching west portals/landings/rail; mirrored traversal logic | High for presence and count; exact 2013 rise/run estimated. Automated routes pass on both sides; **visible/collision alignment not rechecked in browser**. |
| MAJOR | Three to four fully open dark upper windows per nave flank | Historical photos and Veselá describe blocked Gothic openings | Reworked nave to three bays per side and plaster-filled two per side as blind recesses | Medium for individual bay identification; needs dated 2013 elevation overlay. |
| MAJOR | West vestibule presented a black triangular end-gable from the frontal camera | Supplied frontal view shows a low hipped slate roof | Replaced with four hip planes | High for roof type; pitch estimates. **No post-edit frontal capture**. |
| MAJOR | Tall nave roof sheets had open end triangles | Physically incomplete junction with the lower chancel roof | Added west and east gable-end masonry triangles | Structural closure in code; visual junction still unverified. |
| MAJOR | Upper altar was only a pair of blocks | Veselá and 2008 upper-chapel photos document a crucifix and furnishings | **Open**: not replaced with invented statuary or carvings | High that current model is incomplete; exact 2013 furnishings still need image-level research. |
| MAJOR | Lower room's architecture, chandelier, four pyramids, crest and other bonework are visually substantial but not photo-matched installation by installation | 2010 interior photo gallery and parish descriptions | **Open**: existing assemblies preserved, not relabelled as accurate | No current calibrated comparison. Signature and wall arrangements exist in code; completeness unknown. |
| MAJOR | Exterior buttresses/tower details, jambs and roof flashing are schematic | 2008–2013 photo set | **Open**: no unsupported sculptural invention | Requires multi-angle image overlays and architectural detail survey. |
| MAJOR | Cemetery arrangement, memorial shapes, trees and surroundings use map-derived plus estimated positions | 2013 orthophoto and period views | **Open** | Earlier enclosure traversal test passes, but grave-by-grave and neighboring-building accuracy unverified. |
| MINOR | Stone/plaster remain shader-weathered procedural surfaces | Period stone/render photos | **Open** | PBR depth, carved profiles, slate joints and masonry weathering not source-matched. |

## Code and validation

- [Upper architecture](../../components/case05/SedlecRebuiltArchitecture.tsx): revised roof, two-part upper chapel, vaults, upper windows and both stairs. Existing bone instancing and lower architecture are unmodified.
- [Shared datum](../../components/case05/sedlecCanonicalPlan.ts) and [walkable layout](../../components/case05/sedlecLayout.ts): nineteen-riser paired ascent with shared upper-floor height.
- [Layout tests](../../scripts/performance/sedlec-layout.test.mjs): eight passing tests, including both stair routes and sampled vault/roof clearance. TypeScript, targeted ESLint, and optimized `next build` passed.
- No updated screenshot, actual image overlay, live collision traversal, Archive return, or post-change FPS/GPU measurement was obtained. Previous production baseline (249–250 exterior draw calls; 5.9 ms exterior median frame time) is **not** a measurement of this pass.
- The build warns that Next.js 16.4.2 is affected by a known security vulnerability. Its one-time warning stopped the first build; a retry completed. Upgrade is outside this architectural change.

## Remaining uncertainties and next verification

The upper split, vault heights, nineteen-step run, and precise set of blocked windows lack a scaled 2013 section/elevation. Before claiming the architecture finished, obtain the dated front, both flanks, rear, upper interior and lower installations as fixed camera pairs, then inspect the new geometry for residual roof gaps, window sealing, chancel arch continuity, stair/portal alignment, and actual player routes. The lower shell and skeletal arrangements still require the requested dedicated neutral-material and photographic review. Do not promote this corrective pass to full historical reconstruction until those checks and the missing altar/detail work are done.
