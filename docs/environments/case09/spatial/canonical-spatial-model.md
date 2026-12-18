# Canonical Spatial Model & Architectural Reference: Hashima Island (Circa 2013)

## 1. Executive Summary & Authoritative Coordinate Frame
This canonical model defines the single authoritative coordinate system, building footprints, floor levels, ground elevations, and vertical circulation paths for Case 09: Hashima Island (端島・軍艦島), verified against the authoritative circa-2013 historical survey snapshot.

- **Origin $(0, 0, 0)$**: Central spine datum on the eastern crest of the main basaltic ridge.
- **Orientation**: $+X = \text{East}$ (Colliery Apron, Dorr Thickener, Dolphin Pier), $-X = \text{West}$ (Western Residential Towers, Canyon, Seawall).
- **North/South**: $+Z = \text{South}$ (Shaft 2, Brick Winding Hall, Lighthouse Beacon), $-Z = \text{North}$ (School 70, Block 65, Fifty Steps, Hashima Shrine).
- **Vertical Elevations**:
  - Marine Seawall & Industrial Apron Ground Datum: $y = 4.00\text{m}$.
  - Intermediate Residential Terraces (Bidamaba, Block 14/25): $y = 10.8\text{m} - 19.2\text{m}$.
  - Central Ridge Crest (Block 3 Forecourt, Block 2 Terrace): $y = 25.1\text{m} - 27.6\text{m}$.
  - Hashima Shrine Knoll (端島神社): $y = 28.40\text{m}$.
  - South Peak Lighthouse Beacon Overlook (灯台): $y = 34.20\text{m}$.
  - Twin Ridge Water Reservoirs (貯水槽): $y = 35.80\text{m}$.

---

## 2. Authoritative Primary Historical Sources
1. **Japan Time Atlas 3D Gunkanjima Survey** (`https://japantimeatlas.com/3d/gunkanjima`): Independent photogrammetric and laser-scan elevation measurements, structural state documentation circa 2010–2014.
2. **Simulating Silence / HashimaXR Production Database** (`https://simulating-silence.org/production/buildings/`): Architectural classification, story counts, building identities, and archival spatial relationships.
3. **Geospatial Information Authority of Japan (GSI)** (`https://maps.gsi.go.jp/`): High-resolution digital elevation models (DEM 5m/10m), coastal bathymetry, and seawall perimeter baselines.
4. **Cabinet Secretariat of Japan / UNESCO State of Conservation Report (Nov 29, 2019)** (`https://www.cas.go.jp/jp/sangyousekaiisan/seikaiisan_houkoku/pdf/191129/siryou_en04.pdf`): Structural damage survey, collapsed structure chronology, and masonry retaining wall inventory.
5. **Wikimedia Commons Archival Photographic Surveys**:
   - `File:Jigokudan-01.jpg` (May 4, 1992, Gohachiyasu1214): Documented view looking up Jigokudan from the lower street with Building 59 on the left, Building 57 in the center, and Building 16 on the right.
   - `File:Hashima076.jpg` (March 18, 2007, an.to/spot): Mid-terrace view of Jigokudan flight geometry climbing past the western bedrock face of Building 56.

---

## 3. Critical Historical Spatial Finding: Building 57 Structural State
- **Historical Identity**: Building 57 (57号棟, 宮ノ下職員社宅) was a 4-story reinforced concrete housing block with ground-floor pilotis shops built in 1939.
- **Surviving Condition Circa 2013**:
  - The Japan Time Atlas and UNESCO conservation datasets demonstrate that **Building 57 suffered total structural collapse prior to 2010**.
  - By 2013, the intact multi-story apartment block no longer existed. The site consisted of collapsed reinforced concrete floor slabs, foundation perimeters at $y = 4.0\text{m}$, exposed rubble scree, and retaining wall bases.
- **Architectural Reconciliation**:
  - Previous procedural generation incorrectly treated Building 57 as an intact 5-story building (`["57", "191502695", 5, 4]`), rendering solid walls and window spandrels directly through the Jigokudan stair corridor.
  - Reconciled model marks Building 57 as `["57", "191502695", 1, 4, "housing", true]` (`ruined = true`), clearing the impossible spatial collision and restoring the authentic historical path through the collapsed foundation terrace (Bidamaba).

---

## 4. Reconciled Stairway to Hell (Jigokudan 地獄段) Circulation
- **Flight 0 (Lower Street Canyon Approach)**:
  - From: $[-48.00, -93.00]$, $y = 4.00\text{m}$ (Lower western street in front of Building 59 & 16)
  - To: $[-33.40, -96.00]$, $y = 12.00\text{m}$ (Intermediate Landing 1 / Bidamaba terrace)
  - Width: $1.50\text{m}$ (pedestrian scale, authentic Showa concrete stringer flights)
  - Clearances: $> 2.39\text{m}$ from Building 16, $> 2.60\text{m}$ from Building 59. Zero collision.
- **Flight 1 (Bedrock Cliff Ascent)**:
  - From: $[-33.40, -96.00]$, $y = 12.00\text{m}$ (Bidamaba terrace)
  - To: $[-21.00, -83.50]$, $y = 20.20\text{m}$ (Intermediate Landing 2 / Cliff Viewing Terrace)
  - Width: $1.50\text{m}$
  - Clearances: Traverses the $2.28\text{m}$ rock gap between Building 16 northeast corner (`[-28.86, -89.78]`) and Building 56 southwest retaining wall (`[-26.74, -90.61]`) with balanced $> 1.12\text{m}$ centerline clearance ($+0.23\text{m}$ physical air clearance on both sides). Zero collision.
- **Flight 2 (Summit Knoll & Shrine Approach)**:
  - From: $[-21.00, -83.50]$, $y = 20.20\text{m}$ (Cliff Viewing Terrace)
  - To: $[-6.00, -75.50]$, $y = 28.40\text{m}$ (Shrine Sanctuary Arrival Terrace)
  - Width: $1.50\text{m}$
  - Clearances: $> 4.04\text{m}$ from the concrete Shrine dais box in `HashimaIndustrialAndLandmarks.tsx`. Connects directly to the 4 stone approach steps leading north into the Torii Gate at $Z = -81.69$.

---

## 5. Landing Terraces Specification
| Landing ID | Location $(X, Z)$ | Elevation $(y)$ | Dimensions $(rx \times rz)$ | Open Sides | Functional Role |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `jigo-entry-plaza` | $(-48.00, -93.00)$ | $4.00\text{m}$ | $1.8\text{m} \times 1.8\text{m}$ | N, S, E, W | Sea-level canyon entry plaza from Miyanoshita main street. |
| `jigo-mid1` | $(-33.40, -96.00)$ | $12.00\text{m}$ | $1.5\text{m} \times 1.5\text{m}$ | N, S, E, W | Bidamaba terrace overlooking collapsed Building 57 foundation field. |
| `jigo-mid2` | $(-21.00, -83.50)$ | $20.20\text{m}$ | $1.25\text{m} \times 1.25\text{m}$ | N, S, E, W | Cliffside turnaround terrace perched above the western gorge. |
| `jigo-shrine-sanctuary`| $(-6.00, -75.50)$ | $28.40\text{m}$ | $2.0\text{m} \times 2.0\text{m}$ | N, S, E, W | Summit arrival terrace in front of the Hashima Shrine Torii Gate. |

---

## 6. Automated Validation Metrics
- **Spatial Collision Suite** (`scripts/performance/hashima-spatial-collision.test.mjs`): **4/4 PASS (30.4ms)**
  - Intact building penetrations by flights: **0**
  - Intact building penetrations by landings: **0**
  - Floating foundation base anomalies: **0**
  - Flight-to-landing vertical elevation discrepancies: **0**
- **Circulation Traversal Suite** (`scripts/performance/hashima-circulation-tests.mjs`): **9/9 PASS (91.6ms)**
- **Interiors Traversal Suite** (`scripts/performance/hashima-interiors.test.mjs`): **17/17 PASS (190.5ms)**
- **TypeScript Static Compilation** (`npx tsc --noEmit`): **0 ERRORS**
