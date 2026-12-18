# Case 07 — Gedi, Kenya: Environment Production Plan

**Phase:** 1 planning; P1 acquisition + registration skeleton done (Phase 2); **P2 terrain + wall rings built and verified** (`GEDI_P2_REPORT.md`).
**Authorities:** research `docs/environments/case07/GEDI_RESEARCH.md` (Phase 9.2) · site plan `docs/environments/case07/reference/SITE_PLAN_PROVENANCE.md` (UNESCO doc 200793, NMK/Zamani Feb 2024 — acquired Phase 2) · design `docs/narrative/game-bible.md` §0 roster + §6.12 · layout precedent `docs/environments/case04/ANI_SPATIAL_PRODUCTION_PLAN.md` · routing `lib/caseRoutes.ts`.
**Status:** canonical Case 07 identity ("gedi") registered (Phase 2). **P2 blockout environment is built**: streamed coral-rag terrain, both collided wall circuits with gates, reserved pads, forest margin, NE modern-approach spawn. No evidence data or survey content yet (P7); monumental architecture is P3+.

---

## 1. Existing work inventory

### 1.1 What exists
- **`docs/environments/case07/GEDI_RESEARCH.md`** — the complete Phase 9.2 research foundation: location identity, two-ring walled plan, palace/mosque/house/tomb typology, the well-and-conduit water system, forest setting, abandonment hypotheses, sources and confidence notes. This plan treats it as authority and does not repeat or revise it.
- **Game Bible §6.12** — narrative function ("a city read through its water"), proposed evidence packet **GE-01** well-and-conduit series, **GE-02** plan against ground, **GE-03** social segmentation, **GE-04** forest succession; cross-case links to Borovsko (measured water levels) and Villa Epecuén (Case 11, infrastructure as hydrological record); design safeguard that abandonment causes must never be presented as a single invented fact.
- **Roster registration of intent** — §0 lists case-07 = Gedi, Kenya ("New case"). The technical audit tracker records case-07 (with case-10/11) as *unregistered* pending implementation.

### 1.2 What does not exist (all to be built, §11)
- No route: `lib/caseRoutes.ts` carries 12 destinations; `case-07` is absent (unknown cases must never silently load another case).
- No environment: no `components/case07/` tree, no layout module, no walker/traversal adapter, no tablet provider, no survey-mapping projection, no evidence rows in `data/`.
- No Archive destination entry (`ArchiveFieldTravel.tsx`).

### 1.3 Practices inherited from Ani production (reused, not reinvented)
- One layout module as spatial authority: a single analytic `groundHeight(x,z)` sampled by walker, terrain mesh and colliders; structures with derived colliders carrying `minY`/`maxY`; landmarks along the route spine.
- Shell skeleton pattern (case-04/case-06): `<Canvas>` + `RenderingFrameworkBinding` + `WorldAssetBinding`/world definition + `TerrainLocomotion` camera host + shared traversal adapter derived from the walker config + `SharedPostProcessing` preset + `FlashlightRig` + `InvestigatorSurfaceAudio` scene profile + `ScenePrecompileWarmup` + disposal lifecycle + landmark E-prompt panels + rich tablet provider registered by caseId.
- Streaming pattern: 512 m terrain tiles over ±1,024 m, 300 m vegetation cells, per-cluster structure sections, shared `WorldStreamingDriver`; legacy fallback retained. No visibility-culling or rendering-quality changes.
- Phased construction with per-phase verification (§12), honestly flagged planning estimates pending survey sources (§13), and the campaign lighting rule settled at Ani Phase 10.7: **deep twilight / pure night / dark early morning only — never daylight.**

---

## 2. Historical and geographical setting

- **Place:** Gedi (Gede), Kilifi County, Kenyan coast; ~16 km south of Malindi, ~90 km north-east of Mombasa, and unusually **6.5 km inland from the shoreline** — the only major Swahili city away from the sea. The ruins lie in ~45 acres (≈18 ha) of primary coastal forest within the Arabuko Sokoke Forest.
- **Period:** origins 12th century; one of the coast's most important and densely populated Swahili cities, 10th–17th centuries, particularly 15th–17th; rebuilt with new walls in the 15th–16th centuries; abandoned in the first half of the 17th century and never reoccupied — which is why the plan survives legible under forest.
- **Ground:** flat to gently undulating raised coral rag (coral limestone) at near-coastal elevation; the same substrate supplied building stone and drains storm water. No hills, no gorge, no river: Gedi's verticality is architectural (walls, wells, sunken court), not topographic.
- **Climate:** tropical coastal, hot/humid; long rains March–May, short rains October–December. Monsoon drainage through the coral substrate is a documented decay/load agent.
- **Abandonment (documented hypotheses, unresolved weighting — preserve all in-game):** 1589 Wazimba raid; political displacement (removal of the Sheikh of Malindi; Portuguese pressure, 1593); **falling water table** (all wells now brackish; the Great Mosque well was deepened in response); over-exploitation of surrounding resources.

## 3. Settlement footprint and terrain

**Planning dimensions (estimates — to be fixed against §13 acquisition step 1):**

| Extent | Planning size |
|---|---|
| Ruined forest enclave | 45 acres ≈ 18 ha (documented); nominated property 20.81 ha (p3) |
| Outer wall circuit (playable town) | ≈ 560 × 540 m irregular ring (p2 grid-read, ±20 m; Kirkman/GNSS basis, class B) |
| Inner wall circuit | ≈ 345 × 325 m ring (≈11 ha) in the western/central part of the outer ring (p2 trace, class B) |
| Between-walls band | wide to E (≈120–150 m) and S (≈100 m), narrower W/N (≈40–90 m) |
| Walk bounds | outer wall + forest margin ≈ 640 × 620 m; outer-ring backdrop terrain to ±1,024 m (existing tile extent) |

**Coordinate frame (future layout module, Ani convention):** origin at the **North Gate (feature 33)** threshold in the outer wall's north edge; **+X east, +Z south** into the town (town extends west of origin — negative X is expected). Dimensions above are measured from UNESCO doc 200793 at Phase 2 (`reference/SITE_PLAN_PROVENANCE.md` §3); wall-line positions remain class-B (±10–25 m) and are stated as such in the layout module until P2 digitization.

**Terrain regions:**

| Region | Role | Planning elevation |
|---|---|---|
| **Forest approach** (north-east) | Arrival from the modern gate/interpretation area (NE, p8) through cleared forest to the North Gate | datum 0 ± gentle undulation |
| **Outer wall circuit** | Irregular coral-rag ring, gates at documented path junctions; wall dissolving to foundation trace where forest has taken it | wall top +2…+4 m surviving |
| **Between-walls band** | Modest courtyard houses, lanes, wells, subsidiary mosques, tombs; the majority residential ring | datum 0 ± 1 m |
| **Inner wall circuit** | Second irregular ring; single/main gate aligning with the outer gate axis | wall top +3…+5 m surviving |
| **Inner city** | Grid street pattern; palace complex, Grand Mosque, densest fabric | datum 0, streets graded level |
| **Palace sunken court** | Documented sunken element of the palace complex | −1.5 m below datum |
| **Tomb grounds** | Pillar tombs within and beyond the walls, on low platforms | +0.3…0.8 m platforms |
| **Forest margin** | Dense coastal forest closing every sightline beyond the walls; walk-bound edge is vegetation + wall trace, not an invisible wall | backdrop to ±1,024 m |

Boundary honesty (Ani precedent): walk bounds end at real geometry — surviving wall, foundation trace, or impassable forest margin with colliders — never at an invisible plane inside readable space.

## 4. Spatial organization

Documented social segmentation (UNESCO, via research §2) is the organizing fact and must remain legible in play:

- **Inside the inner wall:** the elaborate palace complex and the Grand Mosque; domestic, civic and religious architecture on a **grid street pattern**; the central residential area is the densest part of the city.
- **Between the walls:** more modest houses for the majority of residents, lanes following the ring, smaller mosques (among them the Mosque Between the Walls), wells serving house plots.
- **Outside the outer wall:** tomb areas, forest edge where walls dissolve into vegetation, the modern approach path; historically the forest/coastal paths toward the sea (6.5 km, lost — not modelled as a route).

**Zone sequence (research §6, adopted):** (a) gate approach and outer wall → (b) between-walls residential band → (c) inner city — grid streets, palace, Great Mosque, subsidiary mosques → (d) well-and-conduit network threading house plots → (e) tomb areas and forest edge. The entry experience is therefore a *section through the social order*: modest fabric first, monumental core last, revealed through the inner gate.

## 5. Major buildings and architectural complexes

Fidelity tiers are spatial-production decisions (what gets interiors and dressed detail first); all named structures below are documented in the research.

### Tier 1 — full spatial fidelity, enterable interiors
- **Palace complex** — the largest structure in the town: multi-court complex entered through a **monumental stone archway**, with the Northern Palace Complex and a **sunken court** among its elements. Courts, archway threshold, sunken court level change and room shells around courts are built; per research, published floor-area figures are unreliable and none is asserted.
- **Great Mosque** (inner city; laser-detailed on sheet p6) — congregational hall ≈30 × 19 m with anteroom, eastern courtyard, decorated arch door, carved coral detail and porcelain insets; the deepened well outside it is a Tier-1 evidence site (§7). **First Great Mosque** (between-walls NE) is a separate, larger-footprint mosque known from schematic plans only (class C) — Tier-2 massing until survey detail exists; the two are never conflated.
- **Wall rings and gates** — both circuits as continuous masonry with gate openings; the gate archways are thresholds with dressed jambs, not gaps in a mass.

### Tier 2 — exterior + enterable principal space
- **Named excavated houses** (modern archaeological labels, used as such; p2 legend is the feature-register seed): House of the Venetian Bead, House of the Chinese Cash, House of the Iron Lamp, House of the Ivory Box, House of the Scissors, House of the Porcelain Bowl, House of the Long Court, House of the Cowries, House of the Cistern, House of the Panelled Walls, House of the Sunken Court (laser-detailed, class A), plus House of the Dhow, House of the Double Court and Large House (class B/C). Courtyard-house type: coral-rag walls around a court, entrance passage, principal rooms; **sunken courts recur** across palace and houses (documented type element). **Indoor toilets** — a documented notable feature (drop toilets drawn on p6/p7) — are modelled as small fitted chambers off principal rooms in Tier-2 houses (GE-03 evidence, §10).
- **Subsidiary mosques:** Mosque of the Long Conduit (laser-detailed, Tier 2), Mosque Between the Walls, Mosque of the Sarcophagi, Mosque of the Three Aisles, Mosque on the Wall, Small Mosque — prayer hall + court shells at descending scale, porcelain insets and carved coral on the better-preserved. ("Mosque of the Tree Isles" in research §3 corresponds to the Three Aisles mosque of the p2 legend; both names recorded, p2 name used in the register.)
- **Wall structures:** Fort (28) on the inner south wall, House in the Wall (34) on the inner west wall, South West Wall Corner Structure (31), East Gate (25), South Gate of Inner Wall (36) — masonry elements of the circuits, built with the wall phases (§12 P2), not as isolated monuments.
- **Pillar tombs** — funerary structures within and beyond the walls; platform + pillar + chamber massing, enterable where the chamber survives open.

### Tier 3 — massing and foundation trace (background fabric)
- Between-walls house plots beyond the named six: courtyard-house massing at ruin height, foundation pads where only the plan survives — honestly fragmentary, no invented completeness.
- Outer-wall fragments and tomb scatters dissolving into forest (§3).

**Materials grammar (all tiers):** local **coral rag with lime mortar** (primary), earth mortar binding, squared coral block dressing at openings; timber (mangrove poles) is historical and long gone — no timber roofs or upper floors are asserted; ruined wall-top profiles in coral rubble. **Chinese porcelain sherds inset in walls** are a signature Swahili-coast detail — instanced small pale discs set into mosque/tomb wall faces, concentrated near openings and niches.

## 6. Streets, paths, entrances, courtyards, connections

- **Primary axis:** modern NE approach → North Gate (33) → between-walls NE (First Great Mosque) → inner wall east side → **East Gate (25)** → inner-city grid street NW → palace archway court / Great Mosque courtyard. This is the investigative spine (≈500 m), segmented by gate thresholds so the social section (§4) is experienced in order. South Gate (36) provides the southern loop back out.
- **Inner grid:** orthogonal streets (planning width 4–6 m, pitch ≈30 m, to be fixed by the 200793 plan) with house plots between; streets graded into `groundHeight` like Ani's lanes — root-broken coral paving where documented, beaten earth elsewhere.
- **Ring lanes:** between-walls circulation follows both wall faces; conduit lines (§7) run as surface traces alongside lanes to house plots — wayfinding and evidence in one geometry.
- **Courtyards:** palace courts, mosque courtyards, house courts — the settlement's room-to-room connectors; thresholds are dressed stone slabs, steps only where levels genuinely differ (sunken court, tomb platforms), handled by shared movement on honest geometry.
- **Entrances:** outer west gate (arrival), inner gate (section break), palace monumental archway (Tier-1 threshold), mosque courtyard gates, house entrance passages. Doorways in ruin walls are real openings with colliders on the remaining masonry — no fake passability, no solid-shell interiors faked with recesses (Ani 10.4→10.8 lesson applied from the start).

## 7. Water systems

Gedi's water engineering is exceptional and documented (research §4); it is also the case's narrative spine (GE-01). All elements are surface-readable infrastructure — **no underground network is invented or made traversable** (see §9).

- **Wells (28+):** stone-lined shafts distributed through all zones, densest serving house plots; raised stone collars/tanks beside shafts; conduits (raised stone channels) distributing water from wells/tanks toward houses. Wells are **sealed shafts with protective colliders** — documented dangerous voids, not enterable spaces (§9). The **well outside the Great Mosque**, deepened in the town's final phase, carries a two-stage lining readable from the rim and is the GE-01 anchor: its greater depth against the shallower older wells is the falling water table made physical (depth differential is survey/evidence content; the shaft itself stays sealed).
- **Reservoir:** shallow stone-lined basin geometry in the inner-city/between-walls fabric; dry or damp-bed in the present action (seasonal ponding is a materials state, not a swim volume).
- **Conduit network:** surface stone channels linking wells → tanks → house plots along lanes; broken/displaced sections where forest and collapse have taken them. The Mosque of the Long Conduit names the type.
- **Drainage:** open storm-water channels along streets and plot edges; underground drainage is documented (dashed researched alignment on sheet p7: NW soak pit → street junction sump) but is represented **only by its surface mouths, culvert openings and channel traces** — never as a traversable underground system, and its depth/extent is not asserted beyond the researched surface alignment.
- **Present water state:** all wells now brackish; no well is a clean-water source; no swimming/wading volume (§9). Dampness, algae-darkened stone at channel beds and mineral staining carry the wet/dry story in materials.

## 8. Terrain, vegetation, landscape

- **Terrain:** coral-rag plateau, gentle undulation (±~2 m), streets and courts graded level into the single `groundHeight` authority; root-broken paving, collapsed wall cores and rubble drifts as honest colliders; drainage channels incised where documented. Same streamed-tile construction as Ani (512 m tiles, boundary-snapped edges).
- **Vegetation:** Arabuko Sokoke coastal deciduous forest — the settlement is *inside* forest, and the modern managed site is a clearing mosaic. Production model:
  - **Inside the walls:** clearing mosaic — managed open ground on streets/courts, undergrowth at wall bases, young trees and root systems over ruins (documented decay agents: roots, leaf litter, humidity). Sightlines stay controlled: enclosed architecture vs open settlement space contrast is the spatial signature.
  - **Outside the walls:** closing canopy forest — instanced coastal-forest trees (varied trunk/canopy forms, lianas/undergrowth suggested at distance) forming the walk-bound edge and all long views; beyond the margin, backdrop forest massing to the ±1,024 m tile extent.
  - Reuse the procedural instanced-vegetation pipeline (Ani/case-04 pattern): no new vegetation system.
- **Landscape beyond:** flat forest horizon in all directions; the sea (6.5 km) is not modelled. No water body, no river.

## 9. Vertical traversal, interiors, collision and movement requirements

Shared systems only (`TerrainLocomotion` + traversal adapter + `traversalStandard.ts` limits). **No per-case traversal rules. No swimming. No ladders** (all timber is gone). `movementCapabilities` entry: controller `terrain`, water `none`, climb `false`.

- **Interiors (Tier 1/2):** palace courts and principal rooms, Grand Mosque hall, subsidiary mosque halls, named-house courts/rooms with indoor-toilet chambers, open pillar-tomb chambers. Exterior-first construction (Ani 10.4) with interiors built as real walled space with pass-through openings when their phase lands (Ani 10.8 pattern) — footprints are never secretly solid behind dressed doorways.
- **Vertical elements:**
  - **Wall walks:** surviving wall segments at 2–3.5 m are mantleable/steppable under the shared standard where colliders honestly top out there; taller surviving stretches are solids with rubble ramps only where documented collapse gives a genuine ramp. No wall-top route is asserted across the whole circuit.
  - **Sunken courts** (palace + houses, documented recurring type): ≈−1.5 m level changes by geometry (steps/ramp where the ruin shows them), shared movement handles it. Depth is a planning estimate — no elevations are given in the site-plan annex (provenance §4).
  - **Well shafts:** raised collar colliders + shaft void below a protective grate/slab state — the investigator cannot fall in (documented hazard, conservatively sealed); rims are standable stonework where width allows under shared rules.
  - **Tomb platforms, tank plinths, conduit beds:** low honest steps/collars via colliders with `minY`/`maxY`.
- **Collision is the physics:** every wall, platform, tank, conduit run and rubble mass the player can stand on, mantle or fall against carries real colliders; footing differences (wet channel stone, leaf-litter earth, root-broken paving, dry coral) are stated via `<TraversalSurface>` regions with `case-07`-prefixed ids (wet stone in drainage lines, leaf litter in forest margin, worn lane earth). Stumbles/slips come from the shared deterministic footing model only — no scripted hazards.
- **Narrow passages:** house entrance passages and ruin gaps at shoulder width engage shared auto-sidle from measured geometry; no other forced squeezes. Gedi's difficulty is darkness, vegetation and distance, not contortion.

## 10. Lighting, materials, atmosphere, environmental storytelling

- **Lighting direction (campaign rule):** deep twilight or pure night — **never daylight**. Ani 10.7 established the rig pattern (low warm directional, hemisphere bounce, gradient sky dome, exponential fog); Gedi's variant is darker and wetter: canopy closes most of the sky, so the dome contributes mainly at clearings; fog density higher (humidity); flashlight is the primary light for interiors, well rims and forest margins. Same component shapes, new `gedi` profile values (post preset, audio scene, rendering profile) — no pipeline changes, no quality reductions (DPR/shadows/AA/post as established).
- **Materials:** coral rag (pale, pitted fossil-coral limestone) with lime-mortar joints, earth-mortar cores exposed in ruin sections; whitewash/lime-wash traces on mosque interiors where documented; porcelain insets (pale blue-white sherds); damp darkening at wall bases, channel beds and shaded faces; leaf-litter ground texture in forest margin; root-broken street paving. Procedural canvas textures at the established quality bar (Ani tuff precedent — re-authored, not reused).
- **Storytelling via fabric (GE packet):** GE-01 the well series and the deepened Great Mosque well; GE-02 plan-against-ground discrepancies embodied as small misalignments between street grid, wall lines and surviving plots (survey content, §11); GE-03 segmentation read in house size/fittings (indoor toilets inside, simpler plots between walls); GE-04 forest succession — what regrowth took, what clearing exposed, wall traces dissolving outward. Abandonment is presented through these records only; no single cause is asserted (Bible safeguard).
- **Audio:** `InvestigatorSurfaceAudio` gains a `gedi` scene profile (additive); footing from shared surface classes (coral stone, earth lane, wet channel stone, leaf litter).

## 11. Case routing, registration, map integration

Registration is an implementation step (§12 P1), specified here exactly. Serialized identifiers are new (`case-07`, `gedi`, `case-07-arrival`) — no existing identifier changes.

| Integration point | Change |
|---|---|
| `lib/caseRoutes.ts` | Add `"case-07": { location: "gedi", scene: "case-07-arrival" }` (canonical location per Bible §0; follows the existing entry shape). |
| `components/shell/GameShell.tsx` | Dynamic-import `GediShell` (`ssr:false`, case-06 pattern) and mount on `sceneKey === "case-07-arrival"`. |
| `components/archive/ArchiveFieldTravel.tsx` | Add destination `{ id:'case-07', location:'gedi', number:'07', name:'Gedi', subtitle: … }` (final subtitle/atlas strings decided at reveal phase, Ani precedent). |
| `lib/framework/traversal/movementCapabilities.ts` | Add `case-07-gedi` entry: caseId `case-07`, controller `terrain`, water `none`, climb `false` (shared profile). |
| `components/case07/` (new) | Layout authority module (`gediLayout` pattern: `groundHeight`, `STRUCTURES`, `COLLIDERS`, `LANDMARKS`, `SPAWN`, `WALK_BOUNDS`), streamed terrain/vegetation, blockout builders, environment rig, shell with `TerrainLocomotion` host + walker→adapter derivation, world definition (`WorldAssetBinding`, world id `case-07`), tablet provider (`buildGediTabletData`, registered `"case-07"`). |
| `lib/expedition/surveyMapping.ts` | Case-07 projection (structures = palace/mosques/houses/tombs/wells; tracks = wall rings + street grid + conduit lines; waypoints = gates/landmarks) in the construction phase (§12 P7). |
| `data/` evidence | GE-01…GE-04 rows are a later writing phase; this plan reserves landmark/panel slots only (well series, palace archway, Grand Mosque + deepened well, named houses, pillar tomb, forest-succession margin, return point). |
| Expedition lifecycle | Unchanged shared flow: spawn → explore → `withdrawExpedition` return; conditions/survey/observations via shared stores. |

## 12. Sequential geometry-production phases and validation criteria

Each phase is independently verifiable and leaves a working, mountable case. Required checks at every phase boundary (repo standard): `npx tsc --noEmit`, `npm run build`, `npm test`, `npm run verify:movement && npm run verify:advanced && npm run verify:terrain`, expedition verification, and a manual in-browser pass; traversal classifications checked in-engine via the F7 overlay (`window.__traversalDebug`). Performance measured with `scripts/performance/*` before/after structural phases; no draw-call/shadow/vegetation increases without measurement; no visual-quality reductions.

- **P1 — Research acquisition + registration skeleton. DONE (Phase 2):** UNESCO doc 200793 acquired and assessed (`reference/SITE_PLAN_PROVENANCE.md`): circuits/gates measured (class B), Central Area footprints class A, feature register seeded from the p2 legend (36 features). Registration skeleton implemented per §11 (route, Archive destination, capability, minimal placeholder shell; survey/content deferred to P7). *Exit criteria met:* case-07 recognized by Archive + routing, resolves to canonical `gedi`, dry-environment capability valid, placeholder mounts and returns cleanly, other 12 destinations intact. Layout-module skeleton (coordinate frame, spawn, bounds) lands with P2 geometry.
- **P2 — Terrain + settlement footprint (FIRST GEOMETRY MILESTONE, §14). DONE** (`GEDI_P2_REPORT.md`): coral-rag heightfield with graded streets/courts; both wall-ring massings with gates and derived colliders; between-walls band grading; forest-margin boundary geometry. *Exit criteria met:* full gate→between-walls→inner-gate→inner-city walk verified by driven-walk probes at all four gates; F7 classification pass (strip lane, wall base, forest margin); ground samples recorded; required-check suite green.
- **P3 — Palace complex + Grand Mosque (Tier 1).** Monumental archway, courts incl. sunken court, Northern Palace; mosque hall/court, porcelain insets, deepened-well exterior; real pass-through openings. *Exit criteria:* both interiors walkable end-to-end (archway→sunken court; courtyard→hall); collision/floor probes green.
- **P4 — Between-walls band + subsidiary fabric (Tier 2/3).** Six named houses with indoor-toilet chambers, subsidiary mosques, pillar tombs, Tier-3 plot massing; ring lanes. *Exit criteria:* band fully traversable gate-to-gate along both wall faces; house interiors pass posture checks.
- **P5 — Water network.** Wells (sealed shafts, collars, tanks), conduit runs, reservoir basin, drainage channels/culvert mouths; wet-stone surface regions; GE-01 annotation points. *Exit criteria:* well-series walk (outer→inner, shallow→deepened) reads in geometry; no enterable shaft; no underground claim anywhere.
- **P6 — Vegetation, materials, lighting pass.** Coastal-forest instancing (clearing mosaic inside, closing canopy outside), coral-rag/lime/porcelain materials, deep-twilight rig + `gedi` post/audio/rendering profiles. *Exit criteria:* night captures at all §6 waypoints legible under flashlight + twilight; perf comparison recorded.
- **P7 — Investigation surface.** Tablet provider content from the layout (structures/tracks/waypoints per §11), landmark panels (texts from the writing phase), survey-mapping entry, Archive atlas/title strings. *Exit criteria:* survey sheet plots the two rings, grid and conduits correctly; GE-01…04 slots present.
- **P8 — Verification close-out.** Full required-check suite; in-browser route pass (approach → outer gate → between-walls → inner gate → palace → Grand Mosque + deepened well → tomb ground → return); before/after captures per repo visual-preservation rules.

## 13. Documented fact vs game interpretation, risks, unresolved questions

| Documented (research authority) | Game interpretation (this plan) |
|---|---|
| Two irregular wall rings (measured ≈345×325 m inner, ≈560×540 m outer, doc 200793 p2); palace + Great Mosque inside inner wall; modest houses between walls; grid streets inside (Central Area laser-detailed) | Wall-line positions class B (±10–25 m, Kirkman/GNSS); per-segment wall survival/height; First Great Mosque + southern-band interiors (class C — no detail sheet in annex) |
| Palace = largest structure; monumental stone archway; Northern Palace; sunken court | Court-by-court room layout inside the complex; no floor area asserted (published figures unreliable) |
| Grand Mosque + five named smaller mosques; porcelain insets; carved coral | Interior furnishing states; inset density/placement |
| Six named houses (modern labels); indoor toilets notable | Which houses receive built toilet chambers first (Tier 2); room-by-room plans |
| 28+ wells, tanks, conduits, reservoir, underground + storm drainage; Great Mosque well deepened (falling water table) | Shafts sealed at rim (conservative, documented-dangerous); drainage shown at surface only |
| Coral rag + lime mortar; coastal forest on coral rag; 45-acre enclave; 6.5 km from sea | Tree species forms, density gradients, clearing-mosaic edges |
| Abandonment hypotheses (plural, unresolved) | Presented as competing records (GE-01…04); no cause privileged |

**Risks / unresolved:**
- **Outer/inner wall completeness at ground level** is explicitly flagged in the research as needing further work — the acquired annex fixes the *circuit lines* (Kirkman/GNSS, class B) but not per-segment survival; P2 must not draw a completeness the ground doesn't have, and segment survival stays a field-evidence decision.
- **No elevations in the annex:** terrain heights, wall heights, well depths, sunken-court depths remain planning estimates (provenance §4); P2 records them as estimates in the layout module, never as surveyed values. Sheet datums differ (Arc 1960 vs WGS 84) — P2 uses one layout datum and states the conversion.
- **Palace internal plan** beyond courts/arch/sunken court is underdetermined by the research; interiors stay conservative (documented elements only).
- **House-by-house function/population** unresolved in the literature — Tier-3 fabric remains massing, never pseudo-documented detail.
- **Darkness legibility:** closed canopy + night risks an unreadable build; P6 exit captures gate the phase. Flashlight-first design (Ani gorge precedent) mitigates.
- **Well shafts:** sealing is a safety/conservatism decision, recorded here so a later phase must argue explicitly (with survey evidence) before any change — and no underground traversal is planned at any point.
- **No sea route:** the 6.5 km forest path to the coast is lost historically; the approach is the modern west-gate path only.

## 14. First geometry milestone (exact)

**P2 — "Terrain + wall rings":** the coral-rag heightfield (streets/courts graded, drainage incised, sunken-court depression stubbed), both wall circuits as collided masonry masses with the west outer gate, inner gate and palace/mosque plot reservations as foundation-level massing, spawn on the forest approach outside the North Gate, and the forest-margin boundary — walker and adapter bound to this layout, streamed tiles live. Dependencies: P1 (site-plan fixing + registration skeleton). Verification: gate→inner-city blockout walk, F7 traversal classification on lanes/wall bases/margins, ground-sample log, required-check suite, in-browser captures. Everything monumental (P3+), hydrological (P5) and atmospheric (P6) builds on this footprint without moving it.

---

*Phase 1 deliverable: this planning document only. Construction begins with §12 P1 under a separate instruction. (Updated: P1 and P2 are complete — see `GEDI_P2_REPORT.md`. Next: P3 Palace + Grand Mosque.)*
