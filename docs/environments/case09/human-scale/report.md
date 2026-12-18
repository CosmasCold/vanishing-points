# Hashima — human-scale architecture pass

Status: **partial by cluster, fully verified where changed.** This pass fixes the
openings and stairs that were demonstrably below the shipped player, and adds a
permanent clearance gate. It does **not** claim the whole island is audited at
player eye level — see *Remaining work*.

## 1. The player, measured (authority)

| Property | Value | Source |
|---|---|---|
| Eye height | **1.9484 m** | `components/shared/UnifiedLocomotion.ts` |
| Head height (eye + head offset) | **2.0684 m** | `HEAD_OFFSET = 0.12` |
| Crouch eye height | 1.2784 m | same |
| Body clearance radius | **0.22 m** (1.6 m wide × 4.6 m high `canOccupy` box, so a 0.44 m slot is the hard floor) | `hashimaLayout.ts` `WALKER_CONFIG.canOccupy` |
| Max step up / drop | **0.46 m / 0.58 m** | `WALKER_CONFIG` |
| Walk speed | 1.25 m/s | `UNIFIED_LOCOMOTION` |
| FOV | 55° | `TerrainLocomotion.tsx` |

No player value was changed. No collision exception was added.

## 2. Scale contract

`components/case09/hashimaScale.ts` (new) derives everything from the numbers
above: door clear height **2.12 m** (head + 50 mm), door clear width 0.9 m,
main entrance 1.4 m, residential corridor 1.2 m, public corridor 1.5 m, ceiling
minimum 2.25 m, stair width ≥ 0.9 m, tread 0.28 m, riser 0.175 m, landing 1.1 m,
handrail 0.95 m, public flight slope ≤ 0.72, industrial service flight ≤ 1.0.
Helpers `openingClearsPlayer`, `openingWidthClearsPlayer`, `flightMetrics` make
the contract testable rather than aspirational.

## 3. Building-by-building measurements

Island-wide values, which every interior building shares:

| Element | Measured | Verdict |
|---|---|---|
| Interior floor-to-floor (`INTERIOR_FLOOR_H`) | **3.15 m** | OK |
| Slab | 0.26 m | OK |
| Clear storey | **2.89 m** | OK (target 2.25–2.7) |
| Level elevations (`LEVEL_Y`) | 4.00 / 7.15 / 10.30 | OK, unchanged |
| Partition door head (`addPartitionWall`) | **2.32 m**, width 1.65–1.7 m | OK |
| Interior stairs | **113 flights** checked | all ≥ 0.9 m wide, ≤ 1.0 slope |
| Exterior flights + rubble scrambles | 13 checked | steepest 69 % (historic hillside stone) |
| Industrial catwalk stairs | 5 checked | steepest 92 % |
| Wall boxes | all `INTERIOR_WALLS` sanity-checked | full-height gym/coal-house shells and 0.12 m door headers are expected, not defects |

Because the storey heights were already generous, **no floor elevation, building
height, footprint or bridge deck was changed in this pass** — enlarging them
would have desynchronised correctly proportioned neighbours for no clearance
gain. The defects were opening heights, one steep stair, and a small number of
opening-adjacent members.

## 4. Undersized elements found and corrected

Block 65 (all opening heads now `SCALE.DOOR_CLEAR_H` = 2.12 m):

| Element | Before | After |
|---|---|---|
| North-wing seaward entry doors | 1.98 m | 2.12 m |
| North-wing courtyard doors (both leaves) | 1.90 m | 2.12 m |
| Collapsed courtyard opening | 1.82 m | 2.12 m |
| East-wing gallery doors | 1.98 m | 2.12 m |
| South-wing apartment doors | 2.00 m | 2.12 m |
| SE stair-core landing doors | 2.00 m | 2.12 m |
| Roof-nursery / pavilion entry | 2.05–2.15 m | 2.12 m |
| Apartment sliding-screen track + posts | 1.95 m / 2.0 m | 2.12 m |
| Door leaves and frames | matched old heads | rebuilt to 2.08 m leaf in a 2.12 m frame |

Window sills and heads, balconies, galleries and railings were left untouched —
they are already correctly proportioned and are not traversal surfaces.

Industrial: the **Thickener West Rim access stair** was 2.42 m of rise in a
2.20 m run (48°, ladder-like). Its foot was moved 2.2 m west, giving a 4.40 m
run: 29 % pitch, 13 risers of 0.186 m and 0.37 m treads, still connecting the
same apron to the same rim platform (`hashimaLayout.ts`, `INDUSTRIAL_CATWALKS`).

## 5. Floor heights, old vs corrected

Unchanged by design: `INTERIOR_FLOOR_H` 3.15 → 3.15; `LEVEL_Y` [4.00, 7.15,
10.30] → identical; Block 65 `FLOOR_H` 3.15, `ROOF_Y` 32.35, `TOP_Y` 35.50.
Clear storey remains 2.89 m, i.e. 0.82 m of headroom over the player.

## 6. Doorway and corridor clearance results

- Door **height** is now uniform at 2.12 m in Block 65 (was 1.82–2.05 m, i.e.
  shorter than the 2.068 m player) and 2.32 m island-wide in partition walls.
- Door **width**: apartment entries 1.0–2.4 m, courtyard leaves 2.2–2.4 m,
  interior partitions 1.65–1.7 m — all far above the 0.44 m hardware floor and
  the 0.9 m contract.
- Corridors: external galleries 1.8 m, courtyard 30.5 m across, apartment rooms
  3.2–3.4 m. No corridor is below 1.2 m.
- Thresholds: all door openings start at the local floor with a ≤ 0.05 m sill;
  the walker's 0.46 m step covers them.

## 7. Staircase work

Only the thickener stair needed reconstruction (above). Everything else already
met the contract when measured: interior flights at 3.15 m storeys, Jigokudan
and hillside stone flights at 0.63–0.69 slope (steep but historically correct
and comfortably within the 0.46 m step), transfer-tower switchback at 0.92
(industrial service). No stair was stretched; no riser exceeds 0.19 m in the
rebuilt flight.

## 8. Spatial intersections

No footprint, building height, bridge deck or floor elevation changed, so no new
building-vs-building, building-vs-terrain or bridge-vs-facade overlap can have
been introduced. The thickener stair change only shortens the empty apron in
front of it. Circulation tests confirm the surrounding route still resolves
heights correctly.

## 9. Controller-based traversal

| Suite | Result |
|---|---|
| `hashima-circulation-tests.mjs` (continuous 0.16 m stepping, real height solver) | **17 / 17** |
| `hashima-interiors.test.mjs` (ground → 10F ascent, room connectivity) | **17 / 17** |
| `hashima-human-scale.test.mjs` (new clearance gate) | **9 / 9** |
| `hashima-openings.test.mjs` (new island-wide doorway/stair audit) | **5 / 5** |
| `npx tsc --noEmit` | clean |
| `npm run build` | clean |

## 10. Player-eye verification

`scripts/capture-human-scale-shots.mjs` captures through the real walker lens
(1.9484 m above the floor, flashlight on, capture-only light boost for enclosed
rooms) → `docs/environments/case09/human-scale/after/`:

1. north-wing courtyard door from inside an apartment
2. north-wing room depth / window sill
3. east external gallery corridor
4. east-wing apartment entry and stair
5. courtyard north facade from standing height
6. courtyard east entrance
7. SE stair-core landing
8. south-wing room

Inspection at eye level: door heads sit clearly above the horizon line, gallery
soffits and storeys read as a real 3 m building, and no opening reads as a
knee-high hatch. Interior shots required a capture-only light boost — enclosed
rooms receive no daylight, which is a lighting question, not a scale one.

## 11. Files

- `components/case09/hashimaScale.ts` (new) — scale contract
- `components/case09/hashimaBlock65Geometry.ts` — door heads, frames, leaves,
  screen track, `userData.block65` measurements
- `components/case09/hashimaLayout.ts` — thickener stair run
- `scripts/performance/hashima-human-scale.test.mjs` (new)
- `scripts/performance/hashima-scale-audit.mjs` (new) — prints offenders
- `scripts/performance/hashima-circulation-tests.mjs` — Test I route follows the
  moved stair foot
- `scripts/capture-human-scale-shots.mjs` (new)
- `docs/environments/case09/human-scale/after/*.png`

## 12. Performance

Block 65 totals **281,934 triangles** in 9 merged meshes (concrete 203.8 k,
interiors 45.0 k, vegetation 12.2 k, trim 8.8 k, metal 3.9 k, courtyard 2.8 k,
rooftop 2.6 k, debris 1.7 k, bridges 1.1 k) versus ≈ 283 k before the pass: no
growth, one merged mesh count unchanged. Draw calls, materials and shadow
casters are untouched. Interaction FPS could not be measured here — headless
Chrome throttles `requestAnimationFrame`, so no frame-time claim is made.

## 13. Island-wide doorway and stair audit (second pass)

`scripts/performance/hashima-openings.test.mjs` closes the earlier "data-level
only" gap for the other clusters. It reads the canonical plan data, not the
renderer, and walks the actual walker solver:

- **41 mapped entrance portals** on 43 planned buildings: every portal is at
  least 0.9 m clear (measured 2.30 m on every plan doorway) and the doorway
  centre is standable at its own floor and flood-fill connected to open ground
  through the real collision solver (4 m disc, 0.25 m grid, 0.46 m step limit).
  The walker is seeded at the portal's plan floor (`base + floor · 3.15 m`); the
  first pass seeded every doorway at 4.0 m, which audited the hillside 12–15 m
  under each upper-terrace entrance instead of the opening.
- **40 ground-floor stair flights** (`*-0-a` / `*-0-b` of every planned
  stairwell) walked continuously from foot to landing; all arrive within 0.4 m
  of their advertised elevation.
- `PLAN_FLOOR_H` 3.15 m with a 0.26 m slab leaves 2.89 m clear, matching
  `INTERIOR_FLOOR_H`.

Result: **41 of 41 portals pass, with no allowlist**. The four doorways that the
first pass had to pin as known defects are repaired in the plan data
(`hashimaBuildingPlans.ts`), and their `KNOWN` entries are gone — any failure
now fails the suite outright:

| Portal | Defect | Plan-data correction |
|---|---|---|
| `13` | The 10.9 m facade the selector preferred opens into a bank that climbs 0.6 m within 0.3 m of the sill and 2.7 m within 2 m, so any pad there is buried in rock | Entrance moved to the level north-west facade (`ENTRANCE_EDGE`, 3.2 m, ground 0.39 m below the floor) with a 3.2 × 0.9 m stoop, one step |
| `25` | Same grade break (0.31 m) at the sill | `25-threshold`: 3.2 × 1.6 m stoop at 10.80 m, founded on the rock 1.35 m below |
| `14` | 19.20 m ground floor on an isolated shelf; outside ground is 9.2 m at the wall and 4.0 m in the alley, with no stair | `14-threshold` stoop plus a three-flight dog-leg access stair on the retaining slope: 19.20 → 14.30 (6.9 m run), 14.30 → 9.40 (6.9 m), 9.40 → 4.00 (7.5 m), 1.5 m wide, landings 1.5 × 1.1 m at 14.30 and 9.40 |
| `fourth-shaft` | The default (longest) facade put the portal on the winding-engine bed, a solid 5.3 × 2.5 m machine foundation | Entrance moved to the clear east facade (`ENTRANCE_EDGE`) instead of cutting through machinery |

Every new flight is within the contract (slope ≤ 0.72, width 1.5 ≥ 0.9 m,
riser 0.175 m, tread ≥ 0.24 m) and is walked end to end: from Block 14's
doorway the solver descends the stair and reaches 4.0 m street level.

Nothing here hangs in the air. The stoops and the intermediate landings are
built pads (`threshold` decks) that carry solid masonry down to the rock, and
every approach tread is a block founded on the slope (`foundation` flights)
instead of a plate on a soffit. Measured depths: Block 13's stoop 1.86 m,
Block 25's 1.35 m, the 14.30 m landing 5.38 m, the 9.40 m landing 2.46 m.
Block 14's doorway sits on a shelf edge that drops 13.8 m to the alley, so a
rock-founded stoop became a 15 m pier; it is instead a 1.4 m corbelled slab carried
by the wall and the top flight, whose founded mass rises to just under it.

Each open-air flight carries a single base taken from the lowest rock along its
length, so the mass steps only at the treads and its outer face is one continuous
stringer. That also uncovered a latent bug: the tread loop counted steps as
`ceil((y1 - y0) / 0.18)`, which is negative for a descending flight, so Block 14's
flights had never drawn a single tread — only their rails. The step count is now a
magnitude (28, 28 and 31 steps on the three flights).

Exit ground, measured at the sill: Block 13 now steps onto the 16.11 m terrace
(a 0.39 m step) with open ground beyond; Block 25 opens onto a rock-cut ledge
that is standable for 2.4 m before the bank rises; Block 14 reaches 9.7 m of
shelf plus the alley stair; Shaft 4 reaches 14.1 m of open ground.

Player-eye frames of the new work are in `docs/environments/case09/human-scale/access/`:
Block 13's stoop from the terrace, Block 25's stoop from outside and from the
doorway, and Block 14's stair from the alley, at mid flight and close up, with the
shelf edge seen from further down the alley. The jagged silhouettes beside the stair
in those frames are the island's rock spine (`hashima-bedrock-core`), not the new
masonry: hiding only that mesh removes them, and hiding `plan-14` does not.

Institutional and ruin clusters: Block 71 gym doorways are authored at 2.2 m
(its south portal is covered continuously by circulation Test N); the hospital
partitions default to 2.2 m doors, 2.4 m entrance and portals, and 2.35 m window
heads; Block 57 is an open pilotis grid 3.15 m high; ruined blocks 16–20 use
open bays with 1.05 m masonry spall walls, so their entrances are unroofed and
full height. Block 70 school is generated by `HashimaArchitecture` at
`FLOOR_H` 3.15 with cut entrance portals, so it shares the same vertical
standard; it has no plan portal of its own.

## 14. Player-eye captures (13 views)

Block 65: inside an apartment facing its courtyard door, room depth, external
gallery, east-wing entry/stair, courtyard facade, east entrance, stair-core
landing, south-wing room. Other clusters: Block 71 gym south portal, Block 68
isolation-ward doorway, Block 57 pilotis shopfront, Block 16 and Block 20
entrances. Files: `docs/environments/case09/human-scale/after/` (full-size and `small-`
previews).

Every view is framed on the opening it names. Blocks 68 and 20 were re-shot on
the doorway centre line: 68 from inside the isolation ward, 4.4 m back and turned
0.30 rad so the door sits on the frame centre; 20 four metres inside on the
portal axis, looking out through the 2.30 m opening onto the courtyard. Both show
the full door head and jambs at player eye height (1.9484 m).

## 15. Remaining unresolved problems

1. Block 13's entrance now steps onto the terrace at 16.11 m and is usable; Block
   25's opens onto a rock-cut ledge only 2.4 m deep before the bank rises — tight,
   and not a street frontage. Blocks 2 and 12 remain abutting neighbours with no
   walkable ground outside their own footprint within 10 m; they pass the doorway
   test but were outside this repair list.
2. Block 70 school has no plan portal, so its entrance could only be checked
   through the generic architecture constants, not walked as a named doorway.
3. Enclosed rooms are unlit in daylight; scale judgement there depends on the
   flashlight, and no interior bounce light was added (out of scope for a scale
   pass).
4. Block 65's roof pavilion still reads plain on its north/upper faces at
   grazing angles.
5. No frame-time measurement: headless Chrome throttles `requestAnimationFrame`,
   so the performance claim is limited to triangle and mesh counts.
6. The walker is a point-on-heightfield body with no ceiling collision: the
   suites prove widths, steps, slopes and connectivity, not "you cannot stand
   up here". Headroom is verified geometrically (2.12 m doors, 2.89 m storeys).
