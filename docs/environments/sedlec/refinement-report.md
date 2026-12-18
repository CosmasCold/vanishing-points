# Sedlec interior completion and geometry refinement

This is a refinement of the existing scene, not a rebuild. **It is not a completed museum-quality reconstruction.** The [51-group source-bounded inventory](./interior-completion-inventory.md) distinguishes documented objects, approximate reconstructions, uncertain locations, missing artwork and excluded former furnishings. The [comparison viewer](./interior-comparisons.html) presents identical independent-camera before/after views, diagnostic modes and moving-camera sequences.

## Research outcome

The strongest new evidence is Husák's 2008/July 2012 upper-chapel photographs, Smokoň's July 2010 details, Tlach's July 2013 signature photograph and Dohnálek's 2003 cross photographs. Their actual images were retrieved and inspected, not inferred from captions. The Springer chapter is especially important because it distinguishes removed twentieth-century furnishings and lost hanging decoration from the surviving ensemble. Official repair documentation excludes the 2025 paving/temporary stairs and recent pyramid internal frames.

The 2012 upper views show burgundy upholstered chairs, a dark cabinet/harmonium beside the chancel, a suspended rectangular light frame, a red cord barrier and floor candle holders. They do not support the previously modeled oak pews and wooden sanctuary balustrade. Pre-restoration continuity is strongly supported, but chair count, dimensions and exact layout remain estimates.

The 2010 lower details show cherubs on the four central obelisks, not the generic urn caps or arbitrary pier-mounted putti in the starting scene. They also show skull-bearing shelves, descending gilt ornaments and hanging long-bone bundles. The 2013 signature has the date above the name and staggered lower-case place-name lines. The two 2003 cross photographs document distinct objects; only the four-bundle composition was substituted into the existing cross mount, whose metre coordinates remain uncertain.

## Defect and implementation register

Thirty-one correction/optimization items are tracked below. This is **not** a claim that only thirty-one defects exist or that every scene artifact is eliminated. Items 8 and 27 address defects exposed during this pass's own iteration, not additional baseline defects.

| ID | Defect / exact cause | Implementation | Verification / historical limits |
| --- | --- | --- | --- |
| 01 | Upper seating was four invented dark-oak pews | Replaced with 18 rounded burgundy padded chairs on black tubular frames, batched by finish | U08/U12; axial/reverse views. Count/spacing estimated |
| 02 | Documented north-side harmonium/cabinet absent | Built timber side/rear case, recessed grille, individual white/black keys, stop knobs, lid and two treadles | U12a; harmonium close view. Maker and internal mechanism unverified |
| 03 | Upper pendant frame absent | Added rectangular metal rail, twelve passive spotlight housings and four fine suspension cables ending at the actual barrel vault | U08/U12a; overhead/axial views. No new lights |
| 04 | Unsupported upper wooden balustrade | Replaced with a removable red draped cord and brass posts | U12a. Cord remains passable for investigator access, not an invisible wall |
| 05 | Upper floor candle stands absent | Added two metal tripod/turned-shaft stands with wax candles beside the arch | U12a; fittings view. No arbitrary light sources |
| 06 | Putti attached to unrelated piers/altar flanks | Reused existing authored sculptural model on the actual four obelisk caps | L10a/b/c; central group and close view |
| 07 | Generic flame-urn obelisk finials | Removed urns; seated putti now have trumpet/candle variants | L10a/b/c. Face likeness and exact pose remain approximate |
| 08 | First iteration held skull floated across the putto's abdomen | Adjusted skull to the outer arm/hip and forearm to cradle its side | Close inspection; a corrective iteration, not baseline issue |
| 09 | Obelisk skull tiers lacked structural shelves | Added thin gilt shelves and curved brackets at the existing tier elevations | L10d; tier close view. Profiles estimated |
| 10 | Descending obelisk ornaments absent | Added interlocking small ring chains below shelf fittings | L10d; small-link profiles are an approximation of the photographed leaf-chain ornament |
| 11 | Rint date/name/place-name hierarchy wrong; fabricated underline | Re-authored bone strokes as `1870 / F. Rint / z / České / Skalice`; removed invented flourish; retained wall pins | R13; signature close view. Handwritten letter curves and metre mount still approximate |
| 12 | Pier trophies reduced to skull/crossbones icon | Added six hanging long bones beneath each existing trophy | L10f/g; close view. No general density reduction |
| 13 | Generic wall cross incompatible with newly retrieved 2003 image | Replaced solid ray/vertebra motif with four bone bundles, four terminal skulls and diagonals | X03; entry/cross view. Actual bay remains uncertain |
| 14 | Sculpted limbs had inward triangle winding | Reversed Frenet-tube winding rather than disabling culling | Unit test verifies outward radial normals; face-identification views |
| 15 | Sculpted hair/limb tips were open tubes | Closed both terminal discs | Positional edge-manifold test passes; no extra subdivision masking |
| 16 | Nine lower vault webs faced outward/up from the occupied room | Reversed web winding to face the intrados | Front/back diagnostic views; dimensions unchanged |
| 17 | Upper nave/chancel vault webs had the same reversed winding | Corrected all upper web indices | Upper front/back views and existing roof-clearance tests |
| 18 | One roof slope faced inward, concealed by DoubleSide | Orient sloping roof faces upward; preserve vertical gable winding | Exterior/roof inspection, no silhouette redesign |
| 19 | Granite memorial cross used two intersecting extrusions with shared front/back planes | Constructed one cross-shaped outline and one continuous bevel extrusion | Cemetery views; eliminates redundant coplanar faces, not a camera offset |
| 20 | Entrance paving overlapped sidewalk by 25 cm at slightly different cambered heights | Abutted approach at sidewalk inner kerb x=−33.65 | Gate/junction moving views; no whole-structure movement |
| 21 | Stair pads overlapped approach ribbon by 4 cm | Pad starts now abut approach edge at |Z|=1.52 | Both staircase views; small material-level abutment, not layered paving |
| 22 | Each oval glass pane generated a zero-area closure triangle | Unique 96-point convex outline replaces repeated-endpoint ellipse | Static triangle audit; six panes |
| 23 | Architectural finial LOD contained a repeated triangle | Deduplicated each owned architectural clone before merging | Static audit. Original skull GLBs and shared bone geometry untouched |
| 24 | Backface shader ignored instanceMatrix | Diagnostic vertex shader now applies each GPU instance transform | Correct bone positions in face-inspection mode; no gameplay shader change |
| 25 | Both chapel furnishing sets submitted behind the solid inter-storey floor | Split case-owned batches by floor and conservatively cull the hidden room only from inside the other room | Independent photo camera selects/restores its own room visibility; resource/lifecycle checks |
| 26 | Entire upper architectural fabric submitted behind the opaque lower ceiling | Order base vertices before upper-only vertices in each existing material batch; adjust drawRange only on room transition | No new exterior batches, duplicate meshes or visible-detail reduction. Independent camera restores its draw ranges |
| 27 | Medium LOD visibly faceted the putto-held skull in close views | Extend high-detail distance only for the four obelisk assemblies, reusing existing GLB LOD0 | Distant/gameplay benchmarking pose unchanged; no source-asset edit or global LOD increase |
| 28 | Exterior tread side faces coincided with triangular regions of the sloping carriage; treads also overlapped by 2 cm | Stepped masonry bed meeting each stone underside, 1 cm stone side overhang and abutting tread lengths. Removed twelve zero-area Earcut cap diagonals detected in the first stepped extrusion | North/south/grazing stair views; cap-cleanup and traversal checks, unchanged rise/run |
| 29 | Upper vestibule brick floor lay beneath both stone landings at exactly Y=5.65 | Brick and stone now occupy a shared disjoint floor-patch schedule, not layered slabs | Pairwise positive-area overlap regression test; both landing captures |
| 30 | Last upper tread and landing overlapped by 3 cm at their identical top elevation | Landings start exactly at canonical stair east end X=−13.43 | Explicit tread/landing abutment test, moving landing sequence |
| 31 | Horizontal ashlar surfaces compared two near-zero normal components to choose a projection; row coordinate incorrectly stayed constant at Y | Stable dominant-axis selection and XZ courses on horizontal surfaces; vertical wall mapping unchanged | Grazing landing/step views; a material-projection artifact, distinct from coplanar geometry |

Dark timber also received restrained metre-space grain while retaining its established hue/roughness. Cherub hair uses brown timber rather than metallic gold, matching the 2010 photograph. No image textures or UV rescaling of the successful skull assets were introduced. New details share existing finish batches plus two small dedicated upholstery/cord materials. Fine ornament uses controlled segment counts; no hundreds of new objects/materials or expensive per-frame geometry generation.

Depth-risk mesh identification: the cross's two old solid extrusions were merged into the grave stone finish batches (`sedlec-graves-black` / `sedlec-graves-grey`); both had front/back planes at the same depth through the crossing. The two paving-junction cases were competing sub-ribbons inside `sedlec-west-entrance-path`, not a camera-precision failure. The repeated finial faces were in `sedlec-rebuilt-gilt`, one per reused source skull; the six zero-area ellipse closures were in `sedlec-rebuilt-glass`. No polygonOffset, near/far change, fog, darkness or whole-building translation was used to conceal these constructions. The cross and paving cases were source-confirmed overlap risks; the pass does not invent a claim that each produced visibly measurable flicker in every original view.

## Scene-wide checklist

Statuses concern the whole component, not just whether it renders. No whole historical component is marked COMPLETE on the strength of a compile or a single image.

| Constructed component | Status after pass | Evidence / remaining issue |
| --- | --- | --- |
| Church footprint, two storeys, roof/tower relationships | NEEDS CORRECTION | Existing architecture preserved; visual review covers all sides, but dimensions/ornament not conservation surveyed |
| Roof planes and vault intrados winding | COMPLETE (specific mesh defect only) | Outward roofs/inward intrados corrected; no silhouette alteration |
| Main facade/gable, lanterns, Immaculata | INCOMPLETE | Fine carved profiles and likeness approximate |
| Side/rear walls, buttresses and cornices | INCOMPLETE | Structurally connected in views; individual stone/tracery profiles not exact |
| Doors/windows and six oval openings | INCOMPLETE | Functioning openings retained; six oval panes cleaned; exact period glazing not a measured inventory |
| Both upper stairs, lower descent and landings | NEEDS CORRECTION | Traversal retained; historical rise/run and every plaster joint not independently surveyed |
| Upper barrel and eastern groin bays | INCOMPLETE | Winding fixed; exact stucco/paint/crest still missing |
| Upper floor, skirtings, thresholds | INCOMPLETE | Coherent material/contacts; tile layout estimated |
| Upper chairs/harmonium/light/barrier/candle stands | INCOMPLETE | Documented compositions represented and inspected; precise count, carving, dimensions and hardware remain estimates |
| Upper altar/corpus/side figures | INCOMPLETE / UNCERTAIN | Existing detailed models retained; likeness, panel imagery and 2013 side-figure positions unresolved |
| Upper crest/script and framed wall images | MISSING / UNCERTAIN | Dated photographs show them, but artwork/text cannot be faithfully reconstructed from available detail |
| Lower walls/piers/vaults | INCOMPLETE | Normals repaired; exact molding/paint fields remain approximate |
| Lower altar and religious imagery | INCOMPLETE | Existing altar retained; carving, paintings and correct historical composition not fully established |
| Four pyramids, each separately captured | INCOMPLETE | Dense geometry preserved, but individual apertures, profiles, crowns and enclosures still need bay-registered references |
| Chandelier | INCOMPLETE | Strong existing installation retained; captured from multiple angles, not claimed an exact anatomical/component inventory |
| Four obelisks/putti/shelves/chains | INCOMPLETE | Major composition corrected; sculpture and ornament are approximations |
| Schwarzenberg arms | INCOMPLETE | Existing relief preserved, not a component-perfect heraldic replica |
| Rint inscription | INCOMPLETE | Dated line layout corrected; exact freehand bone curves/mount dimensions not surveyed |
| Chalices, cross and secondary ornaments | INCOMPLETE / UNCERTAIN | Hero forms supported; repeated chalice count and several exact wall positions remain unverified |
| Second radiant cross | MISSING / UNCERTAIN | Distinct dated object found; not placed in an invented bay |
| Altar monstrances | INCOMPLETE / UNCERTAIN | Already modeled at start. Full-resolution 2000 reference remained HTTP 429; caption does not certify paired sunburst geometry |
| Garland supports and ornament | INCOMPLETE / UNCERTAIN | Existing dense work preserved; historical removal makes blanket reinstatement wrong |
| Cemetery walls/gate | INCOMPLETE / UNCERTAIN | Actual construction inspected, ironwork not a dated measured replica |
| Graves/monuments | INCOMPLETE / UNCERTAIN | Connected granite cross corrected; plot inventory remains a partial estimate |
| Paths/terrain | NEEDS CORRECTION | Two overlapping junctions corrected; every terrain/kerb contact across the enclosure not certified |
| Trees/landscaping | UNCERTAIN | Existing instanced assets retained; exact species, crowns and plantings not documented |
| Neighboring buildings/infrastructure | UNCERTAIN | Current facade/roof approximations inspected from elevated views; not source-verified elevations |

## Validation and performance

Production at 1440×900, RTX 4050 Laptop GPU. Fresh **before** production captures were recorded for this assignment; older reality-check captures are not substituted as its baseline. Gameplay FOV remains 55° throughout the new verifier; reference-camera FOVs belong to independent cameras only. Nine existing structural/traversal checks plus new cap cleanup, floor-patch abutment, outward-normal/watertight-limb and furniture/collision tests pass (13 total).

Final production detail runs started at 00:54:33 UTC (daylight) and 00:55:40 UTC (night), 18 November 2026 / evening of 17 November locally. Each produced 103 PNGs: 35 independent views, nine diagnostic views, seven eight-frame moving sequences and three gameplay screenshots. The additional lifecycle run produces 27 views including the Archive map. The shared browser was unavailable; these are actual isolated Chromium renders through the repository QA harness, not reconstructed screenshots.

| Matching gameplay pose | Starting daylight median / p95 | Final daylight median / p95 | Final night median / p95 | Final day / night median GPU |
| --- | --- | --- | --- | --- |
| Lower axial | 10.8 / 13.9 ms | 11.6 / 14.0 ms | 12.3 / 14.4 ms | 11.19 / 11.97 ms |
| Upper axial | 6.7 / 8.5 ms | 7.5 / 9.7 ms | 7.7 / 9.7 ms | 7.18 / 7.50 ms |
| Exterior quarter | 8.4 / 10.5 ms | 8.9 / 11.4 ms | 9.1 / 11.6 ms | 8.81 / 8.92 ms |

The no-performance-regression requirement is **not met** by these samples: final daylight medians rose 0.5–0.8 ms (roughly 6–12%). Host thermal/background variation was not isolated, so these are observed run differences, not a controlled causal attribution. All sampled p95 frame times remained below 16.7 ms on this host; this is not a guarantee for other hardware/settings. Lower triangle submission fell from 7.054 M to 6.753 M (227 → 226 calls), while upper rose 1.606 M → 1.626 M (108 → 110 calls) and exterior 5.506 M → 5.691 M (335 → 351 calls). The culling optimizations preserve visible geometry but do not justify claiming unchanged total runtime cost.

Case-owned attribute estimates: geometry 80.52 → 89.94 MB; instances 7.14 → 7.16 MB; material textures unchanged at 162.18 MB / 26 maps (decimal units, texture mipmaps included). These are not total VRAM figures: driver, render targets, composer, loaded source caches and Archive resources are excluded. No 4 GB VRAM certification is claimed.

Both final detail runs passed diagnostic-state/resource restoration and produced no JavaScript console errors. Existing Three.Clock deprecation and two shader-warning families remain. All 42 scanned static church/furnishing/grounds/grave batches have zero non-finite coordinates, zero-area triangles and exact coincident triangles. This is not a test of every partial intersection or instanced anatomical contact. Moving sequences cover floors, altar, roof, paving, monument, stair foot and upper landing; representative grazing views were reviewed. Zero exact duplicates is **not** proof of zero visible artifacts everywhere.

Final continuous-keyboard lifecycle validation passed: lower descent/ascent, both nineteen-riser stairs and landings, vestibule turn/upper portal, altar/grave/pyramid collision, crouch, flashlight toggle, Victorian lamp return, Archive readiness, Atlas selection and re-entry. The scene unmounted correctly; case-owned allocation estimates match after re-entry, with one current architecture root and zero legacy roots. Together the two detail sets and lifecycle set contain 233 final PNGs. The added chair collision is covered individually by unit tests; not every possible cemetery route or miniature ornament has a bespoke collision certification.

Visual comparison confirms the documented upper objects are represented, the signature hierarchy and cross form changed as intended, putti meet their caps and held skulls, the vault intrados face the occupied rooms, and the landing finishes meet at real material joints. Fine sculpture and historical composition gaps remain as listed below. [Daylight measurements](../case05/screenshots/interior-completion/final-daylight/measurements.json), [night measurements](../case05/screenshots/interior-completion/final-night/measurements.json), [lifecycle measurements](../case05/screenshots/interior-completion/final-traversal/measurements.json).

The recorded skeletal instance inventory grows from 32,341 to 32,453 pieces, including 3,134 → 3,137 skulls and 31,381 → 31,482 anatomical pieces. Each pyramid shell remains 6,694 pieces plus its 320-piece internal layer; chandelier remains 1,236 and the arms 449. These unchanged hero counts support density preservation, not proof that every anatomical pose matches the original artifact. New trophy/putto authoring isolates its RNG consumption so unrelated existing arrangements are not reshuffled.

Build warns that installed Next.js 16.4.2 has a known security vulnerability. The prescribed retry succeeds; no unrelated dependency upgrade was made.

## Files changed in this pass

- [Period furnishings builder](../../components/case05/sedlecPeriodFurnishings.ts) — new.
- [Triangle audit](../../components/case05/sedlecGeometryAudit.ts) — new.
- [Furnishings](../../components/case05/SedlecChapelFurnishings.tsx), [sculptures](../../components/case05/sedlecSculptures.ts), [skeletal assemblies](../../components/case05/sedlecAssemblies.ts), [local obelisk LOD](../../components/case05/SedlecBonework.tsx).
- [Architecture](../../components/case05/SedlecRebuiltArchitecture.tsx), [architectural finish projection](../../components/case05/sedlecArchitecturalMaterials.ts), [floor-patch schedule](../../components/case05/sedlecCanonicalPlan.ts), [grounds](../../components/case05/SedlecGrounds.tsx), [cemetery](../../components/case05/SedlecCemetery.tsx), [case collision](../../components/case05/sedlecLayout.ts), [diagnostic lifecycle](../../components/case05/SedlecShell.tsx).
- [Tests](../../scripts/performance/sedlec-layout.test.mjs), [new capture verifier](../../scripts/performance/sedlec-interior-completion-verify.mjs), this report, [inventory](./interior-completion-inventory.md), comparison viewer and evidence captures.

Shared audio, camera/projection, locomotion, flashlight, post-processing, Archive travel and unrelated cases were not edited. The extensively dirty checkout was preserved. Original skull SHA-256 values still match the earlier register. Shared audio SHA-256 is `F1A1E02A317D4168B1AB37B39B75C81A9F5CC0E475ADADCD0B8300E8B00CDAC4` after inspection; it was not edited in this pass.

## Unfinished work and limits

The task's full museum-quality completion requirement remains unmet. In particular: the second radiant cross needs a located period view; upper mural crest/script and wall images need legible originals; lower altar imagery and monstrance composition need better dated close references; four pyramids need individually registered dimensions/apertures/crowns; heraldry/chandelier/garland anatomy and carved sculpture still differ from their historical originals. Repeated wall chalices, side statues and several secondary installations must not be treated as authenticated merely because they are now modeled. This pass implements substantial corrections but does not turn evidence gaps into invented objects.

Some fine grazing-angle bands remain visible at threshold/masonry edges after the verified coplanar overlaps and horizontal projection were repaired. These need isolated shadow/normal-aliasing diagnosis; they are not certified eliminated and were not concealed with a lighting or shared-camera change. The exact-triangle scan does not test every partial intersection in the neighborhood, every skull-to-bone contact or every terrain seam. Overall 2013 object completeness, photorealism and performance non-regression therefore remain open requirements.
