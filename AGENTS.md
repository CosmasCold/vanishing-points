<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Vanishing Points — Agent Guide

First-person investigative exploration built on Next.js (App Router) + React Three
Foundation. One shared player, one Archive hub, and a growing set of case
environments. `CLAUDE.md` imports this file; keep both consistent.

## Authoritative shared systems

Do not create parallel implementations of these. Extend the existing module.

| Concern | Owner |
| --- | --- |
| Input capture, bindings, pointer lock | `lib/input/InputManager.ts`, `components/shared/InputSystemOverlay.tsx` |
| Walking / running / crouch model | `components/shared/UnifiedLocomotion.ts` |
| Advanced traversal (mantle, vault, stairs, slope rejection) | `components/shared/AdvancedLocomotion.ts`, `components/shared/PhysicalTraversal.ts` |
| Swimming + drowning | `components/shared/WaterLocomotion.ts`, `components/shared/PlayerWaterState.ts` |
| Terrain/collision solver and player controller | `components/shared/terrainCollision.ts`, `components/shared/TerrainLocomotion.tsx` |
| Case → player contract | `components/shared/EnvironmentAdapter.ts` (`EnvironmentAdapterSpec`) |
| Camera presentation, breath, footsteps, voice | `components/shared/*Presentation*.ts`, `PhysicalVoiceCues.ts`, `InvestigatorSurfaceAudio.ts`, `useFlashlightToggle.ts` |
| Flashlight rig and optics | `components/shared/FlashlightRig.tsx`, `lib/cinematics/flashlight*.ts` |
| Locomotion event stream | `components/shared/LocomotionEvents.ts` |
| Physical condition + expedition lifecycle | `lib/expedition/{condition,consequences,manager,routes,store,settings}.ts` |
| Investigation state, evidence, hypotheses | `stores/gameStore.ts`, `lib/investigation/`, `data/caseNNEvidence.ts` |
| Survey / cartography | `components/shared/survey/`, `lib/expedition/surveyMapping.ts` |
| Post-processing, AA, bloom, grade | `components/shared/{SharedPostProcessing,PostProcessProfile,PostProcessProfiles,RobustBloom,PerceptualSmaa,TemporalAntiAliasing,UnifiedSensorGradePass}.tsx` |
| Materials, indirect lighting, wood roles | `components/shared/PhysicalMaterialFinish.ts`, `components/archive/room/{ArchiveSurfaceResponse,ArchiveWoodFinish,ArchiveIndirectLighting}.ts*` |
| Asset loading + texture cache | `lib/sharedTextureCache.ts`, `lib/boot/`, `components/shared/ScenePrecompileWarmup.tsx` |
| Scene teardown | `lib/sceneDisposer.ts` |

## Ownership boundaries

- `components/shared/` must never import from `components/caseNN/` or
  `components/archive/`. If a shared module needs case data, it takes it as
  props or through `EnvironmentAdapterSpec`.
- `components/caseNN/` may import shared systems and its own `lib/` helpers.
  Cross-case imports are a smell: promote the module to `components/shared/`.
- `components/archive/` is the hub environment; it may use shared systems and
  `lib/archive/`, but must not depend on individual case components.
- `lib/expedition/` is the only authority for starting, resolving or failing an
  expedition. Cases report through events and adapters, never by writing state.

## Directory conventions

```
app/            Next routes (game entry: app/page.tsx → components/shell/GameShell.tsx)
components/     archive/ (hub), caseNN/ (case environments), shared/ (systems), shell/
lib/            boot, input, expedition, investigation, archive, cinematics, case01 helpers
stores/         Zustand stores (persisted investigation + expedition state)
data/           static case evidence/hypothesis tables
types/          shared TypeScript contracts
public/         runtime assets, served at /
raw_assets/     unprocessed asset sources (not served)
blender/        authoring files for 3D sources (not served)
characters/     character authoring/export tree (not served)
docs/           architecture, cases/, performance/, reports/, references/, specs/
scripts/        asset-processing, captures, diagnostics, maintenance, performance, verification
artifacts/      generated captures, benchmark output, logs (evidence, not source)
```

## Adding or extending a case

1. Add the component tree under `components/caseNN/`.
2. Register travel in `lib/caseRoutes.ts` (`CASE_ROUTES` keys are serialized —
   do not rename existing entries).
3. Supply an `EnvironmentAdapterSpec` (spawn, `floorHeight`, collision, bounds)
   and render `TerrainLocomotion`; never write a movement loop.
4. Wire the shell from `components/shell/GameShell.tsx` through `next/dynamic`.
5. Put runtime assets under `public/objects/…` (shared props) or a case folder,
   keep relative glTF/BIN/texture companions together, and register anything
   preloaded in the case shell's preload list.
6. Add evidence/hypotheses to `data/`, survey mapping to `lib/expedition/surveyMapping.ts`.
7. Verification: `npm run verify:movement`, `npm run verify:advanced`,
   `scripts/verification/verify-adapters.mjs`, and a manual in-browser pass.

## Assets and Git LFS

- Runtime assets live in `public/`; `.gitattributes` routes `*.glb`, `*.gltf`,
  `*.fbx`, `*.blend`, `*.bin`, `*.exr`, HDRIs and large textures through LFS.
- Never recompress, resize or replace authored assets during maintenance work.
- Never rename third-party assets whose filenames are embedded in glTF.
- Keep `.bin` files beside their `.gltf`, and keep case-sensitive paths exact —
  Linux deployment is case-sensitive.

## Performance and visual preservation

- Baseline: 19-pose Archive capture (`scripts/performance/archive-realism-shots.mjs`),
  `scripts/performance/archive-regression.test.mjs` program/geometry counts,
  and the luma targets in `docs/architecture/rendering-and-performance.md`.
- Do not raise draw calls, shader programs, shadow-map work or vegetation
  instance counts without measuring with `scripts/performance/*`.
- Do not change lighting, materials, HDRIs, post-processing or camera behaviour
  as part of structural work. Visual changes require before/after captures.

## Required checks before claiming done

```bash
npx tsc --noEmit -p tsconfig.json
npm run build
npm test                 # node --test over scripts/**/*.test.mjs
npm run verify:movement && npm run verify:advanced && npm run verify:terrain
node --import ./scripts/verification/resolve-ts.mjs scripts/verification/verify-expedition.mjs
node --import ./scripts/verification/resolve-ts.mjs scripts/verification/verify-adapters.mjs   # needs dev server
```

`verify-adapters`, `verify-input-architecture`, `verify-survey-ui` and
`verify-register-browser` drive the running dev server through the Chrome MCP
harness (`scripts/performance/chrome-mcp.mjs`). Start `npm run dev` first.

Known pre-existing failures are listed in `docs/architecture/verification.md`;
compare against that list rather than assuming a regression.

## Restrictions

- Do not create a second locomotion, input, camera, expedition or material system.
- Do not rename serialized identifiers: `CASE_ROUTES` keys, persisted store keys
  (`vanishing-points-investigation`, `vp.expedition.v1`), evidence/hypothesis
  IDs, survey entity IDs, door IDs or adapter `caseId` values.
- Do not run destructive cleanup (deleting assets, `git rm` of source, history
  rewrites, LFS migrations) unless the brief explicitly asks and usage has been
  proven absent.
- Do not commit generated captures, build caches or browser profiles.
