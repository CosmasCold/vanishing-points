# SOL: Hashima Island — Southern Prow Service Hall & Maintenance Ruins (南舳先サービスホール・製缶鍛冶工場跡)
## Dedicated AAA Architectural Reconstruction · Structural Alignment · Complete Interior Refinement · Human-Scale Traversal

> **Project Target:** Facility 108 (Colliery Blacksmith & Heavy Forge Shop / 鍛冶工場) & Facility 106 (Canister & Boiler Plate Workshop / 製缶場)  
> **OpenStreetMap Way ID:** `507180774` (`prow-hall-507180774`)  
> **Modern UNESCO World Heritage Integration:** Observation Deck 3 (第3見学場 / 南舳先展望デッキ) & Tourist Walkway Terminus (見学通路)  
> **Structural Footprint:** Rectilinear two-bay industrial complex aligned at Azimuth $+10.118^\circ$ ($\theta = -0.176587\text{ rad}$)  
> **Geographic Datum:** Southern Prow Waterfront, $X \in [-33.5, -22.3]\text{m}, Z \in [192.6, 211.5]\text{m}, Y = 4.04\text{m}\text{ to }7.18\text{m}$  
> **Verification Status:** `npx tsc --noEmit` **0 errors** · Circulation Tests **24/24 PASS** · Interior Tests **17/17 PASS**

---

## 1. Historical Identification & Archival Survey

Archival analysis of the southern tip of Hashima Island (*Gunkanjima*) reveals that the area designated in preliminary GIS layers as the "Southern Prow Service Hall Ruins" corresponds to two essential heavy-maintenance colliery installations and one critical coastal utility system:

```
+-----------------------------------------------------------------------------------------+
|                                HASHIMA SOUTHERN PROW COMPLEX                            |
|                                                                                         |
|  [ North / Landward: Facing Block 30 & South-East Workshop Ruins ]                       |
|                                                                                         |
|     +--------------------------------+   +---------------------------------------+      |
|     | FACILITY 108: BLACKSMITH &     |   | FACILITY 106: CANISTER & BOILER       |      |
|     | HEAVY FORGE SHOP (鍛冶工場)    |   | PLATE WORKSHOP (製缶場)               |      |
|     | - Coal-fired forge hearth      |   | - Plate-bending rolls                 |      |
|     | - 1.5-ton drop hammer anvil    |   | - 250mm Seawall pump manifold         |      |
|     | - Quenching water tank         |   | - Surviving 2F engineering mezzanine  |      |
|     | - 3-ton overhead gantry crane  |   | - High-pressure seawater header       |      |
|     +--------------------------------+   +---------------------------------------+      |
|                     |                                       |                           |
|                     +-------------------+-------------------+                           |
|                                         |                                               |
|                    [ Southern Monolithic Coastal Seawall ]                              |
|                                         |                                               |
|                    [ Modern UNESCO Observation Deck 3 ]                                 |
|                    (第3見学場 · Raised Tourist Promenade Deck)                          |
+-----------------------------------------------------------------------------------------+
```

1. **Facility 108 — Colliery Blacksmith & Heavy Forge Shop (鍛冶工場):**  
   Constructed in the late Taisho / early Showa era immediately seaward of Block 30, this high-clearance structural workshop housed heavy coal-fired hearths, an industrial drop hammer on a shock-isolated timber-and-concrete bedrock footing, anvil stations, and a 3-ton overhead travelling bridge crane for repairing coal cars, pneumatic drill bits, picks, shaker conveyor links, and hoisting cages.
2. **Facility 106 — Canister & Boiler Plate Workshop (製缶場):**  
   Adjacent to the forge shop on the eastern bay, this installation fabricated and repaired steel sheet-metal ductwork, ventilation cowls, heavy pipe flanging, and boiler plates. It featured heavy pyramid bending rollers, shearing platens, and an elevated reinforced concrete mezzanine for pattern lofting and supervisor offices.
3. **Southern Seawall Saltwater Booster Pump Skid (補助ポンプ室・給排水管網):**  
   Located along the inner face of the southern seawall, this installation pumped ocean water into the colliery's industrial washing and coal preparation circuits. Heavy 250mm flanged ductile iron pipes and gate valves remain anchored to the surviving concrete foundation.
4. **Observation Deck 3 (第3見学場 / 南舳先展望デッキ):**  
   During the 2009–2013 Nagasaki City conservation works for UNESCO World Heritage designation, the elevated tourist walkway (*見学通路*) terminated at the ruins of these shops, creating Observation Deck 3 with treated timber boardwalk decking, steel safety railings, and interpretive signage.

---

## 2. Structural Alignment & Mathematical Frame Derivation

### 2.1 The Root Cause of Geometry Skewing
Prior to this refinement, the Southern Prow hall was rendered using procedural perimeter extrusion (`buildRuinedFootprint("507180774", ...)`). Because raw OpenStreetMap polygon vertices contain surveying jitter and do not follow rectilinear building construction grids, the procedural engine generated crooked, non-perpendicular wall fragments and arbitrarily rotated column posts that floated off the foundation slab and collided with surrounding terrain.

### 2.2 Local Coordinate System Derivation
To achieve absolute structural fidelity, we established a unified orthogonal structural frame derived directly from surveyed boundary points $P_7$ (NW corner: `[-31.75, 192.63]`) and $P_8$ (NE corner: `[-23.63, 194.08]`):

$$\Delta X = -23.63 - (-31.75) = +8.12\text{m}, \quad \Delta Z = 194.08 - 192.63 = +1.45\text{m}$$

$$\theta = \text{atan2}(1.45, 8.12) = +0.176587\text{ rad} \approx +10.118^\circ$$

- **Longitudinal Structural Vector:** $\hat{u} = (\cos\theta, 0, \sin\theta) = (0.98444, 0, 0.17571)$ (Transverse bay span across island, West to East).
- **Transverse Structural Vector:** $\hat{v} = (-\sin\theta, 0, \cos\theta) = (-0.17571, 0, 0.98444)$ (Bay depth along island axis, North to South toward seawall).
- **Three.js Group Orientation:** `rotation.y = -0.176587 rad` around origin anchor $P_7 = (-31.75, 4.04, 192.63)$.

Under this transform, every column, beam, truss, slab edge, pipe, machine plinth, stair tread, and handrail is positioned with perfect rectilinear geometry that naturally conforms to the southern coastline.

---

## 3. High-Fidelity Geometry Architecture

The reconstructed installation is implemented via five specialized `BufferGeometry` generators in [`hashimaSouthernProwGeometry.ts`](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/hashimaSouthernProwGeometry.ts):

| Geometry Component | Vertices | Structural & Material Features |
| :--- | :---: | :--- |
| **`createProwConcreteGeometry`** | 3,744 | Monolithic 400mm reinforced concrete slab ($Y=4.04\text{m}$), 800mm deep grade beams, bedrock footings, 450mm square RC columns (6 perimeter, 3 central dividing colliery bays), heavy tie beams, clerestory lintels, surviving 2F mezzanine floor slab ($Y=7.18\text{m}$), dog-leg concrete stair stringers/treads, machine foundation plinths, and seawall abutment bulkheads. |
| **`createProwSteelGeometry`** | 9,672 | 3-ton overhead travelling crane runway I-beams, gantry cross-girder, hoist trolley and hook, exposed 22mm corroded tension rebar cages with bent stirrups, 250mm seawater booster pump manifold pipes, flanged pipe fittings, handwheel gate valves, stair handrails, and Observation Deck 3 safety stanchions. |
| **`createProwInteriorGeometry`** | 3,780 | Cast-iron forge hearth with chimney flue throat, drop-hammer anvil block with heavy timber impact cushioning, water quenching pit, sheetmetal bending roller plinth bed, fabrication workbenches, electric pump motor housings, and visitor interpretive plaque. |
| **`createProwDebrisGeometry`** | 1,080 | Delaminated concrete slab fragments, spalled coping chunks, exposed rebar spalls, sandstone gravel scree, and coal silt sediment drifts. |
| **`createProwVegetationGeometry`** | 360 | Halophytic maritime brake ferns (*Pteris vittata*) and spleenwort clusters emerging from expansion joints and cracked concrete. |

---

## 4. Traversable Interiors & Collision Topology

The installation is registered into the spatial and traversal systems in [`hashimaInteriors.ts`](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/hashimaInteriors.ts):

```mermaid
flowchart TD
    Deck3["Observation Deck 3 Promenade<br>(Y = 4.70m)"] -->|East Portal Threshold| Canister["Facility 106: Canister Workshop Hall<br>(Y = 4.04m)"]
    Canister -->|Central Archway| Forge["Facility 108: Blacksmith & Forge Shop<br>(Y = 4.04m)"]
    Forge -->|South Seawall Breach| Seawall["Southern Seawall Crest Overlook<br>(Y = 5.60m)"]
    Forge -->|North Personnel Portal| B30Alley["Block 30 Courtyard Alley<br>(Y = 4.04m)"]
    Canister -->|Flight 1 Ascent| Landing["Staircase Mid-Landing<br>(Y = 5.61m)"]
    Landing -->|Flight 2 Ascent| Mezzanine["2F Engineering Mezzanine<br>(Y = 7.18m)"]
    Mezzanine -->|Catwalk Edge| Overlook["High-Angle Workshop & Sea Overlook"]
```

- **Registered Portals:**
  - `prow_east_portal`: Width 2.4m, Height 3.2m, clearance from Tourist Promenade into Canister Hall.
  - `prow_north_portal`: Width 1.8m, Height 2.8m, connecting northern bay to Block 30 alley.
  - `prow_south_seawall_breach`: Width 2.2m, Height 3.0m, connecting forge hall to outer coastal seawall.
  - `prow_mezzanine_threshold`: Width 1.5m, Height 2.4m, access to upper 2F observation deck.
- **Colliders Registered:**
  - Ground floor slab ($Y = 4.04\text{m}$, clearance 3.14m).
  - Dog-leg stair landing ($Y = 5.61\text{m}$) and 2F mezzanine deck ($Y = 7.18\text{m}$).
  - Machine plinth colliders: Forge hearth, drop hammer anvil, plate bending rolls, and pump skid.

---

## 5. Visual Comparison: Before vs. After (All 15 Positions)

The 15 photographic inspection perspectives compare the pre-refinement procedural footprint against the newly reconstructed AAA installation.

### Position 01: Full Exterior Overview
````carousel
![Position 01 — Before Refinement](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-prow-01-exterior-overview.png)
<!-- slide -->
![Position 01 — Reconstructed AAA](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-prow-01-exterior-overview.png)
````
> **Analysis:**  
> - **Before:** Procedural footprint extruded arbitrary, non-parallel columns that floated on uneven terrain without foundation footings.  
> - **After:** Monolithic reinforced concrete grade slab with heavy foundation piers anchored into bedrock; two distinct workshop bays (Forge & Canister) are articulated with realistic structural concrete framing, steel gantry crane beams, and the modern UNESCO Observation Deck 3 timber promenade.

---

### Position 02: Orthographic Overhead Placement
````carousel
![Position 02 — Before Refinement](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-prow-02-ortho-overhead.png)
<!-- slide -->
![Position 02 — Reconstructed AAA](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-prow-02-ortho-overhead.png)
````
> **Analysis:**  
> - **Before:** The raw polygon produced diamond-shaped and twisted column cross-sections due to vertex normal misalignment.  
> - **After:** Perfectly rectilinear two-bay layout rotated at Azimuth $+10.118^\circ$, showing interior room partitioning, machinery equipment footings, and clean spatial separation from Block 30 to the north and the seawall to the south.

---

### Position 03: Southern Seawall Elevation
````carousel
![Position 03 — Before Refinement](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-prow-03-southern-seawall-elevation.png)
<!-- slide -->
![Position 03 — Reconstructed AAA](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-prow-03-southern-seawall-elevation.png)
````
> **Analysis:**  
> - **Before:** Disconnected, hovering box primitives with zero interface to the southern seawall.  
> - **After:** Massive concrete abutment blocks tie directly into the seawall revetment. Exposed corroded rebar cages, fractured spalled concrete, and weathering runnels accurately depict four decades of typhoon exposure.

---

### Position 04: Landward-Facing Elevation
````carousel
![Position 04 — Before Refinement](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-prow-04-landward-facing-elevation.png)
<!-- slide -->
![Position 04 — Reconstructed AAA](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-prow-04-landward-facing-elevation.png)
````
> **Analysis:**  
> - **Before:** Empty void between Block 30 and the southern prow with flat textured ground.  
> - **After:** Deep industrial facade showing the north personnel entrance, clerestory window lintels, overhead gantry rail supports, and realistic transition into the Block 30 access alley.

---

### Position 05: Main Entrance Threshold
````carousel
![Position 05 — Before Refinement](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-prow-05-main-entrance.png)
<!-- slide -->
![Position 05 — Reconstructed AAA](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-prow-05-main-entrance.png)
````
> **Analysis:**  
> - **Before:** Impassable procedural rubble barriers and unaligned box extrusions.  
> - **After:** Fully traversable 2.4m entrance portal connecting the wooden tourist boardwalk directly into the Canister Workshop, complete with safety railings and visitor interpretive signage.

---

### Position 06: Interior Main Workshop Hall
````carousel
![Position 06 — Before Refinement](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-prow-06-interior-main-hall.png)
<!-- slide -->
![Position 06 — Reconstructed AAA](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-prow-06-interior-main-hall.png)
````
> **Analysis:**  
> - **Before:** Completely empty, featureless terrain slab inside the perimeter fence.  
> - **After:** Authentic heavy industrial interior featuring the massive drop hammer anvil plinth, the coal-fired forge hearth, overhead crane rails, and realistic floor sediment drifts.

---

### Position 07: Interior Secondary Bay
````carousel
![Position 07 — Before Refinement](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-prow-07-interior-secondary-bay.png)
<!-- slide -->
![Position 07 — Reconstructed AAA](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-prow-07-interior-secondary-bay.png)
````
> **Analysis:**  
> - **Before:** Generic flat terrain with disconnected geometry.  
> - **After:** Canister workshop bay showing heavy sheetmetal bending roller plinths, steel pipe manifolds, workbenches, and the dog-leg concrete staircase ascending to the 2F mezzanine.

---

### Position 08: Structural Support Connections
````carousel
![Position 08 — Before Refinement](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-prow-08-structural-support-connections.png)
<!-- slide -->
![Position 08 — Reconstructed AAA](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-prow-08-structural-support-connections.png)
````
> **Analysis:**  
> - **Before:** Tilted, unanchored posts intersecting without joint plates or structural logic.  
> - **After:** Engineered column-to-beam joints with monolithic RC corbels, reinforced concrete capital haunches, steel crane rail brackets, and spalled concrete revealing corroded tension steel.

---

### Position 09: Foundation to Seawall Junction
````carousel
![Position 09 — Before Refinement](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-prow-09-foundation-seawall-junction.png)
<!-- slide -->
![Position 09 — Reconstructed AAA](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-prow-09-foundation-seawall-junction.png)
````
> **Analysis:**  
> - **Before:** Foundation floating in air above the sloping seawall apron.  
> - **After:** Massive stepped foundation plinth keyed directly into the basalt/sandstone bedrock reef and the inner revetment face of the seawall, with realistic salt-efflorescence staining.

---

### Position 10: Roof and Wall Remains
````carousel
![Position 10 — Before Refinement](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-prow-10-roof-and-wall-remains.png)
<!-- slide -->
![Position 10 — Reconstructed AAA](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-prow-10-roof-and-wall-remains.png)
````
> **Analysis:**  
> - **Before:** Uniform flat top surfaces with procedural cuts.  
> - **After:** Natural seismic and typhoon fracture profiles along clerestory walls, exposed steel rebar loops, dangling tie-wire, and spalled concrete edges.

---

### Position 11: Material Deterioration Closeup
````carousel
![Position 11 — Before Refinement](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-prow-11-material-deterioration-closeup.png)
<!-- slide -->
![Position 11 — Reconstructed AAA](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-prow-11-material-deterioration-closeup.png)
````
> **Analysis:**  
> - **Before:** Low-resolution, stretching generic textures with no micro-geometry.  
> - **After:** Highly articulated structural decay: delaminated concrete spalls, exposed rusty 22mm rebar, oxidized cast-iron anvil surfaces, and halophytic brake ferns (*Pteris vittata*) rooted in foundation crevices.

---

### Position 12: Player-Height Interior Inspection
````carousel
![Position 12 — Before Refinement](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-prow-12-player-height-interior.png)
<!-- slide -->
![Position 12 — Reconstructed AAA](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-prow-12-player-height-interior.png)
````
> **Analysis:**  
> - **Before:** Barren wasteland with no sense of human scale or past industrial utility.  
> - **After:** Atmospheric first-person exploration: clear sightlines through the forge hearth archway toward the ocean, overhead gantry rails framing the sky, and clear walkable ground clearance.

---

### Position 13: Northwest Elevation
````carousel
![Position 13 — Before Refinement](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-prow-13-northwest-elevation.png)
<!-- slide -->
![Position 13 — Reconstructed AAA](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-prow-13-northwest-elevation.png)
````
> **Analysis:**  
> - **Before:** Featureless grey prism geometry clashing with the adjacent Block 30 base.  
> - **After:** Believable architectural dialogue between the forge shop's reinforced concrete frame and Block 30's residential facade, maintaining correct historical clearances for material transport carts.

---

### Position 14: Neutral Daylight Inspection
````carousel
![Position 14 — Before Refinement](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-prow-14-neutral-daylight-inspection.png)
<!-- slide -->
![Position 14 — Reconstructed AAA](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-prow-14-neutral-daylight-inspection.png)
````
> **Analysis:**  
> - **Before:** Flat lighting revealing procedural misalignment and harsh untextured faces.  
> - **After:** Clean, shadow-casting architectural presentation verifying all five geometry generators working in concert (concrete framing, steel gantries, machinery furnishings, rubble scree, and vegetation).

---

### Position 15: Nighttime Storm Flashlight Inspection
````carousel
![Position 15 — Before Refinement](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/before-prow-15-nighttime-storm-flashlight.png)
<!-- slide -->
![Position 15 — Reconstructed AAA](/C:/Users/gfrei/.gemini/antigravity/brain/bab04c7d-ed42-4fa1-851b-6439168e5df9/after-prow-15-nighttime-storm-flashlight.png)
````
> **Analysis:**  
> - **Before:** Flashlight cone illuminated crude, flat grey blocks with no specular or normal definition.  
> - **After:** Dramatic atmospheric rendering: direct flashlight beam reveals wet concrete specular highlights, glistening rusty steel rebar, textured rubble piles, and ominous industrial silhouettes against the storm.

---

## 6. Verification & Automated Quality Assurance

All automated verification gates have passed with zero regressions:
1. **TypeScript Typecheck:** `npx tsc --noEmit` &rarr; **0 errors**.
2. **Hashima Full Traversal Suite (`hashima-circulation-tests.mjs`):**  
   - **24 of 24 tests PASS** (including Test X: Southern Prow Service Hall & Maintenance Ruins).
   - Test X executes full player traversal from Tourist Walkway &rarr; East Portal &rarr; Canister Hall &rarr; Forge Hall &rarr; Drop Hammer Plinth &rarr; Seawall Breach &rarr; North Forecourt &rarr; 2F Stair Climb &rarr; Mezzanine Catwalk Overlook with zero collisions.
3. **Interior Unit Tests (`hashima-interiors.test.mjs`):**  
   - **17 of 17 tests PASS**.
4. **Visual Asset Integrity:**  
   - All 15 BEFORE and 15 AFTER inspection screenshots captured at $1440 \times 900$ and permanently archived.
