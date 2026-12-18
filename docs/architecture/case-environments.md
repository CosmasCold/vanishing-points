# Case environments

## Layout of a case

```
components/caseNN/
  XShell.tsx              mounts environment, camera, flashlight, post stack
  XCamera.tsx             thin camera controller over shared locomotion state
  XEnvironment.tsx        lighting rig, fog, sky, ambience
  …Interior/Piece.tsx     architecture and set dressing
  XGameplayColliders.tsx  collision data consumed by the adapter
  lifecycle/              case start/exit hooks
```

Case 01 (St. Elmo) is the largest and includes `keeper/` for the secondary
interior. Case 12 keeps two environments (`Kamen`, `NaraDreamland`); case 13–15
are newer single-site environments.

## Canonical roster (Phase 9.2)

The definitive fifteen-case campaign roster is recorded in `docs/narrative/game-bible.md`
§0. In short: 01 St. Elmo, 02 Falkenruh, 03 Borovsko, 04 Ani (replaces
Wittenoom), 05 Sedlec, 06 Canfranc, 07 Gedi, 08 Vallencourt, 09 Hashima,
10 Goli Otok, 11 Villa Epecuén, 12 Kamen-12, 13 Veyrsk, 14 Voron,
15 St Kilda (replaces Kalyra). Research foundations live in
`docs/environments/caseNN/*_RESEARCH.md`.

Canonical identities, internal implementation names, and serialized technical
identifiers are three different things. Routing/save mismatches were
resolved in Phase 9.3 via an alias layer in `lib/caseRoutes.ts`
(`LOCATION_ALIASES`, `resolveLocationId`, `caseIdForLocation`):
`CASE_ROUTES` now carries the canonical locations (`ani`, `st-kilda`),
legacy identifiers (`wittenoom`, `kalyra`, `bodie`, `roccavela`,
`nara-dreamland`) resolve to their canonical cases, and the investigation
store canonicalizes every new `LOCATION_SELECTED`/`TRAVEL_INITIATED` write.
Historical event targets already in saves are left untouched and remain
resolvable. What remains mismatched by design is the *content* layer: the
environments mounted for case-04/case-15 are still the Wittenoom/Kalyra
builds until Ani/St Kilda environments are produced in a later phase.

| Case | Canonical identity | Serialized route location (`lib/caseRoutes.ts`) | Implementation tree |
|---|---|---|---|
| 04 | Ani | `"wittenoom"` | Wittenoom (retired identity, still mounted) |
| 15 | St Kilda | `"kalyra"` | Kalyra (retired identity, still mounted) |
| 02 | Falkenruh | `"falkenruh"` | Falkenruh; orphaned `Bodie*` tree is not Case 02 |
| 12 | Kamen-12 | `"kamen-12"` | Kamen; orphaned `NaraDreamland*` tree is not canonical |

Serialized location identifiers are save data. Renaming `wittenoom`/`kalyra`
without a save migration (aliasing or versioned migration) will break
existing travel/expedition history. Recommended later strategy: keep
existing keys working via alias resolution in `caseRoute()` while new
canonical location ids are appended, or perform a one-time versioned save
migration — decided in the migration phase, not here.

Wittenoom and Kalyra must not be presented as current canonical cases;
their trees remain on disk pending a separate disposition decision (as do
the orphaned Bodie and Nara Dreamland trees).

## Adapter contract

`components/shared/EnvironmentAdapter.ts` defines `EnvironmentAdapterSpec` — the
only thing a case supplies to the shared player:

```ts
{
  caseId, spawn, floorHeight,
  resolveCollision? | blocked?, bounds,
  colliders?, canOccupy?, canStand?,
  maxStep?, maxDrop?, standingEyeHeight?, crouchingEyeHeight?,
  climb?, water?, speedOverrides?, onInteract?
}
```

The adapter is converted into a `TerrainWalkerConfig` consumed by
`components/shared/TerrainLocomotion.tsx`. Cases must not implement their own
movement loop, gravity, step handling or pointer-lock logic.

## Travel registry

`lib/caseRoutes.ts` maps serialized case IDs to location/scene names:

```
case-01 … case-15 (case-07 Gedi, case-10 Goli Otok and case-11 Villa
Epecuén are registered per the roster above; case-11's Phase 1 environment
is the first playable Villa Epecuén blockout)
```

Keys are save data: adding a case appends an entry, renaming one breaks travel
and expedition history. `GameShell` resolves a case through `caseRoute(id)` and
mounts the shell with `next/dynamic`; unknown IDs never fall back to St. Elmo.

## Adding a case

1. Create `components/caseNN/` from an existing single-site case.
2. Build the environment and a matching `EnvironmentAdapterSpec`.
3. Add the route to `lib/caseRoutes.ts`.
4. Mount the shell in `components/shell/GameShell.tsx` (dynamic import).
5. Add evidence/hypotheses in `data/`, survey projection in
   `lib/expedition/surveyMapping.ts` if the case is surveyed.
6. Add assets under `public/objects/caseNN/`; preload them in the case shell.
7. Run `scripts/verification/verify-adapters.mjs` with the dev server running,
   then play through spawn → interact → survey → return.

## Do not

- Do not add case data to `components/shared/`; pass it in.
- Do not copy a shared system into a case folder to "customise" it — extend the
  shared module with an option instead.
- Do not rename `caseId` values, location names or scene names. (Canonical
  locations now live in `CASE_ROUTES`; legacy identifiers resolve through
  `LOCATION_ALIASES` — extend the alias map rather than renaming keys or
  rewriting saved data. See Game Bible §0.)
