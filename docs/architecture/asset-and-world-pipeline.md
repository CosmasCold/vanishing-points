# Asset and world pipeline (Phase 5)

Phase 5 adds one asset lifecycle, one world-definition contract, validation and
memory accounting for Borovsko and Wittenoom. It does not replace the loaders,
the streaming managers or the renderers. No environment was rebuilt, and the
Archive is not modified.

## Asset architecture map

| Concern | Existing owner kept | Phase 5 addition |
| --- | --- | --- |
| GLB/GLTF loading | `useGLTF` / drei loader cache, `lib/boot/bootTasks.ts`, per-case preload lists | Identifiers and ownership in a world manifest. GLBs are not fetched a second time. |
| Texture decoding and GPU textures | `lib/sharedTextureCache.ts` | Descriptors and world scope; the cache keeps decode, reference counts and disposal. |
| Geometry / material sharing | `lib/sharedTextureCache.ts` (`retainSharedGeometry`, `retainSharedMaterial`), `sceneDisposer.ts` | Rule: world assets stay with their existing owner; the lifecycle never disposes an asset the shared cache owns. |
| Environment leases | `lib/engine/engineLifecycle.ts` (`retainEnvironmentAsset`) | World-level ownership view; no duplicate lease system. |
| Instancing and vegetation pools | `FloraInstancedSystem.tsx`, `floraSpatialPartition.ts`, `lib/vegetation/spatialCells.ts` | Flora asset paths moved to `lib/assets/floraAssets.ts` so validation and definitions read one list. Placement, density, materials and LOD stay unchanged. |
| LOD | Existing near/mid/far ladders in `FLORA_MODELS` | `VegetationDef.lod` and `lodDistances` declare the existing ladder; no new LOD system and no decimation. |
| Loading screens / progress | Archive boot overlay, `BorovskoLoadingOverlay`, `WittenoomLoadingOverlay`, drei `useProgress` | Unchanged. The pipeline does not gate or re-time loading. |
| Preloading | `bootTasks`, case preload arrays, `useGLTF.preload` | Manifest lists the same assets; validation checks that every listed file exists and parses. |
| World streaming | `WorldRegistry`, `WorldStreamingManager`, `WorldManager`, case streaming data | Definitions declare the same sections and real dependencies; runtime streaming keeps ownership. |
| World metadata | `WorldRegistry` worlds, layout tables | `WorldDefinition` stored in the same registry. |
| Maps / survey | `lib/archive/archiveSurveyLayout.ts`, `lib/expedition/surveyMapping.ts` | A case-neutral survey contract in `WorldDefinition.survey`; the Archive survey UI is untouched. |
| Validation | None for case assets | `lib/assets/assetValidation.ts` + `npm run validate:world-assets`. |
| Memory accounting | `gl.info`, `estimateObjectMemory` in `AssetManager` | Lifecycle bytes plus live scene and renderer totals in `window.__vpAssetPipeline`. |

Reuse rules:

- No second texture cache, loader or scene disposer.
- No new geometry or placeholder art.
- No visual change from structural work. The before/after captures at the end
  show the same images.

## Asset lifecycle

`lib/assets/AssetLifecycle.ts` is a registry above the existing owners.

| Stage | API | Behaviour |
| --- | --- | --- |
| Identification | `register(descriptor, loader?, disposer?)` | Unique id per world; duplicate id or duplicate URL in a world is rejected. |
| Scope | `descriptor.scope` | `world` is owned and evictable by one world. `global` is shared across worlds and never evicted by a world switch. |
| Loading | `load(id)` | Joins an in-flight promise, caches the value, retries to `maxAttempts`, records attempts and the last error. |
| External readiness | `observe(id, value, bytes?)`, `observeFailure(id, error)` | Records a value produced by an existing owner without fetching it again. |
| Leases | `acquire(id, ownerId)`, `release(id, ownerId)` | One lease per owner; repeated acquisition is idempotent. Disposal happens only at the last release. |
| Cache reuse | `load` / `acquire` | Repeated calls return the same value and increment `cacheHits`. |
| Eviction | `evict(id)`, `evictInactiveWorlds()` | Refused while leased. A world switch evicts only unleased, inactive world assets; global assets stay. |
| Failure recovery | `retry(id)` | Clears the failure and loads again. |
| Accounting | `snapshot()` | Registered, ready, loading, failed, declared, leases, loads, retries, bytes, per-world totals and failures. |

What the lifecycle does **not** do:

- It does not delete, downscale or re-encode an asset.
- It does not replace `sharedTextureCache` reference counts. A texture that is
  shared between two materials keeps the cache's semantics.
- It does not re-load a GLB to claim ownership. A GLB already parsed by
  `useGLTF` can be observed; the runtime integration currently leaves file
  assets in `declared` state and says so, rather than reporting a false `ready`.

## World definition contract

`lib/world/WorldDefinition.ts` describes:

- identity: id, title, region, case route, tags;
- bounds and vertical range;
- terrain kind, generator, tile size, collision providers;
- structures, interiors, underground spaces, entrances and exits;
- roads, paths and width;
- water bodies, surface level, bounds and swim depth;
- vegetation groups with their real LOD ladders and streaming sections;
- lighting, fog and sky references;
- traversal and collision providers;
- streaming sections, critical flags and dependencies;
- asset ids from the world manifest;
- survey data: buildings, roads, entrances, floors, underground spaces,
  landmarks and restricted areas.

`validateWorldDefinition` rejects:

- missing identity, route or traversal adapter;
- inverted or non-finite bounds;
- duplicate identifiers across structures, interiors, roads, water, sections
  and landmarks;
- non-finite or zero structure transforms (pads may have zero height);
- interior or survey references to unknown structures;
- road segments with fewer than two points or a non-positive width;
- water with inverted bounds or invalid depth;
- instanced vegetation with an incomplete LOD ladder or non-increasing
  distances;
- streaming dependencies that are missing or self-referencing;
- survey scale, origin and references that do not resolve.

Definitions are stored in `lib/framework/WorldRegistry.ts`, next to the worlds and
sections it already owns. Registering a definition mounts nothing and loads
nothing.

Adapters:

- `components/case03/borovskoWorld.ts` — 25 streaming sections (core, 15 terrain
  tiles, 9 vegetation regions), reservoir at `-6.5`, five flora LOD ladders, 29
  world assets and 3 global shared textures, HDRI sky, linear fog. Bridge and dam
  geometry deliberately remain authored in `BorovskoEnvironment`; no surveyed
  footprint was invented.
- `components/case04/wittenoomWorld.ts` — 54 sections, 15 structures, 8 roads,
  7 landmarks, ground floor, three procedural resources, EXP2 fog and shader
  sky. Buildings, roads and landmarks come from `wittenoomLayout`; sections come
  from the real streaming factory.
- Both are registered at runtime by `WorldAssetBinding`, which adds no draw
  calls.

Borovsko's pure constants moved to `components/case03/borovskoWorldData.ts` and
are re-exported by `BorovskoStreamingData.ts`, so Node validation can read them
without importing React. Flora paths moved to `lib/assets/floraAssets.ts`;
`FloraInstancedSystem` imports them. Both moves change no value.

## Validation

`npm run validate:world-assets` runs `scripts/verification/validate-world-assets.mjs`.

It checks:

- missing files, zero-byte files and wrong extension for the asset kind;
- GLB magic, version, declared length, JSON chunk, mesh/primitive presence,
  material index range, and external buffer/image files;
- GLTF JSON parsing and external references;
- duplicate asset ids and duplicate URLs inside a world;
- ownership: case folder versus world id; global assets are exempt;
- incomplete LOD ladders;
- every world definition rule above;
- declaration drift: a world references an asset id the manifest does not
  declare.

Report format: `[severity] world asset code: message`, plus per-world counts and
total on-disk bytes. It exits non-zero only on errors.

Current result:

| World | Assets | GLB/GLTF | Textures | Sections | Structures | Roads | Errors | Warnings |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Borovsko | 32 | 15 | 17 | 25 | 0 | 0 | 0 | 0 |
| Wittenoom | 3 (procedural) | 0 | 0 | 54 | 15 | 8 | 0 | 2 |

The two Wittenoom warnings are accurate: its instanced grass and trees have no
authored LOD ladder. Phase 5 did not invent one.

## LOD, instancing and memory

- Borovsko already uses three-tier ladders per species with shared instanced
  meshes; the definition records those ladders and distances. No tier was added,
  removed or decimated.
- Wittenoom uses 300 m instanced chunks with shared geometry; the definition
  records the groups and their shared-section dependency.
- `WorldAssetBinding` samples `estimateObjectMemory(scene)` once, four seconds
  after mount, and publishes it with `gl.info.memory` values. It is an estimate
  from attribute and image sizes, de-duplicated by identity, not a GPU
  measurement.
- Live Wittenoom at 1280x720: 59 meshes, 38 geometries, 14 scene textures,
  54 materials, about 63 MiB estimated; renderer reports 38 geometries,
  55 textures, 35 programs.

## Runtime integration and diagnostics

`window.__vpAssetPipeline.snapshot` contains the active definition, validation
issues, lifecycle totals, scene memory and renderer memory. The binding is
mounted next to the rendering binding in both shells. It is not in the Archive.

Live checks (`npm run verify:world-assets`) cover scene load, both worlds, asset
ownership (including global shared art), definition errors, memory reporting,
world switching and Archive exclusion: **12/12 pass**.

## Tests

`scripts/verification/asset-world-pipeline.test.mjs` — **17/17 pass**:

- registration, duplicate id and duplicate URL rejection;
- concurrent and repeated load reuse;
- retries, failure reporting and explicit retry;
- idempotent leases and last-release disposal;
- eviction refusal while leased, byte reset after eviction;
- world switching with global assets retained;
- observed values and failures;
- per-world memory and lease totals;
- both definitions valid, section counts, survey references;
- validation of real files, missing files, duplicates, extensions and LOD gaps;
- GLB magic, JSON chunk and material indices;
- duplicate ids, broken dependencies, zero-height structures and unknown survey
  references;
- memory estimate de-duplication.

## Visual preservation

Phase 5 changes no renderer, shader, material, light or geometry. The only source
moves are constant and path declarations. Matching-pose comparison against the
Phase 4.1 captures:

| Pose | Mean luma before → after | Mean absolute difference | Pixels changed >16/255 |
| --- | --- | --- | --- |
| Wittenoom arrival | 13.51 → 13.48 | 0.07 / 255 | 0.04% |
| Wittenoom town | 8.55 → 8.57 | 0.02 / 255 | 0.00% |
| Borovsko reservoir | 3.36 → 3.37 | 0.16 / 255 | 0.04% |

All inside tolerance. The small differences are animated water, mist and
vegetation timing, not a material or lighting change. Captures are in
`artifacts/captures/phase4.1-after/` and `artifacts/captures/phase5-after/`.

## Full regression

- `npm test`: 293/293 pass (17 are the Phase 5 pipeline tests above).
- `verify:movement`, `verify:advanced`, `verify:terrain`: pass.
- `npm run validate:world-assets`: pass, 0 errors, 2 Wittenoom LOD warnings.
- `npx tsc --noEmit`: pass. `npm run build`: pass.

## Limits

- **File-asset readiness is declared, not owned.** Existing loaders still fetch
  and parse GLBs and textures. `window.__vpAssetPipeline` shows Borovsko's file
  assets as `declared` because Phase 5 does not re-load them to fake readiness.
  The lifecycle can load, retry and dispose; tests exercise that path, but no
  production loader was replaced.
- **GLB memory is not measured per file.** On-disk bytes are reported by the
  validator; runtime memory is a scene estimate and renderer counters.
- **Wittenoom has no authored LOD ladder** for vegetation; validation warns.
- **Borovsko structures and survey are empty.** The bridge and dam remain
  authored meshes without surveyed footprints; inventing coordinates was
  forbidden.
- **Archive is excluded** from definitions, validation and the pipeline.
- **No editor application** was created. Validation is a CLI plus reusable pure
  functions.
- Runtime lifecycle eviction is not called during normal play, to avoid
  interfering with the existing shared caches and streaming owners.
