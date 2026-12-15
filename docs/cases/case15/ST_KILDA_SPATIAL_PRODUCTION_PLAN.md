# Case 15 — St Kilda, Scotland: Spatial Production Plan (Phase 1)

**Companion to:** `ST_KILDA_RESEARCH.md` (Phase 9.2 research authority — unchanged).
**Phase 1 objective:** the first playable, geographically coherent St Kilda,
centred on Hirta: Village Bay landing and village, the cleit landscape, paths
to Gleann Mor, the fowling cliffs and Conachair, the sea, and Dùn across the
Caolas an Dùin. Simple architecture; correct geography and traversal.

## 1. Registration audit (verified before production)

Already canonical — nothing below is changed:

- Route: `lib/caseRoutes.ts` — `"case-15": { location: "st-kilda", scene:
  "case-15-arrival" }`; legacy `"kalyra"` resolves via `LOCATION_ALIASES`.
- Display name: `lib/expedition/types.ts` — `"case-15": "St Kilda"`.
- Archive travel record: `components/archive/ArchiveFieldTravel.tsx`
  (case-15 / st-kilda / "The Empty Season"); archive records list includes
  case-15.
- No St Kilda environment existed; `components/case15/` held only the legacy
  Kalyra build (`KalyraShell` etc.), mounted by `GameShell` for
  `case-15-arrival`. The Kalyra files are **preserved untouched**; Phase 1
  mounts the new St Kilda shell for the same route/scene. Save keys,
  `CASE_ROUTES` keys, evidence ids and the `case-15-kalyra` movement
  capability entry are unchanged (legacy save compatibility).

Additive registration in Phase 1 (following the case-07/case-10 precedents):
movement capability `case-15-st-kilda` (terrain, swim+wade), post preset
`st-kilda` in all four preset registries + `caseRenderingProfiles` entry,
surface-audio scene `st-kilda`, and the world definition
(`StKildaWorld.ts`, world id `case-15`, as case-10 used `case-10`).

## 2. Sources and confidence classes

Authority, in order: the existing `ST_KILDA_RESEARCH.md` (UNESCO listing 387
and nomination 153342; Historic Environment Scotland; National Trust for
Scotland; BGS memoir B01274; Scottish Geology Trust GCR28; RCAHMS/Canmore
WP00003843). Confidence classes used throughout this plan and the layout code:

- **Class A — documented:** island extent (~3.4 × 3.3 km, ~6.3 km², ~15 km
  coast), Conachair 430 m (highest sea cliff in Britain) at the NE with the
  Gob na h-Airde arch, Village Bay (Loch Hirta) as the only real landing
  (1901 jetty, in the lee of Dùn), Dùn separated by the ~50 m Caolas an Dùin,
  the ~1862 single-street stone village above Village Bay (church, school,
  manse on the same street system; most houses now roofless, a few at the
  eastern end roofed), ~1,260 cleits on Hirta (+170 outer islands), Gleann
  Mor as the second protected settlement, Glen Bay as the difficult west
  landing, field systems/head-dyke, paths to the fowling cliffs.
- **Class B — approximate reconstruction:** house-by-house positions along the
  street, exact cleit cluster centres, path alignments beyond the principal
  documented routes, local elevation interpolations. No site DEM or RCAHMS
  measured plan is held in the repository; these are placed from the
  documented relationships (street parallel to shore above the bay, church at
  the street's east end, cleits clustered above the village and along
  fowling routes) and flagged as interpretation.
- **Class C — connective invention:** micro-relief noise, exact coastal
  wobble, vegetation scatter, seabed detail. Invisible at gameplay scale.

## 3. Coordinate frame, datum and scale

- Origin (0, 0): Village Bay jetty landing threshold. y = 0 at mean sea
  level (jetty deck +1.05 m). +X east, −Z north, +Z south (layout-local,
  matching case-07/case-10 conventions).
- **Uniform scale 0.6 × real** for both plan and elevation (the case-10
  precedent for a large island made playable): Hirta becomes ~2.0 × 2.0 km,
  Conachair 430 m → **258 m**. Uniform scaling preserves slopes, so the
  shared slope/traversal model sees real St Kilda gradients. Player-visible
  verticals inside the village (houses, walls, jetty) are built at real
 -world metres, not scaled — only island-scale geography is compressed.

## 4. Hirta geography (playable landmass)

Island centre C ≈ (−330, −190). Outline: ellipse radii ≈ (1080, 860) m with
deterministic angular wobble (±10 %). The coastline is produced by a signed
outline distance with sector-dependent falloff:

- **Cliff sectors** (north, east, north-east, exposed south-east): falloff
  ≈ 55 m with a steep early-rise curve — Conachair's precipice and the
  Gob na h-Airde headland read as genuine cliff faces (>45° in places, beyond
  the shared walkable slope limit; the game model, not a script, keeps the
  player off them).
- **Gentle sectors** (Village Bay inner shore, Glen Bay): falloff ≈ 170 m —
  landing shallows and a wadeable shore.

Massifs (Gaussian, scaled heights): Conachair 258 m at (620, −780);
Oiseval 174 m at (170, −600); Mullach Bi 214 m at (−1010, −260); Mullach Mor
147 m at (−640, 60); a 95 m central shoulder at (−250, −350), plus a 55 m
rolling base dome and multi-octave noise (±1.5–4 m inland, suppressed near
paths/pads). Village Bay is carved into the south-east coast (bay centre
≈ (90, 90)); Gleann Mor is a valley carved down the north side to its
settlement at ≈ (250, −660), ~8 m elevation. The seabed falls to −24 m
around the island with a shallow apron at the landing.

**Dùn** is part of the playable terrain: a separate low island (summit 40 m)
centred ≈ (360, 330) across the Caolas an Dùin. The strait between the two
shores is ~60–90 m wide with >2 m of water — crossable only by swimming,
matching the documented "normally impassable" strait.

**Distant scenery (non-playable, outside walk bounds):** Soay WNW
(−1900, −500), Boreray with Stac an Armin and Stac Lee to the NE
(≈ (2600, −1900) / (1900, −1200)) as jittered ridge silhouettes on the sea,
following the case-10 distant-landmark treatment. They carry no colliders;
the walk bounds (≈ −1350…950 × −1150…750) keep the player on Hirta/Dùn and
their swimming margin.

## 5. Village Bay settlement (Class B footprint, Phase 2 amphitheatre)

Village Bay is modeled as an open coastal amphitheatre (`shoreZ ≈ 54 - 0.0005x²`) rising smoothly across the grassy infield (`0..15 m`) to the village street contour (`8.5 m` SW → `15.5 m` NE) and continuing inland at a ~9–11° hillside gradient past the head-dyke (`z ≈ -95 m`, `~28–32 m` elevation) before climbing toward Oiseval and Conachair.

- **18 houses** spaced along the landward (`-Z`) side of the street (`4.4–6.6 m` gaps), each **9.8–11.6 × 5.0–5.65 m** with `0.60 m` drystone walls (`2.70 m` eaves), `1.05 × 2.08 m` street doorway, `0.85 × 1.05 m` deep-reveal windows, internal `0.42 m` two-room ("but and ben") stone partition, `0.90 m` street-front kailyard dyke, and **roofless shells** per the documented present condition — except the **three eastern houses**, which keep slated gable roofs (`+2.10 m` ridge) and twin gable-end chimneys.
- **Church** (`9.6 × 15.6 m`, `4.4 m` walls) at the street's NE end; **school** (`11.5 × 6.4 m`, `3.0 m` walls) and **manse** (`10.5 × 6.2 m`, `3.0 m` walls) near the SW end; **byres** (`11.4 × 3.8 m`) behind alternate houses.
- **Head-dyke:** a drystone wall stepped along the contour ~95 m behind the houses, marking the infield boundary; lazy-bed ridges in the infield are terrain micro-relief only in Phase 1/2.
- **Jetty (1901):** stone pier from the landing into the bay (deck +1.05 m), bollards, slipway; spawn is on the jetty root facing the village.

## 6. Cleit landscape

Cleits are built as their own typology, not reskinned boxes: elongated
round-ended plan approximated by a stone body (2.2–3.6 m long, 1.4–2.0 m wide,
walls 1.1–1.5 m) carrying a **turf-covered pitched roof prism** with stone
gable ends, instanced with deterministic per-instance scale/yaw/sink. Honest
footprint colliders are generated from the same placed list.

Distribution (Class B cluster centres, seeded scatter with slope/path/village
rejection, ~785 placed of the documented ~1,260 — representative density,
not a claims-complete census): above/behind the village (120), Mullach Mor
shoulder (110), Gleann Mor (130), Conachair fowling slopes (120), Oiseval
slopes (80), Glen Bay/north coast (100), Mullach Bi slopes (90), Dùn (35).

## 7. Paths and traversal

All paths are graded into the analytic terrain (nearest-centreline profile,
slope-clamped and smoothed — the case-10 road method), so walking feel,
collision and visible ground agree. Widths 1.6–2.4 m (street 4.5 m):

1. Jetty → village street (the landing climb).
2. Village street (also the terrace datum).
3. Village → Mullach Mor shoulder viewpoint and western cleit fields.
4. Village → Gleann Mor (over the shoulder, down the valley).
5. Village/↗Gleann → Conachair summit (switchbacking the fowling slope,
   grades ≲15° on the path while off-path faces stay steep).
6. Gleann Mor → Glen Bay along the north coast (the difficult landing).
7. Village → Gob na h-Airde cliff viewpoint (fowling path; the cliff edge
   itself is model-rejected beyond the path's end).

Off-path ground is deliberately rough: the shared traversal model (slope
limits, surface classification) differentiates path, grass and cliff —
no per-case traversal rules are introduced. The landing shore carries one
explicit wet-rock surface region (`stkilda:landing-shore`).

## 8. Sea and coast

Shared framework water (`StKildaSeaWater`, framework ids `water:stkilda:*`,
the case-10 copy-adapted pattern): 3200 m camera-following plane snapped to
20 m at y = 0, grey Atlantic palette, swell/chop ≈1.8× the Adriatic values,
planar reflection/refraction + underwater lens from the shared flashlight
rig. The walker water volume derives depth from the same analytic terrain
(seabed included), so shallows at the jetty, the Caolas crossing and cliff
base depths are honest. Walk capability: swim + wade (North Atlantic
temperature in the walker volume applies the shared cold response).

## 9. Streaming and performance

Established framework streaming (case-07/case-10 pattern), world id
`case-15`: 256 m terrain tiles (64×64 verts, 4 m spacing) over the island
extent with a critical low-resolution outer ring (8192 m) so the coast and
seabed never pop; path ribbons in the critical section; structure sections
(village, landing works, Gleann Mor, head-dyke); cleit field as instanced
sections per cluster; grass/scrub in 300 m vegetation cells. Load/activation
radii follow case-10 (280/440 m). No detail is removed for performance;
re-entry unregisters cleanly via the shell's streaming runtime (verified in
the browser journey).

## 10. Identity and atmosphere

Scottish Atlantic grassland (coarse green-brown terrain vertex tints),
exposed rock by height/slope, weathered stone structures, turf cleit roofs,
coastal scrub tufts — no trees, no fantasy dressing. Lighting: the shared
dark pre-dawn/twilight direction, `stkilda-twilight-light` directional
(2048 shadow map, camera-following 30 m steps) + hemisphere, exponential
fog #454e52 at 0.00055 (far silhouettes of Soay/Boreray remain readable),
back-side sky dome with a low western glow. Additive `st-kilda` post preset
(Hashima/goli family, cooler and greyer). Surface audio scene `st-kilda`
(grass/rock/stone kinds; null underwater, shallow-water at the shore).

## 11. Phase 1 scope limits (later phases)

No interiors/evidence/hypotheses, no narrative events, no house furnishing,
no per-house variation beyond the roofed/roofless east end, no Canmore-precise
footprints. Follow-on candidates: RCAHMS-measured house plans, lazy-bed field
relief, Gleann Mor interiors, Boreray/Soay cleit stations as distant
dressing, bird-life audio/visual systems.
