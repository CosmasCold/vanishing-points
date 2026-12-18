# Vanishing Points — Project Cleanup Manifest

**Generated:** 2026-11-25  
**Branch:** `archive-perf-recovery`

---

## 1. Disk Usage Summary (Before Cleanup)

| Directory / Scope | Size (MB) | Notes |
| :--- | ---: | :--- |
| `public/` | 4,284.81 | Active game GLBs, textures, HDRIs, audio |
| `stashed/` | 3,599.20 | Mostly Git-tracked (759 files) — Needs review |
| `docs/` | 3,218.21 | Reports, comparison captures, untracked Voron probe dumps |
| `raw_assets/` | 909.60 | Git-tracked (18 files) — Needs review |
| `.next/` | 743.77 | Regenerable Next.js build cache (gitignored) |
| `node_modules/` | 724.48 | Installed npm dependencies (gitignored) |
| `blender/` | 322.57 | Git-tracked (15 files) — Needs review |
| `migration-export/` | 217.54 | Local export output (gitignored) — Needs review |
| `.screenshots/` | 36.56 | Untracked browser captures — Safe to delete |
| `artifacts/` | 27.96 | Git-tracked (33 files) — Needs review |
| `.cloud-attachments/` | 11.35 | Mostly Git-tracked (8/11) — Needs review |
| `components/`, `app/`, `lib/`, `data/`, `scripts/` | 7.52 | Active source & test scripts — Must keep |
| Root clutter (13 `.zip`s + tracked scratch/logs) | 120.14 | 13 untracked `.zip`s (98.56 MB) Safe to delete; tracked files preserved |

---

## 2. Classification Manifest

### A. Safe to Delete (Untracked, Zero Dependencies)

| File or Directory | Size (MB) | Reason | Risk | Action |
| :--- | ---: | :--- | :--- | :--- |
| `asphalt_02_2k.gltf.zip` | 12.04 | Extracted to `public/textures/voron/asphalt-02/` | Low | Delete |
| `forest-floor-bl-1.zip` | 33.83 | Extracted to `public/textures/voron/forest-floor-bl/` | Low | Delete |
| `metal_plate_02_2k.gltf.zip` | 9.53 | Extracted to `public/textures/voron/metal/` | Low | Delete |
| `rusty_metal_04_2k.gltf.zip` | 11.79 | Extracted to `public/textures/voron/metal/` | Low | Delete |
| `backup_case06_before_v7.zip` | 0.04 | Untracked obsolete root backup archive | Low | Delete |
| `canfranc_aaa_refinement.zip` | 0.04 | Untracked obsolete root archive | Low | Delete |
| `canfranc_aaa_scene_refinement_v5.zip` | 0.06 | Untracked obsolete root archive | Low | Delete |
| `canfranc_aaa_scene_refinement_v7.zip` | 0.06 | Untracked obsolete root archive | Low | Delete |
| `dolphin_pier_rebuild_v3_clear_access.zip` | 6.05 | Untracked obsolete Hashima archive | Low | Delete |
| `hashima_aaa_island_refinement.zip` | 0.06 | Untracked obsolete Hashima archive | Low | Delete |
| `hashima_block65_rebuild_v1.zip` | 10.31 | Untracked obsolete Hashima archive | Low | Delete |
| `hashima_industrial_ruins_v3_corrected.zip` | 9.45 | Untracked obsolete Hashima archive | Low | Delete |
| `hashima_lighthouse_rebuild_v3.zip` | 5.30 | Untracked obsolete Hashima archive | Low | Delete |
| `.screenshots/` (54 PNGs) | 36.56 | Untracked local browser captures | Low | Delete |
| `screenshots/` (empty dir) | 0.00 | Empty untracked directory | Low | Delete |
| `logs/dev-canfranc.log`, `voron-*.log` (6 files) | 0.01 | Untracked dev/probe logs | Low | Delete |
| `docs/environments/case14/{textures,textures2..7,v2,v3-vegetation,v4}/` | 568.09 | Untracked old Voron probe screenshot dumps | Low | Delete |

**Total Expected Recoverable Space (Safe to Delete):** **~703.22 MB**

### B. Needs Review (Preserved Untouched)

| File or Directory | Size (MB) | Reason | Risk | Action |
| :--- | ---: | :--- | :--- | :--- |
| `stashed/` | 3,599.20 | 759 Git-tracked archived assets/files | Medium | Review |
| `docs/environments/case09/`, `docs/environments/case05/`, `docs/performance/results/` | 2,466.84 | Git-tracked & visual comparison screenshots | Medium | Review |
| `raw_assets/`, `blender/` | 1,232.17 | Git-tracked source Blend/raw files | Medium | Review |
| `migration-export/` | 217.54 | Local export output (`/api/dev/migration-export`) | Low | Review |
| `project-snapshot.txt`, `next-dev.log`, `scratch_*.{jpg,png}` | 21.58 | Tracked in Git history | Medium | Review (`git rm` if desired) |

### C. Must Keep

- `app/`, `components/`, `data/`, `hooks/`, `lib/`, `stores/`, `types/`, `public/`, `scripts/`
- `docs/MASTER_CONTEXT.md`, `docs/VANISHING_POINTS_FOUNDATION_SPEC_v1.0.md`, `docs/environments/case14/PERFORMANCE_BASELINE.md`, `docs/environments/case14/asset-inventory.json`
- `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `.gitignore`, `.git/`
