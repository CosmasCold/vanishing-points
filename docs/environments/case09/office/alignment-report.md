# General Office District — Spatial Alignment Investigation & Repair

Case 09: Hashima Island · General Colliery Management Building (507180766), Colliery Meeting Hall (507180767) and neighbours
Status: one confirmed coordinate-system defect found and fixed; the rest of the apparent skew is authentic survey geometry.

---

## 1. Root cause

`components/case09/hashimaMeetingHallGeometry.ts` builds the Meeting Hall's monolithic foundation slab and its
frost-footing ring by extruding the surveyed OSM polygon. The shape was authored with **negated Z**
(`shape.moveTo(x, -z)`) but the extrusion was then turned onto the ground plane with **`rotateX(+π/2)`**,
which maps `(x, y, z) → (x, -z, y)`. The two negations do not cancel: the extrusion landed at
`z = -z_world`, i.e. **mirrored across z = 0**, ~320 m north of the island, floating 3.8–4.04 m above open sea.

Consequences:

- The Meeting Hall stood on the flat apron with **no slab and no footing ring** (its columns' pier stubs began at 3.44 m and stopped at 4.04 m).
- A 15.5 × 27.6 m phantom concrete plate and a 0.48 m deep perimeter footing existed at `z ≈ −146.8 … −174.4`.
- The superstructure (columns, walls, stairs, slabs, bridge) was unaffected: those parts are emitted through
  `toMeetingWorld()` / `createOrientedBox()` in world space at the correct −18.943° yaw.

This is a **local extrude/winding error in one generator**, not a shared placement utility:

- Both dedicated groups (`hashima-office-reconstructed`, `hashima-meeting-hall-reconstructed`) are mounted at
  **position (0,0,0), rotation 0, scale 1**; both generators emit world-space vertices, so there is no second
  parent rotation, no negative scale and no legacy offset.
- The Office generator uses the same idiom but with **positive** Z in the shape, so its slab is correct.
- The other district generators (Shaft 2, Dolphin-South, SE Workshop) use either positive Z with `rotateX(+π/2)`
  or negative Z with `rotateX(−π/2)` (which does cancel). Their slab outlines all sit inside their own surveyed
  footprints; measured substructure ring deviations are ≤ 0.25 m (footing projection) except where documented
  equipment plinths project outside the terrace polygon.

The Office itself was **not** skewed: its slab, columns, tie beams, brick winder, 2F slabs and bridge all follow the
8-point 507180766 polygon at −21.68°.

---

## 2. Structures inspected

| Structure | Scene owner | Yaw (three.js Y) | Base | Verdict |
| :--- | :--- | ---: | ---: | :--- |
| General Colliery Management Building (507180766), incl. 1896 Third Shaft brick winder bay | `hashima-office-reconstructed` | −21.679° | 4.04 | correctly oriented; foundation follows polygon |
| Colliery Meeting Hall / Facility 107 (507180767) | `hashima-meeting-hall-reconstructed` | −18.943° | 4.04 | superstructure correct; **foundation mirrored** (fixed) |
| Company Office (507180765) | generic architecture | ≈ −22.6° | 4.0 | correctly oriented |
| South-East Seawall Workshop (507180773) | `hashima-seawall-workshop-reconstructed` | ≈ −26.3° | 4.0 | correct; slab inside footprint |
| Shaft 2 coal bunker / screening hall (507180764) | `hashima-shaft2-bunker-reconstructed` | long axis NE–SW | 4.0 | correct; slab inside footprint |
| Block 3 (190946506) | `hashima-static-structures` | ≈ 0° | 27.6 | correct |
| Block 8 (507180736) | `hashima-static-structures` | ≈ −6.1° | 25.4 | correct |
| 2F office→meeting skybridge | office + meeting generators | inherits both | 7.18 | decks overlap across the alley, both at datum |

Yaws differ by up to ~26° across the district because the buildings were surveyed as separate OSM polygons and
stood on the narrow crest at different angles. They are **not** one grid, and forcing them parallel would be wrong.
The two linked halls differ by only 2.74° and their bridge decks overlap by ≈ 2.5 m in plan at the same 7.18 m datum.

---

## 3. Transform before / after (Meeting Hall foundation)

| | Before | After |
| :--- | :--- | :--- |
| Slab X extent | 19.4 – 34.9 | 19.4 – 34.9 (unchanged) |
| Slab Z extent | **−174.4 – −146.8** | **146.8 – 174.4** |
| Slab Y | 3.80 – 4.04 | 3.80 – 4.04 (unchanged) |
| Footing Y | 3.32 – 3.80 | 3.32 – 3.80 (unchanged) |
| World yaw of superstructure | −18.943° | −18.943° (unchanged) |
| Minimum Z of any meeting vertex | −174.4 | +146.8 |
| Footing-ring vertices outside footprint | 414 (all of them at sea) | 0 |

Only the foundation's Z sign changed; no building was rotated and no superstructure vertex moved.

---

## 4. Historical / survey references

- OSM building polygons 507180766, 507180767, 507180765, 507180773, 507180764 (the canonical footprints used by
  the collision and placement systems).
- Survey-derived building inventory referenced by `hashimaBuildingPlans.ts` (`https://ci.nii.ac.jp/ncid/BA70984655`)
  and the Simulating Silence building index (`https://simulating-silence.org/production/buildings/`).
- Circa-2013 ruin condition and the 1896 Third Shaft winder / 1932 RC office phasing recorded in
  `docs/environments/case09/office/reconstruction-report.md`.
- The 2F bridge between the office south threshold and the meeting hall north portal is documented in both
  building records and is modelled at the same 7.18 m floor datum.

No source supports a different orientation for either hall than its surveyed polygon, and none of the surrounding
structures was rotated to match another.

---

## 5. Code correction

`components/case09/hashimaMeetingHallGeometry.ts` — foundation shape now uses positive world Z, matching the
`rotateX(+π/2)` convention already used by the Office generator:

```diff
-  shape.moveTo(MEETING_SURVEY_POINTS[0][0], -MEETING_SURVEY_POINTS[0][1]);
+  shape.moveTo(MEETING_SURVEY_POINTS[0][0], MEETING_SURVEY_POINTS[0][1]);
   for (let i = 1; i < MEETING_SURVEY_POINTS.length; i++) {
-    shape.lineTo(MEETING_SURVEY_POINTS[i][0], -MEETING_SURVEY_POINTS[i][1]);
+    shape.lineTo(MEETING_SURVEY_POINTS[i][0], MEETING_SURVEY_POINTS[i][1]);
   }
```

No counter-rotation, no per-child offset and no change to the group transform were applied.

---

## 6. Intersections resolved

- Removed the phantom slab/footing volume in the sea at `z ≈ −147 … −174` (it intersected nothing, but floated
  above the water plane).
- The hall now bears on its own 0.48 m footing ring (3.32–3.80) and 0.24 m slab (3.80–4.04), flush with the
  apron at 4.0 and with the office floor datum.
- No new intersection with the office: the slab is confined to the 507180767 polygon, whose north edge is 3.5 m
  south of the office slab; the existing bridge remains the only element crossing the alley.
- Brick winder walls project at most 0.50 m beyond the office polygon at its sharp north-east tip (a rectangular
  wall meeting an oblique surveyed corner), unchanged and within the footprint's survey tolerance.

---

## 7. Traversal

No collision, deck or portal geometry was edited. The circulation suite runs both halls end to end on the real
walker configuration and still passes:

- **Test V** — north apron → Meiji brick arch gateway → winding hall → bathhouse pools → shift entrance →
  admin vestibule → SW rounded entrance → central staircase → 2F gallery → 2F meeting bridge threshold.
- **Test W** — south apron → main entrance → 1F assembly hall → supervisor office → west exit → dog-leg stairs →
  2F executive room → elevated skybridge → General Office 2F threshold.

26/26 circulation tests pass.

---

## 8. Verification results

| Check | Result |
| :--- | :--- |
| `npx tsc --noEmit` | clean |
| `npm run build` | clean |
| `hashima-office-district` (new) | 4/4 |
| `hashima-openings` | 5/5 |
| `hashima-human-scale` | 9/9 |
| `hashima-interiors` | 17/17 |
| `hashima-reservoir` | 6/6 |
| `hashima-circulation-tests` | 26/26 |

The new test asserts: no meeting vertex north of z = 100; the footing ring bottoms out at 3.32 m with every vertex
inside the surveyed footprint; the slab top exists at 4.04 m; the office footings stay within 0.26 m of the
footprint and the brick winder within 0.55 m; neither hall strays more than its documented bridge projection from
its own polygon; and the two 2F decks overlap across the alley.

---

## 9. Captures

`docs/environments/case09/office/before/` (prior state) and `docs/environments/case09/office/after/`:

- `01-ortho-wide` — district orthographic, before/after.
- `02-ortho-office` — 48 m orthographic of the office, before/after.
- `03-ortho-meeting` — 26 m orthographic of the meeting hall, before/after.
- `04-shaft2-regression` — Shaft 2 orthographic, unchanged.
- `05-office-brick-axis`, `06-meeting-foundation` — daylight obliques along the structural axes.
- `07-night-overview`, `08-night-meeting` — night views from the original screenshot's direction.
- `09-player-office-yard` — player-height view at the office yard.
- `10-ortho-office-overlay`, `11-ortho-wide-overlay` — development-only overlays of the surveyed 507180766
  (cyan) and 507180767 (yellow) polygons on the rendered orthographic; both footprints register on their walls.

The top-down meeting views look almost unchanged because the restored slab sits flush beneath the flat apron;
the removed phantom lay outside every district view. The correction is demonstrated by the measured vertex
extents above rather than by a visible silhouette change.

---

## 10. Regression & limits

Unchanged: Shaft 2 installations, Blower House, Dolphin-South terrace, both halls' interiors and finished assets,
workshop ruins, machinery, seawall and terrain. No geometry was rebuilt, simplified or replaced; the only source
change is the two-line shape correction.

Not verified:

- No interactive first-person walk was performed by a human; traversal is proven by the automated walker suites.
- No frame-rate measurement (headless rendering does not give a meaningful GPU figure).
- The mirrored slab was found by vertex measurement; no "before" render of the phantom slab was captured because
  it lay ~300 m outside the district camera set.
