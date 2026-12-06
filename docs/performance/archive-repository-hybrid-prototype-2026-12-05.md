# Repository hybrid lighting prototype — December 5, 2026

Phase II follow-up: [connected Carrel, Repository and corridor prototype — December 6](archive-connected-hybrid-phase2-2026-12-06.md). It records the refined materials/lighting, restored batching, native-resolution traversal and remaining production-integration gates. The Phase I evidence below remains unchanged.

The isolated prototype demonstrates a substantial workload reduction. It is **not a production replacement yet**: a cold first encounter still pauses for 1.83 seconds, and the new lighting is substantially warmer and darker. The normal Archive renderer and its portal corrections remain in production.

## Matched production-build comparison

Both modes ran from isolated production build `GOCSmsUkQ1ipDtYtYngh9` on port 3190, using Chrome 158, ANGLE D3D11 and the RTX 4050 Laptop GPU. The 2560×1600 drawing buffer matches the machine's display resolution; DPR was 1. Both used the same camera, shared player, Archive postprocessing preset, PCF shadow type and disabled shader-error checking, matching gameplay's setting. The current-renderer control retained **production prop batching**. Earlier unbatched controls are preflight evidence, not the final baseline.

The existing [traversal harness](../../scripts/performance/archive-lighting-traversal.mjs) used real pointer lock, shared InputManager keyboard listeners and continuous TerrainLocomotion movement. Each run walked two fixed paths: `(1.65, 7.4)`, yaw π, for 2 seconds; `(1.65, 11.8)`, yaw 0, for 1.5 seconds. Pass 1 measured cold encounters; passes 2–4 repeated the same paths. Every leg moved more than two metres, retained its transition frames and produced a nonuniform in-frame PNG. There were no manual player benchmarks, speculative preparation or GPU fences.

| Measurement | Current, batched | Hybrid |
|---|---:|---:|
| Combined warm traversal FPS | 43.3 | **60.1** |
| Warm outbound FPS, three passes | 33.8–35.0 | **58.3–58.6** |
| Warm return FPS, three passes | 54.7–55.5 | **61.5–63.3** |
| Warm outbound frame p95 | 32.2–32.6 ms | **18.3–19.3 ms** |
| Native scene GPU median, outbound | 16.195 ms | **3.168 ms** |
| Native scene GPU median, return | 4.959 ms | **2.313 ms** |
| Worst cold outbound frame | 5,838 ms | **678 ms** |
| Worst cold return frame | 8,195 ms | **1,825 ms** |
| Captured program creation/binding blocking | 52.518 s | **10.035 s** |
| Program creation/binding blocking after recorder start | 13.865 s | **2.411 s** |
| Native cached programs after traversal | 69 | **58** |
| Standard/physical material programs | 44 | **33** |
| Aggregate generated vertex GLSL | 988,248 bytes | **762,229 bytes** |
| Aggregate generated fragment GLSL | 4,156,647 bytes | **3,078,954 bytes** |
| Readiness host wall time | 44.243 s | **11.649 s** |
| Flashlight-on desk view, settled median FPS | 26.2 | **56.8** |

Program blocking is the existing recorder's inclusive program creation/reflection/first binding measurement, not isolated `compileShader` submission time. Startup and recorder traces captured 49 current program additions and 38 hybrid additions; this is not a timing for every cached postprocessing program. Readiness wall time also includes loading and decoding. GPU values are valid asynchronous timer-query samples for the native scene render, **excluding later postprocessing**; the FPS figures include the complete pipeline. Warm GPU sample counts were 62 and 90. No statistical confidence interval or all-Archive performance claim is implied by this cold pair and three warm repetitions.

Evidence: [machine-readable comparison, hashes and state checks](../../artifacts/captures/archive-repository-hybrid/comparison-production.json), [current traversal](../../artifacts/captures/archive-repository-hybrid/current-batched-native/traversal-summary.json), [hybrid traversal](../../artifacts/captures/archive-repository-hybrid/hybrid-batched-control-native/traversal-summary.json), [current F10 recording](../../artifacts/captures/archive-repository-hybrid/current-batched-native/production-recording.json), [hybrid F10 recording](../../artifacts/captures/archive-repository-hybrid/hybrid-batched-control-native/production-recording.json).

## What replaces the runtime work

[RepositoryHybridScene](../../components/archive/prototype/RepositoryHybridScene.tsx) loads a derived copy of the existing authored Repository assets. The source control is exported once with individually identified receivers; production batching is disabled only for that offline export and restored on teardown. No authored asset was recompressed, replaced or simplified.

The offline [Cycles baker](../../scripts/performance/bake-repository-hybrid.py) produces a 2048² HDR irradiance atlas, room irradiance coefficients and a 1024×512 static reflection probe. Static sconces, decorative fills and ambient/environment illumination are evaluated offline. The ceiling key contributes indirect light to the bake, while its direct light remains dynamic. Switchable desk/UV lighting and movable receivers are excluded from static illumination. Doors are also excluded from baked occlusion. There are 71 baked receivers, 217 dynamic receivers and one restored procedural floor-wear overlay in the 289 visible exported meshes, with 1,139,816 authored triangles.

The hybrid does not install ArchiveLocalShadows, mount RepositoryIndirectLighting or retain the static runtime fixtures. Its native layout contains five actual spots and two actual points, including the shared flashlight and the two switchable UV emitters. Their zero-intensity states keep the native layout stable. The current material keys use point/spot capacities of 12/16 or 12/13. The change removes the corresponding runtime calculations rather than adding an atlas to the previous lighting stack.

[RepositoryHybridMaterials](../../components/archive/prototype/RepositoryHybridMaterials.ts) uses native PBR materials and the shared physical finish. It retains albedo, normals, roughness, metalness, AO, emissive, alpha and clearcoat maps where present, with a standardized specular response. Static receivers use the atlas; movable receivers use the room probe and native dynamic lights. Baked receivers exclude diffuse probe illumination, and both families exclude diffuse environment lighting, avoiding double illumination. The atlas intensity has an explicit 1.5 artistic calibration. Glass and practical emitter surfaces do not receive opaque baked diffuse light.

There are two custom shader treatments, baked and probe, **not two actual GPU programs**. Native map, UV, side and material-lobe requirements still produce legitimate variants. Cache reuse follows Three's native feature and uniform/sampler binding rules. Bake UVs are normalized to one runtime channel while referenced authored channels are retained. The bake rejects UVs outside the atlas and checks that authored UV0 remains unchanged. The [material restoration step](../../scripts/performance/restore-repository-hybrid-materials.mjs) preserves all 113 exported PBR descriptions and all 164 encoded images byte-for-byte; their equality was checked against the reference export.

Approximate reflected glass intentionally removes full transmission from the hybrid. The control's transmission pass remains legitimate; it is not evidence of redundant rendering or material replacement. The final control recorded one of eleven post-start program additions first in transmission. The hybrid recorded none and performs no transmission pass.

## Visual and dynamic verification

[Matched comparison sheet](../../artifacts/captures/archive-repository-hybrid/matched-comparison.png): current on the left, hybrid on the right; rows show entry, flashlight, opened doors and UV illumination. Original 2560×1600 PNGs remain in each run directory.

The hybrid preserves authored architectural content and surface texture detail, but does **not** match the old lighting. The broad blue HDR reflection wash is replaced by a warmer room probe. Entry mean luma changes from 19.20 to 7.27. This darker presentation needs visual review and further calibration before rollout. The isolated scene intentionally has no adjoining environment beyond its doors; this is not a full portal traversal acceptance run.

Automated state checks passed for the desk switch, UV switch, shared flashlight, all four animated door leaves and a 0.15 m world-space camera-prop move. Native shadow submissions occurred during door animation and after object movement. The existing ceiling-practical response, scene fog, shared postprocessing and flashlight beam remain active. All hybrid state changes retained **58 programs**. Desk and UV captures changed visibly; the moving object has before/after position evidence and captures. Pixel changes also include normal camera/practical animation, so they are not a pure object-motion image diff.

## Memory and remaining costs

| Measurement | Current | Hybrid |
|---|---:|---:|
| JS heap at readiness | 530.0 MiB | **366.3 MiB** |
| Material texture payload estimate | 597.0 MiB | **577.3 MiB** |
| Geometry buffer payload | **35.2 MiB** | 43.0 MiB |
| Renderer texture objects at end | 212 | **203** |
| Renderer geometry objects at end | **195** | 295 |

Texture/buffer payloads are estimates from unique backing sources and buffers, not measured driver VRAM residency. They exclude environment/PMREM, shadow targets, postprocessing targets and driver overhead. Full dedicated GPU memory remains unmeasured. The added irradiance UVs increase geometry memory. The prototype also retains individually exported prop meshes: median warm native scene submissions rise from 61 to 92, despite the lower GPU cost. Production batching therefore remains a benefit to preserve in any subsequent integration.

The reference export is 157.4 MB; derived geometry is 149.6 MB and the current float EXR atlas is 50.4 MB, plus the reflection probe. These are generated prototype artifacts, not a shipping asset package. A single diffuse room probe approximates static illumination on movable objects; it does not reproduce spatially varying baked lighting everywhere. Static sconce illumination cannot acquire new object shadows; the dynamic key, desk lamp and flashlight provide live object/door shadows. Whole-Archive atmosphere, connected portals, long routes and full memory residency remain integration gates.

The 81% reduction in captured program blocking and faster settled rendering justify the hybrid direction. The remaining 1.83-second cold pause and visual differences prevent production acceptance. No startup warmup or background preparation system was added.

## Reproduction and checks

Use PowerShell in the repository, with the authored assets available:

```powershell
$env:ARCHIVE_HYBRID_BUILD='1'
npm run build
npm run start -- --port 3190
```

In another terminal, for a fresh bake:

```powershell
node scripts/performance/archive-repository-prototype-export.mjs
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' --background --python scripts/performance/bake-repository-hybrid.py --
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' --background --python scripts/performance/bake-repository-hybrid.py -- --reflection-only
```

Blender 5.3's bundled NumPy and Cycles OPTIX were used, with 32 samples. Generated files stay under the artifact directory and are served only when `ARCHIVE_HYBRID_BUILD=1`.

For each mode in a separate isolated Chrome process:

```powershell
$env:ARCHIVE_VIEWPORT='2560x1600'
$env:ARCHIVE_PASSES='4'
$env:ARCHIVE_PROTOTYPE_STATES='1'
$env:ARCHIVE_RUNS_JSON='[{"id":"repository-outbound","from":[1.65,1.75,7.4],"yaw":3.141592653589793,"seconds":2},{"id":"repository-return","from":[1.65,1.75,11.8],"yaw":0,"seconds":1.5}]'
$env:ARCHIVE_URL='http://localhost:3190/dev/archive-repository?mode=current'
node scripts/performance/archive-lighting-traversal.mjs artifacts/captures/archive-repository-hybrid/current-batched-native
$env:ARCHIVE_URL='http://localhost:3190/dev/archive-repository?mode=hybrid'
node scripts/performance/archive-lighting-traversal.mjs artifacts/captures/archive-repository-hybrid/hybrid-batched-control-native
```

TypeScript and the isolated production build passed. Existing suites passed: 239 tests, movement 85/85, advanced 57/57, terrain 10/10, expedition, and browser adapters 30/30. The final automated prototype state/traversal checks passed in both modes. Bake Python syntax, atlas bounds, authored UV0 and original encoded material/image preservation were checked. These checks do not close the production performance finding.

Normal production remains on port 3187 with build `a6HFGB8VgdCsTx5f6fY9U`; the served HTML was checked against that ID. The prototype is on port 3190. No new production lighting implementation was activated.
