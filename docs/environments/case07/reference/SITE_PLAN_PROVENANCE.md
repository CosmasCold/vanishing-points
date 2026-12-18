# Case 07 — Gedi: Authoritative Site Plan — Provenance and Extraction Record

**Phase:** 2 (P1 site-plan acquisition). **Acquired:** 2025-12-13 (repository session date).
**Source document:** UNESCO World Heritage Centre, Nomination 1720 (inscribed 2024), document **200793**, *Maps* — the map annex of *The Historic Town and Archaeological Site of Gedi*.
**Canonical URL:** https://whc.unesco.org/document/200793 (document page: https://whc.unesco.org/en/documents/200793/)
**File acquired:** `unesco-200793-gedi-maps-annex.pdf` — 32,019,037 bytes (32.0 MB as listed), 8 pages, SHA-256 `f66a55df0afd627a9d3d861762e28512c9b808221917772c9880b1fa51f3cb45`. Retrieved through the UNESCO site in a browser session (direct scripted download is blocked by the site's bot challenge; the file itself is public). Stored locally under `docs/environments/case07/reference/`; not committed (large binary — see GEDI_RESEARCH source list for the canonical link).

## 1. Authorship, date, coordinate system (as stated on the sheets)

- **Central-area detail sheets (p6, p7):** "Ground plans of monuments based on precision laser scanning by Prof. Heinz Ruther (Zamani Project) and Handheld GPS. Drawn by Dennis Milewa and Prof. Heinz Ruther, National Museums of Kenya and Zamani Project, **February 2024**." Coordinate system **UTM Zone 37 South, datum Arc 1960, units metres**; scale bar 0–20 m; north up.
- **Whole-town sheets (p2, p3, p4, p8):** drawn by Dennis Milewa, National Museums of Kenya, **January 2023** (p2 dated 2022 in its legend block). Coordinate systems as printed per sheet (p2/p3: UTM 37S, WGS 84; p4: UTM 37S, Arc 1960). Ground plans of all monuments from the same Zamani laser scans; **"Position and shape of Historic town walls based on Handheld GNSS and James Kirkman"** (p3) / "based on Kirkman's map and are approximate" outside the Central Area (p2).
- The same laser-scan ground plans underlie the Zamani Project's 2010 Gede documentation (zamaniproject.org/site-kenya-gede-ruins.html); the Feb 2024 NMK/Zamani sheets are the authoritative published form used here.

## 2. Sheet inventory (annex page order)

| Page | Sheet | Content / utility for production |
|---|---|---|
| p1 | Nomination location map (image) | Inscribed property (20.81 ha) + buffer (22.61 ha) in regional context; 0–2 km scale. Extent only. |
| p2 | **Major Archaeological Features (2022)** | **Whole-town feature map with printed UTM grid (612800–613300 E, 9634300–9633800 N, 100 m cells), both wall circuits, 36 numbered features with legend, 0–200 m bar.** Primary source for wall circuits, feature positions, gates. |
| p3 | Boundary & buffer zone map (Jan 2023) | Nominated property + buffer boundaries over both wall rings and all monument ground plans; grid + 0–300 m bar. Corroborates p2 extents. |
| p4 | Boundary map with Google Earth overlay (Jan 2023) | Canopy/land-cover context, modern roads (Old Malindi–Mombasa Rd N, Gede–Watamu Rd W), cadastral buffer beacons G1–G7 with coordinates. Arrival-side context. |
| p5 | Regional context map (image) | Coast/road context, listed-monument markers. No production geometry. |
| p6 | **Central Area detail — east sheet (Feb 2024)** | Laser-scan ground plans: Great Mosque, Mosque of the Long Conduit, House of the Long Court, House of the Cistern, House of the Panelled Walls, House of the Sunken Court, House of the Cowries, streets, inner-wall segment, wells/conduits/sumps/soak pits, pillar tomb. 0–20 m bar. |
| p7 | **Central Area detail — west sheet (Feb 2024)** | Laser-scan ground plans: The Palace (men's/women's courts, sunken court, wells), Northern Palace Complex, House of the Chinese Cash, House of the Porcelain Bowl, Venetian Bead / Iron Lamp / Ivory Box / Scissors houses, streets, dashed researched underground-drainage alignment. 0–20 m bar. |
| p8 | Religious sites & water systems map | Whole-town schematic: both walls, all mosques positioned, well/reservoir/conduit distribution, modern gate/interpretation centre/car park at NE. Source note repeats GNSS+Kirkman basis for walls. |

## 3. Extracted spatial information (with confidence)

Confidence classes: **A** = laser-scan ground plan (sub-metre class, Feb 2024 sheets); **B** = GNSS/Kirkman wall & street positions (approximate, ±10–25 m as drawn); **C** = schematic position only (feature footprint not surveyed in annex).

**Wall circuits (p2 grid-read + orange-trace measurement, class B):**
- **Inner wall:** irregular ring ≈ **345 m E–W × 325 m N–S**, west edge straight N–S, east edge jogging (notch at East Gate). Approximate UTM bbox X 612855–613199, Y 9633900–9634225 (±25 m absolute; relative shape/extents ±5 m). Encloses ≈11 ha. Gates/structure points on circuit: **East Gate (25)** mid-east edge, **South Gate of Inner Wall (36)** south edge west-of-centre, **Fort (28)** on south edge, **South West Wall Corner Structure (31)**, **House in the Wall (34)** on west edge.
- **Outer wall:** irregular ring ≈ **560 m E–W × 540 m N–S** (grid-read ±20 m), enclosing the nominated property (20.81 ha stated). **North gate (33)** on north edge ≈ X 613070. **Mosque on the Wall (35)** on SW edge. Wall survival at ground level varies (research flag stands); the *circuit line* is documented, surviving height per segment is not in this annex.

**Central Area (p6+p7, class A footprints; streets class B):** dense monumental cluster ≈130 × 150 m in the north-central inner city, overlapping sheets registering on House of the Cowries / Panelled Walls houses.
- **The Palace** (p7): multi-court complex ≈90 m E–W × ~40 m N–S south of the E–W street; men's court, women's court, **sunken court** (with sump), two wells, courtyards. **Northern Palace Complex** ≈70 × 40 m north of the street, with pillar tomb, sumps, drop toilets.
- **Great Mosque** (p6): prayer hall ≈30 × 19 m + anteroom + eastern courtyard; arch door (decorated) east; large well NE across the street with conduit to a trough; sump. **Mosque of the Long Conduit** (p6): ≈18 × 19 m hall + courtyard, well + conduits to troughs, drop toilet. (The **First Great Mosque (22)**, between-walls NE at ≈(613190, 9634150), has no detail sheet in this annex — class C position/footprint schematic on p2/p3 only.)
- **Named houses (class A where on p6/p7):** Chinese Cash (well in court), Porcelain Bowl, Venetian Bead, Iron Lamp, Ivory Box, Scissors (well + trough + conduit), Long Court (sunken court, reservoir), Cistern (bathroom, drop toilet, cistern), Panelled Walls, Sunken Court (reservoir), Cowries (reservoir). **Sunken courts recur** across palace and houses — a documented type element, not a singleton.
- **Streets:** inner-city grid of ≈6 m streets (measured on p6/p7); E–W street separating the two palace complexes; ring lanes implied by p2 wall offsets. Street *alignments* class B (handheld GPS), widths ±1 m.
- **Water features (class A symbols on p6/p7; class B/C distribution on p8):** wells (incl. palace wells, Great Mosque well, Scissors well, Mosque of Long Conduit well), reservoirs, troughs, conduits (raised channels drawn), sumps, soak pits, bathrooms, drop toilets. **Dashed blue "Researched underground drainage"** alignment (p7) runs from a NW soak pit SE along the street to a junction sump — alignment researched, depth/extent not asserted by the sheet.
- **Between-walls / outside features (p2/p3 footprints class B/C):** First Great Mosque (22), House of the Dhow (23), House of the Double Court (24), Mosque between the Walls (26), Mosque of the Three Aisles (27), Large House (29), Small Mosque (30, inside S), Mosque of the Sarcophagi (32, inside SW), Dated Tomb (1, just outside inner wall NE), Tomb of the Fluted Pillar (12, by House of Long Court).
- **Modern layer (p4/p8):** entrance gate + interpretation centre + car park at the **NE** of the property; old Malindi–Mombasa road along the north, Gede–Watamu road west. Arrival side is NE, not west.

## 4. Limitations (stated, not filled)

- No elevations/contours on any sheet: terrain heights, wall surviving heights, well depths and the sunken-court depth are **not** in this annex (research/field sources only; plan retains planning estimates flagged in §13 of the production plan).
- Wall circuits outside the Central Area rest on Kirkman's historic plan + handheld GNSS — line positions ±10–25 m; per-segment survival/height unsurveyed here.
- First Great Mosque, Fort, House in the Wall, SW Corner Structure, Dhow/Double Court houses, Three Aisles mosque: schematic footprints only (class C) — no interiors can be asserted from this annex.
- The two detail sheets cover the Central Area only; the southern/eastern between-walls band has no laser detail in this annex.
- Datum differs between sheets (Arc 1960 on detail sheets and p4; WGS 84 on p2/p3) — P2 georeferencing must pick one layout datum and state the shift; do not mix coordinates across sheets unconverted.

## 5. Effect on the production plan

Evidence justifies updating `GEDI_SPATIAL_PRODUCTION_PLAN.md`: footprint table (inner ring ≈345×325 m, outer ≈560×540 m), NE arrival/North Gate origin, two-great-mosques distinction, expanded named-feature inventory (p2 legend 1–36 adopted as the feature register seed), sunken courts as recurring type, dashed researched drainage alignment as the surface-trace authority, and per-feature confidence classes above. No research distinction or accepted decision is reversed; Phase-1 planning estimates are replaced by measured values where the annex provides them.
