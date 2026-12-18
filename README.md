# Vanishing Points

First-person investigative exploration across a growing set of real-world
abandoned sites, connected by the Archive hub.

- **Stack:** Next.js (App Router) · React 19 · React Three Fiber · three.js · Zustand
- **Entry point:** `app/page.tsx` → `components/shell/GameShell.tsx`
- **Hub:** `components/archive/` · **Cases:** `components/caseNN/` · **Shared systems:** `components/shared/`

## Run

```bash
npm install
npm run dev          # http://127.0.0.1:3000
npm run build && npm start
```

`predev`/`prebuild` patch the bundled drei `Html` component and `postinstall`
applies the fiber loop patch — both via `scripts/maintenance/`.

## Verify

```bash
npx tsc --noEmit -p tsconfig.json
npm test                                       # unit/harness tests (node --test)
npm run verify:movement                        # locomotion model
npm run verify:advanced                        # traversal: mantle/vault/stairs
npm run verify:terrain                         # terrain collision solver
npm run verify:expedition                      # expedition lifecycle
npm run verify:survey                          # survey mapping
node --import ./scripts/verification/resolve-ts.mjs scripts/verification/verify-adapters.mjs    # needs dev server
```

## Documentation

| Document | Contents |
| --- | --- |
| [`AGENTS.md`](AGENTS.md) | Rules for coding agents: authoritative systems, boundaries, checks |
| [`docs/architecture/`](docs/architecture/README.md) | Repository layout, gameplay systems, rendering, assets, verification |
| [`docs/environments/`](docs/environments/) | Per-case architectural research, plans and reports |
| [`docs/performance/`](docs/performance/README.md) | Performance baseline and recovery history |
| [`docs/development/reports/`](docs/development/reports/) | Audits and cleanup manifests |
| [`docs/references/`](docs/references/) | Source imagery used to author environments |
| [`docs/assets/ASSET_ATTRIBUTIONS.txt`](docs/assets/ASSET_ATTRIBUTIONS.txt) | Third-party asset licensing |

## Repository map

```
app/ components/ lib/ stores/ data/ hooks/ types/   application source
public/                                             runtime assets (LFS)
raw_assets/ blender/ characters/                    asset sources (LFS)
scripts/                                            tooling (see scripts/README.md)
docs/                                               documentation and evidence
artifacts/                                          generated captures and logs
```

Large binaries are stored with Git LFS; see `docs/architecture/assets-and-lfs.md`.
