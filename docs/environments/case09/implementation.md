# Case 09 — Hashima Island

## Implemented scope

The playable slice represents the abandoned island around **2013**. It connects the southern residential approach and return lamp, Block 30's lightwell, western alleys, Block 65's U-shaped courtyard, the central terrace stair, a service rooftop switchback, and a seawall viewing deck. Surrounding buildings and the industrial apron establish the larger island.

The island uses an approximately 480 × 160 m tapered perimeter, with housing along the western side and central spine and former mining structures to the east and south. The local long axis follows Hashima's roughly NNE orientation; map north points toward the upper left. Dimensions of individual footprints and navigable stairs are approximations, not a measured conservation survey.

### Research and reconstruction decisions

| Reference | Used for |
| --- | --- |
| [Official Meiji industrial heritage component page](https://www.japansmeijiindustrialrevolution.com/en/site/nagasaki/component04.html) | Mining history; apartment and industrial landmarks; reference photographs of the island and Block 65. The mine closed in 1974. |
| [Nagasaki tourism / municipal destination entry](https://en.at-nagasaki.jp/spot/51797) | Island scale, setting and overall silhouette. |
| [Gunkanjima operator's illustrated island map](https://www.gunkanjima-concierge.com/pdf/leaflet2026_en.pdf) | Relative arrangement of residential blocks, school, shrine, piers and mining remains. Modern map used for topology, not as a 2013 damage inventory. |
| [Esri World Imagery service](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) | Satellite comparison of perimeter, long-axis orientation, housing density and open industrial apron. Imagery date was not established. |
| [UNESCO property maps](https://whc.unesco.org/en/list/1484/maps/) | Heritage component and geographic context. |
| [UNESCO state-of-conservation documentation](https://whc.unesco.org/document/179734) | Search-accessible conservation descriptions helped cross-check building identities; the full large document was not downloaded/read. |
| [UNESCO 2021 mission report](https://whc.unesco.org/document/188249), [related Committee documentation](https://whc.unesco.org/document/188268) | Historical interpretation context, including the need to acknowledge wartime forced labour. No fictional victim account or supernatural interpretation is imposed by this environment. |

Research images were inspected privately. No third-party aerial, official photograph, satellite tile or map is shipped as a game texture. The Archive dossier image is generated from this implementation.

### Recognizable landmarks

- **Block 30:** seven-storey residential mass arranged around an enclosed lightwell, with an entrance passage through the eastern wing.
- **Block 65:** tall U-shaped residential wings with deep balcony grids surrounding the northern courtyard.
- **Central spine:** stepped retaining faces and elevated blocks, reached by the main concrete stair.
- **Industrial edge:** fitter's workshop mass, roofless management structure, No. 2 shaft entrance-bridge interpretation, brick winder remnant, machine beds and conveyor supports.
- **Sea defenses:** continuous segmented walls, capstones, tidal band, localized surf and a sea-facing platform.

Apartment facades use recessed floor slabs, columns, partitions, broken balcony rails, glazing remnants and rebar. Seeded material variation, cracks, damp streaks and localized rubble avoid identical clean surfaces. Wind affects small planting pockets; vegetation is restricted to sheltered soil and drainage areas. Overcast marine light, restrained haze, animated water and procedural wind/surf audio establish the coastal setting.

## Shared systems and integration

| System | Implementation |
| --- | --- |
| Movement | Existing unified gait through `TerrainLocomotion`; shared speeds, mouse smoothing, crouch and keystone camera behavior. |
| Camera | Corrected **60° vertical FOV**, without scene-specific lens stretching. |
| Flashlight | Existing `FlashlightRig` and model; held position adjusted for the corrected FOV. Simple hidden collision proxies support wall pullback. Water interaction is disabled for this dry traversal slice. |
| Rendering | Existing `SharedPostProcessing`, photographic finish and cinematic settings; Hashima profile uses restrained marine grading, half-resolution AO, modest bloom and 2-sample composer antialiasing. No separate graphics-settings store was introduced. |
| Loading | Shared shader warmup, followed by four rendered frames before readiness. Warmup is deferred until after the development Strict Mode effect cycle. |
| Return | The existing `StElmoRecurringVictorianLamp` model and established `returnToArchive` lifecycle. E near the lamp or the HUD return control works. |
| Travel | Explicit Case 09 route and Archive dossier card. Numeric shortcuts resolve displayed case numbers, including 9 despite the missing Case 07 entry. |
| Persistence | Existing case progress and evidence store; no case-specific story or evidence outcome is hardcoded. |
| Audio | Shared concrete footsteps plus an owned wind/surf Web Audio graph, disconnected and closed on unmount. |
| Cleanup | Existing deep scene disposal, listener removal, pointer-lock release and owned material/texture cleanup. Shared lamp assets remain cached intentionally. |

## Main files

- `components/case09/hashimaLayout.ts`: island registry, landmarks, collision volumes and walk surfaces.
- `components/case09/HashimaArchitecture.tsx`: spatially batched structural geometry and weathering.
- `components/case09/HashimaEnvironment.tsx`: island, sea, surf, sky, lighting and collision proxies.
- `components/case09/HashimaVegetation.tsx`: localized wind-driven plants.
- `components/case09/HashimaAmbience.tsx`: wind and surf.
- `components/case09/HashimaShell.tsx` and its CSS module: scene lifecycle, shared equipment, map and HUD.
- `lib/caseRoutes.ts`, `components/shell/GameShell.tsx`, `components/archive/ArchiveFieldTravel.tsx`: travel integration.
- `components/shared/TerrainLocomotion.tsx`, `components/shared/terrainCollision.ts`: height-aware stairs, roof collision filtering and bounded traversal.
- Shared post-process, cinematic and footstep registries include the Hashima scene key.

## Verification

Recorded with **Chrome DevTools MCP**, isolated headless Chromium, development server, **1440 × 900**, using the reported **NVIDIA RTX 4050 Laptop GPU / ANGLE D3D11**. These are browser animation-frame intervals, not isolated GPU timings or a guarantee for every display, power profile or resolution.

- Six automated layout tests passed: route/scale, linked courtyards and lamp, main stair ascent/descent, rooftop switchback, seawall stair, and generated overhead layout.
- Browser assertions passed for flashlight on/off, crouching, actual keyboard stair ascent, canonical lamp return, Archive shortcut 9, actual map travel, saved evidence and repeated unmount/remount.
- Nine screenshots capture the Archive dossier and eight field views in `screenshots/`.
- Rotating courtyard: **6.0 ms median, 6.7 ms p95, 7.7 ms maximum** over 240 animation frames. Program count stayed at 48 during the sweep.
- Final dense-view frame: **158 draw calls / 684,023 triangles**, including rendering passes. Arrival: **110 calls / 341,033 triangles**.
- Identical remount arrival counts: **32 uploaded geometries, 57 textures, 47 programs** across both recorded cycles. After disposal, 28 uploaded shared geometries remained cached. This demonstrates stable sampled cycles, not a full heap-leak proof.
- Latest full browser run contained **no console errors**. Shared Three.js clock deprecation and shader compiler warnings remain recorded in `verification.json`.
- TypeScript `--noEmit` passed. `npm run build` passed: optimized compilation, TypeScript, page-data collection and static page generation all completed successfully.
- The first build stopped after compilation with a Next.js dependency security advisory. Retrying completed with exit code 0 and retained the upgrade warning. Dependency remediation remains separate from this environment implementation.

See [verification.json](./verification.json), [overhead layout](./overhead-layout.svg), and [courtyard screenshot](./screenshots/03-block65-courtyard.png).

### Performance correction

An earlier dense-view run exceeded 78 ms per frame. The flashlight's obstacle root requires an explicit collider tag; without accepted colliders its fallback repeatedly rescanned the scene. Hidden, tagged collision proxies now supply the shared flashlight with simple targets. Static daylight shadows are cached. The final dense-view sweep retained the architecture, AO and shared optical finish.

## Limits and next refinement areas

This is a representative environment reconstruction, not a complete archaeological model. Surrounding blocks are massing with detailed facades; most upper interiors are inaccessible. Some circulation and the service roof access are authored gameplay interpretations. The 2013 period is a consistent art-direction choice, not a verified building-by-building damage survey. School and hospital silhouettes are simplified. The open mining apron needs further site-specific machinery and surviving-foundation detail for a later full-island pass. No historical claim should be inferred from an invented traversal opening.

The slice is dry traversal: swimming and underwater exploration are not implemented. Collision uses conservative volumes rather than individual rubble simulation. Procedural materials and plants remain candidates for an authored asset pass. Narrative hooks are neutral landmark identifiers, leaving future evidence and case ordering flexible.
