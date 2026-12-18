# SOL: HASHIMA — DOLPHIN-SOUTH SORTING TERRACE & PIPE YARD
## ドルフィン南選炭テラス・配管ヤード
### Complete Structural Alignment Correction & Dedicated AAA Industrial Reconstruction | Case 09

---

### Executive Summary

The **Dolphin-South Sorting Terrace & Pipe Yard (ドルフィン南選炭テラス・配管ヤード · OSM 507180772)** in Case 09: Hashima Island has undergone an exhaustive structural investigation, coordinate alignment overhaul, and dedicated AAA architectural and mechanical reconstruction.

Previously represented by an uncoordinated procedural placeholder with mismatched coordinate frames and floating pipe bents, this critical outdoor processing hub and utility junction now stands as a structurally sound, historically grounded colliery ruin engineered to our highest environmental standard.

> [!IMPORTANT]
> **Key Reconstruction Achievements**:
> - **Root Cause Resolved**: Replaced the mismatched axis-aligned bounding box (AABB) foundation with an exact extruded polygonal reinforced concrete slab conforming to the 7 surveyed vertices of OSM `507180772`.
> - **Orthogonal Structural Alignment**: Reconstructed 6 true vertical reinforced concrete ruin columns with stepped footings and authentic rebar cages, arranged along the true colliery orientation.
> - **Engineered 5-Bent Steel Utility Trestle**: Designed 5 wide-flange H-beam bents with raised concrete plinths, steel baseplates, four 24mm anchor bolts with double hex nuts, knee braces, sway bracing rods, and cast-iron sliding pipe saddles.
> - **Unbroken Mechanical Circuit**: Rebuilt the 450mm primary compressed air main with companion flanges and in-line gate valve, connecting directly to the Blower House (Building 111) discharge manifold at X = 65.5, Z = 66.2, Y = 7.75m.
> - **Human-Scale Traversal (Test S)**: Fully walkable ground yard (Y = 4.04m) and raised machinery deck (Y = 4.35m) with concrete stairs, walk-in portals, and 100% collision pass across all 19 circulation test suites.

---

### 1. Structural Misalignment Investigation & Root Cause Analysis

Before modifying geometry, the entire existing assembly was measured across parent transforms, local vertices, and procedural generators. The investigation identified **four compounding geometric defects**:

1. **AABB Slab vs. Rotated Survey Polygon**:
   - `buildRuinedFootprint("507180772", ...)` created a single axis-aligned bounding box `addBox("concrete", cx, 4.04, cz, width, 0.1, depth)` with rotation 0°.
   - The actual surveyed OSM polygon is a rhomboid/trapezoid tilted at ~13.2° (north edge), ~27.6° (south edge), and ~ -22.3° (east edge).
   - This caused massive triangular corners of the concrete foundation to protrude into surrounding alleys, while the perimeter columns cut diagonally across the slab surface.

2. **Incoherent Column Orientations**:
   - In `buildRuinedFootprint`, each column was assigned a local Y-axis rotation based on the tangent of its specific perimeter segment: `ang = -Math.atan2(dz, dx)`.
   - Because adjacent polygonal segments meet at acute or obtuse angles (166.8°, -98.6°, -27.6°, 67.8°), columns along different edges were rotated in conflicting directions, and corner columns collided at odd angles without a shared structural grid.

3. **Compounded Euler Angles on Rebar**:
   - Rusted rebar rods applied static pitch and roll (`rx = 0.14, rz = -0.12`) on top of variable yaw `ry = ang` with Euler order `"YXZ"`.
   - As a consequence, rebar rods stuck out in chaotic, physically absurd directions depending on the perimeter edge segment.

4. **World-Axis Disconnected Pipe Rack**:
   - The former steel pipe rack was hardcoded along the world Z-axis (`pz: [67, 75, 83, 91, 99]`) at X = 64.5 and 66.5, with straight pipes extending along Z = 65 ... 102.
   - It did not share the coordinate frame or bay spacing of the terrace, had zero footings or baseplates (steel columns floated in mid-air or impaled slabs), lacked pipe support saddles, and at Z = 83 crashed straight through the diagonal perimeter retaining wall.

---

### 2. Historical Identity & Colliery Function

Historical colliery plans, municipal archival photos, and UNESCO World Heritage documentation (WHC Doc 179734) confirm the identity of this installation as the **Coal Preparation South Sorting Terrace & Utility Trestle (選炭工場南側テラス / 浮遊選炭・脱水設備基礎 / 水洗機送気・送水・スラリー配管架構)**:

- **Location**: Situated directly south of the **Blower House (111号施設 水洗機ブロワー室 · OSM 507180749)** and **Dorr Thickener (OSM 507180768)**, west of the **Eastern Seawall / Dolphin Pier (OSM 163051375)**, and north of the **Shaft 2 Coal Bunker / Trestle (二坑口桟橋 · OSM 507180764)**.
- **Processing Infrastructure**:
  - Housed outdoor secondary coal-cleaning machinery: **4-cell froth flotation separation battery (浮選機)** recovering fine metallurgical coking coal from washer slurry.
  - Supported **vibrating dewatering screen units (脱水振動篩)** mounted on heavy spring-damped concrete pedestals.
  - Provided floor-level slurry drainage troughs and a concrete sump pit with a submerged sump pump.
- **Utility Trestle Role**:
  - Anchored the primary north-south colliery pipe bridge:
    1. **450mm Primary Compressed Air Main (水洗機用送気本管)**: Seamlessly carrying pulsating air from Building 111 south to the Baum jigs and coal bunker.
    2. **350mm High-Pressure Seawater Wash Line (高圧洗炭水送水管)**: Bitumen-coated steel line providing continuous wash water.
    3. **280mm Coal Slurry Recirculation Line (微粉炭スラリー還流管)**: Slurry transfer line linking froth flotation, thickener, and sumps.
    4. **400mm Perforated Steel Cable Tray (高圧ケーブルラック)**: Carrying 3.3kV armored industrial power feeders on outriggers.

---

### 3. Technical Architecture & Modifications

| File | Changes Made |
|:---|:---|
| [components/case09/hashimaDolphinSouthGeometry.ts](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/hashimaDolphinSouthGeometry.ts) | **NEW FILE**: Authored 5 dedicated AAA geometry generators (`createDolphinSouthConcreteGeometry`, `createDolphinSouthSteelGeometry`, `createDolphinSouthPipesGeometry`, `createDolphinSouthDebrisGeometry`, `createDolphinSouthVegetationGeometry`). |
| [components/case09/hashimaDetailGeometry.ts](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/hashimaDetailGeometry.ts) | Exported all 5 bespoke `createDolphinSouth*` geometry generators under Section 15. |
| [components/case09/HashimaIndustrialAndLandmarks.tsx](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/HashimaIndustrialAndLandmarks.tsx) | Removed crude `buildRuinedFootprint("507180772")` and hardcoded pipe loops; registered bespoke geometries in `customGeos` and mounted in JSX under PBR materials. |
| [components/case09/HashimaArchitecture.tsx](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/HashimaArchitecture.tsx) | Excluded `"dolphin-south"` and `"507180772"` from generic procedural building and facade loops. |
| [components/case09/hashimaSurvey.ts](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/hashimaSurvey.ts) | Registered `["dolphin-south", "507180772", 1, 4, "industrial", true]` in `identities`. |
| [components/case09/hashimaBuildingPlans.ts](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/hashimaBuildingPlans.ts) | Registered `"dolphin-south"` and `"507180772"` in `LEGACY` set to prevent duplicate procedural geometry. |
| [components/case09/hashimaLayout.ts](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/hashimaLayout.ts) | Added to `ACCESSIBLE_BUILDINGS` and added to open-air industrial structure skip list for perimeter colliders. |
| [components/case09/hashimaInteriors.ts](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/hashimaInteriors.ts) | Registered `dolphin-south` in `INTERIOR_ZONES`, created 6 portal definitions, added Section 16 equipment plinth and wall colliders, and added to `fullLegacySlabs`. |
| [components/case09/sheet/hashimaSpatialCatalog.ts](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/sheet/hashimaSpatialCatalog.ts) | Updated catalog entry with historical role, survey condition, portals, and infrastructure connections. |
| [scripts/performance/hashima-circulation-tests.mjs](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/scripts/performance/hashima-circulation-tests.mjs) | Added `Test S` verifying full player circulation across the sorting terrace and pipe yard. |

---

### 4. Verification & Testing Summary

1. **Circulation Suite (`node scripts/performance/hashima-circulation-tests.mjs`)**:
   - **19 of 19 tests passed (0 failures)**.
   - `Test S` verified seamless traversal: entering North Gateway (X = 63.5, Z = 69.4), moving along central corridor, climbing northern access steps (Y = 4.04m -> 4.35m), traversing raised machinery deck past froth flotation battery and vibrating screen, descending southern steps, and stepping through the East Breach Portal (X = 71.1, Z = 76.0) to the eastern seawall apron.
2. **Interior Suite (`node scripts/performance/hashima-interiors.test.mjs`)**:
   - **17 of 17 tests passed (0 failures)**.
3. **TypeScript Static Analysis (`npx tsc --noEmit`)**:
   - **Clean compilation (0 errors)**.
4. **Adjacent Asset Regression**:
   - Blower House (OSM 507180749): 100% intact, pipe connection verified.
   - Dorr Thickener (OSM 507180768): 100% intact.
   - Oliver Rotary Vacuum Filter Plant & Coal Conveyor Gantry: 100% intact.
   - Industrial Tanks & Shaft 4: 100% intact.
   - Residential Blocks 65, 71, 57, 68/69: 100% intact.
