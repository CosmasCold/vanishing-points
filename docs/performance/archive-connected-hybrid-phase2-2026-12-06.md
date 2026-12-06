# Connected Archive hybrid prototype - December 6, 2026

The connected Carrel, Repository and adjoining corridors now demonstrate a substantial improvement at **2560x1600**: **55.1 FPS** during repeated traversal versus 35.3 FPS for the native control. Three fresh-start Repository encounters paused for **1.55, 1.84, 1.76 seconds**; none of the measured crossings reached two seconds. These are still visible first-use hitches. **Normal production remains unchanged**, and no remaining floors have been converted.

## Controlled comparison

Both modes use the authored connected scene, shared player/input, DPR 1, the Archive postprocessing preset, PCF shadows and disabled shader-error checking, matching gameplay. The native control retains production prop batching and transmission. The hybrid uses the approved reflected-glass approximation. Native multipass work is legitimate and is counted as submitted work.

Hardware: RTX 4050 Laptop GPU, Chrome ANGLE D3D11. Native control build: **BfKX4VN1jptsjRZ_0rwjV**. Final hybrid build: **izYs0CAybMJS1ol_t7aYR**, served on port 3190. These are different prototype builds: the current-renderer branch and authored assets remain unchanged through the hybrid iterations; the shared material-owner changes extract existing hooks without changing their production GLSL.

| Measurement | Native control | Connected hybrid |
|---|---:|---:|
| Combined warm traversal FPS | 35.3 | **55.1** |
| Warm frame p95 | 46.6 ms | **22.0 ms** |
| Native-scene GPU median | 10.025 ms | **4.410 ms** |
| Worst cold frame, full route | 80.59 s | **1.55 s** |
| Readiness host wall time | 32.62 s | **9.87 s** |
| Captured program creation/reflection/binding blocking | 200.46 s | **7.15 s** |
| Native cached programs after traversal | 172 | **51** |
| Programs after lighting/object state checks | 174 | **53** |
| Standard/physical material programs | 129 | **15** |
| Aggregate generated vertex GLSL | 3,133,070 bytes | **590,248 bytes** |
| Aggregate generated fragment GLSL | 12,356,126 bytes | **1,702,330 bytes** |
| Median native scene submissions during sampled warm frames | 121 | 140 |

Program blocking is the existing recorder's **inclusive creation, reflection and first binding** measurement, not isolated compileShader submission time. Startup and recording traces captured 154/33 additions; this is not a timing for every cached postprocessing program. GPU medians use 369/525 valid asynchronous native-scene timer samples and **exclude later postprocessing**. FPS includes the full pipeline. The bounded F10 sample ring is supplemented by the harness's complete per-frame traversal record, which retains cold stalls even after the ring rolls over.

The [existing traversal harness](../../scripts/performance/archive-lighting-traversal.mjs) obtained genuine gameplay pointer lock and dispatched bindings through the shared InputManager. Each leg starts from a controlled pose and then walks continuously through the shared TerrainLocomotion controller. All timing/position frames, including relocation and portal transitions, are retained. Six legs cover all three portals in both directions, repeated four times; **all 24 crossings passed**. Each leg produced a verified nonuniform in-frame PNG. There was no manual player benchmark, hidden first-frame all-scene render, speculative compilation, bulk preparation or GPU fence.

Fresh isolated-browser entry trials: **1.55, 1.84, 1.76 s**, with readiness **9.87, 10.74, 10.62 s**. The complete cold route recorded:

| Crossing | Native maximum frame | Hybrid maximum frame |
|---|---:|---:|
| carrel-to-repository | 80.59 s | 1.55 s |
| repository-east | 15.21 s | 1.25 s |
| east-return | 10.47 s | 0.11 s |
| repository-west | 0.06 s | 0.08 s |
| west-return | 11.89 s | 0.45 s |
| repository-to-carrel | 32.91 s | 0.19 s |

Evidence: [comparison, configuration, hashes and memory data](../../artifacts/captures/archive-repository-hybrid/connected-v2/comparison-phase2.json), [native traversal](../../artifacts/captures/archive-repository-hybrid/connected-v2/current-native-r1/traversal-summary.json), [hybrid traversal](../../artifacts/captures/archive-repository-hybrid/connected-v2/hybrid-accepted-r1/traversal-summary.json), [hybrid F10 recording](../../artifacts/captures/archive-repository-hybrid/connected-v2/hybrid-accepted-r1/production-recording.json), [fresh trial 2](../../artifacts/captures/archive-repository-hybrid/connected-v2/hybrid-accepted-cold-r2/traversal-summary.json), [fresh trial 3](../../artifacts/captures/archive-repository-hybrid/connected-v2/hybrid-accepted-cold-r3/traversal-summary.json). This is a connected-subscene result, not a whole-Archive or other-floor acceptance claim.

## Work replaced and shader reuse

The [hybrid scene](../../components/archive/prototype/RepositoryHybridScene.tsx) does not install ArchiveLocalShadows. Static sconces, decorative fills, environmental/ambient illumination and small cabinet/screen lights are evaluated offline. Their corresponding runtime evaluations are removed. The Repository key contributes indirect light to the bake while its direct light remains native; switchable task/UV fixtures and the flashlight remain dynamic. The actual native layout is **one point and six spots**, including zero-intensity switch states, with four native spot-shadow samplers. There are no custom expanded receiver light slots, numerical light textures or fixed-capacity global light buffers.

The [Cycles baker](../../scripts/performance/bake-repository-hybrid.py) processes **418 static receivers, 251 dynamic receivers and three live shader overlays** in 672 exported meshes. It retains **2,998,570 authored triangles**. Doors and movable props are excluded from baked occlusion. Static practical covers transmit their own light during the bake instead of becoming opaque blockers. Their fixture bodies retain baked reflected light independently of their emissive term. Opaque irradiance is excluded from the approximate transparent glass.

Seven spatial irradiance samples provide smooth low-frequency lighting for movable receivers. Static receivers use atlas irradiance and zero probe coefficients; diffuse environment lighting is removed to avoid double illumination. Four local reflection probes are calibrated independently of the irradiance field. Exposure remains unchanged.

The [native material adapter](../../components/archive/prototype/RepositoryHybridMaterials.ts) preserves authored maps, normal detail, opacity cuts, material roughness and meaningful physical lobes. The shared aged-wood family uses the existing dry-shellac response without replacing the authored roughness or textures. Native single-pass double-sided transparents retain alpha textures and two-sided shading. The controls remain available with physicalFamily=0, singlePass=0 and woodFamily=0.

[UV normalization](../../components/archive/prototype/RepositoryMaterialUv.ts) changes semantic attribute bindings, not coordinates. It also proves equality before merging different UV indices: the scroll rack's original albedo, packed-material and normal UV sets are exactly equal. Meshes with different coordinate relationships retain separate CPU material buckets. Missing maps use mathematical identity textures. Baked/probe receivers share source and sampler requirements through irradiance uniforms. Texture inspection found **no** opaque BLEND materials or constant-one mapped specular textures to discard safely; mapped book transparency/specular detail remains.

Plaster and wainscot have genuinely different surface operations and retain distinct cache identities. Their authored tint, world-space texture mapping and aging hooks are restored through the [existing material owner](../../components/archive/corridor/ArchiveCorridorMaterials.ts); the bake/probes also use their palettes. This fixes the exported beige plaster and overly red wainscot without global exposure compensation. Batch transforms are included in their world-space surface coordinates.

Native feature keys still distinguish genuine requirements: coating, transparency/side, batching, texture layouts that cannot be normalized, and depth/basic/postprocessing passes. No incompatible source is forced to share a cache key. Final browser validation checked **every cached program's link status after all timing/captures**, with no failures or GL errors. Dynamic-state changes preserve shader reuse.

## Visual and gameplay checks

[Matched native/hybrid sheet](../../artifacts/captures/archive-repository-hybrid/connected-v2/matched-phase2.png): seven matched views covering Carrel materials/glass, the Repository, flashlight, opened doors, UV and both corridor directions. Original 2560x1600 PNGs remain in the run directories.

The refined scene restores the olive plaster and smoked-oak panel palette, visible texture aging, cool reflections, warm practicals and corridor depth. Glass retains the approved approximate reflection/transparency treatment. Artistic differences remain visible: the Carrel cabinet is warmer, practical light pools differ, and the Repository is somewhat brighter. Encoded sRGB mean luma is recorded in the comparison JSON; it is not a linear-light exposure or perceptual-equivalence metric. No exact pixel-equivalence claim is made.

Automated checks passed for the Repository desk lamp, **both Carrel task and shade-spill lights switching off**, UV, native flashlight with a shadow map, all four Repository leaves, the Carrel door and a **0.15 m** camera-prop move with shadow invalidation. All three fixture interactions also passed through the normal shared input action and geometry raycast. The fixture harness aims at proven triangle hits: a gooseneck lamp's bounding-box centre can be empty space. Existing collision limits, Repository furniture bounds, portal state and aggressive visibility culling remain active. Collider bounds are retained before batching moves render meshes.

## Batching, memory and shipping size

The authoritative [production batcher](../../components/archive/room/ArchiveMaterialBatch.ts) is reused, including generic glTF Object3D zone containers. Compatible static meshes retain every vertex attribute, including bake UVs, and keep zone boundaries separate. Probe-lit instances with different coefficient uniforms remain separate. Scene submissions therefore remain higher than the native control even though GPU execution is substantially lower. No geometry simplification was used.

| Memory estimate | Native | Hybrid |
|---|---:|---:|
| End-of-run JS heap | 649.0 MB | 767.6 MB |
| Sampled warm JS heap range | 585.5-696.3 MB | 700.1-859.0 MB |
| Material texture payload | 1,438.3 MB | 1,550.2 MB |
| Geometry backing buffers | 63.2 MB | 127.9 MB |

The hybrid heap shows 51 sampled reclamation drops greater than 1 MiB and returns below its sampled maximum; traversal programs remain at **51** through the warm repetitions. This supports bounded residency during the tested route. These figures are not load-time peak memory or dedicated driver VRAM measurements. Texture/buffer estimates exclude PMREM, shadows, postprocessing targets and driver overhead. Full scene teardown and whole-game residency remain integration checks.

The source export is **459,669,164 bytes**, derived raw GLB **438,353,504 bytes**, and the lossless shipping candidate **267,696,652 bytes**. WebP replaces 280 of 320 images only where it saves space; every decoded RGBA pixel was checked, including transparent RGB. Retained geometry attributes/indices were verified byte-identical. The source-control hash remains unchanged. The [package report](../../artifacts/captures/archive-repository-hybrid/connected-v2/package-report.json) and comparison hashes preserve provenance; authored runtime assets were not rewritten.

The 2048x2048 atlas uses **RGB half-float ZIP EXR: 9,484,457 bytes**, versus a 50,364,815-byte float reference. Relative RMS quantization error is **0.0206%**. RGBE was rejected: 13,667,869 bytes and 0.451% error. Four reflection EXRs total **8.1 MB**. Transfer compression does not reduce decoded material texture residency.

The roughly 285 MB combined scene/atlas/probe package is still large for shipping. Measured startup is local and does not establish a sub-15-second download/decode time on a network connection. Shipping packaging, residual first-use hitches and full-game residency remain work before production rollout.

## Reproduction and validation

Use the existing generated connected-v2 controls; do not replace reference captures when repeating measurements. In PowerShell:

```powershell
$env:ARCHIVE_HYBRID_BUILD='1'
npm run build
npm run start -- --port 3190
```

Derived bake, when required:

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' --background --python scripts/performance/bake-repository-hybrid.py -- --directory artifacts/captures/archive-repository-hybrid/connected-v2 --refined --joined-target
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' --background --python scripts/performance/bake-repository-hybrid.py -- --directory artifacts/captures/archive-repository-hybrid/connected-v2 --refined --reflection-only
```

The joined target is disposable and never exported. A controlled separate-object/joined-target bake fixture produced identical irradiance pixels; original receivers/UVs remain the exported geometry. Run heavy bake, build and benchmark jobs separately on the 16 GB machine.

Traversal uses ARCHIVE_VIEWPORT=2560x1600, ARCHIVE_PASSES=4, ARCHIVE_PROTOTYPE_STATES=1 and ARCHIVE_PROTOTYPE_INTERACTIONS=1. ARCHIVE_URL selects mode=current or mode=hybrid with connected=1. ARCHIVE_RUNS_JSON uses:

```json
[{"id":"carrel-to-repository","from":[0,1.75,3.8],"yaw":3.141592653589793,"seconds":2.2,"crossing":{"axis":"z","coordinate":6,"direction":1}},{"id":"repository-east","from":[2.5,1.75,10.2],"yaw":-1.5707963267948966,"seconds":5,"crossing":{"axis":"x","coordinate":4.46,"direction":1}},{"id":"east-return","from":[12,1.75,10.2],"yaw":1.5707963267948966,"seconds":5,"crossing":{"axis":"x","coordinate":4.46,"direction":-1}},{"id":"repository-west","from":[-2.5,1.75,9.8],"yaw":1.5707963267948966,"seconds":5,"crossing":{"axis":"x","coordinate":-4.46,"direction":-1}},{"id":"west-return","from":[-12,1.75,9.8],"yaw":-1.5707963267948966,"seconds":5,"crossing":{"axis":"x","coordinate":-4.46,"direction":1}},{"id":"repository-to-carrel","from":[0,1.75,8],"yaw":0,"seconds":2.2,"crossing":{"axis":"z","coordinate":6,"direction":-1}}]
```

Then run node scripts/performance/archive-lighting-traversal.mjs with a fresh output directory, one isolated browser at a time. The opt-in prototype artifact route is not a shipping asset-delivery design.

Checks: TypeScript and isolated production build pass; **250 tests**, movement **85/85**, advanced **57/57**, terrain **10/10**, expedition **35/35**, browser adapters **30/30**, and all prototype traversal/state/link checks pass. The adapter suite exposed an existing loading-overlay animation shorthand/longhand conflict; the existing Bodie/Borovsko declarations now use matching longhands and the recheck is clean. The installed Three dependency patch is unchanged and verified by prebuild.

Normal production on **3187** still serves **a6HFGB8VgdCsTx5f6fY9U**. Prototype **3190** serves **izYs0CAybMJS1ol_t7aYR**; both served build IDs were checked in HTML. The production performance finding remains open for integration acceptance. Automated tests alone are not the acceptance evidence: the controlled traversal, GPU timers, shader traces and matched images above establish the measured prototype result.
