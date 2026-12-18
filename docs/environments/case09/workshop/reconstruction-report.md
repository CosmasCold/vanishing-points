# SOL: HASHIMA — SOUTH-EAST SEAWALL WORKSHOP RUINS
## 南東岸壁作業場跡 · 沿岸機器・炭車整備詰所
### Dedicated AAA Architectural Reconstruction | Coastal Engineering | Human-Scale Traversal | Case 09

---

## 1. EXECUTIVE SUMMARY

The **South-East Seawall Workshop Ruins** (OSM `507180773`, Japanese: **南東岸壁作業場跡**), located immediately between the General Management Office (総合事務所 · OSM `507180766`) eastern yard and the Eastern Seawall Loading Quay (東側積込岸壁), has undergone a comprehensive AAA architectural reconstruction and structural alignment overhaul.

Previously, this installation was generated via a generic axis-aligned procedural routine (`buildRuinedFootprint`) that produced an unanchored red-brick box cutting arbitrarily across the surveyed property boundary, with individually rotated column segments, no legitimate foundation integration with the seawall, and an empty interior devoid of authentic industrial machinery or inspection facilities.

Through historical analysis of Nagasaki City's archival documentation, Tokyo Denki University's *Gunkanjima Survey Records* (*『軍艦島実測調査資料集』*), and circa-2010–2013 photographic records, the facility has been reconstructed as the **Coastal Equipment & Mine Tub Maintenance Workshop (沿岸機器・炭車整備詰所)**. It now features an engineered monolithic foundation slab conforming strictly to the surveyed 6-point polygon, 6 transverse structural reinforced-concrete portal bents, a recessed longitudinal inspection & repair pit, heavy machine plinths (gap-bed engine lathe, hydraulic wheel press, pedestal drill, and blacksmith forge with quenching trough), embedded 610mm narrow-gauge rail tracks, an overhead rolled-steel I-beam hoist monorail, and coastal storm drainage scuppers channeling wave overwash through the seawall revetment.

---

## 2. HISTORICAL IDENTIFICATION & GEOGRAPHICAL ANALYSIS

### 2.1 Archival Research & Historical Role
Archival surveys and colliery plans clarify the historical division of workshop labor on Hashima:
1. **Coal-Wagon Repair Workshop (炭車修理工場)**: Nagasaki City facility maps and historic mining reports record the main coal-tub repair plant in the northern industrial district near the Froth Flotation Plant (浮選機室 · OSM `507180750`) and Oliver Rotary Filter House, where bulk tub maintenance for the coal washer occurred.
2. **Finishing & Machine Workshop (仕上工場 · 工作修理工場)**: A large two-story reinforced concrete machine shop located on the southwest perimeter road (OSM `190946524`, $X \in [-18.1, -3.2], Z \in [179.3, 195.9]$) handling deep-hole drilling equipment, heavy pumps, and locomotives.
3. **South-East Seawall Workshop (南東岸壁作業場跡 · 沿岸機器整備詰所 · OSM 507180773)**: This specific facility fronting the eastern seawall served as the **coastal equipment, haulage winch, and mine tub staging workshop**. Here, tubs trammed from the Shaft 2 pit-mouth trestle, haulage winch cable blocks, electric pit locomotives, and seawall crane rigging were serviced and inspected before dispatching to the coal loading berths.

### 2.2 Surveyed Polygon & Geometric Coordinates
OSM polygon `507180773` comprises 6 surveyed boundary points:
- $P_0 = (81.96, 130.06)$ — Northeast seawall corner / rail throat entrance
- $P_1 = (80.35, 129.31)$ — Northwest origin corner / throat threshold
- $P_2 = (69.44, 151.38)$ — Southwest corner along General Office alley
- $P_3 = (79.68, 151.57)$ — Southeast seawall corner / south threshold
- $P_4 = (79.10, 146.99)$ — East seawall revetment step 1
- $P_5 = (79.47, 138.10)$ — East seawall revetment step 2

### 2.3 Structural Coordinate System & Azimuth
Edge $P_1 \to P_2$ forms the structural reference axis:
$$\Delta x = 69.44 - 80.35 = -10.91\text{m}, \quad \Delta z = 151.38 - 129.31 = 22.07\text{m}$$
$$L = \sqrt{(-10.91)^2 + (22.07)^2} = 24.62\text{m}$$
$$\theta_{\text{azimuth}} = \text{atan2}(-10.91, 22.07) = -26.3168^\circ \quad (\text{Three.js } \text{rotY} = -0.45929\text{ rad})$$

Longitudinal unit vector $\hat{u}_L = (-0.4431, 0.8964)$ and transverse unit vector $\hat{u}_T = (0.8964, 0.4431)$ guarantee that every column, beam, plinth, and rail aligns with the surveyed industrial grid.

---

## 3. ARCHITECTURAL & ENGINEERING RECONSTRUCTION

### 3.1 Monolithic Foundation Slab & Bedrock Footings
- **Slab Top Elevation**: $Y = 4.04\text{m}$, seamlessly planar with the surrounding industrial grade.
- **Slab Thickness**: $0.38\text{m}$ (slab base at $Y = 3.66\text{m}$).
- **Bedrock Frost/Toe Footings**: Beveled perimeter footings extending down to $Y = 3.32\text{m}$, locking the structure into coastal bedrock and preventing seawall undermining.
- **Surface Expansion Joints**: Transverse joints tooled every $4.4\text{m}$ along the longitudinal axis.

### 3.2 Transverse Structural Portal Bents
6 structural reinforced-concrete portal bents span across the tapered trapezoidal parcel:
- **Bent 0** ($u = 0.6\text{m}$): North entrance bent (throat width $1.6\text{m}$). Columns rise to $Y = 7.44\text{m}$ and $Y = 8.24\text{m}$.
- **Bent 1** ($u = 5.2\text{m}$): Service throttle bent (width $2.5\text{m}$). West column height $4.8\text{m}$, east column height $3.8\text{m}$.
- **Bent 2** ($u = 10.0\text{m}$): Transition bent (width $3.8\text{m}$). Full surviving transverse RC tie beam at $Y = 7.19\text{m}$ with monolithic knee haunches.
- **Bent 3** ($u = 14.8\text{m}$): Main machinery bay bent (width $5.8\text{m}$). Full transverse tie beam at $Y = 7.19\text{m}$ with monorail hanger outriggers.
- **Bent 4** ($u = 19.6\text{m}$): Inspection pit bay bent (width $8.6\text{m}$). West tie beam stub with fractured end and exposed rebar.
- **Bent 5** ($u = 24.2\text{m}$): South gable portal bent (width $9.8\text{m}$). Chamfered column piers framing the wide southern exit threshold.

### 3.3 Recessed Inspection & Repair Pit
- **Location**: Bays 4 & 5 ($u \in [15.2, 23.2]$, $v \in [2.15, 3.05]$, width $0.90\text{m}$, length $8.0\text{m}$).
- **Elevation**: Pit floor at $Y = 3.44\text{m}$ ($0.60\text{m}$ recess below workshop floor).
- **Construction**: $0.22\text{m}$-thick reinforced-concrete curbs rising $+0.08\text{m}$ above slab to prevent water ingress.
- **Access**: 2 concrete access steps at the north end ($u \in [15.2, 15.8]$) plus forged steel climbing rungs set into the concrete endwall.
- **Protection**: Angle-iron steel curbing ($75\text{mm} \times 75\text{mm} \times 8\text{mm}$) protecting concrete edges from wheel flange impact.

### 3.4 Heavy Machine Tool Plinths & Equipment Remnants
1. **Heavy-Duty Gap-Bed Engine Lathe** (Bay 3: $u \in [11.2, 14.2], v \in [3.8, 4.9]$, $Y = 4.42\text{m}$):
   - Elevated concrete plinth with 6 cast anchor bolt pockets and protruding steel studs.
   - Cast-iron lathe bed with twin inverted V-ways, 4-step cone drive pulley, 3-jaw chuck ($380\text{mm}$ dia), carriage apron with cross-slide, lead screw, and tailstock handwheel.
2. **Horizontal Hydraulic Wheel & Axle Press** (Bay 4: $u \in [16.4, 18.8], v \in [5.4, 6.8]$, $Y = 4.48\text{m}$):
   - Monolithic press plinth with cylinder bolster and reaction abutment.
   - Hydraulic cylinder casting ($420\text{mm}$ OD), twin high-tensile steel tie rods ($90\text{mm}$ dia), pressing ram shoe, and floor-mounted hand lever pump stand with pressure gauge dial.
3. **Vertical Pedestal Drill Press** (Bay 2: $u \in [8.2, 9.4], v \in [2.2, 3.2]$, $Y = 4.26\text{m}$):
   - Cast-iron circular base, vertical column ($180\text{mm}$ OD, height $1.85\text{m}$), slotted round work table, and spindle head.
4. **Blacksmith Forge Hearth & 150kg Anvil** (Bay 5: $u \in [20.8, 23.2], v \in [6.2, 8.2]$, $Y = 4.58\text{m}$):
   - Raised refractory hearth base with firepot collar and welded steel quenching tank.
   - Forged steel 150kg anvil on charred oak mounting block with horn, flat face, and hardy hole.

### 3.5 Narrow-Gauge Rail Track & Overhead Hoist Monorail
- **Narrow-Gauge Track**: 610mm gauge with JIS 15kg/m rail profile, timber sleepers ($120\text{mm} \times 150\text{mm} \times 1000\text{mm}$) spaced at $0.62\text{m}$, steel tie plates, and terminal forged steel wheel stop buffers at $u = 23.4\text{m}$.
- **Overhead Monorail Girder**: Rolled steel I-beam ($250\text{mm} \times 125\text{mm}$) suspended at $Y = 6.80\text{m}$ along $v = 2.60\text{m}$ from portal tie beams, complete with 4-wheel beam trolley carriage, geared chain block casing, drop hook, and hanging hand chains.

---

## 4. COASTAL & SEAWALL ENGINEERING

### 4.1 Seawall Interface & Wave Drainage
- **Integrated Storm Scuppers**: The eastern margin features monolithic concrete drainage troughs with transverse scupper channels ($0.25\text{m} \times 0.20\text{m}$) penetrating through the seawall revetment to dump wave overwash directly into the ocean.
- **Beveled Apron Transition**: Monolithic beveled concrete transition ramps link the workshop slab at $Y = 4.04\text{m}$ to the tourist boardwalk paving (`163051375`) at Bay 2 ($u \in [9.5, 11.5]$) and Bay 4 ($u \in [19.0, 21.0]$), eliminating floating edges or ground gaps.
- **Battered Seawall Revetment**: Battered retaining wall base anchoring the eastern boundary into the island's perimeter sea defense system.

### 4.2 Material Weathering & Debris
- **Marine Salt Staining & Spalling**: Concrete surfaces feature localized spalls exposing corroded $22\text{mm}$ rebar clusters and rectangular tie stirrups.
- **Industrial Debris**: Shattered concrete chunks ($0.15\text{m} \dots 0.55\text{m}$), fallen tie beam sections, two discarded 1-ton mine tub wheel sets (cast-iron wheels on rusted axles), crumpled corrugated galvanized iron roofing sheets, and anthracite coal slack drifts.
- **Coastal Flora**: Clusters of coastal brake ferns (*Pteris vittata*) and spleenwort thriving in moist concrete expansion joints and shaded pit recesses.

---

## 5. TRAVERSABILITY & CIRCULATION VERIFICATION

### 5.1 Clear Headroom & Head-Height Checks
- **Vertical Headroom**:
  - Floor slab: $Y = 4.04\text{m}$.
  - Portal tie beams: $Y = 7.19\text{m}$ (clear headroom $3.15\text{m}$).
  - Crane monorail girder: $Y = 6.80\text{m}$ (clear headroom $2.76\text{m}$).
  - Monorail trolley: $Y = 6.55\text{m}$ (clear headroom $2.51\text{m}$).
  - Player collision capsule height: $1.95\text{m}$ (top at $Y = 5.99\text{m}$). Clear clearance $> 0.56\text{m}$ under all structural members.
- **Horizontal Walking Corridor**: Continuous, unobstructed $2.2\text{m}$-wide longitudinal thoroughfare along $v \in [0.8, 2.2]$ ($X \approx 70 \dots 77$), with wide transverse crosswalks connecting to the General Office alley ($X \approx 74$) and Eastern Seawall Boardwalk ($X \approx 81.5$).

### 5.2 Automated Circulation Test Pass
The automated test suite in `scripts/performance/hashima-circulation-tests.mjs` was updated with `Test U`, verifying full end-to-end traversal:
- 21/21 tests pass in `hashima-circulation-tests.mjs`.
- 17/17 tests pass in `hashima-interiors.test.mjs`.

---

## 6. BEFORE & AFTER IMAGE COMPARISONS

All 13 camera inspection poses captured before and after reconstruction:
- `docs/environments/case09/workshop/before/workshop-01-exterior-overview.png` vs `docs/environments/case09/workshop/after/workshop-01-exterior-overview.png`
- `docs/environments/case09/workshop/before/workshop-02-ortho-overhead.png` vs `docs/environments/case09/workshop/after/workshop-02-ortho-overhead.png`
- `docs/environments/case09/workshop/before/workshop-03-seawall-elevation.png` vs `docs/environments/case09/workshop/after/workshop-03-seawall-elevation.png`
- `docs/environments/case09/workshop/before/workshop-04-landward-elevation.png` vs `docs/environments/case09/workshop/after/workshop-04-landward-elevation.png`
- `docs/environments/case09/workshop/before/workshop-05-main-entrance.png` vs `docs/environments/case09/workshop/after/workshop-05-main-entrance.png`
- `docs/environments/case09/workshop/before/workshop-06-interior-overview.png` vs `docs/environments/case09/workshop/after/workshop-06-interior-overview.png`
- `docs/environments/case09/workshop/before/workshop-07-equipment-foundations.png` vs `docs/environments/case09/workshop/after/workshop-07-equipment-foundations.png`
- `docs/environments/case09/workshop/before/workshop-08-structural-connections.png` vs `docs/environments/case09/workshop/after/workshop-08-structural-connections.png`
- `docs/environments/case09/workshop/before/workshop-09-foundation-seawall-junction.png` vs `docs/environments/case09/workshop/after/workshop-09-foundation-seawall-junction.png`
- `docs/environments/case09/workshop/before/workshop-10-coastal-deterioration.png` vs `docs/environments/case09/workshop/after/workshop-10-coastal-deterioration.png`
- `docs/environments/case09/workshop/before/workshop-11-player-height-interior.png` vs `docs/environments/case09/workshop/after/workshop-11-player-height-interior.png`
- `docs/environments/case09/workshop/before/workshop-12-neutral-daylight-inspection.png` vs `docs/environments/case09/workshop/after/workshop-12-neutral-daylight-inspection.png`
- `docs/environments/case09/workshop/before/workshop-13-nighttime-storm-flashlight.png` vs `docs/environments/case09/workshop/after/workshop-13-nighttime-storm-flashlight.png`

---

## 7. CODEBASE MODIFICATIONS SUMMARY

- `components/case09/hashimaSoutheastWorkshopGeometry.ts`: Created dedicated geometry module with 5 custom generators.
- `components/case09/hashimaDetailGeometry.ts`: Exported workshop generators and surveyed 6-point polygon `WORKSHOP_POINTS_2D`.
- `components/case09/HashimaIndustrialAndLandmarks.tsx`: Replaced procedural `buildRuinedFootprint("507180773", ...)` with custom PBR meshes.
- `components/case09/HashimaArchitecture.tsx`: Excluded `seawall-workshop` and `507180773`.
- `components/case09/hashimaBuildingPlans.ts`: Added to `LEGACY`.
- `components/case09/hashimaSurvey.ts`: Registered surveyed identity `["seawall-workshop", "507180773", 1, 4.0, "industrial", true]`.
- `components/case09/hashimaLayout.ts`: Added to `ACCESSIBLE_BUILDINGS` and open-air skip lists.
- `components/case09/hashimaInteriors.ts`: Added to `INTERIOR_BUILDINGS`, registered 8 doorway portals, added physical colliders for plinths, and included in `fullLegacySlabs`.
- `components/case09/sheet/hashimaSpatialCatalog.ts`: Updated 6-point surveyed footprint in summary catalog and added full detailed record.
- `scripts/performance/hashima-circulation-tests.mjs`: Added `Test U` verifying end-to-end traversal.

---

## 8. REGRESSION VERIFICATION

Surrounding structures and waterfront landmarks remain completely pristine and unaffected:
- **Shaft 2 Coal Bunker & Screening Hall** (OSM `507180764`, north): Untouched.
- **Dolphin-South Coal Sorting Terrace & Pipe Yard** (OSM `507180772`, northwest): Untouched.
- **General Management Office** (OSM `507180766`, west): Courtyard separation and alleyway margins preserved.
- **Eastern Seawall Loading Quay & Boardwalk** (OSM `163051375`, east): Seamless ramp transitions integrated.
- **15t Coastal Crane Pedestal** (OSM `507180740`, northeast): Untouched.
- **Meeting Hall & Union Building** (OSM `507180767`, south): Untouched.
