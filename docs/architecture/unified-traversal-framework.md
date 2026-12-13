# Unified physics and traversal framework (Phase 3)

> **Phase 3.1** validates this framework against the real controllers. It adds
> no new gameplay: it traces the runtime path, audits the transition table,
> tests lifecycle under remounts and world switches, fixes four genuine defects
> and drives the real controllers in a headless browser. The results are in
> [Phase 3.1: controller integration](#phase-31-controller-integration).

Phase 3 consolidates the player's movement vocabulary and physics *state
ownership* into the framework. It is not a physics rewrite: the solvers, case
collision and presentation stay where they were, and both environments keep
their measured movement behaviour.

The problem it fixes: the same player state was named in three incompatible
places. `AdvancedLocomotionController` produced `idle…ledge_hang`, the shared
water classifier produced `dry…underwater`, and each controller's own branch
(Borovsko's swim block, `TerrainLocomotion`'s swim block) labelled the rest.
Nothing held pose, velocity and grounded state outside a React component, so
"what happens to physics when a visual section unloads" was an assumption, not
a guarantee.

## Architecture map: who owns what

| Responsibility | Owner | Notes |
| --- | --- | --- |
| State vocabulary + transition rules | `lib/framework/traversal/TraversalStateModel.ts` | Single authority. 16 states, explicit allowed-next table, fixed resolver priority. Pure TS. |
| Authoritative player physics record | `lib/framework/traversal/PlayerSimulation.ts` | Pose, velocity, grounded, state, water frame, world id, continuity counters. Pure TS. Outlives sections and React. |
| Environment contract | `lib/framework/traversal/TraversalEnvironmentAdapter.ts` | Ground, obstruction, water volume, climbs, hazards, interactions, bounds, spawn. Validation included. |
| Case → framework binding | `lib/framework/TraversalManager.ts`, `GameRuntime.traversal` | Registers adapters, enters worlds, forwards frames and streaming events. Process-wide singleton. |
| Streaming lifecycle | `lib/framework/WorldStreamingManager.ts` (unchanged) | Section load/unload. Reports events; never touches physics state. |
| Streaming → physics observation | `components/shared/WorldStreamingDriver.tsx` | Subscribes to manager events and forwards them as *observations* (`noteStreamingEvent`). |
| Physics integration (land/air/swim) | `components/shared/AdvancedLocomotion.ts`, `PhysicalTraversal.ts`, `TerrainLocomotion.tsx`, `components/case03/BorovskoCamera.tsx` | Unchanged solvers. They now publish frames to the shared record. |
| Geometric limits | `lib/physics/traversalStandard.ts` (unchanged) | Body-derived thresholds; cases may not restate them. |
| Surface physics | `lib/physics/surfaceClassification.ts` (unchanged) | Traction, stability, hazards, climb suitability. |
| Water classification | `components/shared/WaterLocomotion.ts` (unchanged) | Wading/swim/dive bands from surface + bed. |
| Condition, breath, drowning | `lib/expedition/*`, `components/shared/PlayerWaterState.ts` (unchanged) | Phase 3 does not move condition authority. |
| Input | `lib/input/InputManager.ts` (unchanged) | Bindings and camera behaviour preserved. |

## Controller integration: the real path

Input reaches the authoritative record like this:

```
keydown/keyup (window) ─▶ InputManager gate (context === EXPLORATION)
  ─▶ TerrainLocomotion.keys  |  BorovskoCamera.keys
  ─▶ useFrame update:
       TerrainLocomotion: WaterLocomotion.resolveWaterMode
         ├─ swim: swim integrator ─▶ resolveTraversalState ─▶ publishPlayerFrame
         ├─ ladder: ladder integrator ─▶ publishPlayerFrame (state "ladder")
         └─ land/air: PhysicalTraversal? no — AdvancedLocomotionController
              ─▶ resolveTraversalState ─▶ publishPlayerFrame
       BorovskoCamera: sampleWater/resolveWaterMode + swim integrator
         + resolveStaticCollision + gravity
              ─▶ resolveTraversalState ─▶ applyFrame
  ─▶ PlayerSimulation.applyFrame (authoritative record)
  ─▶ TraversalManager.publishDiagnostics (live view)
```

`TerrainLocomotion` writes the record directly with `getPlayerSimulation()`;
`BorovskoCamera` writes it the same way. `TraversalManager.applyFrame` is the
manager-level entry point used by tests and future controllers. Both paths reach
the one process-wide record.

| Controller path | Observation published | Notes |
| --- | --- | --- |
| Walk / run | `grounded`, `speed`, `wantsRun`, crouch | `wantsRun` requires sprint input; Borovsko has no sprint, so it publishes `false` |
| Crouch / sidle | `crouched`, `sidling` from the solver state | Forced crouch under low ceilings is included |
| Ladder | `state: "ladder"`, support `ladder` | Published on attach **and** while climbing (attach used to lag one frame) |
| Climb face | `climb` in the shared vocabulary | No case in this phase authors a climb face |
| Fall / land | `grounded`, `verticalVelocity`, `landing` | `land` exists only where the solver plays a landing reaction (TerrainLocomotion) |
| Enter water | `water` phase from `resolveWaterMode` | Airborne above deep water stays `fall` until entry |
| Surface swim / dive | `water: surface-swim` / `dive`, `submerged` | Dive outranks fall in the resolver |
| Leave water | `water: dry`, ground support | Wading is reported before dry feet |
| Interact | one-frame `interact` observation | Only after the real interaction gate dispatches; never replaces climb/ladder |

## The traversal state model

`TraversalStateId` is one closed set:

```
idle walk run crouch sidle squeeze climb ladder stumble fall land
ledge-hang wade swim-surface swim-dive interact
```

`TRAVERSAL_TRANSITIONS` lists, for each state, every state it may enter next.
`canTransition`/`transitionTraversalState` answer with a stable code
(`illegal-transition`, `unknown-state`) instead of silently accepting a state
change. `reachableTraversalStates()` proves there is no dead end; the test suite
asserts every state is reachable from `idle` and can settle again.

**Audit (Phase 3.1).** `PlayerSimulation.applyFrame` now checks every recorded
state change against this table. The frame is still accepted (the controller's
physics is authoritative), but an out-of-table change increments
`illegalStateTransitions` and is kept in `stateHistory` with `from`, `to`,
`frame` and `legal`. Live runs across both cases report zero illegal changes.
The audit found six reachable pairs missing from the table, all added:
`run → sidle/squeeze/interact`, `crouch → climb/ladder`, `land → interact/wade/
swim-*`, `stumble → wade/swim-*`, `swim-surface → land/run/crouch/stumble/
ledge-hang` and `ledge-hang → swim-*`. `swim-dive → run` stays refused: a body
under the surface must surface or wade before running.

Resolver decisions that are deliberate, not defects:

- Interaction does not replace a climb or ladder. A held use key cannot rename
  the movement mode while the body is attached.
- Landing outranks climbing in the table's priority. Today no controller can
  report both in one frame, and the ladder branch publishes `ladder` directly.
- A failing or contradictory observation resolves by priority: dive first, then
  surface swim, then airborne fall (ledge hang if hanging), then landing.

`resolveTraversalState(observation)` turns physical observations into exactly
one id, with a fixed priority:

```
dive → surface swim → fall → ledge hang → landing → climb/ladder →
interaction → stumble → wading → squeeze → sidle → crouch → run → walk → idle
```

Consequences that matter for consistency:

- Diving outranks falling. A body under the surface is diving even while it
  sinks, which is what the swim integrator and the breath model already expect.
- A swim state can never be reported as `walk`. `TerrainLocomotion` used to
  write `locomotionState.state = "walk"` while swimming; the unified record now
  says `swim-surface` or `swim-dive`.
- `run` needs both sprint intent and actual speed above 2.4 m/s, so a sprint
  key press at walking pace cannot rename the state.

## The authoritative player record

`PlayerSimulation` holds the only copy of pose (feet), velocity, yaw/pitch,
grounded, crouch, state, support and the water frame. Both cases publish into
it every frame; nothing else writes it.

Continuity rules, all asserted:

1. **Section transitions never reset.** `beginSectionTransition` /
   `endSectionTransition` only count windows. Pose, velocity, grounded state and
   traversal state are untouched.
2. **Same world keeps the record.** A React remount or a StrictMode double
   mount does not move the player. Re-entering the same world *while a section
   transition is open* is counted as `resetsDuringTransition` so a future
   regression is visible.
3. **A different world replaces the record.** `enterWorld` clears velocity,
   fall/swim state and water, and places the body at that case's spawn. Travel
   between Borovsko and Wittenoom therefore cannot inherit the previous case's
   position or swim state.
4. **Stale frames are rejected.** A frame tagged with another world id, or one
   containing a non-finite value, is dropped and counted. A disposed
   controller's last frame cannot move the new world's player.
5. **Teleports are classified, not hidden.** A single-frame horizontal move
   above 1.0 m increments `teleports` and is excluded from gait distance by the
   existing locomotion rule. Section streaming is proven not to produce them.

## Singleton lifecycle

Both records live on `globalThis` under `Symbol.for` keys, so a second bundle
chunk, HMR re-evaluation or StrictMode remount reaches the same object. Measured:

- **Module re-evaluation:** two separate imports of `PlayerSimulation` and
  `TraversalManager` return the same instances.
- **StrictMode double mount:** re-entering the same world leaves epoch, pose,
  state and frame count unchanged; `resetsDuringTransition` stays zero.
- **World switch:** a different world replaces the record (new epoch, spawn,
  dry water) and rejects late frames from the previous world.
- **Repeated travel:** Borovsko → Wittenoom → Borovsko → Wittenoom produced four
  consecutive epochs and exactly one registered adapter at every step.
- **Teardown:** each camera unregisters its own adapter on unmount; the manager
  never accumulates cases. `registerEnvironment` is idempotent per `caseId`.
- **Section unload/reload:** 63–142 opened/closed transitions per world, always
  balanced (`inFlight: []`), `resetsDuringTransition: 0`.
- **Listeners:** `WorldStreamingDriver` returns its unsubscribe function; the
  streaming manager stores listeners in a `Set`, and no new listeners are added
  by context changes (existing `verify-input-architecture` TEST F).

Re-entering a world *while a section transition is open* is the one case that is
counted as an error, because it would be a hidden reset. No live run produced
one.

## Environment adapters

An adapter is a descriptor over functions the case already owns — not a second
solver. Required: `caseId`, `bounds`, `spawn`, `ground`. Optional: `sample`,
`blocked`, `water`, `climbs`, `hazards`, `interactions`, `wetness`, `notes`.

| Case | Adapter | Ground | Collision | Water | Climbs | Hazards |
| --- | --- | --- | --- | --- | --- | --- |
| Wittenoom (`case-04`) | `components/case04/WittenoomTraversalAdapter.ts` | `wittenoomLayout.groundHeight` | existing shared `terrainPositionBlocked` with the case's colliders | none (dry) | none | none |
| Borovsko (`case-03`) | `components/case03/BorovskoTraversalAdapter.ts` | analytic `getValleyElevation` | **not duplicated** — stays in `BorovskoCamera.resolveStaticCollision` | reservoir: constant surface `WATER_LEVEL`, implicit bed | none | none (surface registry unused by the valley) |

`validateTraversalAdapter` reports structural problems (bad bounds, spawn
outside bounds, non-finite ground, inverted water depth, questionable
climbables) and the manager records them instead of throwing, so an authoring
mistake cannot stop the game.

Deliberate omissions are documented in the adapters. Borovsko's bridge
supports, railings and tree colliders remain inside its controller; copying
them into an adapter would create a second collision authority.

## Streaming and physics

```
WorldStreamingManager ──events──▶ WorldStreamingDriver ──observation──▶ TraversalManager
                                                                          │
case controller ──frame (pose, velocity, state, water)────────────────────▶┘
                                                                          │
                                                              PlayerSimulation (framework)
```

Section load/unload is forwarded as observation only. Physics reads no mesh, no
scene graph and no section content: terrain height, water depth and obstruction
come from analytic case functions, so a section that is not rendered cannot
change the floor, the water surface or the state. Streaming counts
(`opened`/`closed`/`inFlight`) are exposed in `window.__vpTraversal` next to the
pose and state.

## Legacy systems: retained, consolidated, retired

| System | Decision | Reason |
| --- | --- | --- |
| `lib/physics/traversalStandard.ts` | **Retained** | Derived geometric limits; unchanged and still the only threshold authority. |
| `lib/physics/surfaceClassification.ts`, `traversalProbe.ts`, `traversalDiagnostics.ts` | **Retained** | Pure, tested, shared by both cases and the F7 overlay. |
| `AdvancedLocomotionController` | **Retained** | One land/air solver (sidle, balance, stumble, fall, mantle, landing). Phase 3 adds reporting, not rules. |
| `PhysicalTraversal` | **Retained** (Borovsko binding) | Already adapts legacy case collision to the shared controller. |
| `TerrainLocomotion` | **Retained** | Wittenoom's adapter and physics loop. Publishes frames and the ladder state. |
| `BorovskoCamera` | **Retained** | Its analytic valley collision, bridge/tree collision, swim integrator, drowning and ripple presentation are case behaviour, not duplication of the framework. |
| `WaterLocomotion` | **Retained** | One water classification; both cases consume it. |
| `PlayerWaterState` | **Retained** | Presentation singleton (oxygen, lens blend, runoff). Not a second state authority. |
| Case state labels (`state: "walk"` during swim, Borovsko's local branches) | **Consolidated** | Replaced by `resolveTraversalState` for the authoritative record; `locomotionState.state` keeps its legacy shape for existing HUD/audio consumers. |
| Independent player-state storage in each controller | **Retired** | The framework record is now the only cross-frame copy. |
| A separate per-case traversal ruleset | **Rejected (never created)** | Standard stays in `lib/physics/`. |

No case was migrated to different geometry, and no visual, lighting, water or
vegetation change was made.

## Checks

```bash
node --test scripts/verification/player-traversal.test.mjs
node --test scripts/verification/traversal-controller.test.mjs
node --test scripts/verification/traversal-lifecycle.test.mjs
node scripts/verification/verify-traversal-runtime.mjs   # headless browser
```

`player-traversal.test.mjs` (23 tests) covers the state model, resolver
priority, record continuity, adapters and streamed section boundaries.

`traversal-controller.test.mjs` (6 tests) drives the real
`AdvancedLocomotionController` with a real probe: idle, walk, sprint/run,
crouch, requested sidle, fall, landing and landing exit, and the
observation-to-vocabulary mapping.

`traversal-lifecycle.test.mjs` (11 tests) covers singleton identity across
module evaluations, StrictMode remount, world switch, repeated travel, section
unload/reload, illegal-transition reporting, real controller sequences, ledge
hang persistence, idempotent registration/unregistration and streaming
observations.

`verify-traversal-runtime.mjs` (19 checks) drives the real keyboard listeners in
headless Chromium: walk, run, crouch, interaction, world switch, fall, water
entry, dive, ascent, water exit, wading and repeated travel.

Existing suites remain authoritative for the physics itself: `npm test`,
`npm run verify:movement`, `npm run verify:advanced`, `npm run verify:terrain`.

## Phase 3.1: controller integration

### Browser/live results

The first Phase 3 attempt used an embedded browser that refused pointer lock, so
no controller produced a frame. This phase uses the project's Chrome DevTools
MCP client in isolated headless Chromium. A trusted `Tab` gesture is followed by
`requestPointerLock()`; lock is granted, `inputManager` reaches `EXPLORATION`,
and the harness dispatches the same `KeyboardEvent` codes the game binds. The
real `TerrainLocomotion` and `BorovskoCamera` update loops then publish frames.
`19/19` checks passed against `http://127.0.0.1:3200`:

| Check | Live result |
| --- | --- |
| Boot + traversal view | `window.__vpTraversal` exists, record in `case-04` |
| Pointer lock | granted in headless Chromium |
| Walk | state `walk`, 14.43 m displacement, speed 1.65 m/s |
| Run | sprint input produced `run` |
| Crouch | crouch input produced `crouch` |
| Interact while crouch-walking | legal `crouch → interact` recorded; total 4 → 8 transitions |
| World switch | `epoch: 2`, `worldId: case-03`, water `dry`, one adapter |
| Fall → supported exit | `fall → idle` recorded at the valley floor (`y = -4.69`) |
| Water entry | `swim-surface`, depth 7.63 m |
| Dive | `swim-dive`, submerged `true` |
| Ascend | back to `swim-surface` |
| Leave water | `dry`, `idle` on the bank |
| Wade | `wade`, depth 0.31 m at a shallow reservoir point |
| Repeated travel ×4 | epochs 3–6, exactly one adapter each time, `resets: 0`, `illegal: 0` |
| Section streaming | 63 / 85 / 120 / 142 opened = closed, `inFlight: []` |

### Defects found and fixed in this phase

1. **Ladder attach frame missing.** `TerrainLocomotion` entered the ladder branch
   by forward movement and returned before publishing, so the record lagged one
   frame and kept the old state. It now publishes `ladder` on attach.
2. **Interaction never reached the record.** `onUse` dispatched, but no frame
   ever carried `interacting`, so `interact` was unreachable from the real
   controller. A one-frame observation is now published after the real gate
   (`canDispatchGameplayInteraction`) dispatches. It does not alter movement.
3. **Stale adapters after unmount.** Adapters were registered but never removed.
   Each camera now calls `unregisterEnvironment` on cleanup; live travel leaves
   exactly one adapter.
4. **Wittenoom diagnostics were missing on first boot.** Only Borovsko called
   `publishDiagnostics`; entering Wittenoom first left `window.__vpTraversal`
   undefined until a state change. Wittenoom now publishes on registration.

### Remaining limitations

- **No ladder or climb face exists in `case-03` or `case-04`.** The ladder path
  was reviewed and its missing frame was fixed, but it cannot be exercised live
  in these two cases. Other cases that author a ladder are outside this phase.
- **Borovsko has no landing reaction.** Its real exit from a fall is `idle`
  (recorded as `fall → idle`); the `land` state comes from
  `AdvancedLocomotionController` and is covered by the controller test. Phase 3.1
  did not add a landing animation to Borovsko.
- **`squeeze` is not authored by either case.** The state and its transition
  rules exist and are tested; no controller currently reports it.
- The live harness runs with software-rendered headless frames. Frame counts and
  wall-clock times are not performance measurements.

## Live verification (dev server :3200, `?streamingDiagnostics&traversalDiagnostics`)

Read from the live `window.__vpTraversal` view after travelling through the
normal game flow (`initiateTravel`), not from a test harness:

| Check | Result |
| --- | --- |
| Borovsko record created | `worldId: case-03`, feet `y = -4.69` (bridge deck `ROAD_DECK_Y`), state `idle`, water `dry` |
| Borovsko descriptor | registered, `water: reservoir`, `problems: []` |
| Borovsko streaming observed | 22 sections loaded at spawn, 0 failed; `sectionTransitions` opened 22 / closed 22, `inFlight: []`, `resetsDuringTransition: 0` |
| Travel Borovsko → Wittenoom | `worldId: case-04`, `epoch: 2`, pose `(225, -0.759, -220)` = Wittenoom spawn on its ground, velocity `(0,0,0)`, state `idle`, water `dry` |
| Wittenoom descriptor | registered, no water volume, `problems: []` |
| Wittenoom streaming observed | 13 sections loaded, 0 failed; transitions opened 35 / closed 35, `resetsDuringTransition: 0` |
| Stale frames | 0 rejected (no controller from the previous case published after the switch) |

The earlier pointer-lock limitation is resolved for the MCP harness: see
[Phase 3.1: controller integration](#phase-31-controller-integration). Walking,
running, crouching, interaction, falling, water entry, diving, ascent, water
exit, wading and repeated travel are now live-verified through the real
controllers.

Two defects were found and fixed during live verification:

1. **Duplicate module instances.** The bundler evaluated
   `PlayerSimulation`/`TraversalManager` in more than one client chunk, so the
   driver counted transitions on a different record than the camera published.
   Both singletons now live on `globalThis` under `Symbol.for(...)` keys.
2. **Frozen diagnostics.** `window.__vpTraversal` was a snapshot copy, so pose
   and counters looked stuck. It is now a live view with getters.

## Known limits

- The unified state is written to the framework record and
  `window.__vpTraversal`. `locomotionState.state` keeps its legacy union so
  cameras, HUD and audio behave exactly as before; the two vocabularies are
  bridged, not merged.
- Borovsko does not publish a `blocked` test to the adapter, so framework-level
  obstruction queries for that case are answered by the controller only.
- Condition, breath and expedition state are still owned by `lib/expedition/` +
  `PlayerWaterState`; Phase 3 did not move them.
- Live movement is driven through the real controllers by the headless MCP
  harness, not by a human with a mouse. Mouse-look and pointer-lock timing are
  therefore still outside this automated proof.
- The framework record is written by the two controllers that exist today. A
  new case must publish frames the same way (one `applyFrame` per rendered
  frame) or its state will not appear in `__vpTraversal`.
- Ladder/climb, `land` on Borovsko and `squeeze` are covered as described in the
  Phase 3.1 limitations above.
