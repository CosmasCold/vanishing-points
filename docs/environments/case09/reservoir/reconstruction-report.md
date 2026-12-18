# SOL: HASHIMA — HIGH-SPINE CONCRETE WATER RESERVOIR (貯水槽)
## Summit Water-Storage Complex · Reconstruction & Verification Report
### Case 09: Hashima Island · OSM Way 507180756 (`water-reservoir`) · Circa 2013

---

## Executive Summary

The summit reservoir was rendered by the generic housing generator as a
one-storey building with windows, a flat roof and rooftop vents. It is now a
purpose-built reinforced-concrete facility: an open-top Taishō-era main tank
divided into a large seawater cell and a smaller fresh-water cell, a narrow
post-war receiving annex at the seaward end, cast-in-situ coping and foundation,
a documented supply/overflow/drain pipework set, and realistic coastal
deterioration.

Because the tank top is open and its walls stand 2.8 m above the summit pad,
the cells are correctly sealed to a walking player: there is no fabricated
interior route. The only new traversal is a rock-cut service stair from the
existing lighthouse terrace, which is the one place the pad can be reached
within the controller's step limit.

---

## 1. Historical Record

Sources:

- Hashima historical collection, 飲料水・製塩 — `https://www6.cncm.ne.jp/~hashima/bunka4.html`
  (includes the 2010 and 2013 reservoir photographs and former-islander testimony).
- Gunkanjima Digital Museum, 端島の水事情 — `https://www.gunkanjima-museum.jp/data/1011/detail/`.
- Gunkanjima Digital Museum, 6.5 km submarine main — `https://www.gunkanjima-museum.jp/data/720/detail/`.

Established facts used here:

| Point | Evidence |
|---|---|
| Siting | On the highest ground of the island, beside the later lighthouse; water reached it by siphon from the Nomo Peninsula relay (70+ m) and left by gravity to the apartment blocks. |
| Phasing | The 2013 photograph taken from the Dolphin Pier side identifies the **right-hand (south) end as post-war**, the remainder as **late Taishō** construction. |
| Seawater | Before the submarine main the tank held **seawater only** (pumped for flushing, washing, sewer cleaning). Late-1940s maps label the site **海水タンク**. The 1948 Asahi Graph aerial shows the tank from above with water discharging from a supply pipe. |
| Fresh water | By closure it held **both seawater and fresh water**, the fresh fraction estimated by a former islander at roughly **one third**, functioning more as a header tank than a reservoir. |
| Capacity | Not reliably documented: the 450 t (1957) and 25 m³ (1973) figures conflict. **No capacity figure is asserted.** |

The reconstruction therefore does not build several identical fresh-water
tanks: it builds one large seawater cell, one small fresh-water cell of about
one third the main volume, and a distinct post-war annex.

---

## 2. Placement and Elevation

The reservoir keeps its surveyed position and is derived from the OSM polygon
itself, so it cannot drift onto empty terrain.

| Quantity | Value |
|---|---|
| Surveyed footprint (way 507180756) | 8 vertices, bounding 9.65 m × 28.38 m, centroid (10.27, 73.27) |
| Surveyed foundation datum | y = 35.80 m (the graded rock pad; the label's "36 m" is this datum, not a world coordinate of the rock crest) |
| Local frame | origin (10.30, 73.30), yaw −0.2249 rad (12.9°) — chosen so local +v lies on the surveyed west edge |
| Main tank outer plan | 5.16 m × 19.80 m (local) |
| Post-war annex outer plan | 2.58 m × 6.30 m (local) |
| Wall thickness | 0.45 m (Taishō), 0.40 m (annex) |
| Tank floor | y = 35.86 m |
| Wall tops | 38.50 m (Taishō), 38.32 m (annex); coping +0.14 m |
| Height above pad | 2.84 m / 2.66 m |
| Lighthouse terrace centre | (−4.50, 83.50), 34.20 m; nearest tank point 10.7 m away |
| Block 3 | 89.0 m away |
| Block 2 / shrine | >120 m / >150 m away |

Every wall corner was checked against the surveyed ring in the test suite; the
annex was shortened once because its first south-east corner fell 0.2 m outside
the mapped notch.

---

## 3. Structure and Compartments

```
                 N (beacon terrace)
        ┌──────────────────────────┐
        │  fresh-water cell  (26.2 m²)│  ← Taishō, ~1/3 of main volume
        ├──────────────────────────┤  division wall 0.40 m
        │  seawater cell     (52.6 m²)│  ← Taishō main body
        └──────────────────────────┘
        ┌───────────────┐
        │ 1957 annex    │             ← post-war, narrower and lower
        │  (9.6 m²)     │
        └───────────────┘
                 S (seaward end)
```

- **Base and foundation:** a 1.1 m raft under both bodies, set 1.45 m below the
  pad, plus a battered plinth course on the exposed east face. No wall corner
  is above the rock surface (asserted in the tests).
- **Walls:** five pours per long face, alternating thickness by 15 mm at each
  joint, so the formwork joints read as real steps rather than painted lines.
- **Coping:** projecting 0.12 m each side with a drip chamfer; the annex coping
  sits 0.18 m lower than the Taishō coping, expressing the later build.
- **Floors:** 0.26 m RC slabs with sumps at the low end of each cell.
- **Open top:** no roof slab, matching the 1948 aerial photograph. A separate
  procedural slab pass was explicitly disabled for this building, or it would
  have capped the cells at 38.71 m.

Estimated operating volume at the depths modelled (2.35 / 2.35 / 2.10 m) is
**≈205 m³**, stated as a geometric estimate only.

---

## 4. Water-Supply Interfaces

| Element | Detail |
|---|---|
| Submarine-main inlet | 150 mm cast-iron riser on the east face into the fresh-water cell at 38.0 m, with flanged spool, wall collar, gate valve and handwheel, two wall brackets and a concrete pedestal. |
| Internal inlet | 150 mm downturned stub discharging into the cell, visible from above. |
| Overflow | 100 mm pipe from the seawater cell near coping level, elbow down the east face to a concrete splash pad. |
| Washout | 65 mm drain with gate valve at the low corner of the seawater cell, on a concrete pad. |
| Distribution outlet | 200 mm main from the annex heading west downhill with a thrust block, ending at the buried distribution line (out of scope beyond this point). |
| Annex feed | Short through-wall spool at high level between the main body and the annex. |

No pumping station, filtration plant or island-wide pipe network was invented.

---

## 5. Condition (circa 2013)

- Both cells empty, with dried silt, deepest at the low ends.
- Damp bands and mineral tide marks on the inner faces; one shallow rainwater
  pool remnant in the seawater cell.
- Spalling expressed as shallow same-material losses with exposed aggregate in
  the deepest part, shadowed lips and short rust weeps — not painted patches.
- Broken north-east coping corner with three exposed reinforcement bars.
- Rust runoff under the inlet brackets and valve; narrow salt bloom along the
  post-war joint; damp rising at the foot of the east wall.
- No modern railings, ladders, catwalks or roof access were added.

---

## 6. Human-Scale Traversal

The summit pad is ringed by a 1.2–1.9 m rock step, so the tank was previously
unreachable on foot. A rock-cut stair now climbs from the lighthouse terrace
(34.20 m) to the pad (36.06 m) in **10 treads, 1.8 m wide**, each sized to the
high corner of the rock beneath it (rises 0.06–0.33 m, all below the controller's
0.46 m step limit). Its collision surfaces are the same rectangles as its
geometry.

Verified with the real walker configuration in
`scripts/performance/hashima-reservoir.test.mjs`:

- Terrace (−0.5, 77.2) → stair → pad → west walkway (5.9, 81.4): no blocked
  substep, no rise above `maxStep`.
- Tank walls are solid at cell-floor level: the compartments cannot be entered.
- The walkway narrows to nothing at the north-west where the tank face meets the
  rock edge, so the tank cannot be circled — the same constraint as the real
  crest.

---

## 7. Checks Run

| Check | Result |
|---|---|
`npx tsc --noEmit` | clean |
`npm run build` | clean |
`node --test scripts/performance/hashima-reservoir.test.mjs` | 6/6 |
`node --test scripts/performance/hashima-openings.test.mjs` | 5/5 |
`node --test scripts/performance/hashima-human-scale.test.mjs` | 9/9 |
`node --test scripts/performance/hashima-interiors.test.mjs` | 17/17 |
`node scripts/performance/hashima-circulation-tests.mjs` | 25/25 |

Captures: `docs/environments/case09/reservoir/before/` (16 frames) and
`docs/environments/case09/reservoir/after/` (20 frames), including island-wide, Dolphin Pier,
west sea, orthographic overhead, lighthouse pairing, Block 3 pairing, wall
elevations, open cells, foundation contact, pipework, stair and four player-eye
views.

---

## 8. Files

- `components/case09/hashimaReservoirPlan.ts` (new) — footprint frame, cells,
  wall rectangles, colliders, stair treads.
- `components/case09/hashimaReservoirGeometry.ts` (new) — shell, chambers,
  pipework, weathering, steps.
- `components/case09/HashimaIndustrialAndLandmarks.tsx` — mounts the two meshes.
- `components/case09/HashimaArchitecture.tsx` — excludes the reservoir from the
  procedural facade generator and from the full-footprint slab pass.
- `components/case09/hashimaInteriors.ts` — walkable stair treads and invisible
  wall colliders.
- `components/case09/sheet/hashimaSpatialCatalog.ts` — corrected structure type,
  history and 2013 condition.
- `scripts/performance/hashima-reservoir.test.mjs` (new).
- `scripts/capture-summit-reservoir.mjs` (new).

---

## 9. Remaining Uncertainties

1. **Compartment arrangement** is an interpretation. The photographic record
   shows a long divided tank and states the fresh fraction was about one third,
   but does not give a measured cell layout.
2. **Capacity** is a geometric estimate (~205 m³); the historical figures
   conflict and are not asserted.
3. **Wall heights** are inferred from photographs of people beside the tank,
   not surveyed.
4. **Pipe routes** at the summit are reconstructed from the documented inlet
   function (siphon from the submarine main) and do not claim to reproduce the
   1957 drawing.
5. **Not verified visually:** the interior of either cell from a legitimate
   player viewpoint (the walls are 2.8 m high by design); the cells were checked
   from overhead and oblique inspection cameras only.
6. No FPS measurement was taken for this pass.
