# Case 11 — Villa Epecuén: Phase 1 Report

**Scope:** research audit, spatial plan, campaign registration and the first
playable blockout.
**Result:** Villa Epecuén is registered as `case-11` / `villa-epecuen` and loads
through `case-11-arrival` into a navigable resort-town margin with a flood dyke,
exposed salt flat and shallow lagoon. No commit, stage or push was made.

---

## 1. Repository audit

Inspected before editing:

- `lib/caseRoutes.ts`, `scripts/verification/case-identity.test.mjs`,
  `lib/expedition/types.ts`, `lib/framework/traversal/movementCapabilities.ts`,
  `lib/archive/records/archiveRecords.ts`, `components/archive/ArchiveFieldTravel.tsx`,
  `components/shell/GameShell.tsx`, `lib/rendering/caseRenderingProfiles.ts`,
  `components/shared/{SharedPostProcessing,InvestigatorSurfaceAudio}.tsx`,
  `lib/cinematics/cinematicSettings.ts`.
- `docs/narrative/game-bible.md` §0 and §6.14; `docs/architecture/case-environments.md`;
  `docs/architecture/technical-audit-tracker.md`.
- Existing Case 11 material: `docs/environments/case11/VILLA_EPECUEN_RESEARCH.md` only.
  No case-11 components, route, adapter, world or assets existed.
- Reference implementations: **Goli Otok (case-10)** for island/coast streaming,
  three-tier sections and browser harness; **Gedi (case-07)** for the section
  naming pattern; **Borovsko (case-03)** for water/lens conventions.

Findings:

- `case-11` was deliberately absent from `CASE_ROUTES`; the identity test
  asserted it must not resolve. Registration is therefore additive and the test
  was updated to assert the new entry.
- Archive travel is data-driven from `FIELD_DESTINATIONS`; no second list needed
  editing.
- `POST_PROFILES` and `SCENE_OPTICS` are exhaustive records over
  `ScenePostPreset`, so a new scene id requires an entry in both.
- Working tree already contained unrelated uncommitted work. It was left
  untouched.

## 2. Research sources and confidence

Sources and the full confidence table are in
[`VILLA_EPECUEN_RESEARCH.md`](./VILLA_EPECUEN_RESEARCH.md) §7–§9. New sources
added this phase: CONAE Landsat material, the 2024 Chamber of Deputies file,
Buenos Aires Law 14.639, and two Museo Epecuén pages (lagoon ecosystem, Radium
Hotel).

Documented: lagoon relationship, dyke and its raising, 10 November 1985 breach,
submergence and re-exposure, Sarmiento railway, resort scale, salt/sulfate
activity, campings, salt-crusted ruins.

Inferred: station position, street names and widths, all building footprints,
the lakefront hotel row arrangement, dyke crest height in play, current
waterline, all elevations. Each is labelled in code comments and in the spatial
plan.

Not claimed: a surveyed street plan, building-by-building inventory, exact 1985
shoreline, exact 2026 shoreline.

## 3. Geographic and spatial plan

[`VILLA_EPECUEN_SPATIAL_PRODUCTION_PLAN.md`](./VILLA_EPECUEN_SPATIAL_PRODUCTION_PLAN.md)
records the playable bounds (900 × 760 m), coordinate frame, elevation model,
dyke and breach, street grid, districts, railway, landmarks, water depth, salt
zones, vegetation, distant scenery, arrival/return, streaming sections and
collision requirements.

Core spatial argument: lake **west**, dyke at x = −150, exposed salt flat from
the dyke to x ≈ −268, town grid east of the dyke, railway reserve at x = 340.
That single west-to-east sequence carries the documented story.

## 4. Case registration changes

| System | Change |
| --- | --- |
| `lib/caseRoutes.ts` | `case-11 → { location: "villa-epecuen", scene: "case-11-arrival" }` |
| `lib/expedition/types.ts` | `CASE_DISPLAY_NAMES["case-11"] = "Villa Epecuén"` |
| `lib/framework/traversal/movementCapabilities.ts` | `case-11-villa-epecuen`: terrain controller, `swim+wade`, shared posture set |
| `lib/archive/records/archiveRecords.ts` | `case-11` appended to `CASE_ORDER` |
| `components/archive/ArchiveFieldTravel.tsx` | dossier 11 (name, region, record, description, SVG atlas) |
| `public/images/villa-epecuen-field-atlas.svg` | new travel-card artwork |
| `components/shell/GameShell.tsx` | dynamic `VillaEpecuenShell` + `case-11-arrival` branch |
| `lib/rendering/caseRenderingProfiles.ts` | `VILLA_EPECUEN_RENDERING_PROFILE` and registry entry |
| `components/shared/SharedPostProcessing.tsx` | `villa-epecuen` preset, optics and profile |
| `lib/cinematics/cinematicSettings.ts` | `villa-epecuen` grading profile |
| `components/shared/InvestigatorSurfaceAudio.ts` | `villa-epecuen` scene, `villa-salt` step profile |
| `scripts/verification/case-identity.test.mjs` | canonical list + count 15; case-11 now asserted registered |

Existing case ids, archive order, save keys, aliases and legacy locations were
not changed. No save migration is needed: a new key is appended.

## 5. Environment components

New under `components/case11/`:

| File | Role |
| --- | --- |
| `villaEpecuenLayout.ts` | terrain function, streets, buildings, walls, colliders, spawn, bounds, landmarks, walker + traversal adapter |
| `VillaEpecuenTerrainGeometry.ts` | terrain tiles, street ribbons, salt/sediment/masonry textures, UV helper |
| `VillaEpecuenBuildings.tsx` | batched shell geometry per group, station/rail extras, arrival cairn, dyke headwalls |
| `VillaEpecuenVegetationData.ts` | dead eucalyptus, dry tufts, salt scrub in 300 m chunks |
| `VillaEpecuenLake.tsx` | depth-clipped shallow lake surface shader |
| `VillaEpecuenStreamingSections.ts` | shared, critical terrain, 16 terrain tiles, vegetation cells, seven structure sections |
| `VillaEpecuenStreamingRuntime.ts` | `GameRuntime`/`GameStreamingManager` registration, `?noStream` / `?streamAll` |
| `VillaEpecuenStreamedTerrain.tsx` | terrain tiles + outer ring + streets |
| `VillaEpecuenStreamedStructures.tsx` | structure sections |
| `VillaEpecuenStreamedVegetation.tsx` | instanced vegetation chunks |
| `VillaEpecuenEnvironment.tsx` | light rig, sky, fog, distant bands, lake, streamed groups |
| `VillaEpecuenShell.tsx` + `.module.css` | canvas, shared locomotion, flashlight, audio, HUD, landmark panels, return |
| `villaEpecuenWorld.ts` | `WorldDefinition` and asset manifest |
| `scripts/verification/villa-epecuen-phase1-browser.mjs` | 18-check browser journey + screenshots |

No shared system was copied or forked. The shell mirrors the case-10 composition
and uses the same shared locomotion, flashlight, audio, post-processing,
streaming runtime and precompile warmup.

## 6. Terrain, streets, structures and shoreline

- **Terrain:** town terrace +2.1 m; dyke crest +2.9 m with a 46 m breach at
  z = +58 lowered to +0.55 m; lakebed falling to −1.7 m. Deterministic relief,
  tile-edge lattice, 48² samples per 512 m tile plus an 8192 m outer ring.
- **Streets:** 11 authored ribbons, Avenida Principal 18 m, grid streets 14 m,
  dyke road 7 m, railway reserve 16 m, graded onto the terrain function.
- **Structures:** 24 footprints — hotel row (Radium, Gran Hotel, Costanera,
  Balneario), civic (municipal, church with tower, cinema, arcade), six
  residential, station/goods shed/water tower, sulfate works with chimney, salt
  shed, camping ablutions, six foundation pads.
- **Ruins:** conditions produce uneven wall lengths, missing segments on ruined
  sides and broken facade fragments; church tower, station canopy and process
  frame are legible landmarks.
- **Shoreline:** the lake mesh exists only over flooded bed; the transition is
  terrain, not a plane. Ground error in water measured 0.000 m.

## 7. Water and salt representation

- Lake surface: one `ShaderMaterial` mesh, per-vertex depth and alpha, analytic
  ripple normals, Fresnel sky tint, small glint, EXP2 fog matched to the scene.
- Water is shallow (≤ 1.7 m) and milky; no open-water crossing is intended.
- Salt crust: procedural cracked texture, pale vertex colours, wet margin band,
  polygon relief. Salt bloom also appears in masonry joints.
- Phase 1 does **not** implement Borovsko reflection/refraction captures, an
  underwater lens or shoreline foam. This is recorded as a known limitation.

## 8. Streaming and collision

- Sections: shared + critical outer terrain (both critical), 16 terrain tiles,
  5 building groups + arrival + dyke, 300 m vegetation cells.
- Load 300 m / unload 460 m / activation 300 m, max 2 concurrent.
- Terrain, structures and vegetation all render from streamed content; nothing
  is duplicated at the case level.
- Collision: every wall segment from `buildingWalls()` becomes a box collider
  with ground-relative `minY`/`maxY`; platform kerb and tower legs are explicit
  colliders. No invisible barriers; no teleport traversal.
- Browser run showed 41 meshes and 18 instanced meshes resident after the
  journey, with no unloading gap.

## 9. Browser verification and screenshots

Run: `node scripts/verification/villa-epecuen-phase1-browser.mjs` →
**18 passed, 0 failed**, no console errors.

Checked: arrival scene key, spawn on station forecourt, feet on ground, dry
spawn, avenue traversable from station to plaza with continuous ground, Radium
entered through its east door, Radium walls block (no penetration), platform
step-up, dyke crossed to the salt flat, salt flat dry, shoreline switches from
dry to wading, submerged bed matches rendered bed, streamed content resident,
return to the Archive, no console errors.

Screenshots (`artifacts/captures/verification/case11-phase1/`):

| File | Subject |
| --- | --- |
| `01-arrival-station.png` | Arrival overview, station forecourt |
| `02-town-core-plaza.png` | Historic town core / plaza |
| `03-hotel-radium-interior.png` | Hotel Radium shell interior |
| `04-railway-station.png` | Railway area and platform |
| `05-dyke-breach.png` | Flood dyke and breach |
| `06-salt-flat.png` | Exposed lakebed / salt crust |
| `07-shoreline.png` | Shoreline and water edge |
| `08-shallow-water.png` | Shallow saline water |
| `09-hotel-district.png` | Former resort district |
| `10-distant-composition.png` | Distant environmental composition |

Visual result: pale cracked salt, dead eucalyptus, broken masonry, flat lagoon
horizon and dark pre-dawn light. The flashlight reveals material detail. The
town is half the playable area; streets stay readable.

## 10. Test results

| Check | Result |
| --- | --- |
| `npx tsc --noEmit -p tsconfig.json` | pass (0 errors) |
| `npm test` | 380 / 380 pass |
| `npm run build` | pass (Next 16.5.0, 8 static pages) |
| `npm run verify:movement` | 85 / 85 |
| `npm run verify:advanced` | 57 / 57 |
| `npm run verify:terrain` | 10 / 10 |
| `verify-expedition.mjs` | 35 / 35 |
| `verify-adapters.mjs` (dev server) | 30 / 30 |
| `case-identity.test.mjs` | 5 / 5 (case-11 registered) |
| `villa-epecuen-phase1-browser.mjs` | 18 / 18 |
| Dev server on :3000 | stayed up before and after build |

No pre-existing failure was observed in the suites run; no threshold was
weakened. The adapter suite is a fixed journey list and does not yet include
case-11; its case-11 equivalent is the browser script above.

## 11. Known limitations and inferred geometry

- Street names, widths, block sizes, all building footprints and the station
  position are **inferred**. Only the Radium hotel name, the lagoon/dyke
  relationship, the railway connection and the flood sequence are documented.
- Elevations are an interpretation, not a DEM. The playable dyke is a modest
  remnant, not the 4 m wall of 1985.
- The present waterline and current shoreline are a design choice within the
  documented dry cycle; nothing claims a 2026 survey.
- Water is depth-clipped but has no reflection/refraction captures, underwater
  lens, foam or salt film.
- Interiors are empty shells; no furnishing, evidence, survey mapping or
  narrative content exists yet.
- Structures are batched boxes with procedural textures: proportions read
  correctly, fine architectural detail does not.
- Distant scenery is deliberately near-flat; no hills were invented.
- The adapter/browser checks drive the shared controller, not a rendered-human
  visual inspection. Screenshots were inspected, but animation and audio were
  not auditioned.

## 12. Recommended next production phase

1. **Survey-led refinement:** obtain the Museo Epecuén photographic/archive
   record and any cadastral or aerial plan; replace inferred footprints with
   documented blocks and building functions.
2. **Water parity:** port the Borovsko reflection/refraction framework for the
   lagoon, add salt-film/efflorescence edges and a shallow-water underwater lens;
   keep depth from `groundHeight`.
3. **Architecture pass:** window and door openings, roofline fragments, verandas,
   tiled floors, corrugated roof remains, salt bloom and corrosion detail; keep
   1:1 collider agreement.
4. **Environmental storytelling:** survey entities, evidence and documents for
   the flooding and re-exposure record; railway and dike infrastructure as
   physical evidence.
5. **Traversal audit:** salt-crust slipperiness region, collapsed-floor hazards
   and dike crest as an authored traversal line, all through the shared standard.
6. **Performance baseline:** add an Archive-style capture set and program-count
   regression for the streamed town before any visual increase.
