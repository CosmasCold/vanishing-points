# Scripts

Development tooling, grouped by purpose. Everything here runs from the
repository root (`node scripts/<dir>/<file>.mjs`).

| Directory | Purpose | Examples |
| --- | --- | --- |
| `asset-processing/` | Inspect and generate assets | `glb_report.mjs`, `fbx_inspect.mjs`, `generate-falkenruh-atlas.mjs`, `voron-asset-inventory.mjs` |
| `captures/` | Browser screenshot capture for case documents | `capture-canfranc-shots.mjs`, `capture-veyrsk-shots.mjs` |
| `diagnostics/` | One-off probes, wire-up codemods, log-parsing helpers | `crosscase-debug*.mjs`, `flashlight-*-test.mjs`, `wire-*.mjs` |
| `maintenance/` | Required build hooks (`predev`, `prebuild`, `postinstall`) | `patch-drei-html.mjs`, `patch-fiber-loop.mjs` |
| `performance/` | Rendering benchmarks, Archive/Voron harnesses and their unit tests | `archive-realism-shots.mjs`, `archive-lighting-traversal.mjs`, `voron-*`, `chrome-mcp.mjs` |
| `verification/` | Deterministic gameplay/geometry suites and browser verifiers | `verify-movement.mjs`, `verify-advanced.mjs`, `verify-expedition.mjs`, `verify-adapters.mjs` |

## Running

```bash
# numerical suites (no server)
npm run verify:movement
npm run verify:advanced
npm test

# browser suites need the dev server + a warm page
npm run dev
node scripts/verification/verify-adapters.mjs
node scripts/verification/verify-input-architecture.mjs
node scripts/verification/verify-survey-ui.mjs
```

Node's ESM resolver cannot follow the project's extensionless TypeScript
imports, so pure-node suites are launched with the loader:

```bash
node --import ./scripts/verification/resolve-ts.mjs scripts/verification/verify-movement.mjs
```

The `npm run verify:*` scripts already include it.

## Conventions

- Browser harnesses use `scripts/performance/chrome-mcp.mjs`, which launches
  Chrome with `--isolated` so no profile is left behind. Always `close()` the
  client; a script that throws must still close it (`try/finally`).
- Output belongs in `artifacts/` (captures, logs, benchmark JSON) or
  `docs/environments/<case>/` for case documentation captures — never in the repo root.
- Keep reproducible verification scripts separate from throwaway probes:
  `verification/` is gated, `diagnostics/` is not.
