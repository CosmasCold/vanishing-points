# SOL: HASHIMA — SHAFT 2 COAL BUNKER & SCREENING HALL RECONSTRUCTION
## 第二竪坑桟橋・石炭積込設備（原炭ポケット・炭車チップラー）
### Dedicated AAA Architectural Reconstruction | Structural Alignment Correction | Case 09

> [!IMPORTANT]
> **Reconstruction Scope & Strict Isolation**
> This reconstruction pass was strictly confined to **Shaft 2 Coal Bunker & Screening Hall (OSM `507180764`)**, comprising the 1953 reinforced-concrete pit-mouth trestle (二坑口桟橋), raw-coal storage pocket bunker (原炭ポケット), rotary wagon tippler (チップラー), and directly associated under-bunker screening/conveyor transfer ruins.
> All adjacent completed assets—including the **Dolphin-South Sorting Terrace & Pipe Yard (`507180772`)**, **Coal-Washing Blower House (`507180749`)**, **Dorr Thickener (`507180768`)**, **Oliver Filter Plant**, **Slurry Tanks (`507180754`)**, **Shaft 4 Complex**, **General Office (`507180766`)**, **Winding Engine House (`191468789`)**, **Eastern Seawall Boardwalk (`163051375`)**, **Block 65**, **Block 71**, **Block 57**, and **Hospital Blocks 68/69**—were preserved with zero unintended modifications.

---

## 1. INVESTIGATION & ROOT-CAUSE RESOLUTION OF STRUCTURAL SKEW

### The Structural Defect
In the baseline build, the Shaft 2 Coal Bunker suffered from the identical geometric conflict observed on the Dolphin-South terrace:
1. **Axis-Aligned Foundation Box vs. Angled Footprint**: The survey polygon for OSM `507180764` is an 8-vertex polygon angled at **$25.34^\circ$** relative to the world coordinate grid ($X \in [52.03, 78.16], Z \in [96.66, 114.56]$). The procedural generator `buildRuinedFootprint("507180764", ...)` instantiated an axis-aligned box with rotation $0$, leaving large empty foundation triangles on two corners while the surveyed building perimeter protruded into open dirt on the opposite corners.
2. **Conflicting Tangential Column Rotations**: Perimeter columns were generated along each polygon segment with rotation angle $\text{ang} = -\text{atan2}(dz, dx)$, causing adjacent columns on corner bents to face wildly different rotations, with rebar stubs sticking out at conflicting angles.
3. **Oblique Hopper Box**: The internal bunker hopper was generated as an untextured axis-aligned box ($7.6\text{m} \times 4.2\text{m}$ at rotation $0$), slicing diagonally through the $25.34^\circ$ angled walls.
4. **Foundation Floating & Terrain Disconnect**: The foundation lacked perimeter frost curtain walls down to bedrock, producing daylight gaps where the coastal yard elevation varied.

```mermaid
flowchart TD
    subgraph Defect["Previous Procedural Implementation"]
        D1["Axis-Aligned Box (rotY = 0)"] -.->|Clashes with| D2["Angled Survey Footprint (25.34°)"]
        D3["Segment-Tangent Column Angles"] --> D4["Wildly Skewed Piers & Bent Corners"]
        D5["Axis-Aligned Primitive Hopper"] --> D6["Oblique Intersection with Building Perimeter"]
        D7["Flat 10cm Foundation"] --> D8["Floating Concrete Corners Over Dirt"]
    end
    subgraph Solution["AAA Mathematical Reconstruction"]
        S1["Origin Datum P7 (55.35, 96.66)"] --> S2["Unified Local Frame (u, v) @ 25.3403°"]
        S2 --> S3["Extruded 8-Point Footprint Slab + 35cm Frost Wall"]
        S2 --> S4["7 Transverse RC Portal Bents Spaced Parallel Along u"]
        S2 --> S5["Monolithic RC Hopper Bunker with 45° Valley Slopes"]
        S2 --> S6["Dual 610mm Rail Tracks + Rotary Tippler Cage"]
    end
```

### Mathematical Engineering Correction
We established a dedicated local reference frame anchored at survey vertex $P_7 = (55.35, 96.66)$:
$$\begin{aligned}
\theta &= 25.3403^\circ \approx 0.442272 \text{ rad} \\
\hat{u} &= (\cos\theta, \sin\theta) \approx (0.90379, 0.42798) \quad \text{[Longitudinal Trestle Run, } L = 25.25\text{m]} \\
\hat{v} &= (-\sin\theta, \cos\theta) \approx (-0.42798, 0.90379) \quad \text{[Transverse Bent Width, } W = 7.78\text{m} \dots 13.04\text{m]}
\end{aligned}$$

Every single element in the new dedicated geometry module ([hashimaShaft2BunkerGeometry.ts](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/components/case09/hashimaShaft2BunkerGeometry.ts)) is computed strictly in this local $(u, v)$ coordinate system and mapped to world space via:
$$\begin{bmatrix} x \\ z \end{bmatrix} = \begin{bmatrix} ox \\ oz \end{bmatrix} + u \begin{bmatrix} \cos\theta \\ \sin\theta \end{bmatrix} + v \begin{bmatrix} -\sin\theta \\ \cos\theta \end{bmatrix}$$
with Three.js rotation $\text{rotY} = -\theta$. This guarantees absolute parallelism, orthogonal structural junctions, zero angular skew, and true vertical column alignment.

---

## 2. HISTORICAL RESEARCH & RECONSTRUCTED INDUSTRIAL COMPONENTS

### Historical Role: No. 2 Pit-Mouth Trestle (二坑口桟橋)
Shaft No. 2 was Hashima's primary hoisting shaft. The elevated reinforced-concrete trestle structure replaced older timber/steel trestles in 1953:
- **Haulage Level ($Y = 8.52\text{m}$)**: Narrow-gauge mine tubs (炭車, $610\text{mm}$ track gauge) were hoisted from the pit mouth and trammed along the elevated deck.
- **Rotary Wagon Tippler (炭車チップラー)**: Located at $u = 10.64\text{m}$, directly straddling the loaded track over the hopper mouth. Underground tubs were locked in the tippler cradle and rotated $360^\circ$ to discharge raw mined coal into the bunker below.
- **Raw-Coal Storage Pocket (原炭ポケット)**: Massive reinforced-concrete hopper bunker with sloping $45^\circ$ internal walls guiding coal into a central bottom discharge throat at $Y = 5.20\text{m}$.
- **Screening & Transfer Gallery**: Beneath the hopper throat, a reciprocating plate feeder and vibrating grizzly screen deck transferred sized coal onto an inclined belt conveyor leading northwest to the Baum jig washer in the Coal Preparation Plant.

### Reconstructed Asset Inventory

| Category | Geometry Key | Reconstructed Architectural & Mechanical Elements |
| :--- | :--- | :--- |
| **Concrete Architecture** | `shaft2Concrete` | Monolithic 8-point surveyed foundation slab ($0.39\text{m}$ thick, $Y=3.65\dots4.04$), perimeter toe frost wall down to $Y=3.35$, 7 transverse RC portal bents on stepped spread footings ($1.25\text{m}\times1.25\text{m}\times0.4\text{m}$), $0.56\text{m}\times0.56\text{m}$ chamfered columns rising to $Y=8.50$, bent cap beams with stiffener haunches, mid-height seismic tie-beams, surviving deck slabs on Bays 1, 4, and 6, spalled slab edges with fractured rebar cores, massive exterior bunker walls ($0.55\text{m}$ thick) with 3 tapered counterfort buttresses, $45^\circ$ interior pyramidal hopper valley slopes, drainage gutters, conveyor drive foundation plinths. |
| **Structural Steel** | `shaft2Steel` | Dual $610\text{mm}$ narrow-gauge rail tracks (inbound loaded track and outbound return track), JIS 15kg/m rail profile, timber cross-ties ($0.15\text{m}\times0.12\text{m}\times1.35\text{m}$) spaced every $0.62\text{m}$, steel spike tie plates, fishplates with hex bolts, curved rail buffer wheel stops at south terminal, rotary wagon tippler cage skeleton ($2.7\text{m}$ diameter rolled channel rings with gear teeth segments, trunnion rollers, clamping cradle), grizzly scalping bar deck, bottom discharge funnel with quadrant cutoff gate and handwheel, outer maintenance catwalk with expanded-metal grating, 2-tier pipe handrails ($Y=9.60/9.06$), 16-step steel access stairway along Bent 1, exposed $22\text{mm}$ rebar cages with tie stirrups, baseplates with 4 anchor bolts and double hex nuts. |
| **Machinery & Mechanics** | `shaft2Machinery` | Under-bunker transfer conveyor channel frame ($800\text{mm}$ width), 3-roll $20^\circ$ troughing idler sets spaced every $1.2\text{m}$, return flat idlers, head pulley drum ($450\text{mm}$ dia) with electric motor and roller chain drive guard, authentic crushed 1-ton mining tub (炭車) with welded steel body, rolled lip, endgate latch, drawbar hook, and spoked chilled cast-iron $300\text{mm}$ wheels, reciprocating plate feeder mechanism with eccentric drive wheel, high-pressure hydraulic/lubrication pipe runs along bent cap beams with flanged couplings. |
| **Ruin Debris** | `shaft2Debris` | Anthracite coal slack mounds (deep weathered piles of fine black coal dust beneath the hopper throat and around the tippler base), shattered concrete rubble chunks ($0.15\text{m}\dots0.55\text{m}$), twisted corrugated galvanized iron roofing sheets fallen from the vanished tippler housing, scattered sleeper fragments. |
| **Coastal Vegetation** | `shaft2Vegetation` | Maritime brake ferns (*Pteris vittata*) and spleenwort clusters rooted in moist concrete expansion joints and shaded recesses beneath the hopper, maritime lichen patches. |

---

## 4. HUMAN-SCALE TRAVERSAL & CIRCULATION VERIFICATION

- **Automated Circulation Tests**: Added `Test T` to [scripts/performance/hashima-circulation-tests.mjs](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/scripts/performance/hashima-circulation-tests.mjs). All 20 tests pass.
- **Interior Navmesh Tests**: All 17 tests in [scripts/performance/hashima-interiors.test.mjs](file:///c:/Users/gfrei/OneDrive/Desktop/vanishing-points/scripts/performance/hashima-interiors.test.mjs) pass.
- **TypeScript**: `npx tsc --noEmit` clean with 0 errors.
