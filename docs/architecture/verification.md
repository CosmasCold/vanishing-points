# Verification

## Deterministic suites (no server)

| Command | Covers |
| --- | --- |
| `npx tsc --noEmit -p tsconfig.json` | Types |
| `npm test` | `node --test` over `scripts/performance/*.test.mjs` + `scripts/verification/*.test.mjs` (geometry contracts, circulation, culling, expedition store, register) |
| `npm run verify:movement` | `UnifiedLocomotion` + flashlight motion, 85 numeric checks |
| `npm run verify:advanced` | Mantle/vault/stairs/landing through `AdvancedLocomotionController`, 57 checks |
| `npm run verify:terrain` | Terrain collision solver, 10 checks |
| `node --test scripts/verification/traversal-standard.test.mjs` | Shared traversal standard: body-derived thresholds, surface classes and regions, probe gates (step/clearance/passage/slope/mantle/ledge/climb/ladder), footing debt, fall consequences (32 checks; also part of `npm test`) |
| `npm run verify:expedition` | Expedition lifecycle and consequences |
| `npm run verify:condition` | Injury/exhaustion/drowning model |
| `npm run verify:survey` | Survey projection (16 checks) |
| `node --import ./scripts/verification/resolve-ts.mjs scripts/verification/verify-physical-voice.mjs` | Voice cue scheduling |
| `npm run verify:survey-ui` | Survey handlers/CRUD through the real hook and store (React scheduling simulated), 7 cases |
| `npm run build` | Production build (also the shader/program-count gate for new materials) |

## Browser suites (dev server required)

Start `npm run dev`, wait for the first paint, then:

| Script | Covers |
| --- | --- |
| `verify-adapters.mjs` | Every registered case boots on the shared player and answers the shared bindings |
| `verify-input-architecture.mjs` | Pointer lock, contexts, HUD hints, swimming controls, settings persistence across travel |
| `verify-register-browser.mjs` | Expedition register rendering |
| `verify-kalyra.mjs`, `verify-monumental-lobby.mjs`, `verify-veyrsk-map.mjs` | Case-specific map/lobby checks |

Browser suites are timing-sensitive: run them with a warm page (`curl` the route
first) and no other headless Chrome competing for the GPU.

## Physical verification

`scripts/performance/archive-realism-shots.mjs <outDir> <label>` is the visual
gate: 19 fixed poses, per-pose luma/geometry summary, contact sheet. Compare
against the numbers in
[rendering-and-performance.md](rendering-and-performance.md).

Manual pass required for changes that touch input, locomotion, travel or UI:
spawn → walk/jog/crouch → pointer-lock loss and regain → flashlight and survey
toggles → interact with an Archive object → travel to a case and back → reload
with an existing save.

## Known pre-existing failures (2026-11-30 baseline)

These fail on the untouched checkpoint commit; treat them as baseline, not
regressions, until fixed:

- `verify-expedition.mjs` — 3 of 35 checks: "termination returns to the Archive",
  "the incident record is presented", "the report is archival and non-punitive"
  (the harness expects the incident flow to be driven by the UI layer).
- `verify-input-architecture.mjs` — 3 of 24 checks: swimming-forward displacement
  threshold, survey context open, survey close. Timing-dependent headless checks.
- `perf:archive:test` previously pointed at four deleted test files. It was
  replaced by `npm test`, which globs the suites that exist.

Everything else (`tsc`, `build`, `npm test` → 75/75, movement 85/85,
advanced 57/57, terrain 10/10, survey 16/16, condition 10/10) passes.

## Artifacts

Generated captures and benchmark output go to `artifacts/`:

```
artifacts/captures/{archive,archive-realism,borovsko,voron,wood,verification}/
artifacts/diagnostics/logs/
```

Build output (`.next/`, `.next-voron-perf/`) and `migration-export/` are
gitignored and must not be committed.
