# Repository layout

| Path | Ownership | Notes |
| --- | --- | --- |
| `app/` | Next.js routes | `page.tsx` mounts `GameShell`; `api/dev/*` serves dev-only export endpoints; `dev-bridge/` is a debugging harness page. |
| `components/shell/` | Application lifecycle | `GameShell` owns phase transitions, dynamic case mounting, pointer-lock prompts, HUD, pause/travel, error boundary. |
| `components/archive/` | Hub environment | `room/` (carrel, repository, architecture, materials, lighting), `corridor/` (network, records room, stairwell), `shaders/`, `diagnostics/`. |
| `components/case01 … case15/` | Case environments | One folder per implemented case, including its shell, camera, environment, interiors, post stack and case-local diagnostics. |
| `components/shared/` | Cross-cutting systems | Player, locomotion, traversal, water, camera presentation, rendering, post-processing, lighting helpers, audio, survey UI, expedition overlay. |
| `lib/boot/` | Startup | Loading/prewarm orchestration used before the first frame. |
| `lib/input/` | Input authority | `InputManager` — keyboard/pointer capture, binding table, pointer-lock state, context push/pop. |
| `lib/expedition/` | Expedition systems | `manager`, `condition`, `consequences`, `routes`, `store`, `settings`, `surveyMapping`, `types`. |
| `lib/investigation/` | Investigation logic | Evidence/hypothesis progression helpers used by the store. |
| `lib/archive/` | Hub data | Archive room metadata, register entries, object tables. |
| `lib/cinematics/` | Camera & optics | Flashlight optics/motion, camera framing used by cases. |
| `lib/case01/` | Case 01 helpers | Terrain math and case-specific data still consumed by case 01 modules. |
| `lib/migration/` | Save/state migration | Legacy state conversion utilities. |
| `stores/gameStore.ts` | Persisted investigation store | Zustand + `persist`, key `vanishing-points-investigation`, version 2. |
| `data/` | Static case content | Evidence and hypothesis tables per case. |
| `hooks/`, `types/` | Shared React hooks / contracts | `types/game.ts`, `types/investigation.ts`. |
| `public/` | Runtime assets | Served at `/`; GLB/GLTF/BIN, PBR textures, HDRIs, audio, UI imagery, per-case drawings. |
| `raw_assets/` | Asset sources | Unprocessed downloads and exports; never served. |
| `blender/`, `characters/` | Authoring sources | `.blend` scenes, DCC character exports. |
| `scripts/` | Tooling | `asset-processing/`, `captures/`, `diagnostics/`, `maintenance/`, `performance/`, `verification/`. |
| `docs/` | Documentation | `architecture/`, `cases/`, `performance/`, `references/`, `reports/`, `specs/`. |
| `artifacts/` | Generated evidence | Captures, benchmark output and logs; not application input. |

## Root files

Only files required by the framework and tooling live at the repository root:
`package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`,
`postcss.config.mjs`, `eslint.config.mjs`, `next-env.d.ts`, `AGENTS.md`,
`CLAUDE.md`, `README.md`, `.gitignore`, `.gitattributes`, `.env*`.

Everything else belongs in a directory above. If a new root file appears, it is
usually a misplaced capture, log or scratch script.

## Naming

- React components: `PascalCase.tsx`; case components prefixed with the case
  name (`BorovskoShell.tsx`, `VallencourtCamera.tsx`).
- Modules: `camelCase.ts`; constants in `SCREAMING_SNAKE_CASE`.
- Case folders and route keys: `caseNN` / `case-NN` (hyphenated only in
  serialized route keys and `caseId` strings).
- Archive sub-systems are prefixed `Archive…`; shared systems use plain names.
