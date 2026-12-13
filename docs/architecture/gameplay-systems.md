# Gameplay systems

All player behaviour lives in `components/shared/` and `lib/input/`. Cases
describe their world; they never implement movement.

## Input

`lib/input/InputManager.ts` is the single owner of keyboard/mouse capture.

- `ActionId` + `DEFAULT_BINDINGS` define the permanent binding table
  (move, jog, crouch, flashlight, survey, interact, journal).
- `InputContext` (`EXPLORATION`, `SURVEY`, `PAUSED`, `AWAITING_POINTER_LOCK`, …)
  is a stack: pushing a context suspends world actions without losing capture.
- `ControlSettings` (sensitivity, invert, crouch/run mode, strength) persists
  per player and survives case travel.
- Pointer lock is requested through the manager; overlays check context before
  consuming keys. `components/shared/InputSystemOverlay.tsx` renders binding
  hints derived from the same table (never hard-coded strings).

## Locomotion

`components/shared/UnifiedLocomotion.ts` — one numerical model for every
environment:

- `UNIFIED_LOCOMOTION` — speed, acceleration, gait and eye-height constants.
- `resolveLocomotionTarget()` — desired velocity from input + camera yaw.
- `advanceLocomotionVelocity()` — frame-rate independent acceleration/damping.
- `BiomechanicalLocomotionSolver` — step phase, bob, footfall timing.
- `locomotionState` + `subscribeLocomotionSteps()` — shared phase for camera,
  audio and flashlight motion.

`components/shared/terrainCollision.ts` + `TerrainLocomotion.tsx` apply the
model against the environment's collision data: ground probe, slope limit,
step height, wall resolution, world bounds, water regions, and the
`onInteract` hook.

## Advanced traversal

`components/shared/AdvancedLocomotion.ts` wraps the walking model with
`AdvancedLocomotionController` (mantle, vault, ledge climb, slide, fall and
landing severity via `probeGroundSupport`/`ADVANCED_LOCOMOTION`).
`PhysicalTraversal.ts` maps those states to presentation (camera dip, landing
recovery, surface audio).

Landing/fall outcomes are published on `LocomotionEvents.ts`
(`emitLocomotionEvent` / `subscribeLocomotionEvents`) — the only channel cases
and the expedition manager use to react to physical events.

## Swimming

`WaterLocomotion.ts` classifies `WaterMode` from depth and input
(`sampleWater`, `resolveWaterMode`, `wadingSpeedScale`, `WATER_LOCOMOTION`).
`PlayerWaterState.ts` holds the shared per-player water state
(underwater, oxygen, drowning, runoff) consumed by the flashlight rig, breath,
audio and the expedition manager. Borovsko (case 03) is the reference
implementation; the module is shared, so new water cases reuse it.

## Camera and presentation

Camera controllers live beside their case (`components/caseNN/*Camera.tsx`) and
are thin: they read shared locomotion state and apply case framing. Shared
presentation modules — `PhysicalPresentation`, `PhysicalVoiceCues`,
`PhysicalVoicePlayback`, `InvestigatorSurfaceAudio`, `ColdBreath`,
`FootstepDecalTrail`, `WorldSpaceSurfaceCoupler` — turn locomotion state into
bob, breath, footsteps and surface sound.

`components/shared/FlashlightRig.tsx` (with `lib/cinematics/flashlightOptics.ts`,
`flashlightMotion.ts`, `flashlightBeamProfile.ts`) is the only flashlight
implementation; every case mounts it with a per-case configuration.

## Physical condition

`lib/expedition/condition.ts` tracks injury, exhaustion and drowning state;
`lib/expedition/consequences.ts` holds `CONSEQUENCE_TUNING` and
`classifyImpact`. The expedition manager applies them. Cases must not write
condition state directly.

## Phase 6: physical interaction → examination → evidence foundation

Existing systems were connected, not replaced. Ownership is now explicit:

| Concern | Owner | Notes |
|---|---|---|
| Input capture, bindings, pointer lock, dispatch gate | `lib/input/InputManager.ts` | Unchanged authority; `canDispatchGameplayInteraction()` requires `EXPLORATION` + locked pointer. |
| Target registry, world scoping, focus, dispatch | `lib/framework/InteractionManager.ts` | Additive Phase 6 fields: `InteractionExamination` (`examine`/`operate`/`travel`/`exit`/`inspectable`, optional `evidenceId`/`sourceRef`/`caseId`), `focused` event, `setFocusedTarget`/`dispatchFocused`, guarded unregister, process-wide `getSharedInteractionManager()`. |
| Streaming runtime facade | `lib/framework/GameRuntime.ts` | `interactions` is the shared manager; streaming shells keep calling `setActiveWorld`. |
| Physical-interaction event writer | `lib/investigation/physicalInteraction.ts` | `recordPhysicalInteraction` unchanged. New `recordEvidenceDiscovery`/`isEvidenceDiscovered` own the single examination→knowledge transition. |
| Persisted evidence/knowledge state | `stores/gameStore.ts` (`vanishing-points-investigation`, v2) | `partialize` persists evidence, observations and events; `reconcileInvestigationSave` merges saved epistemic state over current seeded definitions without renaming IDs. |
| Case cameras | `components/caseNN/*Camera.tsx` | Untouched. Centre-raycast still finds the focused target; shells report it via the existing `onInteractableChange` callback. |
| Examination interfaces | Case inspection modals | Opened by physical dispatch; their record/examine action is the only place discovery is written. |

### Integration flow

```
case camera raycast (userData.interactable / interactableId)
  → shell onInteractableChange → InteractionManager.setFocusedTarget(id)
  → E / click (input-gated) → shell handleInteract (existing behaviour)
      → modal opens (examination)  OR  mechanism operates  OR  travel/exit
  → examination action → recordPhysicalInteraction(targetId, caseId)
                     → recordEvidenceDiscovery(evidenceId, {targetId, observationText?})
                         · marks OBSERVED exactly once (persisted)
                         · appends one EVIDENCE_OBSERVED event (payload.sourceTargetId)
                         · optional Observation for investigator-authored evidence
                         · duplicate calls return null and write nothing
  → store.setEvidenceState auto-evaluates hypotheses (existing deduction hook)
```

World evidence existence (`Evidence` definition + `sourceRef` in case data,
`InteractionExamination.evidenceId`) is separate from player knowledge
(`evidence[].epistemicState` in the persisted store). Physical use alone
opens the examination interface; it never awards evidence. Falkenruh
anchors follow this: clicking selects and records a physical interaction,
the dossier's `RECORD OBSERVATION →` action performs discovery. Bodie's
orphaned modal had the same duplicate-discovery defect and now uses the
same helper; BodieShell itself remains unrouted and was not connected to
routing.

### Wired worlds

- **St Elmo (`case-01`)** — `StElmoShell` registers all door/travel ids,
  the two `operate` mechanisms, `vance-recording`→E-02,
  `st-elmo-lamp-mechanism`→E-03, `case-01-field-observation`→E-04 and
  `st-elmo-exit`; focus reported from `handleInteractableChange`. Existing
  `__stElmoInteract` / `st-elmo:test-interact` / `st-elmo:trigger-exit`
  hooks still call `handleInteract` directly (they bypass the input gate
  by design, as automation hooks).
- **Falkenruh (`case-02`, live)** — `FalkenruhShell` registers
  `FALKENRUH_ANCHORS` (E-201–E-204 examine, arrival lamp exit). Selection
  still arrives via `FalkenruhEnvironment`'s `onSelectAnchor`; the dossier
  gained a record-observation action backed by the persisted store.
  Falkenruh has no centre-raycast/E examination path (R3F `onClick` only) —
  pre-existing gap, see follow-up milestone.
- **Bodie (`case-02`, orphaned)** — shell registers its five targets and
  records physical interaction on use; modal discovery de-duplicated.
  Not routed; live case-02 remains Falkenruh.
- **Borovsko/Wittenoom (`case-03`/`case-04`)** — streaming runtimes already
  owned `InteractionManager` via `GameRuntime`; they now share the one
  process-wide instance. No case targets are registered there yet.
- **Archive** — untouched. It keeps its own `ArchiveInteractionRegistry`.

### Deliberate non-changes

- Cameras and their raycasts were not edited; shells feed focus through
  existing callbacks instead of routing `E` through `manager.dispatch()`
  (which would reject the automation hooks above when pointer lock is off).
- No deduction/case-solving mechanic was invented: discovery only writes
  `OBSERVED`; hypothesis evaluation remains the store's existing hook and
  `canConcludeInvestigation` still returns false (no authored criteria).
- Serialized identifiers (`CASE_ROUTES` keys, persisted keys, evidence IDs,
  adapter `caseId` values) were not renamed.

### Validation (Phase 6)

- `scripts/verification/gameplay-foundation.test.mjs` — 8 focused tests:
  world-scoped registration/focus, input-lock + availability dispatch
  rejection, scene-transition target/focus cleanup, guarded unregister,
  shared singleton, idempotent discovery (physical interaction alone does
  not discover), single investigator observation, persisted discovery.
- `npm test` — 301/301 (293 baseline + 8 new).
- `npx tsc --noEmit` — clean. Production build — see Phase 6 report.
- Movement/advanced/terrain, world-assets, traversal, rendering-runtime,
  expedition (35/35 against port 3200), condition, survey checks pass.

### Remaining gaps / follow-up milestone (Phase 6.1)

1. **Falkenruh centre-raycast examination** — add an E/click raycast path
   (like StElmo/Bodie cameras) so anchors are physically examined in
   pointer lock, not only by mouse `onClick`; then feed `setFocusedTarget`
   from the camera instead of relying on registration metadata alone.
2. **Streaming-case targets** — register Borovsko/Wittenoom inspectables on
   the shared manager and route their examination through
   `recordEvidenceDiscovery` when those cases gain evidence content.
3. **Live browser verification** — drive St Elmo E-02/E-03/E-04 and
   Falkenruh E-201–E-204 through the real pointer-lock flow in Chrome
   (examine → record → reload → still OBSERVED, no duplicate events).
4. **Hypothesis grounding** — only after Game Bible criteria are authored;
   do not infer a solving mechanic from current `supportingEvidence` lists.
