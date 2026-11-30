# Expeditions, investigation and persistence

## Expedition lifecycle

`lib/expedition/manager.ts` is the authority. It consumes the shared locomotion
event stream, the physical condition model and the investigation store; no case
controller may start, finalise or terminate an expedition itself.

- `lib/expedition/routes.ts` — dispatch and return-to-Archive routing.
- `lib/expedition/settings.ts` — per-player expedition settings (difficulty of
  consequences, registers) persisted through the expedition store.
- `lib/expedition/store.ts` — Zustand + `persist`, key `vp.expedition.v1`,
  version 1, with a `migrate` function for older payloads.
- `lib/expedition/consequences.ts` — `CONSEQUENCE_TUNING`, `classifyImpact`,
  critical-condition handling.
- `components/archive/ExpeditionRegister.tsx` and
  `components/archive/ExpeditionIncidentRecord.tsx` render the register and the
  post-expedition incident record; `components/shared/ExpeditionOverlay.tsx`
  presents the live status.

Outcomes: voluntary withdrawal returns to the Archive without an incident
report; a critical condition ends the expedition and files a non-punitive
incident record. `scripts/verification/verify-expedition.mjs` exercises this
lifecycle and `verify-expedition-lifecycle.test.mjs` covers the store.

## Investigation and progression

`stores/gameStore.ts` holds session, case progress, evidence, observations,
hypotheses and relationships. It is persisted with key
`vanishing-points-investigation`, version 2.

- Evidence and hypotheses start from `data/caseNNEvidence.ts`.
- `lib/investigation/` holds progression helpers; UI surfaces live in
  `components/archive/` (`ArchiveInterface`, `InvestigationObjects`,
  `ArchivalFolder`) and `components/shared/survey/`.
- Surveys are projected from expedition + investigation state via
  `lib/expedition/surveyMapping.ts`, so a survey sheet never owns its own copy
  of progression data.

## Save compatibility

- Persisted keys, versions and `migrate` functions are contracts. Do not rename
  store keys, case IDs (`case-01` … `case-15` in `lib/caseRoutes.ts`), evidence
  IDs, hypothesis IDs, survey entity IDs, door IDs or adapter `caseId` values.
- New persisted fields must be optional or defaulted in `migrate`.
- `lib/migration/` contains legacy conversion helpers; keep them until the
  oldest supported save version is retired deliberately.
- Verification: load a pre-existing save (localStorage keys above), travel
  between two cases, complete an expedition, reload. Settings, progress,
  evidence and expedition registers must survive.
