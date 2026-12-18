# SOL: HASHIMA — BUILDING 111: COAL-WASHING BLOWER MACHINERY ROOM
## 111号施設 水洗機ブロワー室 (ブロワー機室)
### Dedicated AAA Industrial Reconstruction | Fully Detailed Architecture | Human-Scale Traversal

---

## 1. HISTORICAL RESEARCH & CRITICAL FACILITY IDENTIFICATION

Prior to this development pass, the industrial structure at OSM `507180749` was mislabeled in the spatial catalog as the "Main Ventilation Blower House (主要扇風機室)" and erroneously conflated with the subterranean colliery ventilation exhaust fan.

### Historical Distinction Established
Hashima's archival colliery maps, Nagasaki municipal survey documentation (*Nagasaki City World Heritage Preservation Reports*), and historical engineering records distinguish two separate facilities:

1. **Main Mine Ventilation Fan Room & Evasee Diffuser Stack (主要扇風機室 · 第四竪坑風洞)**:
   - **Location**: Northern industrial sector at Shaft 4 (OSM `507180753`, $X \approx 28.78, Z \approx -83.41$).
   - **Role**: Heavy Sirocco-type / axial-flow exhaust fans and expanding concrete chimney (evasee stack) connected to the Fourth Shaft wind tunnel, continuously extracting explosive methane and toxic damp from the 1,000-meter undersea galleries.
   - **Status**: Previously reconstructed to AAA fidelity during the Shaft 4 pass.
2. **Coal-Washing Blower Machinery Room (111号施設 水洗機ブロワー室 / ブロワー機室)**:
   - **Location**: Coal preparation complex adjacent to the Dolphin Pier and 1st Observation Plaza (OSM `507180749`, $X \in [68.21, 74.52], Z \in [55.13, 65.91]$, $Y = 4.0\text{m}$).
   - **Construction**: 1946–1951 reinforced-concrete machinery hall with steel crane runway girders and monolithic equipment beds.
   - **Role**: Housed heavy positive-displacement Roots-type rotary lobe air blowers powered by 150kW wound-rotor electric induction motors. These blowers delivered continuous pulsating low-pressure, high-volume compressed air to the air chambers of the **Baum-type jig coal washers (バウムジグ水洗機)** in the adjacent Coal Preparation Plant (`507180772` / `選炭場`). The pulsating water column separated raw undersea coal from heavy waste rock (shale/gangue / ズリ・廃石) based on specific gravity.
   - **Electrical Support**: The south bay housed motor control switchboards (配電盤), circuit breakers, and an auxiliary oil-cooled transformer.

```
+--------------------------------------------------------------------------------------------------+
|                  HASHIMA COAL PREPARATION & BLOWER AIRFLOW CIRCUIT DIAGRAM                       |
|                                                                                                  |
|   BUILDING 111: BLOWER ROOM (水洗機ブロワー室)                COAL PREPARATION PLANT (選炭場)     |
|   +---------------------------------------------+                                                |
|   | [North Intake Weather Louvers & Silencer]   |                                                |
|   |                    |                        |                                                |
|   |         +----------v----------+             |                                                |
|   |         | Twin Roots Blowers  |             |                                                |
|   |         | & 150kW Drive Motors|             |                                                |
|   |         +----------+----------+             |                                                |
|   |                    | (Pulsating Air)        |                                                |
|   |         +----------v----------+             |                                                |
|   |         | 450mm Check & Gate  |             |                                                |
|   |         | Isolating Valves    |             |                                                |
|   |         +----------+----------+             |                                                |
|   |                    |                        |                                                |
|   |         +----------v----------+  South Wall |         +------------------------------+       |
|   |         | Common Discharge    | Penetration | Pipe    | Baum Jig Coal Washers        |       |
|   |         | Header (Y = 7.75m)  |============>| Bridge  | (バウムジグ水洗機)             |       |
|   |         +---------------------+             |========>| Pulsating water separation of|       |
|   |                                             |         | coal from waste shale rock   |       |
|   | [South Electrical Switchgear (配電盤) Bay]  |         +------------------------------+       |
|   +---------------------------------------------+                                                |
+--------------------------------------------------------------------------------------------------+
```

---

## 2. 12-POSE BEFORE / AFTER VISUAL RECONSTRUCTION AUDIT

The following comparisons demonstrate the transition from low-fidelity procedural ruin walls to bespoke, historically documented industrial architecture with fully modeled blowers, drive motors, crane systems, and open player traversal:

### Poses 01–04: Exterior Overviews & Machinery Placement
````carousel
![01 Before - Full Exterior Overview](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-blower-01-exterior-overview.png)
<!-- slide -->
![01 After - Full Exterior Overview](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-blower-01-exterior-overview.png)
<!-- slide -->
![02 Before - Main Entrance Approach](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-blower-02-main-entrance.png)
<!-- slide -->
![02 After - Main Entrance Portal & Ramp](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-blower-02-main-entrance.png)
<!-- slide -->
![03 Before - Interior Overview](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-blower-03-interior-overview.png)
<!-- slide -->
![03 After - Interior Machinery Hall Overview](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-blower-03-interior-overview.png)
<!-- slide -->
![04 Before - Primary Equipment Location](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-blower-04-primary-equipment.png)
<!-- slide -->
![04 After - Primary Equipment: Roots Blowers & 150kW Motors](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-blower-04-primary-equipment.png)
````

### Poses 05–08: Plinths, Piping, Structure & Deterioration
````carousel
![05 Before - Machinery Foundations](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-blower-05-machinery-foundations.png)
<!-- slide -->
![05 After - Stepped Concrete Plinths & Anchor Bolts](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-blower-05-machinery-foundations.png)
<!-- slide -->
![06 Before - Duct and Pipe Interfaces](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-blower-06-duct-pipe-interfaces.png)
<!-- slide -->
![06 After - High-Pressure Air Header & South Wall Interface](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-blower-06-duct-pipe-interfaces.png)
<!-- slide -->
![07 Before - Structural Supports](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-blower-07-structural-supports.png)
<!-- slide -->
![07 After - RC Columns, Crane Runway Girders & Bridge Crane](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-blower-07-structural-supports.png)
<!-- slide -->
![08 Before - Roof and Wall Deterioration](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-blower-08-roof-wall-deterioration.png)
<!-- slide -->
![08 After - Breached Roof Slab, Steel Purlins & Spall Rubble](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-blower-08-roof-wall-deterioration.png)
````

### Poses 09–12: Mechanical Details, Site Integration & Hero Views
````carousel
![09 Before - Mechanical Connections](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-blower-09-mechanical-connections.png)
<!-- slide -->
![09 After - Grid Couplings, Flanged Gate Valves & Handwheels](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-blower-09-mechanical-connections.png)
<!-- slide -->
![10 Before - Infrastructure Connection](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-blower-01-exterior-overview.png)
<!-- slide -->
![10 After - Pipe Bridge Connection to Pipe Yard & Coal Bunkers](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-blower-10-infrastructure-connection.png)
<!-- slide -->
![11 Before - Neutral Daylight Inspection](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-blower-11-neutral-daylight-inspection.png)
<!-- slide -->
![11 After - Neutral Daylight Inspection](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-blower-11-neutral-daylight-inspection.png)
<!-- slide -->
![12 Before - Nighttime Flashlight Hero View](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-blower-12-nighttime-flashlight-hero.png)
<!-- slide -->
![12 After - Nighttime Flashlight Hero View](C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-blower-12-nighttime-flashlight-hero.png)
````

---

## 3. SURVEY CLEARANCE & SITE VERIFICATION MATRIX

Building 111 sits cleanly within its historical footprint without intersecting any neighboring structures or pedestrian routes:

| Feature | Coordinates / Extent | Clearances & Neighboring Interfaces |
| :--- | :--- | :--- |
| **West Facade** | $X = 68.25..68.55$<br>$Z \in [55.2, 65.8]$ | • Faces the wide industrial apron toward Dorr Thickener (`507180768`) and modern tour walkway (`163051375`).<br>• Provides two dedicated walk-in entrances: Personnel Doorway ($Z \in [57.1, 59.2]$) and Equipment Loading Bay ($Z \in [60.6, 63.6]$). |
| **South Facade** | $Z = 65.70..65.85$<br>$X \in [68.25, 74.45]$ | • Directly faces the pipe yard (`507180772`).<br>• The $450\text{mm}$ high-pressure air discharge header penetrates the south wall aperture ($X \approx 71.1, Y = 7.75\text{m}$), turns 90° west, and connects seamlessly into the overhead steel pipe bridge at $X = 65.5, Y = 7.75\text{m}$. |
| **North Facade** | $Z = 55.20..55.35$<br>$X \in [68.25, 74.45]$ | • Overlooks the industrial corridor toward the coal conveyor gantry and Oliver Vacuum Filter Plant.<br>• Features high air intake weather louvers ($Y \in [6.5, 8.5\text{m}]$). |
| **East Facade** | $X = 74.25..74.45$<br>$Z \in [55.2, 65.8]$ | • Faces the eastern seawall terrace with clerestory window mullions and concrete blast-retaining base wall. |

---

## 4. BESPOKE GEOMETRIC RECONSTRUCTION

To eliminate generic procedural walls and blockout placeholders, the facility was reconstructed from first principles in [components/case09/hashimaBlowerGeometry.ts](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/hashimaBlowerGeometry.ts):

1. **Reinforced Concrete Industrial Architecture** (`createBlowerConcreteGeometry`):
   - Solid foundation footing slab and exterior western approach ramp ($Y = 4.0\text{m}$).
   - Eight heavy RC columns ($0.45\text{m} \times 0.45\text{m}$) rising 6.2m to $Y = 10.2\text{m}$.
   - Heavy crane runway corbels and longitudinal RC girders ($Y = 7.7..8.1\text{m}$).
   - Perimeter spandrel beams and transverse roof tie-beams.
   - Weathered concrete curtain walls with spalled corners, exposed aggregate, and realistic window/door openings.
   - Twin stepped monolithic machinery plinths ($1.7\text{m} \times 4.4\text{m} \times 0.70\text{m}$).
   - Recessed in-floor cable and oil drainage trenches.
   - Surviving partial roof slabs over the north and south bays, leaving a realistic central bay breach.
2. **Industrial Machinery & Mechanical Systems** (`createBlowerMachineryGeometry`):
   - **Twin Roots-Type Rotary Lobe Blowers**: Cast-iron dual cylindrical volutes ($1.0\text{m}$ dia $\times 1.4\text{m}$), casing ribs, split flanges, timing gearboxes, and grease cups.
   - **Drive Motors**: Two $150\text{kW}$ wound-rotor induction motors ($1.1\text{m}$ dia stator, cooling fins, terminal conduit boxes, and cast-iron slide rails with tensioning screws).
   - **Drive Couplings**: Heavy flexible grid shaft couplings with protective cylindrical covers.
   - **Discharge Piping & Valves**: $450\text{mm}$ flanged vertical risers, swing check valves, gate valves with spoke handwheels, and common overhead discharge header spanning east-west and turning south through the exterior wall into the pipe rack.
   - **Air Intake System**: North wall sheet-metal intake plenum, exterior weather louvers, and downcomer suction ducts.
   - **Electrical Switchgear**: Four enclosed steel motor control cabinets (配電盤) with analog needle dials and operating levers, plus an auxiliary oil-filled step-down transformer with cooling fins and ceramic insulators.
3. **Structural Steel, Crane & Hardware** (`createBlowerSteelGeometry`):
   - Overhead traveling bridge crane girder ($0.35\text{m}$ I-beam) spanning the 5.6m hall width, with end trucks, track wheels riding on runway rails, and hoist trolley with chain hook.
   - Roof I-beam purlins and turnbuckle cross-bracing rods.
   - $32\text{mm}$ equipment anchor studs with double hex nuts embedded on the plinths.
   - Removable steel diamond tread plates over the floor trenches.
   - Structural channel frames and roll-up shutter guide tracks on doorways.
   - Exposed corroded rebar loops bursting from degraded parapet coping.
   - Steel window mullions with broken diagonal frames.
4. **Debris & Weathering** (`createBlowerDebrisGeometry`):
   - Concrete spall rubble mounds under the roof breach, shattered masonry, rust scale, and abandoned 200L oil drums.
5. **Coastal Pioneer Vegetation** (`createBlowerVegetationGeometry`):
   - Halophytic pioneer ferns and weeds colonizing damp foundation seams and trench corners.

---

## 5. FIRST-PERSON LOCOMOTION & COLLISION ARCHITECTURE

The building is 100% explorable by the player controller at true human scale:
- **Portals** (`hashimaInteriors.ts` & `hashimaLayout.ts`):
  - `blower-west-personnel-door`: $X \in [68.0, 68.8], Z \in [57.0, 59.3]$ (Width 2.3m, open doorway).
  - `blower-west-equipment-door`: $X \in [68.0, 68.8], Z \in [60.5, 63.8]$ (Width 3.3m, open doorway).
- **Floor Slab**:
  - Registered in `fullLegacySlabs` in `hashimaInteriors.ts` and `ACCESSIBLE_BUILDINGS` in `hashimaLayout.ts`.
  - Continuous solid floor at $Y = 4.0\text{m}$ across the entire interior hall and approach ramp.
- **Machinery Colliders** (`INTERIOR_WALLS`):
  - West Blower Plinth & Train: $X \in [69.15, 70.85], Z \in [57.30, 61.70]$ ($Y \in [4.0, 6.5\text{m}]$).
  - East Blower Plinth & Train: $X \in [71.85, 73.55], Z \in [57.30, 61.70]$ ($Y \in [4.0, 6.5\text{m}]$).
  - South Electrical Switchgear Pad: $X \in [69.1, 74.1], Z \in [64.3, 65.4]$ ($Y \in [4.0, 6.8\text{m}]$).
  - North Filter Intake Plenum: $X \in [69.4, 73.2], Z \in [55.3, 56.1]$ ($Y \in [4.0, 6.8\text{m}]$).
- **Unobstructed Walkways**:
  - Central Aisle between blower skids: $X \in [70.85, 71.85]$ (1.0m clear aisle + 0.5m clearance to walls).
  - North Inspection Area: $Z \in [55.5, 57.2]$ (full 5.5m wide transverse passage).
  - South Switchgear Aisle: $Z \in [62.5, 64.2]$ (full 5.5m wide transverse passage).
- **Automated Verification**:
  - `Test R` verified in `scripts/performance/hashima-circulation-tests.mjs` (all 18 circulation tests passing).
  - All 17 interior tests in `scripts/performance/hashima-interiors.test.mjs` passing.

---

## 6. CODE ARTIFACT REFERENCES

- Bespoke Geometry Generator: [components/case09/hashimaBlowerGeometry.ts](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/hashimaBlowerGeometry.ts)
- Detail Geometry Exports: [components/case09/hashimaDetailGeometry.ts](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/hashimaDetailGeometry.ts)
- Scene Mesh Mounting: [components/case09/HashimaIndustrialAndLandmarks.tsx](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/HashimaIndustrialAndLandmarks.tsx)
- Procedural Exclusions: [components/case09/HashimaArchitecture.tsx](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/HashimaArchitecture.tsx)
- Portals & Interior Collision: [components/case09/hashimaInteriors.ts](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/hashimaInteriors.ts)
- Accessible Building Registration: [components/case09/hashimaLayout.ts](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/hashimaLayout.ts)
- Legacy Plan Exclusions: [components/case09/hashimaBuildingPlans.ts](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/hashimaBuildingPlans.ts)
- Spatial Reconnaissance Catalog: [components/case09/sheet/hashimaSpatialCatalog.ts](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/sheet/hashimaSpatialCatalog.ts)
- Automated Circulation Tests: [scripts/performance/hashima-circulation-tests.mjs](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/scripts/performance/hashima-circulation-tests.mjs)
- Workspace Documentation Report: [docs/environments/case09/blower/reconstruction-report.md](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/docs/environments/case09/blower/reconstruction-report.md)
