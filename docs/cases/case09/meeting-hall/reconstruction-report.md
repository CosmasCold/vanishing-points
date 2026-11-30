# SOL: HASHIMA — COLLIERY MEETING HALL (鉱山会議室 · 107号施設)
## Dedicated AAA Historical Reconstruction & Full Architectural Integration Report
### Case 09: Hashima Island | OSM Entity `507180767` | Circa-2013 Ruin Condition

---

## 1. Executive Summary & Historical Identification

The **Colliery Meeting Hall** (鉱山会議室 · Facility 107 · OSM `507180767`), located at the southern threshold of Hashima Island's central administrative and industrial district ($X \in [19.45, 34.92]$, $Z \in [149.57, 174.37]$), served as the primary conference and worker assembly facility for Mitsubishi Mining Company operations until the colliery closed in 1974.

### Critical Historical Distinction: Facility 107 vs. Labor Union Headquarters
In earlier development iterations, this structure was labeled "Colliery Union & Meeting Hall (鉱山会議室・労組会館)". Rigorous examination of historical surveys, Mitsubishi facility inventories, and Japanese architectural archives clarifies the exact distinction:
1. **Facility 107 (107号施設 · 会議室)**:
   - In official Mitsubishi facility inventories, Facility 107 is explicitly and exclusively designated as the **Meeting Room (会議室 / 会議室棟)**.
   - Built circa 1935–1940 as a 2-storey reinforced-concrete structure directly adjacent to the General Management Building (総合事務所) to host colliery management meetings, engineering briefings, shift handovers, mine safety councils, and formal joint labor-management consultations (労使協議会).
   - Linked directly to the second floor of the General Management Building via a covered elevated skybridge (2階渡り廊下).
2. **Hashima Coal Mine Labor Union (端島炭鉱労働組合)**:
   - Established in 1946 following World War II, the miners' labor union was an essential institution on the island.
   - However, the union's permanent headquarters and dedicated administrative offices were historically located in **Block 65 (65号棟)**, specifically on the 1st floor of the South Wing (新65号棟) adjacent to the No. 1 guard post / dispatch station (第一詰所) and civic assembly hall (集会所).
   - In accordance with project directives, Facility 107 is reconstructed as the authentic colliery meeting-room facility. Fabricated political banners, union headquarters signage, or duplicated Block 65 union offices have been strictly omitted in favor of genuine historical fidelity.

---

## 2. Spatial Envelope & Survey Geometry

The canonical footprint is defined by the 8-point surveyed perimeter polygon OSM `507180767` on the Hashima coordinate plane:

| Vertex | Easting ($X$, m) | Northing ($Z$, m) | Description / Local Interface |
| :--- | :--- | :--- | :--- |
| **$P_0$** | $20.98$ | $164.02$ | West facade step corner |
| **$P_1$** | $19.45$ | $172.20$ | Southwest corner facing southern apron |
| **$P_2$** | $29.17$ | $174.37$ | Southeast corner facing southern apron and coastal seawall |
| **$P_3$** | $30.84$ | $165.65$ | East facade step corner |
| **$P_4$** | $34.92$ | $153.30$ | Northeast corner facing seawall workshop alleyway |
| **$P_5$** | $24.05$ | $149.57$ | Northwest corner (Local Origin) facing General Office alleyway |
| **$P_6$** | $22.30$ | $154.71$ | West wing recess corner facing Shaft 2 Winding House alley |
| **$P_7$** | $23.94$ | $155.13$ | West wing step return |

### Alignment Analysis
- **Polygon Area**: $231.08\text{m}^2$
- **Principal Longitudinal Axis ($\hat{u}$)**: Azimuth $\theta = -18.943^\circ$, vector $(-0.32463, 0.94604)$ (southward)
- **Principal Transverse Axis ($\hat{v}$)**: Vector $(0.94604, 0.32463)$ (eastward)
- **Three.js Rotation around Y**: $\text{ROT\_Y} = -0.33062\text{ rad}$
- **Angular Skew**: $0.00^\circ$ — All edges align within $\pm 0.9^\circ$ to the canonical structural grid.

---

## 3. Dedicated Architectural Geometry System

Reconstruction geometry is partitioned into 5 high-performance, draw-call-optimized `BufferGeometry` buffers generated in `components/case09/hashimaMeetingHallGeometry.ts`:

### 1. Structural Concrete (`createMeetingConcreteGeometry()`)
- **Foundation Slab**: Monolithic extruded slab conforming to the 8-point polygon footprint ($0.24\text{m}$ thick, top surface $Y = 4.04\text{m}$).
- **Bedrock Frost Footings**: Perimeter and interior foundation footings descending down into natural bedrock at $Y = 3.32\text{m}$.
- **2-Storey RC Column Grid**: 15 chamfered columns ($0.45 \times 0.45\text{m}$) spaced on modular structural bays ($u = 0.0, 5.5, 11.0, 16.5, 22.0$; $v = 1.75, 6.6, 11.4$, with $v = 0.0$ for the north wing), featuring capital haunches ($0.65 \times 0.65 \times 0.40\text{m}$) at 2F tie beam levels ($Y = 6.78\text{m}$) and roof tie levels ($Y = 9.92\text{m}$).
- **1F Perimeter Walls**: $0.25\text{m}$ thick cast-in-place concrete walls with framed portals, window openings, and projecting $0.20\text{m}$ concrete sills.
- **South Entrance Canopy**: Cantilevered concrete slab projecting $1.40\text{m}$ south over the main entrance portal at $Y = 6.44\text{m}$ with angled concrete corbel knee brackets.
- **Raised Presentation Rostrum**: Monolithic concrete speaker stage ($1.50 \times 4.20\text{m}$, height $0.32\text{m}$ above floor) at the south end of the 1F assembly hall, complete with molded 2-step access treads.
- **Central Dog-Leg Concrete Staircase**:
  - Lower flight: 9 steps ($0.28\text{m}$ tread, $0.174\text{m}$ rise) ascending north along $v = 2.8\text{m}$ from $u = 6.5 \to 3.9$ ($Y = 4.04\text{m} \to 5.61\text{m}$).
  - Intermediate resting landing: $1.8 \times 2.6\text{m}$ slab at $Y = 5.61\text{m}$ supported by a concrete pillar.
  - Upper flight: 9 steps ascending south along $v = 4.1\text{m}$ from $u = 3.9 \to 6.5$ ($Y = 5.61\text{m} \to 7.18\text{m}$).
- **Surviving 2F Concrete Slabs ($Y = 7.18\text{m}$, thickness $0.22\text{m}$)**:
  - North bridge lobby & gallery slab ($u \in [0.0, 7.0], v \in [0.2, 11.2]$).
  - South executive conference room slab ($u \in [13.0, 22.0], v \in [2.0, 11.2]$).
  - East connecting gallery walkway ($v \in [8.5, 11.2]$).
  - Broken jagged fracture chunks along the collapsed mid-span section ($u \in [7.0, 13.0]$).
- **2F Elevated Skybridge Abutment & Cantilever Corbels**:
  - Twin tapered concrete corbels extending $1.40\text{m}$ north from $u = 0.0$ at $v = 3.3$ and $v = 4.7$.
  - Bridge floor deck slab spanning across the alleyway ($u \in [-4.0, 0.0], v \in [3.1, 4.9]$, $Y = 7.18\text{m}$) meeting the General Office 2F south threshold.
- **Surviving Roof Slabs & Parapets ($Y = 10.32\text{m}$ to $10.97\text{m}$)**:
  - Surviving roof slabs over north and south bays with $0.65\text{m}$ perimeter parapets.

### 2. Industrial Steel & Metalwork (`createMeetingSteelGeometry()`)
- **Elevated 2F Bridge Girders**: Twin rolled steel I-beams ($200 \times 100\text{mm}$) extending $4.0\text{m}$ continuously across the alleyway beneath the bridge floor deck, reinforced with angle cross-bracing.
- **Bridge Canopy Framing**: Structural steel arch frames, purlins, and weathered corrugated metal roof sheeting at $Y = 9.40\text{m}$.
- **Safety Pipe Railings**: Welded steel pipe handrails ($42\text{mm}$ diameter posts, top rail at $0.95\text{m}$, intermediate rail at $0.45\text{m}$) along:
  - Lower and upper staircase flights.
  - 2F elevated skybridge sides across the alleyway.
  - 2F gallery drop-off edge overlooking the 1F hall.
- **Exposed Twisted 22mm Rebar Cages**: Spalled mid-span column tops and broken roof beams expose bundles of 4 vertical deformed $22\text{mm}$ rebar rods with distorted $10\text{mm}$ tie stirrups.
- **Electrical Fixtures & Hardware**: Suspended ceiling conduit lines at $Y = 6.60\text{m}$ and vintage industrial pendant lamps with rusted spun-metal shades.

### 3. Interior Furnishings & Joinery (`createMeetingInteriorGeometry()`)
- **1F Assembly Hall Furnishings**:
  - Two rows of long rectangular meeting tables ($4.80 \times 0.85 \times 0.74\text{m}$) with timber plank tops and structural cross-braced legs.
  - Flanking wooden bench seating along both tables.
  - Presentation rostrum speaker lectern ($0.65 \times 0.85 \times 1.05\text{m}$) with slanted top shelf.
  - Wall-mounted chalkboard / safety briefing slate frame on the south rostrum wall ($3.60 \times 1.40\text{m}$).
- **1F Shift Supervisor Office**:
  - Double-pedestal wooden supervisor desk and administrative pigeonhole filing cubbies.
- **2F Executive Conference Room**:
  - Boardroom conference table ($4.40 \times 1.40 \times 0.74\text{m}$) with massive pedestal footings.
  - Perimeter wainscot chair rails at $Y = 8.18\text{m}$.

### 4. Marine Deterioration & Debris (`createMeetingDebrisGeometry()`)
- Fractured concrete slab chunks ($0.20 \dots 0.65\text{m}$) scattered across the 1F floor beneath the collapsed central bay.
- Fallen plaster scree, pulverized mortar, and chipped concrete spalls.
- Anthracite coal dust and windblown marine sediment drifts in room corners ($0.06 \dots 0.14\text{m}$ depth).

### 5. Pioneer Coastal Vegetation (`createMeetingVegetationGeometry()`)
- Coastal brake ferns (*Pteris vittata*) and spleenworts colonizing shaded damp floor joints at the base of the stairwell, under the alleyway skybridge, and in foundation recesses.

---

## 4. Human-Scale Circulation & Traversal Verification

Continuous player-height collision and floor-elevation traversal were verified through automated physical simulation in `scripts/performance/hashima-circulation-tests.mjs` and `scripts/performance/hashima-interiors.test.mjs`:

```
================================================================================
HASHIMA RECONSTRUCTION TEST SUITE: COMPLETE PASS (23/23 CIRCULATION, 17/17 INTERIORS)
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
✔ Test V: General Colliery Management Building (507180766) Traversal
✔ Test W: Colliery Meeting Hall (鉱山会議室 / Facility 107 · OSM 507180767) Traversal:
    - W1: South Apron -> Main Entrance -> 1F Assembly Hall -> Supervisor Office -> West Exit (y=4.04m)
    - W2: Stair Climb to 2F (Lower Flight -> Intermediate Landing y=5.61m -> Upper Flight -> 2F Slab y=7.18m -> 2F Executive Room -> 2F Bridge Lobby -> Elevated 2F Skybridge -> General Office 2F Threshold Corbel y=7.18m)
--------------------------------------------------------------------------------
Total Circulation Tests: 23/23 PASSED (0 failures, 137.39ms)
Total Interior Decks & Portals Tests: 17/17 PASSED (0 failures, 196.95ms)
TypeScript Compilation (`npx tsc --noEmit`): 0 ERRORS
================================================================================
```
