# Case 11 — Villa Epecuén: Spatial Production Plan

**Status:** Phase 1 plan, implemented as the first playable blockout.
**Research basis:** `docs/environments/case11/VILLA_EPECUEN_RESEARCH.md` (sources and confidence table there).
**Environment id:** `villa-epecuen` · **route:** `case-11-arrival` · **caseId:** `case-11`.

The plan keeps one rule throughout: **documented relationships are authoritative;
exact geometry is an interpretation.** The lagoon is west of the town, the flood
dyke is between them, the resort grid runs inland to the railway, and the
present waterline lies well west of the dyke across an exposed salt flat. No
surveyed block plan is claimed.

## 1. Playable area and boundaries

- Playable rectangle: **x ∈ [−430, 470], z ∈ [−380, 380]** (900 × 760 m).
- West of x = −430 the terrain continues as lakebed to the fog limit but is not
  walkable; east, north and south continue as pampa to the outer terrain ring.
- Bounds are enforced by the shared `TerrainWalkerConfig`, not by case code.
- Arrival at the eastern edge (station forecourt); the historic core is
  250–500 m west of it, so the walk into town is itself part of the composition.

## 2. World origin and coordinate conventions

| Axis | Meaning |
| --- | --- |
| Origin (0, 0) | Crossing of Avenida Principal and Calle Central, town centre |
| y = 0 | Present surface of Laguna Epecuén |
| +X | East, inland toward the railway and the pampa |
| −X | West, toward the lagoon |
| −Z / +Z | North / south along the former shore |

Metres throughout. One ground function, `groundHeight(x, z)` in
`components/case11/villaEpecuenLayout.ts`, is the only elevation authority for
terrain mesh, water depth, collision, vegetation and structures.

## 3. Terrain elevation model

Anchors are interpreted, not surveyed:

| Datum | Height | Note |
| --- | --- | --- |
| Town floor | **+2.1 m**, rising 1.8 mm per metre inland | Level pampa terrace |
| Dyke crest | **+2.9 m**, lowered to **+0.55 m** at the breach | Over 4 m high in 1985; playable crest is a modest remnant |
| Dyke breach | 46 m gap centred on z = +58 | Storm-driven wash-through |
| Salt flat | +2.0 m at the dyke, falling to 0 m at the waterline | Pale polygonal crust over sediment |
| Present waterline | x ≈ −268 (wobbling ±6 m) | Design choice within the dry cycle |
| Lakebed | 0 to **−1.7 m** at the western boundary | Shallow brine, no open-water crossing |

Micro-relief is deterministic value noise (±0.1 m), suppressed on streets. Tile
edges sample a shared 64 m lattice so adjacent tiles cannot crack.

## 4. Historic shoreline and present exposed lakebed

- The **dyke line** (x = −150) is the historic defence line and the visual edge
  of the town.
- Between the dyke and x ≈ −268 is the **exposed lakebed**: salt crust, scoured
  foundations, the sulfate works, dead trees and shallow salt pools.
- From x ≈ −268 westward is **present water**, deepening only to −1.7 m.
- No historic shoreline other than the dyke is drawn: the 1985 shoreline was the
  dyke itself, and earlier shore positions are not documented closely enough.

## 5. Main streets and routes

| Street | Axis | Width | Role |
| --- | --- | --- | --- |
| Avenida Principal | E–W, z = 0 | 18 m | Station → plaza → dyke; primary route |
| Costanera (dyke road) | N–S, x = −150 | 7 m | Crest walk along the defence line |
| Calle Norte / Calle Sur | E–W, z = ±220 | 14 m | Grid edges |
| Primera Junta / Segunda Junta | E–W, z = ±110 | 14 m | Mid-grid streets |
| Calle Oeste / Central / Este / de la Estación | N–S, x = −120…240 | 14 m | Block divisions |
| Railway reserve | N–S, x = 340 | 16 m | Ballast, rails, sleepers, poles |

All streets are drawn as packed-earth ribbons graded onto `groundHeight`; they
are routes, not collision objects. The grid is a plausible resort grid, not a
surveyed one.

## 6. Town districts and building clusters

1. **Lakefront hotel row** (x ≈ −112…−65): Hotel Radium (3 storeys, roofless,
   recorded name), Gran Hotel (collapsed), Hotel Costanera (shell), Balneario
   Municipal (colonnade). Faces the water across the dyke.
2. **Civic core** (around the plaza at 60, 55): Municipal Offices (roofless),
   Parish Church with broken bell tower, Cine Teatro (collapsed), Commercial
   Arcade (colonnade).
3. **Residential blocks** (x 120–240 and the outer grid): six representative
   houses and hospedajes in mixed ruin conditions.
4. **Railway district** (x ≈ 300–350): station building, platform and canopy
   fragment, goods shed, water tower, telegraph poles, track.
5. **Salt-margin works** (x ≈ −180…−255): sulfate works skeleton and chimney,
   salt shed, camping ablutions, six foundation-only pads.

## 7. Railway corridor and station

Documented: the Sarmiento railway served the town directly and the Carhué–Rivera
branch opened at the end of 1929. The station therefore sits at the **inland
(eastern) edge** of the grid, where the line would have met the resort, with the
Avenida Principal running from its forecourt to the shore. The station building,
canopy and water tower are interpreted.

## 8. Major surviving landmarks (interactive)

| Landmark | Position | Classification |
| --- | --- | --- |
| Estación Epecuén | (310, 0) | Documented railway (site interpreted) |
| Hotel Radium | (−88, −55) | Recorded hotel name (footprint interpreted) |
| Plaza and Municipal Offices | (60, 25) | Interpreted civic core |
| Dyke Breach | (−150, 58) | Documented defence (breach point inferred) |
| Sulfate Works | (−212, 95) | Documented industry (structure interpreted) |
| Eucalyptus Camping | (−196, 232) | Documented campings (stand inferred) |
| Return to the Archive | (278, 0) | Field connection |

## 9. Ruined and partially submerged structures

- Every building keeps at least one door gap; shells are enterable.
- Conditions: `roofless`, `shell`, `collapsed`, `skeleton`, `foundation`,
  `station`, `colonnade`. Walls are cut into uneven lengths with deterministic
  heights; some segments are omitted on ruined sides.
- No building is submerged at the playable moment. "Partially submerged" remains
  a later phase: the present water is ~120 m west of the town.
- Visible walls and colliders come from the same `buildingWalls()` list, so no
  wall is decorative-only and no invisible barrier exists.

## 10. Salt-encrusted areas

- The whole lakebed between dyke and waterline uses the salt-crust texture and
  the pale crust/sediment vertex colours.
- Polygon crack lines are procedural and tile at 9 m.
- A wet, darker margin band occurs where ground is below +0.42 m.
- Foundation pads, rubble pieces and scoured kerbs are scattered, but rubble
  under 0.6 m carries no collider (stepped over, not blocked).

## 11. Water depth and shoreline transitions

- One lake body (`Laguna Epecuén`, surface y = 0).
- The water **mesh is clipped to the flooded bed**: geometry exists only where
  `groundHeight < 0`, with a per-vertex alpha ramp over 0–0.16 m depth. There is
  no flat plane hiding unfinished terrain; the shoreline is the real terrain
  crossing y = 0.
- Physics depth comes from the same `groundHeight`, so wading depth and the
  visible bed agree exactly (verified in-browser: ground error 0.000).
- Depth stays ≤ 1.7 m inside the playable bounds, so the player wades; swimming
  exists through the shared water volume but is not the design intent.
- Not in Phase 1: Borovsko-style reflection/refraction captures, an underwater
  lens, salt efflorescence on the water surface.

## 12. Vegetation distribution

- **Dead eucalyptus** (bleached trunks, 3 dead limbs) concentrated in the former
  campings, north and south of the breach, plus sparse survivors in the ruin
  field: ~450 trunks.
- **Dry pampa tufts** across town edges and the salt margin (~2,000).
- **Salt scrub** sparse, low, never a canopy.
- Excluded from streets, building footprints and the dyke crest.
- No living trees: the grassland is the natural vegetation and the eucalyptus
  were planted, then killed by the lake.

## 13. Distant scenery and visual boundaries

- Flat, nearly featureless pampa horizon east, north and south (low silhouette
  bands at 2.5–3 km).
- Far western shore band beyond the lagoon.
- Sky: dark pre-dawn gradient, zenith `#161d22`, horizon `#48525a`, faint west
  glow `#7a6f58`.
- Fog: EXP2 `#2f363b`, density 0.0013 — enough to flatten distance without
  hiding the town.
- No mountains, no cliffs, no island: the defining horizon is flat water and flat
  land.

## 14. Arrival location and return route

- **Spawn:** (288, 0), yaw π/2 (facing west down the Avenida Principal), feet on
  the station forecourt at +2.9 m.
- The first view is the town silhouette across the avenue with the lagoon beyond.
- **Return:** the station forecourt cairn at (278, 0), prompt "Return to the
  Archive"; the HUD button calls the same expedition withdrawal.

## 15. Streaming zones and bounds

| Section family | Bounds / cells | Critical |
| --- | --- | --- |
| Shared (ground texture, vegetation geometries) | unbounded | yes |
| Critical terrain (outer ring 8192 m, street ribbons) | unbounded | yes |
| Terrain tiles | 512 m tiles over [−1024, 1024]² (16 tiles) | no |
| Structure groups | hotels, civic, residential, station, salt, arrival, dyke | no |
| Vegetation cells | 300 m cells | no |

Load radius 300 m, unload 460 m, activation 300 m, max 2 concurrent loads.
Arrival, avenue, plaza and hotel row all sit inside the initial activation set.

## 16. Collision and movement requirements

- Ground: the shared terrain solver, continuous across all tiles.
- Structures: one collider per wall segment from the same list as the geometry;
  door gaps are real gaps.
- Platform kerb (0.42 m) and tower legs are colliders; rails and sleepers are
  low visual detail only.
- Movement capability: terrain controller, wading in shallow brine, no authored
  climb. Crouch, crawl, sidle and squeeze come from the shared standard.
- No teleport traversal, no per-case movement rules, no invisible walls.

## 17. Environmental composition targets

1. **Former resort town** — readable grid, hotel row, plaza, station.
2. **Flood-affected settlement** — salt bloom on masonry, broken rooflines,
   corroded metal, stained plaster.
3. **Exposed ruins** — skeleton frames, foundation pads, fallen wall pieces.
4. **Salt lake margin** — cracked pale crust, wet band, shallow brine.
5. **Distant lake landscape** — flat horizon, low fog, dead tree line.

The town occupies roughly half the playable area and keeps readable streets, so
the environment does not collapse into a uniform ruin field.
