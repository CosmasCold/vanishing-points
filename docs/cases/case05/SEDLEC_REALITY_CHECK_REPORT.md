# Case 05 — Sedlec architectural reality check

Target: approximately 2013, before the major restoration campaign. This pass corrects the current implementation; it does not replace the whole scene or claim a conservation-grade survey. **The building is improved, but exact carved sculpture, all secondary skeletal ornament, and the neighboring buildings remain incomplete.**

Open the [visual comparisons](./SEDLEC_VISUAL_COMPARISONS.html) for reference / before / corrected views. Saved [before captures](./screenshots/reality-check/before/) are from the running scene at the start of this assignment, not from the older reconstruction report. Intermediate captures are retained as evidence of the correction loop; final evidence is in `verified-daylight` and `verified-night`.

## Method and evidence

The shared in-app browser was unavailable, but the repository's isolated Chromium verification harness successfully ran the actual scene. Source inspection was followed by fresh renders, independent-camera close views, corrections, and repeated production captures. The inspection camera is created separately from the gameplay camera. Raw photographic/clay captures omit post-processing deliberately; the six named A–F game-camera captures retain the existing cinematic stack.

The reference bearings/FOVs are approximate. No camera calibration or pixel-registered image difference was completed, so these comparisons establish visible construction changes, **not** a quantitative photogrammetric accuracy score.

### Source register

| ID | Source | Facts used / limits |
| --- | --- | --- |
| R1 | [Official parish building page](https://www.sedlec.info/en/ossuary/), [Czech description](https://www.sedlec.info/kostnice/), [history](https://www.sedlec.info/en/ossuary/history/) | Two-level church; widened lower chapel beneath terraces; Baroque upper vault; paired narrow west towers; Madonna on the gable and skull finials. These are not a dimensional survey. |
| R2 | [Official restoration chronology](https://www.sedlec.info/en/ossuary/repair/) | Original southern Baroque stair treads reinstated in 2022; northern stair work in 2023; 1970s lower descent removed in 2025. The 2025 temporary wooden entrances are excluded. Modern restored surfaces/bone arrangements are not treated as a 2013 color/placement record. |
| R3 | [Tereza Veselá, *Dějiny sedleckého karneru*](https://theses.cz/id/kb0nlf/Dejiny_sedleckeho_karneru_-_Tereza_Vesela.pdf), architectural description and restoration history | Approximately square upper nave, elongated presbytery, nave barrel vault and two rib-vaulted eastern bays; partly filled/blind side lancets; upper T-shaped vestibule. Historical account describes nineteen-step side ascents. 1939 conservation account mentions the upper crucifix and its two side sculptures. Exact 2013 dimensions, paintings and movable furnishings remain unverified. |
| R4 | [Ivan Grisa, May 2008 upper interior](https://www.hrady.cz/data_g/765/60539.jpg), [dated gallery](https://www.hrady.cz/kostel-vsech-svatych-kostnice/galerieo) | Narrow chancel opening, pointed eastern bays, timber Gothic retable, crucifix and altar location. Photograph is dated but small; carving dimensions are estimates. |
| R5 | [Radek Dohnálek, 2003 chalice](https://www.hrady.cz/data_g/765/17839.jpg) | Flared long-bone bowl, skull bands, articulated stem, spread base, wall console. Its precise metre-based mount location is not established by this close view. |
| R6 | [2010 exterior photograph](https://commons.wikimedia.org/wiki/File:Sedlec_Ossuary_-_All_Saints_church_(exterior).jpg), [exterior collection](https://commons.wikimedia.org/wiki/Category:Sedlec_Ossuary_-_Exterior), [Gerd Eichmann's 2012 photographs](https://commons.wikimedia.org/wiki/Category:Images_by_Gerd_Eichmann/Tschechien/Sedlec/Ossarium) | Roof/lantern silhouette, three side axes, infilled windows, stepped buttresses, low walls/ovals and period cemetery density. Four earlier user-provided exterior photographs are supplemental and explicitly undated. |
| R7 | [Interior collection](https://commons.wikimedia.org/wiki/Category:Sedlec_Ossuary_-_Interior), [lower altar](https://commons.wikimedia.org/wiki/File:Sedlec_Ossuary_altar.JPG), [lower crucifix](https://commons.wikimedia.org/wiki/File:Kreuz_im_Sedlec_Ossuary.jpg), [Quintin Lake's 2011 series](https://blog.quintinlake.com/tag/kostnice-sedlec/) | Lower altar/crucifix, crest morphology, garland/obelisk relationships. Each photograph's date must be checked separately. Existing local parish interior photos were inspected as supplemental morphology evidence, not automatically dated to 2013. |
| R8 | [2000 left altar / monstrance photograph](https://commons.wikimedia.org/wiki/File:Sedlec_ossuary-altar_side.jpg) | Establishes an additional prominent installation. Full-resolution retrieval was rate-limited during this pass; a new exact monstrance was not invented from its caption. |
| R9 | [Registered site data](../../public/data/sedlec/site-survey.json), [2013 orthophoto metadata](../../public/data/sedlec/orthophoto-2013.json) | Terrain, neighborhood footprints, cemetery circulation and broad grave/canopy clusters. Modern OSM/terrain is not proof of 2013 fabric or an interior survey. |

## Architectural reference / discrepancy register

Dimensions below are scene estimates unless stated otherwise. “Corrected” means the particular geometric defect was corrected and rendered; it does not mean that every historical detail of that component is complete.

| ID / severity | Element: function, position, material and connection | Previous discrepancy | Correction / evidence / verification |
| --- | --- | --- | --- |
| S01 CRITICAL | Upper nave side walls, west −7.15 to east 4.35 m; limestone shell with plaster interior | An 11.5 m wall was centered at zero rather than −1.4 m, leaving displaced ends/openings and arbitrary corner connections | Recentered the walls and their local opening coordinates; closed west/interior faces. R3/R6; front, sides, upper reverse and roof captures. |
| S02 CRITICAL | Upper roof over nave and eastern presbytery | Vault peaks appeared above the chancel roof; later overlap planes cut visibly through the nave ceiling | Corrected actual two-dimensional vault envelope, eastern hip, roof intersection start and nave taper. Repeated upper-vault renders exposed and eliminated the crossing planes. Tests now sample both roof surfaces over the overlap, not only a central section. |
| S03 CRITICAL | Upper chancel / eastern wall | Last vault bay ended short of its wall; a thin dark opening remained above the east lining | Extended the second bay to the inner east wall and closed the plaster spandrel; upper axial and ceiling captures check the junction. |
| S04 CRITICAL | Both exterior ascents → upper T vestibule → west central portal | Route entered a solid corner tower / nominal closed leaf rather than a physically open doorway | Landings turn through the vestibule to a true central opening. Solid tower/wall/chancel masonry has collision. R2–R4; continuous keyboard ascents, landings, turn and central portal traversal. |
| S05 CRITICAL | Raking stair parapets; plaster masonry and stone coping | Unsupported stone tubes looked like an unexplained rail; no supporting cheek wall | Replaced with solid sloping masonry under coping, buried to local grade. North/south close captures. Height/runs remain estimated. |
| S06 CRITICAL | Four lower obelisks on octagonal plinths | Box bases and floating/slab-like faces; the first revised core still stopped short of its new plinth | Added stepped octagonal plinths, blue-grey faces and corrected the core lift. Bounding checks verify all four cores meet plinth top within 2 cm. Central-axis capture verifies the visible join. |
| S07 MAJOR | Chandelier suspension at central lower vault boss | Suspension continued into the upper-floor zone | Shortened suspension to end at about Y=5.22 m under the lower boss. Chandelier low/oblique captures. Detailed carving remains approximate. |
| S08 MAJOR | Diagonal skull garlands between central boss and lower piers | Garland ends stopped before the real supports | Extended the authored suspension curves to the pier centers and revised their sag. Lower axial/oblique captures. Full historic ceiling ornament is still incomplete. |
| A01 MAJOR | Lower piers supporting nine vault bays | Square blocks with unrelated corner rods; capitals did not meet the vault spring convincingly | Chamfered eight-sided plaster shafts, layered bases and imposts meeting Y=2.85 m. Bare-shell and furnished captures. R7; exact historic profiles remain approximated. |
| A02 MAJOR | Gothic openings and surrounds in deep masonry | Pointed holes had mismatched elliptical trim; narrow glass left gaps | Molding now follows the actual opening path and jambs; pane overlap seals the recess. Exterior and interior close views. |
| A03 MAJOR | Glazing and leadwork | Opaque pane ordering hid grille/tracery from one side, producing blank grey windows | Recessed tinted glazing with correct lead-facing placement, mullions and upper-head tracery; lower east glazing added. Side/rear/upper-reverse views. Exact tracery profiles remain schematic. |
| A04 MAJOR | Nave flank openings | All-open windows, then incorrectly fully filled western window | Three axes per flank; west partially filled, center glazed, east blind, with separate low terrace portal. R3/R6; side renders compared to period/reference photographs. |
| A05 MAJOR | Main buttresses, eaves and water disposal | Untapered vertical slabs, abrupt roof/wall joints | Stepped shafts, sloping weathering heads, base bands, continuous cornice/gutter and downpipe runs. R6; both side/roof captures. Profiles are photo-estimated, not surveyed stones. |
| A06 MAJOR | West vestibule / lower entrance | Incorrect black roof-end triangle; lower portal head treated as generic pointed arch | Low hip roof, round-headed lower portal with matching reveal, separate pointed upper window and attached stair vestibule. R6/user reference; front/quarter/stair captures. |
| A07 MAJOR | Paired western shafts, lanterns and gable | Square shafts/lantern frames; generic cross finials and cone-like saint | Octagonal stone shafts and eight-post lanterns with bulbous caps; reused optimized skull geometry for finials. Madonna identity, robe and halo reflected in the gable figure. R1/R6. Sculpture remains a low-detail approximation. |
| I01 MAJOR | Upper sanctuary, east end; timber/gilded retable, mensa, crucifix | Two unrelated blocks in a huge empty room | Separate sanctuary furnishings module: steps, Gothic timber screen/pinnacles, cloth-covered mensa and sculptural crucifix. R3/R4; upper axial views. Fine carving, icon panel and exact dimensions remain incomplete. |
| I02 MAJOR | Two upper polychrome side sculptures beside chancel entrance | Absent | Added draped, polychrome silhouettes based on the conservation account and parish view. R3/R7. They are not scanned likenesses; placement and forms remain photograph-derived estimates. |
| I03 MAJOR | Lower eastern altar; weathered red/grey marble and timber crucifix | Missing altar architecture | Added stepped base, mensa, central tabernacle form, flanking turned columns/capitals, crucifix and candlesticks. R7; lower altar close capture. No fabricated inscription. Sculptural and marbling fidelity remain limited. |
| I04 MAJOR | Central memorial / perimeter guards | Memorial slab and rail structure absent from mounted architecture | Added thin central memorial slab with joint border and low open iron guards around obelisks. R7; lower axial view. No invented tomb text. |
| I05 MAJOR | Lower flooring and upper floor | Uniform featureless brown planes | Separate upper brick treatment and lower geometric stone/tile pattern, with joints, roughness/relief and material variation. R4/R7. Exact 2013 tile-by-tile layout is not verified; modern restored pyramid paving was not treated as a 2013 inventory. |
| I06 MAJOR | North-wall chalice, estimated mount at X=0, Z≈−10 m | Generic flat fan and crossed strokes | Authored flared bowl, skull bands, segmented stem and spread foot with a wall console. R5; chalice close view. Shape is reference-driven; exact original mount position remains uncertain. |
| G01 MAJOR | Cemetery circulation, enclosed ground | Aerial-textured ground with only an arrival strip | Added terrain-following narrow church circuit and fan-sett arrival paving. R9. Widths approximate; no arbitrary terrain flattening. |
| G02 MAJOR | Cemetery gate and wall coping | Posts without gate leaves, uniformly pale cap | Added open iron leaves clear of arrival route and weathered coping; gate collision. R6/R9. Exact historic gate ironwork is not established and is not claimed as replicated. |
| G03 MAJOR | North/west grave clusters | Sparse, largely missing context on those sides | Eleven individually placed estimated plots added to the earlier 25: total 36 (12 traced, 24 photo-estimated), with varied marker forms, slabs, plot-bound lanterns and small tended arrangements. R6/R9; cemetery/gate/rear captures. No fabricated family names. Not a full grave inventory. |
| G04 MAJOR | Cemetery vegetation | Faceted canopy blobs | Reused a locally owned, instanced broadleaf asset at the four existing estimated canopy positions. No shared source material/geometry is mutated. R9; exterior views. Species and mature crown shapes remain proxies, not a botanical reconstruction. |
| P01 MAJOR | Upper/lower visual separation | Lower skeletal batches continued submitting behind the solid upper floor | Spatially cull lower installations only from the enclosed upper nave. Independent camera selects its own visibility and bone LOD, then restores gameplay state. Upper frame/resource measurements verify cost reduction without removing visible detail. |
| P02 MAJOR | Case-owned instanced GPU attributes | InstancedMesh matrix/color buffers lacked explicit object disposal despite manual resource ownership | Added per-batch and vegetation-instance disposal on unmount, retaining shared geometry/material ownership. Archive return/re-entry verifies lifecycle stability. |
| A08 MAJOR | New upper side-figure robes | Triangle winding faced inward | Reversed the authored robe faces so exterior normals and culling are correct; no double-sided masking of the construction error. Upper-chapel captures check the corrected figures. |

## Inventory of prominent skeletal work

| Installation | State after this pass |
| --- | --- |
| Central chandelier | Existing dense instanced construction retained; suspension corrected; component-count padding removed. Oblique and below captures made. Exact ornamental hierarchy still differs from the historical object. |
| Four pyramids | Each captured individually; existing five-stage/octagonal construction, skull variants, internal bone layering and seeded variation retained. Exact individual crown carving, shoulder profiles, side enclosures and historic bone distribution are **not fully verified**. |
| Schwarzenberg arms | Existing mounted shield/raven-head construction retained and captured against 2011 reference. Fine heraldic silhouette/density remain approximate. |
| Vault skull garlands | Support endpoints corrected; full multi-bay bone ornament not yet complete. |
| Chalice | One reference-driven installation corrected, with console; mount location uncertain. |
| Wall fans / crossed motifs | Existing other arrangements retained; not all are independently authenticated at their current positions. |
| Four decorative obelisks | Plinths, face color, physical contacts and guards improved. Small gilded angels/precise ornamental carving remain incomplete. |
| Rint signature | Existing articulated inscription retained; not re-authored or claimed as a letter-perfect replica. |
| Monstrance and altar-side secondary ornaments | **Incomplete.** A dated primary photograph was located; full-resolution retrieval was rate-limited. No speculative replacement was added. |

## Spatial, rendering and lifecycle validation

- Coordinate system remains metres, lower floor Y=0, east +X, north −Z. Mapped outer body approximately 24 × 23.8 m; clear lower footprint approximately 20.9 × 20.7 m. Interior heights and wall faces are estimates, not verified metre measurements.
- Cemetery datum near entrance Y≈2.89; 17-riser lower descent totals 2.89 m. Upper floor Y=5.65, nave spring Y≈12.45. The two side ascents each use nineteen risers within the existing estimated run.
- Tests sample both dimensions of groin vaults and the overlap of the eastern roof with the nave, check open portals vs solid supports, both side stair routes, lower travel, grave/pier/pyramid collision, terrain continuity and finite instanced transforms.
- Production verification captures front, quarter, side, context, both upper/lower interiors plus twenty independent-camera/clay views. Keyboard tests cover descent/ascent, both side stairs/landings, the vestibule turn, central upper portal, altar/grave/pyramid collision and crouch. Flashlight toggle, Victorian lamp return, Archive readiness, Atlas card and re-entry are tested.
- The diagnostic inventory checks exactly one current architecture root and no legacy architecture root. Normal scene readiness and disposal remain in the existing lifecycle. No other scene, shared movement, shared camera/projection, shared flashlight, shader preparation, audio or shared post-processing implementation was edited.
- TypeScript, targeted ESLint, nine layout tests and optimized production build pass. The installed Next.js 16.4.2 build warns of a known security vulnerability; the initial recommendation stops the command and the prescribed retry completes. No dependency upgrade was performed in this architectural pass.

### Performance evidence

Final daylight/night results are recorded in the corresponding `measurements.json` capture folders. These use production Chromium at 1440 × 900 on the host's **NVIDIA GeForce RTX 4050 Laptop GPU**, confirmed by WebGL. They are not a certification of total 4 GB VRAM usage: the resource estimator excludes composer/driver allocations and source asset caches. Performance is sampled separately from screenshot readback and Archive loading.

Final runs completed on 2026-11-17 at 20:19 UTC (daylight) and 20:22 UTC (night). Each contains 27 screenshots: six gameplay views, twenty independent inspection views and the Archive map. Both runs completed all traversal, flashlight, return, cleanup and re-entry checks without JavaScript console errors. Existing Three.Clock deprecation and shader compiler warnings remain.

| View | Draw calls / triangles | Day frame median / p95 | Night frame median / p95 | Day / night median GPU |
| --- | --- | --- | --- | --- |
| Front exterior | 277 / 4.414 M | 7.1 / 8.9 ms | 7.0 / 8.6 ms | 7.00 / 6.86 ms |
| Lower ossuary | 187 / 3.107 M | 7.7 / 9.7 ms | 7.4 / 9.1 ms | 7.40 / 7.01 ms |
| Upper chapel | 91 / 1.056 M | 6.3 / 7.7 ms | 6.4 / 8.0 ms | 6.08 / 6.22 ms |

Case-owned geometry attributes total 44.92 MB; instance attributes 6.59 MB; estimated uncompressed material textures including mipmaps 162.18 MB (decimal units). These allocations match after Archive return and re-entry in both modes. The mounted architecture count remains one current root and zero legacy roots. This is a single-host measurement, not a cross-device performance guarantee.

The initial same-machine **development-server** baseline was 249 exterior calls / 3.63 M triangles, with median frame/GPU times 6.0/4.84 ms; lower interior 158 calls / 2.35 M triangles, 6.1/4.75 ms. The final runs are production builds, so this is not a controlled timing A/B test. Added geometry, glazing and foliage have a measurable submission/triangle cost; the final measurements must be used instead of claiming no regression. The previous upper-nave view unnecessarily submitted lower bonework; that occluded cost is now culled.

## Files modified in this assignment

- [Architecture](../../components/case05/SedlecRebuiltArchitecture.tsx), [architectural materials](../../components/case05/sedlecArchitecturalMaterials.ts), [shared vault sections](../../components/case05/sedlecVaults.ts).
- [Sanctuary furnishings](../../components/case05/SedlecChapelFurnishings.tsx), [bone assemblies](../../components/case05/sedlecAssemblies.ts), [bone visibility/LOD metadata](../../components/case05/SedlecBonework.tsx).
- [Grounds](../../components/case05/SedlecGrounds.tsx), [cemetery](../../components/case05/SedlecCemetery.tsx), [grave layout](../../components/case05/sedlecGraveLayout.ts), [vegetation](../../components/case05/SedlecVegetation.tsx).
- [Shared scene datum](../../components/case05/sedlecCanonicalPlan.ts), [case-local traversal/collision](../../components/case05/sedlecLayout.ts), [environment mounting](../../components/case05/SedlecEnvironment.tsx), [local lighting](../../components/case05/SedlecLighting.tsx), [case diagnostics](../../components/case05/SedlecShell.tsx).
- [Layout checks](../../scripts/performance/sedlec-layout.test.mjs), [runtime capture/verification harness](../../scripts/performance/sedlec-rebuild-verify.mjs), this report, the comparison viewer, captures and copied read-only reference images.

The linked [InvestigatorSurfaceAudio.ts](../../components/shared/InvestigatorSurfaceAudio.ts) was inspected and left untouched. The extensively dirty checkout was preserved; no unrelated reset, cleanup or commit was performed.

Original skull GLBs were not edited. SHA-256 after the pass:

| File | SHA-256 |
| --- | --- |
| `skull.glb` | `4A7FFDA78DD6C33DDBCD48ECC79632CBC148AF3EC7FB4F5C176EBB8AFFFC48AF` |
| `skull2.glb` | `5728D7AA653C4B9AB468913B6090F98E15C10FE950676310FBFCDAA859D36D39` |
| `skull3.glb` | `C3FDAD019C466125FDFFF3BF2C2F61E9B96F9D17F78A52BA4B45CD65FA163B5A` |

## Remaining discrepancies — do not call these complete

1. Upper retable carving, corpus likeness, icon panel, side-sculpture likenesses and period movable furnishings. Geometry now has the documented composition, but not scanned sculptural fidelity; chairs were not added simply from an undated modern photograph.
2. Full lower altar-side and ceiling bone inventory, especially monstrance, gilded angels, exact pyramid crowns and individual heraldic detail. Existing installations are preserved and individually pictured, not certified exact.
3. Exact 2013 flooring and plaster stratigraphy; fine window tracery, carved jamb profiles, Madonna likeness and ridge angel/weather-vane detail.
4. Measured architectural section and calibrated historical cameras. The upper vestibule envelope, stair runs, clear interior dimensions and vertical datum still carry photographic assumptions.
5. Neighboring buildings remain low-detail DSM/orthophoto shells, visibly primitive from elevated cameras. No street-facing windows, doors or roof details were invented without elevation references. This is a major outstanding environment issue, not a completed surrounding neighborhood.
6. Cemetery is a documented/estimated subset, not a full memorial survey. Gate ironwork, tree species/mature silhouettes, individual plantings and many monuments remain generalized.

The requested before/after loop was executed and the identified construction defects corrected. The remaining heritage/artistic gaps above prevent describing the entire scene as an authentic, fully completed reconstruction.
