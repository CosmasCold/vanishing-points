# Case 09: Hashima Island (Gunkanjima) — Measured Geographical & Elevation Survey

**Reference Sources:**
- Japan Time Atlas 3D Gunkanjima (`https://japantimeatlas.com/3d/gunkanjima`)
- Geospatial Information Authority of Japan (GSI Maps, `https://maps.gsi.go.jp/`)
- UNESCO World Heritage Listing #1484 (`https://whc.unesco.org/en/list/1484/`)
- Cabinet Secretariat Industrial Heritage Conservation Report (`siryou_en04.pdf`)
- Simulating Silence Building Inventory (`https://simulating-silence.org/production/buildings/`)
- OpenStreetMap GSI Ortho Survey (`components/case09/hashimaGeography.json`, `headingDegrees: 34.06°`, `extent: 193.51 m × 512.28 m`)

---

## Measured Elevation Comparison Table (Meters Above Sea Level — `y = 0.0 m`)

| Location / Feature | Documented Reference Elevation | Reconstructed Model Elevation | Source Confidence |
|---|---|---|---|
| **East China Sea Mean Level** | `0.0 m` ASL | `0.0 m` | Verified |
| **Offshore Volcanic Basalt Reefs (`COAST`)** | `-1.5 to +0.8 m` ASL | `-1.70 to +0.65 m` | Verified (OSM Coast) |
| **Dolphin Pier Deck (`[110, 58]`)** | `~3.8–4.2 m` ASL | `4.00 m` | Verified (OSM Pier + photo scale) |
| **East Colliery Reclaimed Apron & South Apron** | `~4.0–4.5 m` ASL | `4.00 m` | Verified |
| **Sheltered East Quay Seawall Crest (`x > 50`)** | `~6.5–7.2 m` ASL | `6.60 m` (coping `+0.34 m`) | Verified |
| **Typhoon-Facing West & Southwest Seawall Crest (`x < -22` or `z > 175`)** | `~9.0–10.0 m` ASL | `9.10 m` (coping `+0.34 m`) | Verified (UNESCO / Meiji seawall survey) |
| **North Seaward Seawall Crest (`z < -210`)** | `~8.0–8.5 m` ASL | `8.20 m` | Verified |
| **Building 30 Ground Passage & Lightwell (`[-4, 127]`)** | `~4.0 m` base, 7F (`~26.0 m` roof) | `4.00 m` base, 1F/2F/3F (`4.0 / 7.15 / 10.30 m`), 7F roof `26.05 m` | Verified (1916 7F RC survey) |
| **Building 65 Courtyard & Foundations (`[-23, -153]`)** | `~4.0 m` courtyard, 9F–10F (`~32–35.5 m` roof + kindergarten) | `4.00 m` base, 1F/2F/3F (`4.0 / 7.15 / 10.30 m`), 9F roof `32.35 m`, 10F South "New 65" wing `35.50 m` | Verified |
| **Building 70 School (`[36, -161]`)** | `~4.0 m` base, 7F (`~26.0 m` roof playground) | `4.00 m` base, 1F/2F/3F (`4.0 / 7.15 / 10.30 m`), 7F roof `26.05 m` | Verified |
| **Buildings 16–20 Western Cliff Apartments** | `~4.0 m` reclaimed base, 9F (`~32.3 m` roof) | `4.00 m` base, B17–B18 1F/2F/3F (`4.0 / 7.15 / 10.30 m` + 3F skybridge), 9F roof `32.35 m` | Verified |
| **Central Natural Rock Core — North Bench (`z ∈ [-108, -79]`)** | `~10–14 m` terraced rock bench | `12.0 m` | Inferred (photo + GSI contour) |
| **Central Natural Rock Core — Mid Bench (`z ∈ [-72, -45]`, B1/B12)** | `~18–22 m` terraced rock bench | `20.0 m` | Inferred (photo + GSI contour) |
| **Central Natural Rock Core — Upper Plateau (`z ∈ [-39, 110]`, B2/B3/B8/B13/B14/B25/Beacon)** | `~25–28 m` terraced rock spine | `26.0 m` (connected by East Mapped Stair `4→18→20→26` & West Jigokudan `26→18→10→4`) | Inferred from OSM stair & building counts |
| **Hashima Shrine Rocky Summit Pinnacle (`[-4.14, -84.79]`)** | Natural peak rises above B1 (`~33–38 m` shrine crest; max island summit w/ upper structures `~47.7 m` ASL) | `33.15 m` sanctuary dais, *torii* crest `37.6 m`, adjacent Beacon finial `38.0 m` & B2/B3/B14 rooflines `39–42 m` | Verified peak geometry / Inferred local bench step |
| **Building 1–25 Upper Spine Foundations** | Terraced concrete foundation skirts into rock core | Deep concrete foundation skirts descending continuously into `terrainHeight(x, z)` (zero floating corners) | Verified in runtime inspection |

---

## Multi-Level Traversal & Interior Inventory (Implemented & Collision-Verified)

1. **Building 30 (`30`):** 3 accessible floors (`4.0 / 7.15 / 10.30 m`), 9 distinct corridors/apartments/lightwell galleries, 1 dog-leg concrete interior stairwell (`b30-st-1a..2b`), 3 exterior/lightwell portals, 3F rubble collapse barrier.
2. **Building 65 (`65`):** 3 accessible floors (`4.0 / 7.15 / 10.30 m`) spanning both the 51 m East Spine and 31 m South Wing, 15 distinct corridors/apartments/washroom/balcony galleries, 2 dog-leg concrete interior stairwells (SE & NE), 3 courtyard portals + **3F Elevated Concrete Skybridge directly into School 70 (`y = 10.30 m`)**.
3. **Building 70 — Hashima School (`school-70`):** 3 accessible floors (`4.0 / 7.15 / 10.30 m`), 5 furnished classrooms (slate chalkboards, wooden podiums, desks, dead fluorescent fixtures) + 3 long hallways, 1 interior concrete stairwell, 2 courtyard portals + **3F West Skybridge connection from Building 65**.
4. **Buildings 18 & 17 Western Canyon (`18`, `17`):** 3 accessible floors in each building (`4.0 / 7.15 / 10.30 m`), 12 compact canyon rooms/corridors, 2 interior concrete stairwells + **Walkable 3F Elevated Canyon Skybridge (`y = 10.30 m`)** connecting Building 18 ↔ Building 17 high above the alley.
5. **Shaft No. 2 Brick Winding House (`winder`):** 2 accessible levels (`4.0 m` machinery hall + `7.2 m` elevated steel inspection catwalk), 1 industrial steel staircase, 2 open brick archway entrances, switchgear cabinets & overhead pipe manifold.
6. **Jigokudan Western Rock-Spine Descent Stair (`z = -8.0`):** 3 connected exterior concrete flights & landings descending continuously from the `26.0 m` upper rock plateau straight down to `4.0 m` in the western alley beside Building 19/18/17.

---

## Topographic Accuracy Correction (Multi-Tiered Rock Core & Retaining Walls)

The earlier linear `18 m` eastern embankment ramp (`eastToe(z) + 7 m` artificial toe bloat, `if (x > 24 && z > 45 && z < 53) h = 4` stair notch hack, smooth parabolic Shrine mound, and scattered rounded `SpineShrubs`) was replaced with Hashima's documented multi-tiered geological & retaining-wall architecture anchored directly to OSM `CLIFFS[0..2]` (`EAST_CLIFF_LINE` in `components/case09/hashimaLayout.ts`):

- **Tier 1 (`y = 3.5 → 12.4 m`):** Battered Meiji *Amakawa* stone *ishigaki* masonry retaining wall seated flush into the flat `4.0 m` concrete mine apron, braced with vertical concrete counterfort buttresses, drainage weep-holes, and a horizontal concrete coping terrace ledge (`y ≈ 12.58 m`).
- **Tier 2 (`y = 12.4 → 20.4 m`):** Stratified fractured Nagasaki Paleogene sandstone/shale exposed bedrock outcrops (`HashimaLandforms.tsx`, instanced world-space bedding shader in linear RGB — zero smooth ramp or regular grid lines).
- **Tier 3 (`y = 19.6 → 26.0 m`):** Engineered upper concrete retaining wall, pilasters, coping lip, and rusted iron safety railing supporting the upper apartment blocks (`B2`, `B3`, `B8`, `B13`, `B14`, `B25`, Beacon).
- **Surveyed Historic Retaining Stairs:** OSM `507180731` (playable southern residential stair `4 → 18 → 20 → 26 m`), OSM `507180729` (五十段 "50 Steps" northern retaining stair `12 → 4 m`), and OSM `507180730` (mid-spine switchback stair `20 → 26 m`).
- **2013 Cliff Vegetation:** Replaced unsupported floating slope shrubs with `CliffCreviceFoliage` (multi-frond coastal ferns & trailing ivy anchored exclusively along horizontal retaining-wall coping ledges, rock fracture shelves, and base drainage seams, with wide stair clearance).
- **Verified Runtime & Visual Checks:** 6 neutral-daylight (`?daylightInspect=1`) + 6 nighttime captures verified in `docs/environments/case09/topography/daylight/` and `docs/environments/case09/topography/night/`; `13 / 13` layout & interior pathing tests passed; full `hashima-browser.mjs` traversal & 2× disposal check passed (`median 6.10 ms` / `p95 6.60 ms` on RTX 4050 Laptop GPU, `0` console errors, `0` leaked geometries/textures).
