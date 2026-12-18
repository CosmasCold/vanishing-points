# Documentation

| Folder | Contents |
| --- | --- |
| [`architecture/`](architecture/README.md) | How the code is organised and how the shared systems work. Start here. |
| `cases/` | Per-case research, plans, blockout specs, evidence registers, survey drawings and visual comparisons (`case02` … `case15`, plus `hashima`, `nara-dreamland`, `sedlec`). |
| `performance/` | Archive performance baseline, recovery reports and `results/`. |
| `reports/` | Audits, cleanup manifests and the 2026-11 repository cleanup report. |
| `references/` | Source photographs used to author environments. |
| `specs/` | Foundation specification and the long-running master context log. |

`ASSET_ATTRIBUTIONS.txt` records third-party asset licensing — keep it with the
repository when assets move.

## Where new documents belong

- Architecture or system behaviour → `architecture/`, one topic per file.
- Case research, plans, verification evidence → `cases/<case>/`.
- Benchmark output and perf history → `performance/`.
- Audits and one-off reports → `reports/`.
- Source imagery → `references/`.

Generated screenshots from automated runs do not belong in `docs/`; they go to
`artifacts/captures/`. `docs/environments/<case>/` is reserved for captures that are
part of a case's written record.
