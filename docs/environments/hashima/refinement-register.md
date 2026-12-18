# Case 09: Hashima Island (Gunkanjima) — Architectural Completeness & Refinement Register

**Era Target:** Circa 2013 Coastal Survey (UNESCO / Nagasaki Meiji Industrial Revolution era)  
**Coordinate System:** Metric local survey (`headingDegrees: 34.06°`, 51 OSM-surveyed building footprints in `components/case09/hashimaGeography.json`)  
**Hardware Verification Target:** NVIDIA GeForce RTX 4050 Laptop GPU (Direct3D11 / Chromium 1440×900)

---

## Before vs. After Measured Performance & Verification Summary

| Metric | SOL Baseline (`docs/environments/case09/baseline/`) | Antigravity Refined (`docs/environments/case09/refinement/`) | Delta / Status |
|---|---|---|---|
| Layout Unit Tests (`hashima-layout.test.mjs`) | 8 / 8 pass | 8 / 8 pass | Pass (100%) |
| Full Browser Traversal & Disposal (`hashima-browser.mjs`) | Pass | Pass (stair climb, crouch, flashlight, lamp return, map `9`, 2× disposal) | Pass (100%) |
| `structuralRoots` | 1 | 1 (`hashima-static-structures`) | Preserved |
| Draw Calls (all views) | 86–246 (dense sweep: 223) | **71–155** (dense sweep: **134**) | **-40% draw calls** |
| Uploaded Geometries (VRAM) | 89 | **56–65** (post-disposal leak: 0) | **-27% geometry buffers** |
| Uploaded Textures (VRAM) | 53 | **53** (post-disposal leak: 0) | **+0 textures** |
| Dense Courtyard Frame Time (`medianMs` / `p95Ms` / `maxMs`) | 6.10 / 6.70 / 7.40 ms | **6.00–6.10 / 6.70–6.80 / 7.30–7.60 ms** (~164 FPS) | **Parity (~164 FPS)** |
| Flashlight Impact (OFF vs ON, `medianMs`) | — | **6.10 ms** vs **6.10 ms** | **0.0 ms overhead** |
| Shared Player Camera FOV | `55°` | `55°` (verified across every pose) | Untouched |
| Console Errors | 0 | **0** | Clean |

---

## 1. Major Landmark Buildings

| ID | Building / Zone | Baseline Status | Final Status | Verified Changes Implemented |
|---|---|---|---|---|
| `30` | **Building 30** (1916 7F reinforced concrete courtyard apartment) | `NEEDS CORRECTION` | `COMPLETE` | Added solid dark interior room backing (eliminating hollow wireframe see-through), recessed lightwell corridor galleries & rusted tubular railings on floors 1–6, continuous framed ground passage ceiling/beams/sidewalls/conduits/switchbox, continuous overhead passage lintel, visible aged timber *shoji* sliding-door frames & corner rubble inside lightwell, inset rooftop stair head & concrete water tank (fixed corner-overhanging roof box). Verified in `02`, `03`, `04`, `F-block30`, `reference-A-block30`. |
| `65` | **Building 65** (9F–10F U-shaped courtyard housing + rooftop kindergarten) | `NEEDS CORRECTION` | `COMPLETE` | Eliminated ground/2F sky see-through via inset interior backing & cross-wall dividers; added stepped 10th-floor south wing ("New 65") flush with south wing geometry; articulated inner-U corridor balconies with cantilevered lips, rusted handrails, recessed timber frames & ground-floor entry doors; replaced placeholder roof box with full Rooftop Kindergarten pavilion (multi-pane steel windows, overhanging roof eave, playground safety fence, sandbox curb & rusted slide, dual inset stair penthouses & elevated water tank); added concrete courtyard drainage curbs & curved grass tufts. Verified in `E-courtyard65`, `05`, `06`, `07`. |
| `16`–`20`, `stair-head-A..D` | **Buildings 16–20** (9F western urban canyon & stair towers) | `INCOMPLETE` | `COMPLETE` | Added interior room backing with selective upper blown-out rooms, concrete sun-hoods (*hisashi*), sills, dark iron mullions, translucent reflective coastal glazing, vertical drainpipes, safely inset stair penthouses & elevated concrete skybridges linking `16↔17↔18↔19↔20`. Verified in `A-west-silhouette`, `02-residential-alley`, `14-west-canyon-closeup`. |
| `school-70` | **Building 70** (Hashima Elementary & Junior High School, 7F) | `NEEDS CORRECTION` | `COMPLETE` | Replaced hollow wireframe look with interior classroom depth, iconic horizontal ribbon classroom window mullions & continuous concrete sun-breakers, rooftop playground perimeter safety fence, inset stair penthouse, and seaward lower-floor concrete saltwater spalling with exposed rusted rebar. Verified in `B-northeast`, `06`, `07`, `reference-B-school`. |
| `69`, `68` | **Buildings 69 & 68** (Hashima Hospital 4F + Isolation Ward 2F) | `INCOMPLETE` | `COMPLETE` | Added solid interior depth, sunlit hospital balcony galleries with rusted railings, concrete sills, framed windows, and inset roof penthouses. Verified in `B-northeast`, `D-overhead`. |
| `gym-71` | **Building 71** (School Gymnasium, 2F ruined) | `INCOMPLETE` | `COMPLETE` | Replaced floating ruin wall artifacts with structurally grounded masonry walls, 6 rusted steel pitched Warren roof trusses anchored cleanly on steel support stanchions, purlins, floor rubble & coastal weeds. Verified in `07`, `reference-B-school`. |
| `21, 22, 31, 39, 48, 51, 56–61, 66, 67` | **Western & Central Residential Blocks** (3F–8F) | `NEEDS CORRECTION` | `COMPLETE` | Added dark interior depth, recessed mullions, reflective glazing, concrete sills/sun-hoods, drainpipes, safely inset rooftop penthouses & merged static floor slabs. Verified in `A-west-silhouette`, `B-northeast`, `02-residential-alley`. |
| `1, 2, 3, 8, 12, 13, 14, 25` | **Upper Rock Spine Apartments** (3F–5F elevated on `y = 20–26 m`) | `INCOMPLETE` | `COMPLETE` | Added deep concrete foundation skirts meeting the volcanic slope cleanly (zero hovering corners), weathered plaster shaders, interior depth, recessed mullions & glazing, and cleared Building 1's rooftop cleanly beneath Hashima Shrine. Verified in `G-arrival`, `05-upper-terrace`, `13-shrine-closeup`. |

---

## 2. Staircases, Vertical Circulation & Passages

| Feature | Baseline Status | Final Status | Verified Changes Implemented |
|---|---|---|---|
| **Mapped Residential Staircase (`FLIGHTS`, OSM way `507180731`)** | `NEEDS CORRECTION` | `COMPLETE` | Reconstructed full solid concrete stair carriages descending into terrain (eliminating floating `0.2 m` step slivers), flanking concrete retaining sidewalls & stepped parapets trimmed clear of switchbacks, rusted tubular steel handrails on stanchions, and solid joined concrete landing platforms at `y = 4, 18, 20, 26`. Verified visually (`09`, `10`) and mechanically via live `WASD+Shift` `realStairClimb` test (`y = 20.03 → 21.93 → 27.94 m`). |
| **Building 30 Ground Passage (`x ∈ [-8.5, 12], z ∈ [125.5, 129]`)** | `NEEDS CORRECTION` | `COMPLETE` | Framed passage ceiling slab, 4 concrete drop beams, continuous overhead lintel, flanking sidewalls, conduits & electrical switchbox while preserving 100% walkable corridor clearance. Verified in `03`, `F-block30`, and `hashima-layout.test.mjs`. |

---

## 3. Industrial & Mining Infrastructure (Eastern Apron)

| ID / Feature | Baseline Status | Final Status | Verified Changes Implemented |
|---|---|---|---|
| **Circular Coal Thickener (`[60.7, 4.45, 40.6]`)** | `INCOMPLETE` | `COMPLETE` | Reconstructed full cylindrical concrete basin with 16 exterior buttresses, inner overflow launder ledge, dark water pool, central pier & drive gearbox, full-diameter rusted steel rotary Warren-truss rake bridge with handrails & access stairs, and elevated overhead slurry feed pipe. Verified in `C-south-apron`, `D-overhead`, `10`. |
| **Eastern Coal Conveyor Gallery (`x ≈ 74.8, z = -58..48`)** | `INCOMPLETE` | `COMPLETE` | Replaced 11 flat rust portals with reinforced concrete twin-column portal bents & X-bracing, continuous inclined steel Warren-truss conveyor bridge, trough bed, partial storm-torn corrugated roof hoods, and Coal Transfer / Loading Chute Tower completely clear of the thickener. Verified in `B-northeast`, `C-south-apron`, `G-arrival`, `10`. |
| `winder`, `filter`, `fourth-shaft`, `substation`, `blower`, `flotation`, `compressor`, `fan`, `office`, `management`, `meeting`, `east-store`, `north-store`, `water-reservoir` | `NEEDS CORRECTION` | `COMPLETE` | Rewrote ruin wall generator with strict pier-height tracking so zero lintels/beams float mid-air; upgraded `winder` to procedural running-bond Meiji brick with concrete winding-drum pedestals & a 4-column grounded steel gantry crane; added Shaft No. 4 pithead concrete collar & battered rusted steel headframe with backstay struts; added overhead pipe racks, substation transformers with ceramic insulators, horizontal steel pressure tanks on cradles, and grounded brick/concrete rubble mounds. Verified in `02`, `reference-A-block30`, `reference-B-school`, `10`. |

---

## 4. Coastal Seawalls, Dolphin Pier, Landforms & Landmarks

| Feature | Baseline Status | Final Status | Verified Changes Implemented |
|---|---|---|---|
| **Perimeter Seawall (`PERIMETER`)** | `NEEDS CORRECTION` | `COMPLETE` | Added mitered corner buttress piers at every vertex (zero corner gaps), battered wave-deflector lower skirt, cantilevered wave-return coping lip, framed Dolphin Pier portal piers, wet intertidal algae/salt weathering shader, and shoreline concrete wave-break blocks. Verified in `G-arrival`, `07-seawall`, `C-south-apron`, `reference-B-school`. |
| **Dolphin Pier (`[101.5, 3.7, 58]`, `PIER`)** | `NEEDS CORRECTION` | `COMPLETE` | Eliminated the floating green `publicPaving` protrusion beside the pier; added textured concrete deck curbs, 9 wet concrete pilings, heavy rubber/timber dock fenders, 7 cast-iron mooring bollards, and flanking rusted steel safety railings. Verified in `G-arrival`, `C-south-apron`. |
| **Tourist Observation Paving (`publicPaving`, OSM `163051375`)** | `NEEDS CORRECTION` | `COMPLETE` | Clamped all vertices strictly inside `PERIMETER`, raised cleanly to `y = 4.028` with `polygonOffset`, and harmonized weathered concrete tone (eliminating both the Dolphin Pier floating plate and diagonal Z-fighting). Verified in `G-arrival`, `C-south-apron`, `D-overhead`. |
| **Central Volcanic Rock Spine (`HashimaLandforms.tsx`)** | `NEEDS CORRECTION` | `COMPLETE` | Converted to indexed `0.75 m` smooth-normal mesh matching `terrainHeight(x, z)` 1:1 with organic 3-octave FBM dark volcanic basalt, terraced *ishigaki* lower stone courses, and patchy coastal moss (zero polygonal faceting or diagonal striping). Verified in `G-arrival`, `02`, `C-south-apron`, `10`. |
| **Lighthouse Beacon (`[-4.5, 26, 83.5]`)** | `INCOMPLETE` | `COMPLETE` | Reconstructed tapered white weathered concrete tower, stepped plinth, recessed rusted steel access door, exterior iron climbing ladder, cantilevered concrete gallery deck with 10-post iron railing, glazed lantern room with mullions & Fresnel optic core, and verdigris copper dome + lightning rod. Verified in `12-lighthouse-beacon`, `G-arrival`, `02`. |
| **Hashima Shrine (`[-4.14, -84.79]`)** | `INCOMPLETE` | `COMPLETE` | Elevated cleanly above Building 1's `32.6 m` roof deck onto a stepped stone sanctuary dais (`y = 33.15`) with approach stairs, inward-battered stone *torii* gate (*kamebara*, *hashira*, *nuki*, *gakuzuka*, *kasagi*), intact & weathered broken stone *tōrō* lanterns, and ruined *honden* sanctuary with aged timber eaves. Verified in `13-shrine-closeup`. |

---

## 5. Materials, Glazing, Lighting, Water & Vegetation

| System | Baseline Status | Final Status | Verified Changes Implemented |
|---|---|---|---|
| **Architectural Materials & Glazing (`hashimaMaterials.ts`)** | `NEEDS CORRECTION` | `COMPLETE` | Created 12 distinct procedural materials sharing 1 lightweight 512×512 weathering texture (`concrete`, `plaster`, `brick`, `seawall`, `rust`, `darkIron`, `interior`, `wood`, `glass`, `whiteConcrete`, `verdigris`, `rubble`) with organic FBM world-space weathering (zero diagonal waves/spots) and translucent reflective coastal glazing. Added shadowless NW maritime sky fill light so west facades show full concrete relief. |
| **Coastal Sea & Surf (`HashimaEnvironment.tsx`)** | `NEEDS CORRECTION` | `COMPLETE` | Upgraded to 4-direction East China Sea swell + 3-octave value-noise organic water normals + coastal reef shallows tint + crisp lacy surf foam (eliminating corduroy wave striping). Verified in `A`–`D`, `06`. |
| **Coastal Vegetation (`HashimaVegetation.tsx`)** | `NEEDS CORRECTION` | `COMPLETE` | Replaced rigid triangle spikes and dark quad speckles with 3-segment curved vertex-colored coastal grass tufts (in courtyard cracks, lightwell corners, ruin bases, rooftop kindergarten) and wind-sculpted multi-lobe coastal shrubs seated cleanly into the volcanic rock spine (`y - 0.18`, keeping stairs & shrine clear). Verified in `E-courtyard65`, `03`, `07`, `10`. |
