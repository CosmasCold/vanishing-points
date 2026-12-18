# Repository cleanup — November 2026

Branch `archive-perf-recovery`. Baseline checkpoint commit `200b77b3`
("Checkpoint working tree before repository reorganization") captured every
uncommitted gameplay, lighting and material change before any file moved.
Nothing in this pass touches gameplay, camera, materials, lighting, layout or
progression constants.

## Starting state

- 5,979 tracked files, ~200 modified files and a large set of uncommitted new
  shared systems (input, expedition, physical consequence, wood finish).
- Root contained captures, scratch scripts, asset archives, a zero-byte junk
  file, a generated 18 MB project snapshot and a stray log.
- `stashed/` held a complete 3.6 GB duplicate snapshot of the project (759
  tracked files) with zero references from `app/`, `components/`, `lib/`,
  `scripts/`, `stores/` or `hooks/`.
- `docs/` mixed architecture notes, per-case evidence, performance history and
  loose screenshots; `scripts/` mixed 20 root-level one-offs with 78 performance
  scripts.
- `npm run perf:archive:test` referenced four test files that no longer existed.

## Relocations

### Root → designated homes

| From | To |
| --- | --- |
| 8 Archive screenshots | `artifacts/captures/archive/` |
| 3 Voron world captures | `artifacts/captures/voron/` |
| `5784.jpg`, `Texturelabs_Metal_272M.jpg` | `raw_assets/` |
| 7 root `.glb` / `.gltf.zip` asset archives | `raw_assets/models/` |
| `check_textures.js`, `inspect-flora.mjs`, `scratch_*.{mjs,py}`, `convert-st-elmo.py` | `scripts/diagnostics/` |
| 57 diagnostic logs and probe images from `logs/` | `artifacts/diagnostics/logs/` |
| `artifacts/*.png` (33 tracked historical captures) | `artifacts/captures/{archive,borovsko}/` |

### Documentation

`docs/{case04,case05,case06,case08,case09,case13,case14,case15,hashima,nara-dreamland,sedlec}`
→ `docs/environments/…`; `BODIE_SPATIAL_PLAN.md` → `docs/environments/case02/`;
`MASTER_CONTEXT.md`, `VANISHING_POINTS_FOUNDATION_SPEC_v1.0.md` → `docs/specs/`;
cleanup manifests and the cohesion audit → `docs/development/reports/`; loose doc captures →
`artifacts/captures/archive/docs/`. References inside scripts, comments and docs
were rewritten (`docs/caseNN` → `docs/environments/caseNN`).

### Scripts

| New folder | Contents |
| --- | --- |
| `scripts/asset-processing/` | `glb_report`, `fbx_inspect`, `generate-falkenruh-atlas`, `voron-asset-inventory` |
| `scripts/captures/` | `capture-*` case screenshot runners, `vallencourt-capture-server` |
| `scripts/diagnostics/` | `crosscase-*`, `flashlight-*-test/probe`, `wire-*` codemods, `voron-texture-probe`, `v4-notrees-verify`, `probe-veyrsk`, `list-mcp-tools` |
| `scripts/verification/` | former `scripts/locomotion/` plus `verify-kalyra`, `verify-monumental-lobby`, `verify-veyrsk-map`, `validate-*`, `syntax-check-v7` |
| `scripts/performance/` | unchanged benchmark harnesses (66 files) |
| `scripts/maintenance/` | unchanged build hooks |

Relative imports and `__dirname` roots in the 20 moved scripts were corrected.

### Production code

`components/case01/FlashlightRig.tsx` and `FlashlightModel.tsx` →
`components/shared/` (imported by 14 files across the Archive and cases 02–15);
`components/case03/BorovskoPlayerWaterState.ts` → `components/shared/PlayerWaterState.ts`
(a shared player-state module that the flashlight rig depended on). All imports
updated; this removes a shared→case dependency, which the ownership rules forbid.

## Removed

| Item | Size | Evidence |
| --- | --- | --- |
| `stashed/` | 3.6 GB (759 files) | Full duplicate snapshot; zero imports/references; preserved in Git history |
| `project-snapshot.txt` | 18 MB | Generated dump, regenerable, also present in history |
| `next-dev.log` (root) | ~0 | Stray dev log |
| `indow.__voronScene.getObjectByName("…");|X|` | 0 B | Junk file from a shell mishap |
| `public/objects/case01/backups/maple_tree_variants.original.glb` | 167.6 MB | Byte-identical to `public/objects/case01/maple_tree_rigged__free.glb`; backup copy, unreferenced |
| `public/objects/case01/forest/douglas_fir_tree_lod1.glb`, `…_optimized.glb` | 108.8 MB | Byte-identical to `…_full.glb`; no reference to either name |

`src/` (empty, untracked) and `.cloud-attachments/` (agent cache) were removed.

## Duplicate analysis

Hashed every tracked file and grouped exact matches: **239 groups, 1.24 GB of
redundant content**. Consolidated the three runtime duplicates above (276 MB).
Deliberately *not* consolidated, and reported here:

| Duplicate | Size | Reason retained |
| --- | --- | --- |
| `blender/maple/untitled.blend` = `raw_assets/objects/case01/untitled.blend` | 337 MB × 2 | Authoring source; no runtime reference to break, but source assets are preserved as-is |
| `raw_assets/invone/ue` = `raw_assets/invone/ue_authoritative` texture sets | ~250 MB | DCC export pairs; both may be needed for re-export |
| `characters/invone/exported/{dcc,dcc_gui,dna}` `.dna`/head files | ~60 MB | Export pipeline outputs, not runtime |
| `objects/case01/*.jpg|png` vs `objects/case01/textures/*` (≈35 pairs) | ~25 MB | Two distinct runtime URLs consumed by different material definitions; consolidating would touch many materials for no visual gain |
| `objects/case01` vs `case03` tree bark/needle textures | ~14 MB | Independent case asset folders; renaming would risk glTF-internal references |
| `public/models/invone/textures/{denim,jeans}_normal.png` | 1.3 MB | Distinct material slots |

## Dependencies and configuration

- Removed `motion` (0 imports in `app/`, `components/`, `lib/`, `hooks/`,
  `stores/`, `types/`, `scripts/`).
- Replaced the broken `perf:archive:test` with `npm test`
  (`node --test "scripts/performance/*.test.mjs" "scripts/verification/*.test.mjs"`).
- Added `verify:{movement,advanced,terrain,expedition,condition,survey}` npm
  scripts that include the TypeScript resolve loader.
- No version changes, no lockfile regeneration beyond the dependency removal.

## Generated files and ignores

`.gitignore` now ignores `/artifacts/diagnostics/logs/*.log`, `/artifacts/tmp/`,
`/.cloud-attachments/`, `*.webm` and the relocated `docs/environments/case14/v*` probe
dumps. Build output (`.next/`, `.next-voron-perf/`), `migration-export/`,
compiled type info and `.env*` remain ignored. Generated captures stay under
`artifacts/` (evidence), never at the root.

Browser automation uses Chrome's `--isolated` profile, so no profile directory is
left behind; harnesses close their client on exit.

## Git LFS

- `git lfs fsck` → **OK**; 346 tracked LFS objects; no missing objects.
- Added a `*.hdr` LFS rule (`public/hdri/rogland_clear_night_8k.hdr`, 114 MB, was
  tracked as an ordinary blob). The existing file was **not** re-added, so no
  history migration was performed.
- Remaining concern: ~229 tracked files exceed 5 MB; 7.2 GB of the working tree
  is large binaries. Texture PNG/JPG files are covered by 44 path-specific rules,
  not by a global pattern, so new textures can bypass LFS unless added to
  `.gitattributes`. That is reported, not changed, to avoid a mass migration.

## Storage recovered

| Scope | Before | After |
| --- | --- | --- |
| `stashed/` | 3.6 GB | removed |
| root clutter / archives | ~120 MB | moved to `raw_assets/` (kept) |
| duplicate runtime GLBs | — | −276 MB |
| tracked files | 5,979 | 5,267 |

## Verification

See [verification.md](../architecture/verification.md) for the suite list.

- `npx tsc --noEmit` — clean.
- `npm run build` — success, same routes.
- `npm test` — 75/75.
- `verify:movement` 85/85, `verify:advanced` 57/57, `verify:terrain` 10/10,
  `verify:survey` 16/16, `verify-physical-condition` 10/10,
  `verify-physical-voice` clean.
- `verify-expedition` — 32/35, the same three failures as the pre-cleanup
  baseline.
- Archive visual gate (`archive-realism-shots`, 19 poses): triangle counts
  identical on every pose, shader programs 413, mean luma within ±0.7 of the
  post-wood baseline, zero console errors.
- `verify-adapters` — every case mounts and responds to shared bindings; the three
  Borovsko swim checks fail exactly as the pre-cleanup browser baseline did.
- No missing assets: case shells load with an empty console.

## Deliberately retained / open concerns

- `components/case01/ColdBreath.tsx` duplicates `components/shared/ColdBreath.tsx`
  but emits 26 particles where the shared module emits 42; replacing it would
  change St. Elmo's visible breath. Kept as-is.
- Case 01 has the largest folder and its own `lib/case01/` helpers; splitting it
  further would churn imports without functional benefit.
- `public/objects/` mixes shared props, per-case folders and loose root models.
  Restructuring it would rewrite hundreds of runtime URLs and glTF-relative
  references — out of scope for a preservation-first cleanup.
- `public/case08/` remains the single case folder outside the typed asset tree.
- `migration-export/` (218 MB, ignored) is a local dev export and was left in
  place.
- `.next-voron-perf/` (113 MB, ignored) is the opt-in benchmark build directory
  and was left in place.
- Case 14's `docs/environments/case14/` still holds large probe dumps tracked as
  evidence; pruning them needs a decision about which historical runs matter.
