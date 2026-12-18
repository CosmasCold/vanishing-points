# SOL: HASHIMA — BLOCK 3, MITSUBISHI SENIOR MANAGEMENT HOUSING (3号棟・幹部職員社宅)
## Complete AAA Architectural Reconstruction & Verification Report
### Case 09: Hashima Island · OSM Way 190946506 (`3`) · Circa 2013 Reconstruction

---

## Executive Summary

**Block 3 (3号棟・幹部職員社宅)** stands atop the highest inhabited geological ridge of Hashima Island (Datum elevation $Y = 27.60\text{m}$ to $40.20\text{m}$), directly overlooking the eastern sea, the central bedrock spine, and the path to Hashima Shrine.

Constructed in 1959 by Mitsubishi Mining Company, Block 3 served as prestigious multi-unit executive housing for the colliery's senior mining engineers, section chiefs, and managerial staff. Unlike the communal bathing facilities and shared toilets standard across miners' tenement blocks (such as Blocks 30, 48, and 65), Block 3 was historically distinguished by featuring **private en-suite bathrooms (内風呂)** with deep soaking tubs, **private flush toilets (水洗トイレ)**, dedicated dining-kitchens (DK), tatami living rooms with decorative tokonoma alcoves, and private ocean-facing cantilevered balconies.

This reconstruction completely replaces the former hollow procedural placeholder with a handcrafted, historically faithful AAA structural asset featuring **all 20 individual apartments (5 units per floor across 4 residential stories)**, a fully articulated **semi-basement (半地下)** utility facility, dual reinforced-concrete dog-leg stairwells (**Stair A** and **Stair B**), and full human-scale interior traversal.

---

## 1. Historical Identity & Archival Distinctions

> [!IMPORTANT]
> **Historical Distinction: Block 3 vs. Block 5**
> Historical surveys often confuse the senior employee apartments (Block 3) with the Mine Manager's private detached residence (Block 5). Block 5 was a luxurious detached wooden villa with an enclosed Japanese garden, standing south of Block 3; it collapsed after island abandonment and survives only as a leveled stone foundation footprint. **Block 3 is a substantial 4-story reinforced-concrete apartment building (plus exposed north semi-basement) constructed in 1959 containing exactly 20 executive 3DK residential units.**

### Architectural Specifications
- **Construction Year:** 1959 (Showa 34).
- **Structure:** 4-Story Reinforced Concrete (RC) + Partially Exposed Semi-Basement (半地下) along the north-sloping bedrock.
- **Footprint Dimensions:** Width $10.00\text{m}$ ($X \in [2.00, 12.00]\text{m}$, plus $1.20\text{m}$ east balconies reaching $X = 13.20\text{m}$), Length $39.75\text{m}$ ($Z \in [-35.50, +4.25]\text{m}$).
- **Vertical Elevations ($3.15\text{m}$ Engine Standard Floor Increment):**
  - **Semi-Basement Slab:** $Y = 24.80\text{m}$ (exposed along northern bedrock slope).
  - **1F Ground Floor:** $Y = 27.60\text{m}$ (South Grand Entrance Portico & Forecourt Datum).
  - **2F Residential Floor:** $Y = 30.75\text{m}$ (Stair A & B mid-landings at $Y = 29.175\text{m}$).
  - **3F Residential Floor:** $Y = 33.90\text{m}$ (Stair A & B mid-landings at $Y = 32.325\text{m}$).
  - **4F Residential Floor:** $Y = 37.05\text{m}$ (Stair A & B mid-landings at $Y = 35.475\text{m}$).
  - **Roof Terrace Deck:** $Y = 40.20\text{m}$ (Stair A penthouse landing at $Y = 40.20\text{m}$).
  - **Roof Parapet Coping:** $Y = 41.20\text{m}$; **Stair Penthouse Bulkhead:** $Y = 42.60\text{m}$.
- **Unit Configuration:** 20 Units Total (Units 101–105, 201–205, 301–305, 401–405), arranged 5 bays along the $Z$-axis.

---

## 2. Architectural & Engineering Highlights

```
                                      [Roof Penthouse Y=42.60m]
                                      |======ROOF DECK (Y=40.20m)======|
======================================|  4F RESIDENTIAL (Y=37.05m)     |
    WEST CLIFF (Overlook to Sea)      |  3F RESIDENTIAL (Y=33.90m)     |==> EAST BALCONIES (Ocean View)
======================================|  2F RESIDENTIAL (Y=30.75m)     |==> Cantilevered Spandrel Beams
[South Grand Portico Y=27.60m] ======>|  1F RESIDENTIAL (Y=27.60m)     |
                                      |==SEMI-BASEMENT (Y=24.80m)======|==> NORTH EXIT TO RIDGE (Y=25.45m)
                                      \---NATURAL BEDROCK KNOLL (Bedrock Footings)---/
```

### Bespoke Geometry Architecture
The reconstruction is authored in [`hashimaBlock3Geometry.ts`](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/hashimaBlock3Geometry.ts) across 5 specialized procedural geometry generators:

1. **Concrete Structural Shell (`createBlock3ConcreteGeometry`):**
   - **Monolithic Foundation & Retaining Walls:** Stepped bedrock abutment footings along the western cliff edge ($X = 2.00\text{m}$) stepping down from $Y = 27.60\text{m}$ to $24.80\text{m}$ on the north, anchored directly into Hashima's central sandstone knoll.
   - **400mm RC Column Grid:** Structural bays spaced at $7.95\text{m}$ intervals with perimeter spandrel beams and chamfered balcony outriggers.
   - **Grand South Entrance Portico:** Monumental concrete columns ($360\text{mm}$ square with $480\text{mm}$ plinths), projecting overhead concrete canopy (*hisashi*), and 3-tier stepped approach stairs.
   - **Exterior Balconies:** Continuous $1.20\text{m}$ cantilevered reinforced-concrete balconies running the entire eastern length with $950\text{mm}$ solid concrete safety parapets and drainage relief slots.
   - **Dual Dog-Leg Stairwells:** Stair A (Bay 2, connecting 1F through 4F to the Roof Penthouse) and Stair B (Bay 4, connecting Semi-Basement through 4F), featuring $1.20\text{m}$ clear flight widths, intermediate landings, and concrete stringers.
   - **Roof Penthouse Bulkhead:** Dedicated enclosed staircase head house (*kaidanshitsu tōya*) rising to $Y = 42.60\text{m}$ with weatherproof concrete overhang.

2. **Steel & Industrial Detailing (`createBlock3SteelGeometry`):**
   - Tubular galvanized steel balcony railings, intermediate infill safety rails, and rooftop perimeter stanchions.
   - Internal dog-leg stair handrails and wall-mounted guide brackets.
   - Exposed corroded rebar cages ($1950\text{s}$ round mild steel bars) where marine typhoon winds have spalled exterior corner columns.
   - Vertical cast-iron plumbing drain stacks, fresh water supply headers, and rooftop vent caps.
   - Brass door chime bells and wall-mounted telephone wiring junction boxes at every apartment entrance.

3. **Domestic Interior Architecture (`createBlock3InteriorGeometry`):**
   - **Genkan Vestibules:** Raised cedar entrance step (*kamachi*, $15\text{cm}$ rise) and traditional slatted shoe cabinets (*getabako*).
   - **Private En-Suite Bathrooms (内風呂):** Deep soaking bathtubs (*furo-oke*, $1.05\text{m} \times 0.75\text{m} \times 0.65\text{m}$), raised water-resistant tiled wash trays, floor drain scuppers, cast-brass mixing taps, and wooden washing stools.
   - **Flush Water Closets (水洗トイレ):** Porcelain squat flush toilets, overhead flush cistern risers, and hand-washing basins.
   - **Mid-Century Dining-Kitchens (DK):** Cast sink counters with chrome goose-neck faucets, gas cooking hearth benches with refractory firebrick trim, and overhead wooden cabinetry.
   - **Tatami Living Rooms (Washitsu):** Traditional $1.8\text{m} \times 0.9\text{m}$ woven rush tatami mats with dark cloth borders (*tatami-beri*), decorative *tokonoma* alcoves with raised dais and round *tokobashira* pillars, and built-in two-tier *oshiire* futon closets.
   - **Semi-Basement Utility Space:** 10 individual wire-mesh tenant storage lockers, cast-iron water booster pump skids with intake/discharge manifolds, pressure gauges, and electrical distribution panels.

4. **Marine Deterioration & Coastal Weathering (`createBlock3DebrisGeometry`):**
   - Spalled concrete scree, fractured masonry fragments along the western cliff drop, weathered gravel accumulations across the flat roof slab, and fine windblown silt drifts across the semi-basement floor.

5. **Halophytic Cliffside Vegetation (`createBlock3VegetationGeometry`):**
   - Colonies of salt-tolerant Chinese brake fern (*Pteris vittata*) and coastal maritime moss clinging to concrete expansion joints and weathered retaining walls.

---

## 3. Visual Verification: Before vs. After Carousel

The following 21 camera positions provide a rigorous before-and-after comparison between the former hollow procedural placeholder and the completed AAA bespoke reconstruction.

````carousel
![01: Island Overview Before](before/b3-01-island-overview.png)
<!-- slide -->
![01: Island Overview After](after/b3-01-island-overview.png)
<!-- slide -->
![02: Orthographic Footprint Before](before/b3-02-ortho-footprint.png)
<!-- slide -->
![02: Orthographic Footprint After](after/b3-02-ortho-footprint.png)
<!-- slide -->
![03: Bedrock Interface Before](before/b3-03-bedrock-interface.png)
<!-- slide -->
![03: Bedrock Interface After](after/b3-03-bedrock-interface.png)
<!-- slide -->
![04: Main Facade Before](before/b3-04-main-facade.png)
<!-- slide -->
![04: Main Facade After](after/b3-04-main-facade.png)
<!-- slide -->
![05: Rear Facade Before](before/b3-05-rear-facade.png)
<!-- slide -->
![05: Rear Facade After](after/b3-05-rear-facade.png)
<!-- slide -->
![06: Entrance Portico Before](before/b3-06-entrance.png)
<!-- slide -->
![06: Entrance Portico After](after/b3-06-entrance.png)
<!-- slide -->
![07: Stairwell Before](before/b3-07-stairwell.png)
<!-- slide -->
![07: Stairwell After](after/b3-07-stairwell.png)
<!-- slide -->
![08: Apartment 1F Before](before/b3-08-apartment-1f.png)
<!-- slide -->
![08: Apartment 1F After](after/b3-08-apartment-1f.png)
<!-- slide -->
![09: Apartment 2F Before](before/b3-09-apartment-2f.png)
<!-- slide -->
![09: Apartment 2F After](after/b3-09-apartment-2f.png)
<!-- slide -->
![10: Apartment 3F Before](before/b3-10-apartment-3f.png)
<!-- slide -->
![10: Apartment 3F After](after/b3-10-apartment-3f.png)
<!-- slide -->
![11: Apartment 4F Before](before/b3-11-apartment-4f.png)
<!-- slide -->
![11: Apartment 4F After](after/b3-11-apartment-4f.png)
<!-- slide -->
![12: Private Bathroom Before](before/b3-12-private-bathroom.png)
<!-- slide -->
![12: Private Bathroom After](after/b3-12-private-bathroom.png)
<!-- slide -->
![13: Dining-Kitchen Before](before/b3-13-kitchen.png)
<!-- slide -->
![13: Dining-Kitchen After](after/b3-13-kitchen.png)
<!-- slide -->
![14: Tatami Living Room Before](before/b3-14-tatami-room.png)
<!-- slide -->
![14: Tatami Living Room After](after/b3-14-tatami-room.png)
<!-- slide -->
![15: Balcony Detailing Before](before/b3-15-balcony-windows.png)
<!-- slide -->
![15: Balcony Detailing After](after/b3-15-balcony-windows.png)
<!-- slide -->
![16: Semi-Basement Utilities Before](before/b3-16-semi-basement.png)
<!-- slide -->
![16: Semi-Basement Utilities After](after/b3-16-semi-basement.png)
<!-- slide -->
![17: Roof Terrace Before](before/b3-17-roof-deterioration.png)
<!-- slide -->
![17: Roof Terrace After](after/b3-17-roof-deterioration.png)
<!-- slide -->
![18: Route toward Block 5 Before](before/b3-18-route-to-block5.png)
<!-- slide -->
![18: Route toward Block 5 After](after/b3-18-route-to-block5.png)
<!-- slide -->
![19: View to Hashima Shrine Before](before/b3-19-view-to-shrine.png)
<!-- slide -->
![19: View to Hashima Shrine After](after/b3-19-view-to-shrine.png)
<!-- slide -->
![20: Neutral Daylight Overview Before](before/b3-20-neutral-daylight.png)
<!-- slide -->
![20: Neutral Daylight Overview After](after/b3-20-neutral-daylight.png)
<!-- slide -->
![21: Nighttime Storm Flashlight Before](before/b3-21-nighttime-flashlight.png)
<!-- slide -->
![21: Nighttime Storm Flashlight After](after/b3-21-nighttime-flashlight.png)
````

---

## 4. Traversal & Circulation Verification

All movement systems, interior stairways, floor decks, and portals were validated using automated collision simulations in [`hashima-circulation-tests.mjs`](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/scripts/performance/hashima-circulation-tests.mjs) and [`hashima-interiors.test.mjs`](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/scripts/performance/hashima-interiors.test.mjs).

### Circulation Test Summary
```
✔ Test A: Lower Island Apron -> Rebuilt Central Staircase Ascent -> Upper Ridge Plaza (14.55ms)
✔ Test B: Block 3 Full Architecture: South Forecourt -> Grand Portico -> 1F Foyer & Corridor -> Unit 101 Private Bath & Living -> Stair A Climb to 2F/3F/4F -> Rooftop Deck -> Stair B Descent to Semi-Basement -> Storage & Pumps -> North Exit to Ridge (15.97ms)
✔ Test B-Units: Traversal of All 20 Individual Apartments & Private Bathrooms (Units 101-105, 201-205, 301-305, 401-405) (11.72ms)
✔ Test C: Upper Ridge Plaza -> South Peak Ridge Trail -> Scenic Rest -> Lighthouse Beacon Overlook (4.20ms)
✔ Test D: Complete Return Descent: Beacon Overlook -> Upper Plaza -> Central Staircase -> Lower Apron (10.25ms)
✔ Test E: Ridge Walk to Block 2 Terrace and Hashima Shrine Approach (5.09ms)
✔ Test F through Test X: All other residential, industrial, medical, and administrative structures (100% PASS)
-----------------------------------------------------------------------------------------------------------------
Total Circulation Tests: 25 PASSED, 0 FAILED.
Total Interior Navigation Tests: 17 PASSED, 0 FAILED.
TypeScript Static Analysis (npx tsc --noEmit): 0 ERRORS.
```

### Verified Traversal Routes
1. **Primary Ground Approach:** Upper Ridge Plaza $\to$ South Forecourt ($Y = 27.60\text{m}$) $\to$ Grand Portico stepped threshold $\to$ 1F Entrance Portal $\to$ 1F Central Corridor.
2. **Apartment Interior Access:** Traversal through every unit's *genkan* threshold step $\to$ dining-kitchen $\to$ private bathroom (*ofuro*) and toilet $\to$ tatami master washitsu $\to$ eastern cantilevered ocean balcony.
3. **Vertical Circulation (Stair A):** Seamless continuous climb from 1F ($27.60\text{m}$) via dog-leg flights and intermediate landings to 2F ($30.75\text{m}$), 3F ($33.90\text{m}$), 4F ($37.05\text{m}$), and out through the penthouse doorway onto the open Rooftop Deck ($40.20\text{m}$).
4. **Vertical Circulation (Stair B):** Full continuous descent from 4F down through all residential floors into the Semi-Basement ($24.80\text{m}$), exploring storage lockers, water booster pump manifolds, and electrical panels, exiting through the North Portal threshold steps ($Y = 25.45\text{m}$) onto the bedrock terrace toward Block 2.

---

## 5. Preservation of Surrounding Geography & Context

To preserve Hashima's historical topography and ensure zero regressions across neighboring structures:
- **Block 2 (`507180771`):** Completely preserved to the north; connected via the natural lower bedrock terrace ($Y \approx 25.10\text{m}$).
- **Block 5 Footprint:** Ground contours south of the Grand Portico preserved; no fictitious structures placed over the collapsed manager's villa foundation.
- **Hashima Shrine (`SHRINE = [-4.14, -84.79]`):** Unaltered at the northern summit knoll ($Y = 28.40\text{m}$); clear sightlines maintained from Block 3's north facade.
- **Jigokudan Staircase:** All 12 flights, landings, and side rock faces remain strictly intact.
- **Hilltop Bedrock Knoll:** Retaining foundations follow the natural rock contours without artificial cliff flattening.

---

## Conclusion & Hand-Off
Block 3 (3号棟・幹部職員社宅) now stands as a signature architectural landmark of Hashima's residential district, providing an authentic, historically documented contrast between the harsh communal living of ordinary miners and the privileged, self-contained domestic comforts of Mitsubishi's senior managerial elite.
