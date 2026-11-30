# CASE 08 · RHYOLITE: ARCHITECTURAL RECONSTRUCTION & SPATIAL MASTER PLAN
## Vanishing Points · Technical & Environmental Specification

---

### 1. COORDINATE SYSTEM & SPATIAL ORIENTATION

- **World Center (0, 0, 0):** Intersection of historic **Golden Street** (North-South spine) and **Broadway** (East-West cross street), directly opposite the northwest corner of the **John S. Cook & Co. Bank Building**.
- **Axes:**
  - $+X$ = East (toward Beatty and the alluvial wash)
  - $-X$ = West (toward the Death Valley mountain rim and the sunset horizon)
  - $+Y$ = Up (World elevation)
  - $+Z$ = South (down-slope along Golden Street toward the Railroad Depot)
  - $-Z$ = North (up-slope along Golden Street toward Ladd Mountain and the Schoolhouse)
- **Topographic Slope:**
  - Terrain slopes down from North ($-Z$) to South ($+Z$) at a steady $5.0\%$ gradient.
  - $Y(Z) = -Z \times 0.05$ (e.g. at $Z = -80\text{ m}$, $Y \approx +4.0\text{ m}$; at $Z = +120\text{ m}$, $Y \approx -6.0\text{ m}$).

---

### 2. LANDMARK PLACEMENT & BOUNDING VOLUMES

| Landmark | Coordinates $[X, Y, Z]$ | Footprint $[W, D, H]$ | Description & Architectural State |
| :--- | :--- | :--- | :--- |
| **John S. Cook & Co. Bank** | $[+12.0, Y(0), +14.0]$ | $18.5\text{ m} \times 24.0\text{ m} \times 12.5\text{ m}$ | 3-story concrete/limestone ruins with Romanesque ground-floor arches, open roofless interior, concrete vault. |
| **Overbury Building Ruins** | $[+12.0, Y(-26), -26.0]$ | $14.0\text{ m} \times 18.0\text{ m} \times 8.0\text{ m}$ | 2-story jagged concrete/stone ruins with arched window openings along Golden Street. |
| **Porter Brothers Store** | $[-14.0, Y(-10), -10.0]$ | $12.0\text{ m} \times 16.0\text{ m} \times 6.5\text{ m}$ | 1.5-story facade wall with wide commercial storefront openings, rubble-stone foundations. |
| **Rhyolite Schoolhouse** | $[+22.0, Y(-90), -90.0]$ | $20.0\text{ m} \times 14.0\text{ m} \times 9.5\text{ m}$ | 2-story classical concrete school shell with triangular pediment, entrance portico, and window voids. |
| **Tom Kelly's Bottle House** | $[-36.0, Y(-50), -50.0]$ | $6.5\text{ m} \times 9.2\text{ m} \times 4.2\text{ m}$ | Intact restored single-story cottage with 50,000 embedded bottle walls, timber roof, and covered porch. |
| **Town Jail** | $[+32.0, Y(-15), -15.0]$ | $5.5\text{ m} \times 6.5\text{ m} \times 3.6\text{ m}$ | Monolithic cast-concrete cube with iron window grilles and steel doorway. |
| **LV&T Railroad Depot** | $[-20.0, Y(+110), +110.0]$ | $31.0\text{ m} \times 12.5\text{ m} \times 10.0\text{ m}$ | Intact 2-story Mission Revival depot with red tile roof, curved parapets (*espadañas*), and track bed. |
| **Victorian Return Lamp** | $[-6.0, Y(+4), +4.0]$ | Canonical Asset | The canonical Vanishing Points streetlamp standing at the Golden St & Broadway intersection. |

---

### 3. ARCHITECTURAL HIERARCHY & DETAILED MODELING SPECIFICATIONS

#### A. John S. Cook & Co. Bank Building
1. **West Facade (Golden Street):**
   - Three ground-floor round arches with molded voussoirs and prominent keystones.
   - Rusticated ashlar stone quoining on external building corners.
   - Second- and third-floor rectangular window bays with dressed stone sills and lintels.
   - Fractured parapet top with missing sections where decorative roof balustrades fell.
2. **South Facade (Broadway):**
   - Main entrance corner archway leading into the former banking hall.
   - Symmetrical window arrangements continuing the classical rhythm.
3. **Interior Banking Chamber:**
   - Monolithic concrete vault structure ($4.0\text{ m} \times 4.5\text{ m} \times 3.5\text{ m}$) with 14-inch thick concrete walls and open steel safe aperture.
   - Collapsed floor joist pockets cut into the interior concrete walls.
   - Debris field of fallen stone blocks, fragmented bricks, and desert gravel.

#### B. Las Vegas & Tonopah Railroad Depot
1. **Central Two-Story Pavilion:**
   - Mission Revival curved gable parapet (*espadaña*) rising above the roofline.
   - Hipped roof clad in terracotta S-curved Spanish barrel tiles.
   - Telegrapher's bay window extending from the upper stationmaster's office.
2. **Wings & Platform Arcade:**
   - South passenger waiting wing and north baggage/express freight wing.
   - Semicircular arched arcade along the passenger loading platform.
   - Heavy timber overhang brackets supporting weathered wooden platform roofs.
3. **Railroad Trackbed:**
   - Raised ballast prism (crushed basalt and desert gravel) curving past the platform.
   - Weathered timber tie impressions and abandoned iron spikes.

#### C. Tom Kelly's Bottle House
1. **Bottle Wall Construction:**
   - Dense horizontal tiers of glass bottles embedded neck-inward into adobe-tinted mortar.
   - Characteristic color distribution: dark amber (beer), seafoam aqua (soda/water), clear, and sun-purpled amethyst.
2. **Woodwork & Framing:**
   - Weathered timber corner posts, door frames, and double-hung 2-over-2 window frames.
   - Front timber-decked porch with rustic posts and corrugated galvanized roof overhang.

#### D. Rhyolite Public Schoolhouse
1. **Entrance Portico:**
   - Grand classical entrance with triangular pediment supported by square concrete pillars.
   - Arched doorway threshold leading to open concrete floor slab.
2. **Classroom Window Enfilade:**
   - Rows of tall rectangular openings framing views of Ladd Mountain and the Bullfrog Hills.
   - Fractured upper wall courses showing exposed iron reinforcement bars.

---

### 4. TERRAIN, ROAD GRID & VEGETATION ARCHITECTURE

1. **Procedural Alluvial Bajada Mesh:**
   - High-density central playable terrain ($250\text{ m} \times 320\text{ m}$) with fine micro-relief, subtle wash gullies, and road gutters.
   - Surrounding mountain silhouette geometry ($1200\text{ m}$ perimeter) modeling Ladd Mountain to the north and the Bullfrog Hills ridgelines to the east and west.
2. **Golden Street & Historic Roads:**
   - 20 m wide Golden Street roadbed with worn vehicle/wagon tracks, compacted caliche center, and eroded gravel shoulders.
   - Surviving concrete sidewalk slabs along Golden Street with step curbs and expansion joints.
3. **Desert Vegetation Distribution:**
   - *Creosote Bushes (Larrea tridentata):* Irregular instanced clusters with olive foliage and dark gnarled branches.
   - *Shadscale (Atriplex confertifolia):* Pale silver-gray desert scrub along wash banks.
   - *Ephedra & Bunchgrass:* Golden-straw dried bunchgrass clumps in sheltered ruin corners and roadway margins.

---

### 5. LIGHTING & ATMOSPHERE SPECIFICATION

- **Directional Residual Sun (Western Horizon Glow):**
  - Position: $[-80, 8, -30]$ (low on the western horizon).
  - Intensity: $0.35$ | Color: `#ffaa77` (warm amber dusk).
  - Casts long, dramatic silhouettes eastward across the desert floor.
- **Ambient Desert Skylight:**
  - Ambient Color: `#223355` (deep twilight blue fill) | Intensity: $0.48$.
  - Preserves stone texture and architectural legibility without crushing blacks.
- **Post-Processing Preset (`"rhyolite"`):**
  - Exposure: $1.06$, Contrast: $1.14$, Saturation: $0.96$.
  - Shadow Tint: Cool desert twilight slate `[0.92, 0.95, 1.05]`.
  - Highlight Tint: Warm residual horizon ember `[1.12, 1.02, 0.90]`.
  - Anamorphic Flare: Smooth bloom-sampled horizontal flare with zero geometry ghosting.

---

### 6. COMPONENT ARCHITECTURE FOR IMPLEMENTATION

```
components/case08/
├── RhyoliteShell.tsx                  # Main scene container & canvas mount
├── RhyoliteShell.module.css           # HUD, return button, and archival overlay styles
├── RhyoliteCamera.tsx                 # Shared unified locomotion & 60° FOV camera
├── RhyoliteEnvironment.tsx           # Environment orchestrator & lighting
├── RhyoliteTerrain.tsx                # Alluvial bajada, roads, and Bullfrog Hills
├── RhyoliteVegetation.tsx             # Instanced creosote, shadscale, and desert grass
├── RhyoliteCookBank.tsx               # High-fidelity 3-story John S. Cook Bank ruins
├── RhyoliteDepot.tsx                  # Mission Revival Railroad Passenger Depot
├── RhyoliteBottleHouse.tsx            # Tom Kelly's Bottle House with detailed bottle walls
├── RhyoliteSchoolhouse.tsx            # Classical concrete school ruins & pediment
├── RhyoliteAuxiliaryRuins.tsx         # Overbury building, Porter Bros store, Jail, foundations
└── RhyoliteInvestigationAnchors.tsx   # Archival inspection anchors & return lamp anchor
```
