# Vallencourt Estate — Biltmore-derived architecture

Vallencourt's main residence is no longer an original design. It is a reconstruction of **Biltmore House
(Asheville, 1889–1895, Richard Morris Hunt)**, re-dressed as an abandoned French-owned estate. The previous
"French château" shell was deleted: `VallencourtChateauShell.tsx` now draws nothing but the batches produced by
`buildFacade()`, and every wall, slab, door and window in the interior comes from the Biltmore plan.

Everything below the façade (fictional history, decay, furniture, tunnels, grounds) is Vallencourt's; the
envelope is Biltmore's.

## 1 · Reference material used

| Source | Used for |
| --- | --- |
| Photographs of the east front from the esplanade (`docs/environments/case08/reference/ref-Biltmore_Estate*.jpg`, Wikimedia Commons) | Massing, tower cluster, storey rhythm, window spacing, chimney count/placement, terrace and steps |
| Published statements: 375 ft east front; four storeys incl. attic; 16 chimneys; 178,926 sq ft; library 10,000 volumes and two storeys; banquet hall 42 × 72 ft with 70 ft vault; tapestry gallery 90 ft | The verified dimensions in §2 |
| Published first-floor plan (library SW, tapestry gallery to the entrance hall, winter garden, banquet hall, bachelor wing N, service W) | Room placement and circulation in §3 |
| Elevations and aerial photographs of the roofscape | Roof pitches, mansard breaks, wall dormers, tower roofs |

Reference images are kept in `docs/environments/case08/reference/` and copied to `public/case08/verification/reference/` so
the comparison sheets are self-contained.

## 2 · Verified vs estimated dimensions

All units are metres (1 unit = 1 m; the player is unchanged). `ELEV` in `vallencourtReference.ts` is the single
source of truth for every elevation used by the plan, the façade and the drawings.

| Element | Reference | Vallencourt | Status |
| --- | --- | --- | --- |
| East front length | 114.3 m (375 ft) | 114.30 m (`WING_MAIN` −57.15…+57.15) | **verified** |
| Banquet Hall | 42 × 72 ft, 70 ft barrel vault | 12.8 × 21.95 m, 21.34 m clear | **verified** |
| Tapestry Gallery | 90 ft | 27.43 m | **verified** |
| Library | two storeys, 10,000 volumes; 53 × 72 ft on the plan | 16.15 × 21.95 m, 8.4 m clear | verified / plan-derived |
| Storeys | four, the fourth inside the roof | ground 6.2 · f2 4.1 · f3 3.4 · f4 2.9 m clear | **verified** |
| Chimneys | sixteen | 16 stacks, 26.6–28.4 m | **verified** |
| Lateral ranges | two storeys of stone carrying paired third-storey wall dormers | cornice 12.9 m, wall dormers 13.0–15.6 m | verified arrangement |
| Entrance tower | four stages: arch, paired windows in Gothic panelling, balustrade with gargoyles, dormer in the steep roof | 12.0 m wide, projects 4.5 m, stone 22.6 m, roof 33.0 m | estimated from photographs |
| Stair tower + elevator tower | three-storey winding balustrade window on the front | 11.6 m wide, stone 25.2 m, roof 35.0 m | estimated from photographs |
| Winter-garden pavilion | second pyramidal roof of the front | 8.0 m wide, stone 16.3 m, pyramid 28.6 m | estimated from photographs |
| End pavilions (library / banquet) | taller blocks, mansard roofs, canted bays | stone 16.3 m, mansard 20.2 m, ridge 27.4 m | estimated from photographs |
| Lateral-range roofs | steep mansards behind the two-storey walls | cornice 12.9 m, mansard break 16.3 m, ridge 22.8 m | estimated from photographs |
| Main-block depth | measured off the plan | 40.0 m | estimated |
| Floor datums | — | b2 −9.8 · b1 −4.4 · ground 1.2 · f2 8.0 · f3 12.7 · f4 16.6 · attic 20.0 | derived from storey heights |
| Gross floor area | 16,623 m² | 26,920 m² modelled | **limitation** — see §6 |

## 3 · Plan: Biltmore's sequence, in Vallencourt's frame

The model frame keeps the case's approach geometry: **+Z is the east front** (drive from z ≈ 108), **−Z the
west rear**, **+X north**, **−X south**, so the library reads on the left and the stables on the right when
standing on the esplanade, exactly as in the photographs.

Ground floor, south to north (`vallencourtSchedule.ts`):

1. **Library** (two storeys, arched alcoves, SW terrace and arbour, corner turret) → **Tapestry Gallery**
   (27.4 m) → **Salon** and **Morning Room** → **Grand Staircase** in the stair tower.
2. **Entrance Porch → Vestibule → Entrance Hall** on the axis (x = 4), with the **Music Room** behind it in the
   base of the rear centre tower — the documented axis from the door through the hall to the music room.
3. **Winter Garden** immediately north of the entrance hall, with its glazed roof and colonnade ring.
4. **Banquet Hall** (triple hearth, organ gallery) → **Butler's Pantry** and **Plate Room** → **Breakfast Room,
   Billiard, Gun and Smoking Rooms** in the bachelor wing at the north end.
5. **West Loggia** along the rear, the **Paired Polygonal Towers** flanking the rear loggia, and the attached
   **stable/carriage range** at the north end (exterior mass only; services live in the basement, as at Biltmore).

Floors: f2 carries the *long gallery*, guest suites and the upper hall; f3 the family apartments and the paired
wall dormers' rooms; f4 sits inside the roof; the attic holds the observatory and the tower stairs. The basement
carries kitchens, the pool, bowling, the gym, the boiler house, the service hub, and — Vallencourt's fiction —
the crypt, archive and tunnel head.

Windows correspond to rooms because the façade is generated from the plan: `vallencourtFacade.ts` reads the
room rectangles, emits a bay every 4.2 m along each exterior wall, and cuts an arch head on the ceremonial
windows. The same module supplies the runtime shell and the comparison drawings, so the elevation cannot drift
from the plan.

## 4 · Exterior composition

`buildFacade()` (`components/case08/vallencourtFacade.ts`) returns four batches — stone, roof, detail, glass —
each an array of boxes. It builds, front to back:

- a battered rusticated basement and terrace wall, plinth and string courses, quoins at every corner;
- the **east front**: central four-stage entrance tower with a round-arched portal, paired windows in Gothic
  panelling, a balustraded cornice with corner gargoyles and a dormer in its steep roof; the **stair tower**
  with three storeys of glazing and a companion elevator turret; the **winter-garden pavilion** pyramid; the
  raised **front terrace** with balustrade and the grand flight to the esplanade;
- the **lateral ranges**: stone to the wall head, cornice at 12.9 m, steep mansard, and the third storey broken
  into **paired windows under open stone wall dormers** every 8.4 m — the reference's dormer band, not a
  continuous glazed row. The plan derives those windows in pairs (`vallencourtDerive.ts`), and `buildFacade()`
  frames each pair in a gable, so the elevation and the façade cannot disagree. Attic openings are suppressed on
  the east front because that storey sits inside the mansard, where a wall window would be buried in slate;
-   the **end pavilions**: library block with canted bay, banquet block with its tall arched windows, both with
  mansards rising to 27.4 m and the ridge cresting;
- the **rear**: two matched polygonal towers with pyramidal roofs, the open **west loggia** between them, the
  rear centre tower over the music room;
- the **stable range** with its clock cupola, closing the carriage court at the north end;
- **sixteen chimneys**, roof dormers, the attic observatory, ridge cresting and the esplanade steps.

## 5 · Mandatory comparisons

`public/case08/verification/comparison.html` (also `index.html`) is the evidence sheet. It places the Biltmore
reference beside a matching **orthographic elevation projected from Vallencourt's own model geometry** for the
east front, west rear, south and north sides and the roof plan, plus an in-engine arrival frame; then, for the
**grand entrance hall, grand staircase and banquet hall**, the Biltmore interior photograph beside an in-engine
frame of the same room taken through the game's own capture bridge (`window.vallencourtCamera.teleport` +
`snapshot`). Finally it carries the dimension-correspondence table of §2.

Regenerate with:

```bash
node scripts/performance/vallencourt-elevations.mjs   # comparison sheets + SVGs
node scripts/performance/vallencourt-drawings.mjs     # floor plans and sections
```

**What the comparisons establish:** the front is 114.3 m long and four storeys; the storey rhythm, cornices and
window bands line up with the photographs; the tower cluster (stair-tower pyramid, entrance tower, winter-garden
pyramid) stands on the entrance axis with the document's heights; the lateral ranges are two storeys of stone
with paired wall dormers under steep mansards; the roofscape carries sixteen chimney stacks and the attic
observatory; the library closes the south end and the bachelor wing the north; the rear shows the paired
polygonal towers and open loggia; the terrace, balustrade and grand flight read on the approach.

**Status of the interior comparisons:** the three interior frames are captured by driving the running game
(`scripts/performance/vallencourt-capture-server.mjs` receives them). The browser only draws while its window is
visible, so if a frame is missing the sheet shows a labelled placeholder rather than a substitute; nothing is
faked. Bring the app window forward, re-run `node scripts/performance/vallencourt-elevations.mjs`, and the frames
appear in place.

**What they do not establish:** this is a game reconstruction at block-out level. The carving, gargoyles,
tracery and ironwork are suggested, not reproduced; the roof is built from slab prisms rather than true hips
and valleys; the interior detail (organ case, fireplace carving, plaster) is generic period work. The
photographic comparisons show the composition and the rhythm, not a measured survey.

## 6 · Known limitations

- Modelled gross area is 26,920 m² against Biltmore's 16,623 m². The extra area is deliberate: the fictional
  service basement, crypt, archive and tunnel network are larger than Biltmore's basement, and the guest floors
  are fully tiled rather than partly solid. The *house* envelope above ground matches the documented footprint
  and storey heights; the basement does not.
- South and north elevations are drawn from the model, but only the east front could be checked against a
  photograph of the same elevation; the rear comparison uses the landscape photograph, which shows the roof and
  chimney rhythm rather than the wall.
- Roof pitches are estimated (≈55° mansards, ≈50° tower pyramids) from photographs; no measured section was
  available.
- The browser stops drawing (and stops committing the scene) while its window is not visible, so in-engine
  frames can only be taken with the app in front; the sheet marks any missing frame rather than filling it with
  an approximation.

## 7 · Verification commands

```bash
node scripts/performance/vallencourt-architecture-check.mjs   # plan integrity, doors, windows, volumes
node --test scripts/performance/vallencourt-plan.test.mjs     # hero rooms, arrival path, connectivity
npx tsc --noEmit -p tsconfig.json                             # types
```
