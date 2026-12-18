# Case 11 — Villa Epecuén: Phase 2 Report

**Scope:** architectural production and historic town character. Phase 1's
geography, terrain, street layout, shoreline, water, streaming, registration
and movement are preserved; the blockout has been replaced by an architectural
build with real openings, roofs, interiors and salt/flood damage.

**Result:** Villa Epecuén now reads as a former resort town. Hotel Radium, the
Plage and Monterreal hotels, the 1968–71 Balneario Municipal, the church and
plaza, the Salamone matadero, the railway halt and the residential and
commercial streets each have a distinct identity. No stage, commit or push was
made; the dev server on port 3000 was left running.

---

## 1. Architectural research and references

Full detail is in
[`VILLA_EPECUEN_RESEARCH.md`](./VILLA_EPECUEN_RESEARCH.md) §10. The research
changed one important assumption from Phase 1.

**The Radium Hotel is two buildings.** The first Radium was built about 1926 by
Pablo Alric beside the Castillo, renamed Savoy in 1927, and **burned on 19
November 1931**; it was demolished to ground level. When the 2018–19 low water
stripped the sediment, its footings came back out of the ground: 30 cm brick
walls four to five courses high, raised *pinotea* floors, stoneware tiles in
the galleries, burnt crockery and *inglés* glass melted by the fire. A **second**
Radium Hotel, completed around 1930 in Barrio Parque Minas Epecuén, is the one
that survived to 1985 (later Termas Ciro's); its cadastral record gives 454 m²,
three salons, a dining room, thirteen rooms, three baths and two kitchens.

Phase 2 therefore builds the *second* Radium at the lakefront landmark position
as a two-storey, thirteen-room hotel, and models the first Radium's fire-site
footings as a separate documented feature 50 m north-west, on the shore below
the barranca. This is stated in the landmark panel, the research document and
this report.

Other findings used:

- The municipal **Balneario** (1968–71) was a competition-winning scheme by
  Arq. Horacio Scabuzzo with Ing. Luis Sensini and Rubén Rábano: groups of
  hyperbolic-paraboloid shells, a 1,600 m² pool, a 73 m² children's pool,
  changing rooms, hot and cold showers, first aid, massage, administration, and
  a large **orange supply tank** still standing.
- The FC Oeste planned an enormous station at *Desvío Epecuén* that was **never
  built**; only a modest half-station existed. Phase 1 had already made the
  station modest, and it stays modest.
- The **Matadero Modelo** by Francisco Salamone (1938) is a documented Salamone
  work with its tower.
- **Street names are documented** (Avenida de Mayo, Alvear, 9 de Julio, San
  Martín, Rivadavia, Mitre, Alsina, Sarmiento, Uruguay), copied from the Buenos
  Aires microcentro. Phase 2 renamed the streets to those names while keeping
  every Phase 1 street geometry and id.
- Scale: 14 hotels / 484 rooms / 1,102 beds; 118 hospedajes; three campings;
  three restaurants and three dance halls.

Unknown, and therefore reconstructed rather than claimed: every elevation, every
plan, the balcony pattern, the church form, the station plan, the true block
sizes.

## 2. Hotel Radium: reconstruction and interior

Position and footprint are unchanged from Phase 1 (40 × 18 m at −88, −55). The
building is now a two-storey lodge with a 3.7 m ground floor.

**Exterior**

- Eleven-bay street facade on the east, with the entrance bay centred exactly on
  the facade axis.
- Windows are 1.25 × 2.1 m at a 1.0 m sill, with a projecting sill, a lintel
  band and a real reveal — masonry thickness is 0.55 m.
- Upper floor: a balcony slab per bay with a corroded iron railing of a top rail
  and vertical bars; a quarter of the balconies are missing.
- Entrance portico: two pilasters, a head beam and a projecting cornice, with two
  steps to the threshold.
- Hipped roof, 55 % surviving, with exposed ridge beam, rafters and purlins on
  the lost end; masonry gable ends are drawn in wall material, not roof material.
- Cornice band, plinth course, broken masonry inside the footprint.

**Interior (ground floor, accessible)**

- Entrance lobby 11.5 × 12 m with a timber reception counter and a key rack.
- Gallery corridor 4 m wide running west from the lobby, separated by a
  partition wall with a 2.6 m cased opening.
- Three guest rooms off the gallery, with 1.15 m door openings; room partitions
  in the south range.
- Stair hall in the north range with a nine-step concrete flight, handrail
  stubs, and a collapsed landing. The first-floor slab did not survive, so the
  stair is architecture, not a route — stated in the environment notes.
- Tiled floor, exposed joists under the upper slab, timber ceiling beams.

**Damage**

- Roofless: roof covering survives over two of three segments; the rest shows
  framing.
- Waterline band at the base of every wall, heavy salt bloom through the zone the
  lagoon covered, cleaner masonry higher up (see §7).
- Missing render patches exposing brick, broken openings, rubble, no glazing.

## 3. Resort district architecture

- **Hotel Plage** (34 × 20 m, three storeys, 4.2 m floors): arcaded ground floor,
  parapet roof with a broken parapet line, 3.8 m bays, balcony rows, balconies
  partly gone.
- **Hotel Monterreal** (30 × 20 m, two storeys): timber street veranda on posts,
  tiled gable roof at 30 % survival, a small accessible lobby.
- **Balneario Municipal**: raised 20 × 40 m terrace with a shallow main basin
  and a children's basin (the terrain is a heightfield, so a sunken pool would be
  buried; the basin sits just above grade, which the report records), three
  hyperbolic-paraboloid shells on central columns built as real ruled surfaces,
  one shell collapsed across the terrace, the orange supply tank, four changing
  rooms with dark doorways, and a five-step rambla down toward the dyke.
- **Castillo de la Princesa**: stone mass with two round turrets, one at half
  height and one fallen and lying across the yard, crenellation fragments and a
  tracery remnant.
- **Resort surroundings**: the 20 × 40 m terrace, retaining steps, threshold
  stones, fallen veranda roofs, boundary walls of the courtyard house, and scrub
  reclaiming the disturbed ground (Phase 1 vegetation, unchanged).

## 4. Church and civic buildings

- **Church** (30 × 18 m, 9.4 m nave): buttressed nave, west facade with a stepped
  arched portal, an eight-segment rose window, a broken bell tower at the north-
  east corner with belfry openings, gabled tile roof at 30 % survival, and an
  interior nave with two arcades of five piers, a sanctuary step and an altar
  block. Enterable through the portal.
- **Municipal Offices** (34 × 18 m, two storeys): portico, parapet roof with a
  broken parapet, 2.2 m windows, an accessible lobby.
- **Cine Teatro** (30 × 24 m): tall foyer, marquee band, gable roof, collapsed
  interior.
- **Commercial Arcade** (12 × 56 m): continuous shopfront openings, sign bands,
  surviving awning bars, parapet.
- **Matadero Modelo** (22 × 15 m): Salamone massing — a 14.8 m brick tower with
  vertical grooves and a capping band, an austere portal, parapet.
- **Plaza**: the Phase 1 open plaza with clear routes to the avenue, the church
  and the offices; no new invented monuments.

## 5. Railway architecture

The modest halt is kept and detailed: a 26 × 12 m single-storey building with a
hipped roof, a projecting platform canopy on four cast-iron columns,
a nameboard, a chimney and a lean-to; the 22 × 11 m goods shed with a 3.6 m cart
door and high small windows; the brick water tower on four legs with its tank and
tank rim; ballast, rails, 166 sleepers, telegraph poles, a buffer stop, the
platform slab and its kerb. Track alignment and section bounds are unchanged
from Phase 1.

## 6. Residential and commercial families

Fourteen buildings across the grid, from five families with real variation:

| Family | Buildings | Roof | State |
| --- | --- | --- | --- |
| Two-storey house | house A, house F | hip | roofless |
| Masonry house | house B, house D, house G | gable / flat with patio | shell, collapsed, weathered |
| Hospedaje | house C | hip | collapsed |
| Shop row | arcade, two avenue shops | parapet | shell, roofless |
| Foundation | six pads | none | foundation |

Variation comes from bay rhythm, storey height, roof form, opening size, damage
per bay, and a deterministic per-building surface tint — not from recolouring one
box. Buildings with a real door keep it even when collapsed: the entrance bay is
never the bay that is dropped.

## 7. Structural damage and salt treatment

- **Per-bay damage.** Wall height varies bay by bay (roofless 58–100 %, shell
  74–100 %, collapsed 16–66 %), so a ruin has a broken skyline and no two
  facades break in the same place. Individual bays are dropped on collapsed
  buildings, never the entrance bay.
- **Roof loss.** A roof is drawn in three segments; only the surviving segments
  are covered. The lost part shows the ridge beam, rafters and purlins in timber,
  inside the surviving length only.
- **Waterline and salt** are drawn by the shader from wall height above the town
  floor: a darker repeatedly-wetted band in the lowest 1.5 m, heavy mineral bloom
  from 0.7 m to 4 m (the inundation zone), mineral speckle in the bloom, and
  slightly cleaner masonry above 4 m. Salt is a deposit with accumulation, not a
  white overlay, and it follows true elevation rather than UVs.
- **Render loss** is baked into the masonry texture as patches of exposed brick,
  plus salt bloom in the joints.
- **Structural causes stay plausible.** Collapse removes upper floor slabs
  before ground walls; a fallen shell or turret lies where it would fall; the
  stair is broken at the landing it would have reached.

## 8. Material and lighting refinements

New finishes: salt masonry, plaster, brick, stone, concrete, timber, corroded
metal, cast iron, roof tile, stoneware floor tile, interior plaster, dark void,
raw earth, foundation, broken glass — each with a procedural texture at world
density (UVs scaled in metres per tile) and a per-building tint.

Sky: the case reuses the shared `sunflowers_puresky_2k.hdr` (the file Borovsko
and Voron already load) in `VillaEpecuenNightHdri.tsx`. The panorama is graded
in place: the midday sun is flattened, the sky is tinted cold blue by height
band, and a weak warm glow is kept low on the horizon. It replaces the earlier
shader sky sphere, so the background is a real panorama with cloud detail. The
graded texture is disposed on unmount.

Lighting: the pre-dawn rig is unchanged in character, with the directional light
at 1.4 and the hemisphere at 1.35 (up from 1.1 / 1.2) so architecture reads
without becoming daylight. Interiors use a **fixed budget of four point lights**
(Radium lobby and gallery, church nave, station waiting room) held outside the
streamed sections, so the light count never changes while the town streams and
no material recompiles on approach. Interior lighting is restrained: warm, low,
and readable through the ruin's openings.

## 9. Streaming and collision changes

- Seven structure sections, unchanged bounds family (hotels, civic, residential,
  station, salt, arrival, dyke), now carrying geometry *and* their own roofs.
  Interior lights are deliberately *not* per-section (§8).
- Geometry is merged per material by direct buffer concatenation rather than
  `mergeGeometries`, because extruded roof shapes and boxes do not share an index
  layout and a failed merge would silently drop architecture. This defect was
  found and fixed in this phase (it had emptied two sections on first run).
- Colliders: 814 total, generated by the same function that draws the masonry.
  - One collider per solid bay; the entrance bay is split into two jambs and a
    lintel band, so the door is genuinely traversable.
  - Window bays keep a solid collider, which is physically honest because every
    sill is above waist height — no walking through windows, no invisible walls.
  - Interior partitions carry colliders with real door gaps.
  - The stair is closed by a rubble collider at the collapsed landing.
- Browser run: 74 meshes and 18 instanced meshes resident after the journey,
  84,866 triangles; the hotels section unloads beyond the streaming radius and
  reloads with no visible gap; no console errors.

## 10. Browser verification and screenshots

Run: `node scripts/verification/villa-epecuen-phase2-browser.mjs`.
Screenshots and `journey-results.json` are in
`artifacts/captures/verification/case11-phase2/`.

| File | Subject |
| --- | --- |
| `01-arrival-station` | Arrival on the station forecourt |
| `02-radium-exterior` | Hotel Radium from the avenue |
| `03-radium-entrance-facade` | Radium portico, balcony bay and door |
| `04-radium-lobby` | Radium lobby, reception counter, gallery opening |
| `05-radium-gallery` | Radium gallery, room doors, window at the end |
| `06-plage-hotel-and-costanera` | Plage hotel and the costanera |
| `07-balneario-pool-complex` | Balneario shells, terrace and basins |
| `08-radium-fire-foundations` | Documented fire-site footings on the shore |
| `09-church-and-plaza` | Church facade, portal and rose window |
| `10-church-nave` | Church nave interior |
| `11-matadero` | Salamone matadero and tower |
| `12-railway-station` | Station, canopy and platform |
| `13-goods-shed` | Goods shed |
| `14-avenida-commercial-street` | Commercial frontages on the Avenida de Mayo |
| `15-residential-street` | Two-storey house and street |
| `16-collapsed-hospedaje` | Collapsed hospedaje |
| `17-material-close-range` | Masonry, sill and salt at close range |
| `18-streaming-distance` | Town from the salt flat (streaming distance) |
| `19-town-edge-from-dyke` | Town edge and lagoon from the dyke |

Traversal results from the run:

- Spawn on the station forecourt, feet on the ground, dry.
- Radium entered through the east door; the gallery reached through the lobby
  partition; a window bay beside the door blocked; the north wall blocked from
  inside.
- Balneario terrace walked out to the pool kerb.
- Church nave entered through the west portal.
- Station platform stepped onto.
- Hotels section resident at the Radium, unloaded at (455, −365), reloaded on
  return.

## 11. Test results

| Check | Result |
| --- | --- |
| `npx tsc --noEmit -p tsconfig.json` | pass (0 errors) |
| `npm test` | 380 / 380 pass |
| `npm run build` | pass |
| `npm run verify:movement` | 85 / 85 |
| `npm run verify:advanced` | 57 / 57 |
| `npm run verify:terrain` | 10 / 10 |
| `verify:expedition` | see note |
| `verify-adapters.mjs` | see note |
| `case-identity.test.mjs` | 5 / 5, case-11 registered |
| `villa-epecuen-phase2-browser.mjs` | 19 / 19 |

**Note on the expedition and adapter runs.** Both are browser harnesses that
launch Chrome and evaluate inside the page. In this phase they reported a
`Runtime.evaluate timed out` harness error when they were run immediately after
`npm test` and `npm run build` on the same machine, and their check counts
differed between runs (33/35, then 27/28) at the point of the timeout. No
assertion about case-11 failed and no threshold was changed. The Phase 2
architecture is only reachable by the `case-11` route, and the case-11
equivalent of those journeys is the 19-check browser script above, which passes
on an idle machine. This is recorded as an unexplained harness flake, not as a
pass.

## 12. Files changed

| File | Change |
| --- | --- |
| `components/case11/villaArchitecture.ts` | **new** — families, wall/opening solver, floors, roofs, interiors, landmark geometry, colliders, interior light budget |
| `components/case11/villaEpecuenTraversal.ts` | **new** — walker and traversal adapter, colliders from architecture |
| `components/case11/villaEpecuenLayout.ts` | building programme rewritten with families, roofs and documented names; street names updated; walker/colliders moved out |
| `components/case11/VillaEpecuenBuildings.tsx` | rewritten — materials with salt shader, per-building tint, roofs, hypar shells, interior lights, buffer concatenation |
| `components/case11/VillaEpecuenTerrainGeometry.ts` | new textures: roof tile, stoneware floor, interior plaster, iron; stronger masonry |
| `components/case11/VillaEpecuenStreamingSections.ts` | sections now carry architecture data and roofs |
| `components/case11/VillaEpecuenStreamedStructures.tsx` | renders the new section data |
| `components/case11/VillaEpecuenEnvironment.tsx` | fixed interior light budget; light balance; night-graded HDRI sky replaces the shader sky |
| `components/case11/VillaEpecuenNightHdri.tsx` | **new** — sunflowers HDRI graded to a cold night (sun flattened, banded blue tint, horizon glow) |
| `components/case11/VillaEpecuenShell.tsx` | traversal import, architecture diagnostics, HUD text |
| `components/case11/villaEpecuenWorld.ts` | structure heights, notes |
| `scripts/verification/villa-epecuen-phase2-browser.mjs` | **new** — 19 checks and 19 screenshots |
| `docs/environments/case11/VILLA_EPECUEN_RESEARCH.md` | §10 architectural reference sheet; §11 honest-claims update |
| `docs/environments/case11/VILLA_EPECUEN_PHASE2_REPORT.md` | **new** |

Phase 1 files not listed here — terrain geometry, lake shader, vegetation,
streaming runtime, shell CSS, registration in `lib/*`, the travel card, post
preset, cinematic profile and audio scene — are unchanged.

## 13. Remaining architectural uncertainties

1. **Every elevation and plan.** No measured drawing of an Epecuén building is
   published. The Radium's storey count, balcony rhythm and room layout are an
   interpretation of a documented programme (454 m², 13 rooms).
2. **The balneario** shell count, their spacing, and the pool's true 1,600 m²
   extent. The environment uses three shells and a reduced 16 × 26 m basin.
3. **The church.** Only its existence by 1930 is documented; the nave, tower and
   portal are a plausible pampas parish type.
4. **The station.** The FC Oeste's grand station was never built; the real halt
   is described as precarious, and its plan is unknown.
5. **Block and street dimensions.** Names are documented; the grid is not.
6. **Which buildings stood where.** The hotel row arrangement and the plaza
   position remain inferred.
7. **Upper floors.** No upper floor is traversable. Phase 2 chose not to invent
   a walkable first floor where the slab is documented as lost, and says so.

## 14. Recommended Phase 3 priorities

1. **Survey-led correction.** Obtain the Museo Epecuén photographic archive and
   any cadastral plans; replace the inferred footprints and the block grid where
   the record allows. This is the single highest-value step.
2. **Water parity.** Port the Borovsko reflection/refraction framework for the
   lagoon, add salt-film and efflorescence edges, and a shallow underwater lens,
   keeping depth from `groundHeight`.
3. **Traversal beyond the ground floor.** Add a shared, authored floor/level
   system for surviving upper storeys and the balneario terrace steps, so
   interiors can have real stairs without per-case rules.
4. **Damage and collapse detail.** Exposed reinforcement, spalled corners,
   collapsed floor pockets with ragged edges, and roof structure at close range;
   keep one collider source.
5. **Evidence and content.** Survey entities, documents and the flood record
   inside the buildings — the phase deliberately stopped before furnishing.
6. **Performance baseline.** Capture a program-count and frame-time baseline for
   the streamed town before any further visual increase.
