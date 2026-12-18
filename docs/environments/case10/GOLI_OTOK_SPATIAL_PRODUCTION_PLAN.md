# Case 10 — Goli Otok, Croatia: Spatial Production Plan

**Canonical identity:** `case-10` · `goli-otok` · `case-10-arrival`  
**Primary reference:** `docs/environments/case10/GOLI_OTOK_RESEARCH.md`  
**Status:** Phase 1 — Spatial Production Plan & Registration (pre-blockout)

---

## A. Playable Geography & Scale

- **Whole island (context):** Goli Otok covers **4.54 km²** with **14.3 km** of coastline, rising to **227 m** at Glavina. Attempting to build every square metre at full detail is unnecessary and counterproductive; the eastern/northern cliff coasts (~200 m sheer limestone running ~4 km) are naturally inaccessible and function as **boundary/distant landscape**.
- **Playable footprint:** Focus interactive terrain and architecture on the **south-western sheltered sector** (~900 × 700 m core playable basin, nested inside a 2.5 × 2.5 km island-and-sea terrain mesh with **Sveti Grgur** visible across the channel to the west as greener distant scenery):
  1. **Tatinja Cove & Harbour Landing (SW coast, origin / arrival datum):** Sheltered bay where the makeshift summer 1949 landing stage and later developed stone harbour works sit.
  2. **Lower & Upper Compound Terraces (SW slopes above harbour):** Prisoner-built stone terraces stepping up the barren karst slope.
  3. **Inland Quarry Benches & Haul Spine:** Limestone extraction benches cut into the karst interior, linked back to Tatinja harbour by the documented road network.
  4. **Distant / Boundary Scenery:** Northern and eastern ~200 m bura-scoured cliffs, Glavina summit ridge (227 m), surrounding Kvarner Gulf sea (30–100+ m depth), and neighbouring Sveti Grgur island.
- **Coordinate convention (planned for P2):** Project origin `(0, 0)` at the **Tatinja harbour landing threshold** (`y = 0` at mean sea level / quay datum; `+X` east inland, `+Z` south, `-Z` north toward the upper terraces and Glavina ridge, matching the shared `TerrainLocomotion` convention).

---

## B. Historical Site Organization & Period Separation

Documented phases must remain **physically distinguishable** and must never be collapsed into one undifferentiated layout:

1. **1949–1956 Camp Period ("Old Wire" / *Stara žica*):**
   - Centered initially at **Tatinja cove**, beginning with shipped mainland timber barracks enclosed by barbed-wire perimeters, erected before the first political prisoners arrived.
   - Progressive expansion up the SW slope as prisoner numbers grew, transitioning from timber barracks to prisoner-quarried local limestone walls, workshops, and early camp-enterprise structures.
   - Readable in-world as **foundation traces, timber-post footings, low dry-stone/wire perimeter alignments, and early terraced pads** distinct from later concrete/masonry prison blocks.
2. **1956–1988 Prison Period (KPD Rab–Goli Otok / SUP Penal Institution):**
   - Reorganized into a walled penal-industrial complex where industrial production (stone processing, workshops, plants) continued alongside administrative, kitchen, infirmary, and guard infrastructure.
   - Readable in-world as **walled compound enclosures, heavier mortared limestone and concrete-framed workshop shells, administrative blocks, and developed harbour quay works**.
3. **Post-1988 Abandonment:**
   - Roofless or decaying shells exposed to salt spray and severe **bura** wind erosion; no invented military ordnance or minefields (explicitly unrecorded in consulted sources).

---

## C. Major Landmarks (Documented vs. Inferred)

| Landmark / Zone | Period | Status | Notes |
| --- | --- | --- | --- |
| **Tatinja Cove & Harbour Quay** | 1949 / 1956+ | **Documented** | Primary sheltered SW landing stage (1949) and developed stone harbour works. |
| **Old Wire (*Stara žica*) Perimeter** | 1949–1956 | **Documented (general zone)** | Initial Tatinja cove fenced timber-barrack zone; exact barrack footprints unmapped in dossier. |
| **Prisoner-Built Road Network (~12 km)** | 1949–1988 | **Documented** | Connective limestone haul/service spine linking harbour, compounds, coves, and quarries. |
| **Compound Terraces & Walled Enclosures** | 1949–1988 | **Documented (tiered)** | Stepped SW slope compounds; individual building-by-building inventories remain **inferred/provisional** pending detailed survey sheets. |
| **Limestone Quarry Benches** | 1949–1988 | **Documented** | Inland extraction cuts supplying stone for camp/prison construction and industry. |
| **Workshop / Industrial Shells & Administration** | 1956–1988 | **Documented (functional class)** | Surviving stone/concrete shells; exact room subdivisions **inferred** until architectural plans are acquired. |
| **Northern/Eastern ~200 m Cliff Chain & Glavina (227 m)** | Natural | **Documented** | Natural coastal barrier and island high point; non-traversable boundary terrain. |

---

## D. Terrain & Environment

- **Karst Limestone:** Pale, fractured, high-albedo Mediterranean karst with thin/absent soil, stepped bedding planes, and exposed bedrock ridges; no natural freshwater springs or wells on-island (all water shipped in — a defining logistical constraint).
- **Coastal Cliffs & Shoreline:** Steep, sheer ~200 m limestone cliffs on the northern and eastern shores; gentler terraced limestone shore at Tatinja cove on the sheltered SW coast.
- **Vegetation & Bura Exposure:** Very sparse, wind-pruned Mediterranean *macchia* and dry scrub in sheltered pockets; bare, wind-scoured rock on bura-exposed ridges (contrasting with visibly greener Sveti Grgur across the channel).
- **Quarry Scars & Roads:** Sharp cut benches, talus/spoil heaps, and crushed-limestone haul roads cutting across the SW slope.
- **Atmosphere:** Harsh maritime clarity or overcast Adriatic squall/bura twilight lighting (distinct from Gedi's humid coastal forest), preserving the shared `SharedPostProcessing` and `UnifiedLocomotion` standards.

---

## E. Traversal Plan

- **Shared Controller:** `terrain` (`TerrainLocomotion` + `AdvancedLocomotion`), `water: "none"` initially (coastal shoreline boundary; shallow wading or cliff fall boundaries handled by shared `traversalStandard`), `climb: false` in Phase 1 (potential future ladder/stair access in quarry benches or two-storey prison shells).
- **Arrival & Spine:** Investigator arrives at **Tatinja harbour quay** (`case-10-arrival`), following the prisoner-built limestone road upward through the **Old Wire (*Stara žica*) lower terrace** → **walled 1956–1988 workshop/administrative compounds** → **inland quarry benches**.
- **Difficult Terrain & Restrictions:**
  - Steep karst talus and quarry spoil slopes (governed by shared `slope` thresholds in `traversalStandard.ts`).
  - Northern/eastern cliff edges and deep-water sea perimeter act as physical/traversal boundaries.
  - Interior exploration will focus on stabilized ruined workshop/administrative shells in later phases; unstable collapsed upper floors remain inaccessible until justified by survey data.

---

## F. Evidence, Provenance & Confidence Register

| Spatial Feature | Primary Source | Confidence | Open Uncertainty |
| --- | --- | --- | --- |
| Island area (4.54 km²), coastline (14.3 km), Glavina (227 m), ~200 m N/E cliffs | Island geography monograph; `GOLI_OTOK_RESEARCH.md` | **HIGH** | Exact micro-topography requires DEM/contour acquisition in P2. |
| Tatinja cove landing (1949) & SW harbour location | "Ante Zemljar" Association; *Prostor* 25 (2021) | **HIGH** | Exact pier lengths and mooring bollards across phases. |
| ~12 km road network & quarry-to-harbour spine | "Ante Zemljar" Association; *Labor History* (2023) | **HIGH** | Exact road centerline coordinates need aerial/topographic tracing. |
| 1949–1956 *Stara žica* vs. 1956–1988 walled prison phasing | *Labor History* (2023); *Prostor* 25 (2021) | **HIGH** | Exact per-building footprints, room counts, and interior partitions. |
| Absence of natural freshwater (shipped-in supply) | Island geography monograph | **HIGH** | Locations/capacities of harbour cisterns and storage tanks. |
| Post-1956 prisoner counts & specific workshop machinery | `GOLI_OTOK_RESEARCH.md` §7 | **LOW / UNRESOLVED** | Must remain unfabricated until primary records are consulted. |
