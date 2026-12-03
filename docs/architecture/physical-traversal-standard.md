# Physical traversal standard

One traversal model decides what the investigator can physically do. Every
environment supplies geometry and surface properties; `components/shared/` does
the rest. Cases never implement their own movement rules, step heights or
fall-injury maths.

## Where it lives

| Piece | Module | Responsibility |
| --- | --- | --- |
| Thresholds | `lib/physics/traversalStandard.ts` | Body-derived limits and every eligibility gate |
| Surface physics | `lib/physics/surfaceClassification.ts` | Data-driven traction/stability/hazard classes and the region registry |
| Detection | `lib/physics/traversalProbe.ts` | Bounded geometry probes → one `TraversalAssessment` |
| Diagnostics | `lib/physics/traversalDiagnostics.ts` | Bounded decision log for the debug overlay |
| Motion | `components/shared/AdvancedLocomotion.ts` | Applies the decisions: gait, footing, mantles, landings |
| Terrain binding | `components/shared/TerrainLocomotion.tsx` | Wires case colliders into the probe, mounts authoring + debug |
| Authoring components | `components/shared/traversal/TraversalAuthoring.tsx` | Regions, presets, `definePhysicalSurface` |
| Debug overlay | `components/shared/traversal/TraversalDebugOverlay.tsx` | F7 classifications, probe and rejection reasons |
| Survey layer | `components/shared/survey/traversalLayers.ts` | "Physical footing" survey row from the same regions |

The pure modules under `lib/physics/` must not import `three` or React: the node
verification suite (`scripts/verification/traversal-standard.test.mjs`) imports
them directly.

## Thresholds are derived, not chosen per case

`getTraversalStandard()` builds every limit from `INVESTIGATOR_BODY` (height,
radius, crouch height, chest height, hand reach, half stride) scaled by
`worldScale`:

| Group | Examples | Rule of thumb |
| --- | --- | --- |
| `step` | `maxRise`, `minTread`, `autoStepSpeed` | A rise is a step only up to a fraction of body height |
| `clearance` | `standing`, `crouch`, `margin` | Standing headroom is the body height |
| `passage` | `walkWidth`, `sidleWidth`, `squeezeWidth`, `sidleSpeed` | Free shoulders → sidle → squeeze → impassable |
| `slope` | `walkableRad`, `slipRad`, `stairRad`, `maxStandingRad` | Discrete risers may be steeper than ramps |
| `ledge` | `minHeight`, `maxHeight`, `minDepth`, `hangDrop`, grab limits | Reaching up is `handReach`; standing needs `minDepth` |
| `mantle` | `lowMax` (chest), `highMax` (reach) | Low press-up vs full pull-up |
| `climb`, `ladder`, `drop`, `fall`, `velocity`, `condition` | … | Same principle throughout |

`configureTraversalStandard(patch)` exists for a deliberate difficulty or scale
decision and is process-wide; `resetTraversalStandard()` restores the derived
values. Cases must not call it to force their own geometry through a gate —
build the geometry instead.

Each gate returns a `TraversalDecision` (`{ action, ok, code, value, limit }`),
so a refusal always says *why*: `rise-too-high`, `no-support-on-top`,
`top-too-narrow`, `insufficient-headroom`, `no-handhold`, `passage-too-narrow`,
`slope-too-steep`, `surface-unstable`, `riser-too-tall`, `wall-too-far`…

Health, exhaustion and wetness modulate *control* (speed caps, reaction slack,
slip/trip exposure), never the physical limits: an injured investigator cannot
climb a wall that is too high, they just reach less far and slip sooner.

## Bounded automatic detection

`assessTraversal(context, source)` runs a fixed, local probe set (≈24 samples:
support, elevation change, obstacle rise/tread, left/right free width, headroom,
drop ahead and below, slope normal, wall proximity) and returns one assessment:
support, passage, headroom, obstacle (`present`, `rise`, `depth`,
`topSupported`), ledge, drop, footing (`traction`, `slip`, `trip`, `softness`),
and the full decision list.

`source.blocked(x, z, feetY?)` is the body-obstruction test. The optional
`feetY` is what makes mantles honest: a block that is solid at ankle height can
still be a standable top, and a slab with no clearance above its top is
rejected. `source.sample(x, z)` supplies ground height and `solid`; the probe
never derives support from visuals.

Rules the probe enforces:

- **No invented ledges.** An obstacle exists only if `blocked` reports one
  within forward reach.
- **No mantle onto unsupported tops.** The top must be `solid`, deep enough
  (`ledge.minDepth`) and standable at its own height.
- **No climbing through ceilings.** Climb requires `headroom ≥ climb height` and
  a `faceClear` margin.
- **No decorative climbing.** Face suitability comes from the surface class
  (`climb`) or an authored feature, never from the mesh's look.
- **No teleporting through geometry.** Actions still move the body through the
  shared controller; the probe only decides eligibility.

## Physical surface metadata

`getSurfaceClass(id)` returns physics, not looks: `traction`, `wetTraction`,
`stability`, `footingRoughness`, `climb`, `handhold`, `hardness`, `stepSound`,
`looseDebris`, `wet`, `hazard`. Built-in ids: `concrete`, `stone`,
`polished-stone`, `wet-stone`, `timber`, `parquet`, `plank`, `carpet`, `tile`,
`metal`, `grating`, `gravel`, `rubble`, `earth`, `mud`, `moss`, `grass`, `sand`,
`snow`, `ice`. Anything else is authored with
`defineSurfaceClass(id, { base, …overrides })`, which leaves the built-ins
alone.

Resolution order (highest wins): authored feature/region with the highest
`priority`, mesh/collider metadata, terrain-region metadata, class default.
Regions live in the shared registry:

```tsx
<TraversalSurfaceLayer regions={MY_CASE_REGIONS} />
// or, for one authored feature (presets: climbable, handhold, ladder, narrow,
// ledge, rubble, slippery, unstable, hazard):
<TraversalSurface id="case03:wet-gallery" kind="slippery" min={[4, -12]} max={[11, -3]} />
```

Register region ids prefixed with the case id (`mycase:workshop-floor`) and
unregister on unmount — `TerrainLocomotion` does this for its `surfaces` prop.
**Never infer traction from visual roughness**: a glossy marble step and a matte
haste both need their physics stated.

## Footing, stumbling and slipping

Footing is deterministic, not random. `AdvancedLocomotion` accumulates
`footingDebt` from hazard exposure × speed (slipperiness plus loose debris on
the surface actually underfoot), decays it on clean ground, and only reports a
`stumble` when the debt crosses the build threshold. A clean, dry floor therefore
has a *provably* zero stumble rate — asserted in the verification suite.

- Crouched or slow movement keeps exposure under the threshold: cautious
  players can cross ice, mud and rubble.
- Slip is `≥ 0.2` → traction-capped top speed; the body cannot sprint across a
  wet or icy surface it cannot hold.
- Sprints and long falls raise exposure; `condition` impairment and exhaustion
  scale it.
- Stumbles reuse the existing audio and condition systems (exertion, distress,
  recovery), never a new cue set.

## Falls and consequences

`AdvancedLocomotion` reports `landing` with `surfaceSoftness`; `PhysicalTraversal`
and `TerrainLocomotion` forward it, `lib/expedition/manager.ts` passes it to
`classifyImpact` in `lib/expedition/consequences.ts`. Softer footing lowers the
impact band; water of sufficient depth cushions one band; injuries come from the
existing expedition consequence path.

## Authoring checklist

1. **Collision geometry is the physics.** Give every surface you can walk on,
   mantle onto, hang from or fall through a collider with honest `minY`/`maxY`.
   Ledge grabs, mantles and landing checks read those bounds.
2. **State the surface.** Add a `TraversalSurface` region (or `surfaces` entry on
   the adapter) for anything whose footing differs from the environment default:
   wet stone, rubble, ice, a loose boardwalk.
3. **Author only what geometry cannot say.** Ladders, handholds and climbable
   faces that are not obvious from colliders get a `TraversalFeature`
   (`kind: "ladder" | "handhold" | "climb"`), not a bespoke trigger script.
4. **Do not hand-author ordinary obstacles.** Steps, thresholds, kerbs, furniture
   and rubble piles are detected; a step under `step.maxRise` never needs data.
5. **Never script a fall or a stumble.** Provide the drop or the hazard; the
   shared controller decides the consequence.
6. **Verify with F7.** Development builds show classifications (support,
   unstable, slippery, climbable, narrow, drop) and the rejected-action reasons
   under `window.__traversalDebug`.

The Archive styles itself as a safe interior: authored parquet and department
finishes, with real furniture and stairwell geometry. Underground, ruined,
outdoor and industrial cases get their variety from their own geometry and
stated surfaces — not from shifting the standard.
