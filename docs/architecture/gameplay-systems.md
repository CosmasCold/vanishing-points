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
