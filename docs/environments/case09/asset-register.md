# Hashima Island — environment asset register

Scope: every visible asset family in `components/case09`, audited against the
AAA environmental-art standard (recognisable constructed form, resolved
silhouette and edges, appropriate material response, credible weathering,
close-range detail).

Status keys: **AAA READY** · **REFINEMENT REQUIRED** · **REPLACEMENT REQUIRED** ·
**MISSING**. Status is about the rendered result, not polygon count.

Evidence: `docs/environments/case09/detail-pass/after-final` (neutral daylight inspection) and
`docs/environments/case09/detail-pass/night-final` (final storm lighting), captured with
`scripts/performance/hashima-detail-capture.mjs`.

## Changed in this pass

| Asset | Work performed | Status |
| --- | --- | --- |
| South Peak lighthouse beacon | 16-segment cylinder replaced by a revolved battered shaft with three cast string courses, a corbelled gallery (32-segment deck, 16 brackets, revolved rail rings, 14 stanchions with base plates), a shouldered copper dome with vent ball and finial rod, and a recessed steel door with surround plate, frame, strap hinges, lever and threshold. Round-section ladder rails/rungs with standoff brackets. | AAA READY (close-range and silhouette verified) |
| Coastal concrete silo (OSM 507180740) | Plain 16-segment cylinder replaced by a banded, tapered drum with coping cap, inspection hatch, round-section caged access ladder with standoffs and a discharge pipe stub. | AAA READY |
| Horizontal pressure receivers (filter yard) | Plain cylinders replaced by shallow dished-head revolved receivers with manway, bolted ring, nozzle and flange, stiffener hoops, shell cover and saddle band, on chamfered cast saddle plinths. | REFINEMENT REQUIRED (geometry correct; riveted straking and seam detail still thin at close range) |
| Process pipework | Square-section bar stock replaced with round-section pipe geometry on the slurry feed main, thickener discharge, pipe rack headers, compressor header, and the dock valve manifold. | AAA READY for converted runs |
| Rubble and debris | Box rubble replaced by fractured polyhedral chunks (three deterministic break patterns, flat-shaded) in B30/B65 courtyard piles, industrial wreckage, rubble-scramble ramps and B30 spall piles. | REFINEMENT REQUIRED (remaining thin spall scars and thresholds still use box stock) |
| Breakwater armour | Box blocks replaced by cast concrete armour units with milder fracture and marine-concrete material, seated at the waterline. | AAA READY |
| Coastal foreshore rock | 20-facet icosahedra replaced by fractured outcrop geometry with varied scale and rotation. | REFINEMENT REQUIRED (one break pattern shared by all 320 instances) |

## Bedrock macro-form pass

| Work | Detail |
| --- | --- |
| Sampling | XZ grid refined from 0.65 m to 0.5 m so joint grooves and bedding ledges survive. |
| Structural grain | One strike (~20°) shared by joints, bedding dip and buttress spurs. |
| Fracture domains | One low-frequency field decides where structure has opened the rock (~35% of the surface). Joints and bedding offsets apply at full strength only there; elsewhere a shallow seam keeps the rock continuous, so wide intact faces separate the fractures. |
| Joint family | One dominant near-vertical set (5.6 m) with a weak cross set (8.6 m), a small hash offset per block and a recessed groove at each plane. |
| Bedding | Tilted partings every 1.72 m combine a shallow recess with a small vertical shelf step, confined to the fractured domains. |
| Shading | Crease-aware normals (44° smoothing angle): structural breaks stay hard-edged while broad slopes remain smooth. Bed partings darken and perturb normals in the shader, with a warped bed position so they do not read as even stripes. |
| Talus and outcrops | 2 instanced fractured-rock families seated on the flanks and toe, clustered by a patch field, never inside stairs, landings, buildings, retaining walls or landmark pads. Flattening is baked into the geometry and instances use uniform scale, so their normals stay correct. |
| Simplification | Removed the ridged-spur field, block lean, duplicate rockiness field and duplicated shader bed-warp maths; one shared `hashimaBedFrac` drives colour, roughness and normal banding. Unused imports and metadata fields dropped. |
| Traversal protection | Relief fades smoothly from the stair edge and landing edge instead of being cut, so the corridor stays clear without a clean strip. The Jigokudan cut and building footprints remain fully protected. Collision (rockHeight) is unchanged; only the visual shell moves. |

## Full inventory

| # | Family / location | Source component | Geometry | Material | Structural correctness | Close-range | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 51 surveyed housing/institutional blocks — facades, piers, spandrels, sun-hoods, sills, mullions, glazing, balconies, parapets, downpipes | `HashimaArchitecture.tsx` | Multi-part bay system with real reveal depth and balcony lips | World-space FBM concrete/plaster with formwork lifts, tie holes, salt, damp | Coherent: piers carry spandrels and lintels | Window and door hardware still box-level | REFINEMENT REQUIRED |
| 2 | Ruined blocks — broken piers, spandrels, rebar stubs, thresholds | `HashimaArchitecture.tsx` | Surviving-height logic per pier; supported lintels only | Concrete/brick + rust rebar | No floating beams by construction | Rebar and spall are stylised | REFINEMENT REQUIRED |
| 3 | Perimeter seawall — trunk, battered toe, coping, pilasters, ladders, mooring rings, outfalls | `HashimaArchitecture.tsx` | Mitered corner buttresses, segmented trunk | Marine concrete shader with joints, algae, damp band | Continuous, no corner gaps | Coping weather detail minimal | REFINEMENT REQUIRED |
| 4 | Jigokudan, central eastern stairs, northern switchback — waist slabs, sawtooth steps, retaining walls, newels, twin rails, landings, grates | `HashimaArchitecture.tsx` | Inclined waist slab + individual treads; retaining walls keyed into bedrock | Concrete/plaster/seawall + iron rails | Continuous flights, landings with closed-side parapets | Rails are square section, stanchions simple | REFINEMENT REQUIRED |
| 5 | Coal thickener — rim wall, launder, weir plates, pilasters, drive gear, rake arms, catwalk | `HashimaIndustrialAndLandmarks.tsx` | Revolved basin, 16 pilasters, mechanical assembly | Concrete + iron | Component relationships modelled | Drive internals simplified | REFINEMENT REQUIRED |
| 6 | Eastern conveyor gallery — portal bents, haunches, bearing plates, rebar, wreckage | `HashimaIndustrialAndLandmarks.tsx` | Multi-part bents with chamfered edges | Concrete/edge concrete/rust | Bents, beams and bearings resolve | Column sections overlap visibly as two boxes | REFINEMENT REQUIRED |
| 7 | Transfer tower, hopper, inclined chute, hangers, catwalk, head pulley | `HashimaIndustrialAndLandmarks.tsx` | Framed tower, plate hopper, fabricated chute | Concrete/rust/iron | Hangers and tie-rods land on structure | Fasteners are symbolic | REFINEMENT REQUIRED |
| 8 | Vacuum filter house, flotation plant | `HashimaIndustrialAndLandmarks.tsx` | Equipment masses on plinths | Concrete/iron | Plausible layout | Interiors shallow; equipment generic | REFINEMENT REQUIRED |
| 9 | Shaft No. 2 winding house, No. 4 headframe, compressor house | `HashimaIndustrialAndLandmarks.tsx` | Drum pedestals, sheave frames, headframe legs and bracing | Concrete/rust/iron | Legs, ties and sheaves connect | Sheave wheels are discs, not spoked | REFINEMENT REQUIRED |
| 10 | Pipe racks and process pipework | `HashimaIndustrialAndLandmarks.tsx` | Round-section runs on steel bents | Rust/iron | Converted runs land on supports | Unconverted conduits remain square | REFINEMENT REQUIRED |
| 11 | Substation transformers | `HashimaIndustrialAndLandmarks.tsx` | Radiator banks as slabs | Iron/rust/white concrete | Plinths and bushings present | Radiators read as fins | REFINEMENT REQUIRED |
| 12 | Gymnasium 71 roof trusses | `HashimaIndustrialAndLandmarks.tsx` | King-post trusses with grounded stanchions | Rust | Members connect and bear | Thin steel is box stock | REFINEMENT REQUIRED |
| 13 | Buildings 16–20 skybridges | `HashimaIndustrialAndLandmarks.tsx` | Slab + parapets | Concrete | Ends land on facades | No soffit beams or drainage | REFINEMENT REQUIRED |
| 14 | Building 65 rooftop kindergarten, playground, tanks | `hashimaBlock65Geometry.ts` | Nursery pavilion with real openings, classroom furniture, roof upstand; curved water slide with basin and rails; planters, fence, tank, ladder | Plaster / iron | Structures inset within the roof; slide deck at 34.45 m | Roofscape still plain around the tank stand | REFINEMENT REQUIRED |
| 14a | Block 65 residential complex & Hashima Park | `hashimaBlock65Geometry.ts`, `HashimaIndustrialAndLandmarks.tsx`, `hashimaDetailGeometry.ts` | Punched facades with reveals, wing-specific galleries/balconies/fins, stair cores on plan, courtyard paving/kerbs/playground remains, 3 floors of enclosed flats, bridges | Concrete / plaster / timber / rust | Footprints and bridge decks unchanged | Upper floors not explorable; basement a void; report in `docs/environments/case09/block65/refinement-report.md` | AAA EXTERIOR / INTERIOR PARTIAL |
| 15 | South Peak lighthouse beacon | `hashimaDetailGeometry.ts` | Revolved shaft, corbelled gallery, lantern, dome | White concrete, verdigris, iron | All parts seat on the plinth/deck | Verified at 1–3 m | AAA READY |
| 16 | Hashima Shrine, torii, stone lanterns, elevated sanctuary | `HashimaIndustrialAndLandmarks.tsx` | Battered pillars, kasagi, nuki, gakuzuka, stepped dais | Concrete/white concrete/rubble | Components stack correctly | Carving and joinery absent | REFINEMENT REQUIRED |
| 17 | Coastal silo | `hashimaDetailGeometry.ts` | Banded revolved drum | Concrete | Sits on apron, ladder keyed | Verified | AAA READY |
| 18 | Pressure receivers | `hashimaDetailGeometry.ts` | Dished-head revolved vessels, hoops, shell cover | Rust/iron | Saddles carry barrel | Verified; surface straking absent | REFINEMENT REQUIRED |
| 19 | Rubble fields and debris | `hashimaDetailGeometry.ts` | Fractured chunks, 3 patterns | Rubble shader | Rest on ground/decks | Piles read as stone | REFINEMENT REQUIRED |
| 20 | Coastal foreshore outcrops | `hashimaDetailGeometry.ts` | Fractured outcrop, 320 instances | Wet basalt | Break on rock at waterline | Single pattern repeats | REFINEMENT REQUIRED |
| 21 | Central bedrock core | `hashimaGeology.ts` | 0.5 m heightfield, fracture-domain joint/bedding relief, crease normals, talus and outcrop instances | Strata/moss/damp shader with warped bedding partings | Continuous; relief fades at stairs, landings and building edges | Broad intact faces with layered fractures at close range; banding still even where the warp is weak | REFINEMENT REQUIRED |
| 21b | Talus apron and outcrop belts | `HashimaLandforms.tsx` | Instanced fractured masses, clustered in fans | Bedrock strata shader with talus facies | Seated into the slope; excluded from all routes and pads | Reads as rockfall and outcrops; two patterns only | REFINEMENT REQUIRED |
| 22 | Ishigaki and concrete retaining walls | `HashimaLandforms.tsx` | Battered bodies with coping | Coursed-stone and concrete shaders | Keyed into slope | Course scale reads | REFINEMENT REQUIRED |
| 23 | Dolphin Pier, pilings, bollards, fenders, puddles | `HashimaEnvironment.tsx` | Extruded deck, cylinder pilings, bollard stacks | Deck/paving/steel | Pier head lands on pilings | Bollards are lathe-less stacks | REFINEMENT REQUIRED |
| 24 | Accessible interiors (rooms, corridors, stairwells, fixtures) | `HashimaInteriorsMesh.tsx`, `HashimaBuildingInteriorsMesh.tsx`, `hashimaInteriorExpansion.ts` | Mixed room shells and furniture | Interior/wood/glass | Rooms connect to portals and shafts | Not audited at close range in this pass | REFINEMENT REQUIRED |
| 25 | Small objects — doors, hinges, switches, boxes, drains, signage, fixtures | `HashimaArchitecture.tsx`, `HashimaIndustrialAndLandmarks.tsx` | Mostly box stock at real dimensions | Wood/iron/rust | Mounted plausibly | Hardware simplified | REFINEMENT REQUIRED |
| 26 | Vegetation | `HashimaVegetation.tsx` | Procedural instanced sets | Vegetation shaders | Unchanged this pass | Not inspected this pass | REFINEMENT REQUIRED |

## Performance notes

- Draw calls and triangles measured in the running scene at each verification
  pose (see `stats.json` in both capture folders). No new programs were added:
  the new geometry reuses the existing concrete, seawall, rust, iron and rubble
  materials.
- Geometry is instanced (rubble chunks, pipework, armour blocks) rather than
  individual meshes. The lighthouse and silo add four small unique meshes total.
- Frame rate was not measured on the target RTX 4050 hardware; headless Chrome
  throttles `requestAnimationFrame`, so it cannot give a trustworthy figure.

## Remaining work, in priority order

1. **Interior close-range pass** — all rooms, fixtures and furniture.
2. **Rock fine detail** — bedding banding is still fairly even where the warp
   is weak, and the talus reads uniformly sized; more variation in both would
   finish the close-range read.
3. **Conveyor bent column sections** — overlapping box sections should become a
   single profiled member.
4. **Small-object hardware** across facades and doors.
5. **Rock instance variation** — more outcrop break patterns and a lighter
   weathered talus material so fans blend into the slope.
