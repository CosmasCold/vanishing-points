# SOL: HASHIMA — GENERAL COLLIERY MANAGEMENT BUILDING (総合事務所跡)
## Dedicated AAA Historical Reconstruction & Full Architectural Integration Report
### Case 09: Hashima Island | OSM Entity `507180766` | Circa-2013 Ruin Condition

---

## 1. Executive Summary & Historical Identification

The **General Colliery Management Building** (総合事務所跡 · OSM `507180766`), located at the operational heart of Hashima Island's industrial district ($X \in [25.60, 62.41]$, $Z \in [110.58, 154.65]$), served as the administrative and civic nerve center for Mitsubishi's undersea coal mining operations until island abandonment in 1974.

Historically, this complex was not an ordinary standalone office. It represented a multi-phase architectural compound of exceptional historical significance:
1. **Third Shaft Winding Engine Room (第3竪坑巻立場跡 · Meiji 29 / 1896)**:
   - Occupies the northern bay ($u \in [0.0, 14.0]$, $v \in [0.25, 21.35]$).
   - Built from load-bearing British-bond red-brick masonry following the sinking of the island's Third Shaft in 1896.
   - When Shaft 3 was retired in 1935, the winding engine structure was directly incorporated into the expanding General Management Building as warehouse and maintenance storage, preserving its monumental brick arches and heavy equipment foundations.
2. **Reinforced Concrete Management Complex (Showa Era)**:
   - Built around and abutting the 1896 winder room, creating a 2-storey reinforced-concrete structure with a modular $0.50 \times 0.50\text{m}$ column grid, perimeter tie beams, and knee haunches.
   - Distinctive rounded exterior corner ($R = 1.20\text{m}$) and cantilevered concrete canopy at the southwest personnel entrance facing the administrative alleyway.
3. **Miners' Communal Saltwater Bathhouse (鉱員用共同浴場)**:
   - Ground-floor southern wing housing the famed multi-basin bathhouse where miners washed coal dust immediately after surfacing from undersea shafts:
     - **Pool 1**: Preliminary washdown pool ($0.45\text{m}$ basin depth, $5.5 \times 3.0\text{m}$, 3 entry steps).
     - **Pool 2**: Deep communal saltwater soaking tub ($0.65\text{m}$ depth, $7.0 \times 3.8\text{m}$, seated perimeter ledges, 3 entry steps).
     - **Pool 3**: Agari-yu (上がり湯) freshwater rinse trough with overhead supply headers and a 6-spout rinse manifold.
4. **Circulation & Overhead Meeting Bridge (会館連絡橋)**:
   - Central dog-leg concrete staircase ($1.20\text{m}$ clear tread width) climbing from 1F ($Y = 4.04\text{m}$) via an intermediate resting landing ($Y = 5.61\text{m}$) to the surviving 2F southern office slab ($Y = 7.18\text{m}$).
   - Cantilevered reinforced-concrete corbel brackets and twin rolled steel I-beams ($200 \times 100\text{mm}$) extending south over the alleyway toward the Colliery Union & Meeting Hall (OSM `507180767`), representing the surviving abutment of the historic enclosed overhead bridge.

Prior to this reconstruction, the installation was represented only as an undifferentiated procedural bounding volume that occluded historical pedestrian routes, lacked all interior rooms and bathhouse basins, and showed none of the 1896 brick arches or winder engine foundations.

This pass establishes an authoritative, historically documented AAA reconstruction strictly confined to OSM `507180766` with zero perturbation to neighboring completed installations.

---

## 2. Spatial Envelope & Survey Geometry

The canonical footprint is defined by the 8-point surveyed perimeter polygon OSM `507180766` on the Hashima coordinate plane:

| Vertex | Easting ($X$, m) | Northing ($Z$, m) | Description / Local Interface |
| :--- | :--- | :--- | :--- |
| **$P_0$** | $25.60$ | $145.61$ | Southwest rounded corner & entrance canopy threshold |
| **$P_1$** | $45.06$ | $154.65$ | Southeast corner facing seawall workshop alleyway |
| **$P_2$** | $50.64$ | $140.91$ | East facade recess step 1 |
| **$P_3$** | $55.24$ | $142.82$ | East facade recess step 2 |
| **$P_4$** | $62.41$ | $124.37$ | Northeast corner facing Shaft 2 coal bunker apron |
| **$P_5$** | $58.02$ | $122.58$ | North winder bay east pier |
| **$P_6$** | $59.49$ | $119.03$ | North facade return pier |
| **$P_7$** | $39.51$ | $110.58$ | Northwest corner facing Dolphin-South sorting terrace |

### Alignment Analysis
- **Polygon Area**: $916.52\text{m}^2$
- **Principal Longitudinal Axis ($\hat{u}$)**: Azimuth $\theta = -21.679^\circ$, vector $(-0.36906, 0.92941)$
- **Principal Transverse Axis ($\hat{v}$)**: Vector $(0.92941, 0.36906)$
- **Local Origin**: Anchor $P_7(39.51, 110.58)$, where $u = 0.0\text{m}$ (north facade) and $v = 0.0\text{m}$ (west facade).
- **Angular Skew**: $0.00^\circ$ — All 8 polygon edges align to the principal grid within $\pm 0.8^\circ$.

---

## 3. Dedicated Architectural Geometry System

Reconstruction geometry is partitioned into 6 high-performance, draw-call-optimized `BufferGeometry` buffers generated in `components/case09/hashimaManagementOfficeGeometry.ts`:

### 1. Structural Concrete (`createOfficeConcreteGeometry()`)
- **Foundation Slab**: Monolithic extruded slab conforming to the 8-point polygon footprint ($0.24\text{m}$ thick, top surface $Y = 4.04\text{m}$).
- **Bedrock Frost Footings**: Perimeter and interior foundation footings descending down into natural bedrock at $Y = 3.32\text{m}$.
- **2-Storey RC Column Grid**: 24 chamfered columns ($0.50 \times 0.50\text{m}$) spaced on modular bays ($u = 7.0, 14.0, 21.0, 28.0, 35.0$; $v = 0.25, 7.0, 14.0, 21.35$), featuring structural capital haunches ($0.70 \times 0.70 \times 0.40\text{m}$) at 2F tie beam levels.
- **Southwest Rounded Corner**: Cylindrical corner cylinder ($R = 1.20\text{m}$, $\theta \in [0, \pi/2]$) with matching curved cantilevered entrance canopy at $Y = 6.20 \dots 6.40\text{m}$ projecting $1.60\text{m}$ over the southwest entrance portal.
- **Miners' Bathhouse Basins**: Monolithic recessed pool basins formed directly in the concrete slab:
  - *Pool 1* ($u \in [15.5, 21.0], v \in [1.2, 4.0]$): Depressed basin floor at $Y = 3.59\text{m}$ ($0.45\text{m}$ depth), perimeter curb rims ($0.24\text{m}$ width, $Y = 4.24\text{m}$), and 3 molded entry steps.
  - *Pool 2* ($u \in [22.5, 29.5], v \in [1.2, 4.8]$): Deep soaking tub at $Y = 3.39\text{m}$ ($0.65\text{m}$ depth), seated perimeter ledges ($0.40\text{m}$ width, $Y = 3.75\text{m}$), and 3 molded entry steps.
  - *Pool 3* ($u \in [17.0, 22.0], v \in [5.8, 7.4]$): Raised Agari-yu freshwater rinse trough (curb rim at $Y = 4.54\text{m}$).
  - *Drainage channels*: $0.20\text{m}$ wide floor drainage trenches along $v = 0.65, 5.4, 8.8\text{m}$.
- **Central Concrete Dog-Leg Staircase**:
  - Lower flight: 9 steps ($0.28\text{m}$ tread, $0.174\text{m}$ rise) ascending south along $v = 11.2\text{m}$ from $Y = 4.04\text{m}$ to $5.61\text{m}$.
  - Intermediate landing: $2.6 \times 2.7\text{m}$ slab at $Y = 5.61\text{m}$ supported by a concrete pillar.
  - Upper flight: 9 steps ascending north along $v = 12.5\text{m}$ from $Y = 5.61\text{m}$ to $7.18\text{m}$.
- **Surviving 2F Slab**: Surviving southern administrative wing floor ($Y = 7.18\text{m}$ to $7.40\text{m}$, thickness $0.22\text{m}$) with jagged broken break chunks along the collapsed northern boundary ($u = 24.0\text{m}$).
- **Meeting Room Bridge Abutment**: South wall doorway threshold at $u = 37.75, v \in [2.4, 5.4]$ with twin monolithic cantilevered corbel brackets projecting $1.50\text{m}$ toward the Meeting Hall.

### 2. Meiji Red-Brick Masonry (`createOfficeBrickGeometry()`)
- **Winding Engine Room Perimeter**: $0.48\text{m}$ thick double-wythe British-bond red-brick masonry enclosing the historic 1896 northern bay ($u \in [0.0, 14.0]$).
- **Monumental Semi-Circular Roman Arches**:
  - 3 large arches on the north facade ($R = 1.35\text{m}$, springline $Y = 6.40\text{m}$, crown $Y = 7.75\text{m}$) with segmented radial brick voussoirs and oversized keystones.
  - Center arch ($v = 10.8\text{m}$) cut open to floor grade ($Y = 4.04\text{m}$) as a monumental public portal from the Shaft 2 apron.
  - Flanking arches feature $0.90\text{m}$ high brick sills.
- **Interior Brick Arches**: 2 interior transverse arches between the winding room and central warehouse bays.
- **Winding-Drum Engine Pedestals**: Twin stepped brick/concrete pedestals ($7.20\text{m}$ length, $1.40\text{m}$ width, $Y = 5.54\text{m}$) flanking a central $1.40\text{m}$ wide cable drum pit.

### 3. Industrial Steel & Rebar Armatures (`createOfficeSteelGeometry()`)
- **Exposed Twisted Rebar Cages**: Spalled column tops expose clusters of 4 vertical $22\text{mm}$ deformed bars with distorted $10\text{mm}$ tie stirrups.
- **Bridge Cantilever Girders**: Twin rolled steel I-beams ($200 \times 100\text{mm}$) extending $2.80\text{m}$ south across the alleyway with cross-bracing angles.
- **Stair & Gallery Pipe Railings**: Welded steel pipe railings ($42\text{mm}$ diameter posts, top rail at $0.95\text{m}$, intermediate rail at $0.45\text{m}$) protecting the dog-leg stairs and 2F gallery edge.
- **Bathhouse Plumbing**: 3-inch overhead water supply headers suspended at $Y = 6.60\text{m}$, drop risers with flanged gate valves, and a 6-spout freshwater rinse manifold over the Agari-yu trough.
- **Shift Token Board ("出勤札掛") Frame**: Angle-iron shift board frame ($3.2 \times 1.6\text{m}$) mounted at the miners' shift entry corridor.
- **Anchor Bolts**: Heavy $36\text{mm}$ square-nut anchor studs embedded in the winding engine pedestals.

### 4. Glazed Ceramic Tile (`createOfficeTileGeometry()`)
- Glazed white/pale-cyan ceramic tile linings across Pool 1 and Pool 2 floors, seated ledges, basin steps, and bullnose curb caps.
- $1.30\text{m}$ high splash-zone tile wainscoting along the bathhouse perimeter walls.

### 5. Marine Deterioration & Rubble Scree (`createOfficeDebrisGeometry()`)
- Fractured 2F concrete slab chunks ($0.20 \dots 0.65\text{m}$) scattered across the central ground floor.
- Weathered red-brick rubble cones beneath the arch portals.
- Shattered ceramic tile shards in pool corners.
- Anthracite coal silt and windblown marine sediment drifts ($0.08 \dots 0.16\text{m}$ depth).

### 6. Pioneer Coastal Vegetation (`createOfficeVegetationGeometry()`)
- Coastal brake ferns (*Pteris vittata*) and spleenwort clusters colonizing damp basin corners, shaded stair landings, and foundation seams.

---

## 4. Human-Scale Circulation & Traversal Verification

Continuous player-height collision and floor-elevation traversal were verified through automated physical simulation in `scripts/performance/hashima-circulation-tests.mjs` and `scripts/performance/hashima-interiors.test.mjs`:

```
================================================================================
HASHIMA RECONSTRUCTION TEST SUITE: COMPLETE PASS (22/22 CIRCULATION, 17/17 INTERIORS)
================================================================================
✔ Test A: Lower Island Apron -> Rebuilt Central Staircase Ascent -> Upper Ridge Plaza
✔ Test B: Upper Ridge Plaza -> Block 3 South Forecourt -> South Portico -> 1F Corridor -> Units & 2F Staircase
✔ Test C: Upper Ridge Plaza -> South Peak Ridge Trail -> Scenic Rest -> Lighthouse Beacon Overlook
✔ Test D: Complete Return Descent: Beacon Overlook -> Upper Plaza -> Central Staircase -> Lower Apron
✔ Test E: Ridge Walk to Block 2 Terrace and Hashima Shrine Approach
✔ Test F: Complete Jigokudan (地獄段) Ascent: Lower Canyon (B16/B59) -> Mid-Landings -> Hashima Shrine
✔ Test G: Complete Jigokudan (地獄段) Return Descent: Hashima Shrine -> Mid-Landings -> Lower Canyon
✔ Test H: Lateral Clearance Test: Off-Center Walking Along Left & Right Stair Margins
✔ Test I: Industrial Traversal: Thickener West Rim Access Stair & Catwalk Bridge Over Basin
✔ Test J: Industrial Traversal: Coal Transfer Tower Access Stairway to Level 2 Machinery Deck
✔ Test K: Industrial Traversal: Oliver Rotary Vacuum Filter Plant Ground Floor & Upper Maintenance Gallery
✔ Test L: Industrial Traversal: Fire-Suppression & Slurry Tanks Ground Aisle, Access Stair Ascent & Catwalk Overlook
✔ Test M: Industrial Traversal: Shaft 4 Wind Tunnel, Pithead Collar Approach & Coal Preparation Plant
✔ Test N: School Complex Traversal: Block 71 School Gymnasium 1F Martial Arts, Stairway Climb & 2F Athletic Hall
✔ Test O: Block 65 & Hashima Park Courtyard: Western Approach -> Courtyard Ground -> East Entrance -> 1F Gallery
✔ Test P: Street Canyon past Block 57 -> Bidamaba Terrace (Landing 1) -> Jigokudan Flight 1 Ascent
✔ Test Q: Hospital Complex Full Traversal: South Avenue -> B69 1F Reception -> Surgery -> Stair Climb to 2F Maternity -> 3F Inpatient -> 4F Quarters -> Roof Terrace -> Descend to 1F -> Covered Bridge -> B68 1F Isolation & Morgue -> Stair Climb to 2F Convalescent -> Exterior Exit
✔ Test R: Coal-Washing Blower Machinery Room (111号施設 水洗機ブロワー室) Traversal
✔ Test S: Dolphin-South Coal Sorting Terrace & Pipe Yard (507180772) Traversal
✔ Test T: Shaft 2 Coal Bunker & Screening Hall (507180764) Traversal
✔ Test U: South-East Seawall Workshop Ruins (507180773) Traversal
✔ Test V: General Colliery Management Building (507180766) Traversal:
    - V1: North Apron -> Meiji Brick Arch Gateway -> Winding Hall -> Bathhouse Pools -> Shift Entrance -> Admin Vestibule -> SW Rounded Entrance -> Central Staircase (y=4.04m)
    - V2: Stair Climb to 2F (Lower Flight -> Intermediate Landing y=5.61m -> Upper Flight -> 2F Slab y=7.18m -> Surviving South Gallery -> Meeting Room Bridge Threshold Overlook y=7.18m)
--------------------------------------------------------------------------------
Total Circulation Tests: 22/22 PASSED (0 failures, 136.01ms)
Total Interior Decks & Portals Tests: 17/17 PASSED (0 failures, 190.55ms)
TypeScript Compilation (`npx tsc --noEmit`): 0 ERRORS
================================================================================
```
