# Physical environment authoring — status

Living record of which environments are physically configured for the shared
traversal standard (`docs/architecture/physical-traversal-standard.md`) and which
are still pending. Update the table when an environment is authored; do not
mark a case configured until it has had an in-game F7 pass in that environment.

Legend:

- **Configured** — the environment states its physical surfaces and supplies an
  honest support/wall answer, and the shared controller's decisions drive it.
  Verified at the level named in the evidence column.
- **Pending** — the environment runs on the shared player and defaults
  (`DEFAULT_SURFACE`), with no authored regions. Nothing is wrong there, but its
  distinctive footing (wet stone, ballast, rubble, moss, ice, mud) is not yet
  stated.

## Environments

| Environment | Route id | Configured | Surfaces authored | Evidence / notes |
| --- | --- | --- | --- | --- |
| Greater Archive (hub) | `archive` | Yes — controller participation | Yes, pre-existing (`lib/archive/archiveTraversalSurfaces.ts`) | `AdvancedLocomotionController` drives footing, stumble, sidle and offsets; the Archive keeps its own collision cascade and single authoritative floor elevation. Probe: `lib/archive/archiveLocomotionProbe.ts`. Node tests: `scripts/verification/archive-traversal-probe.test.mjs`. In-game F7 pass: **not yet done**. |
| Canfranc International Station | `case-06` | Yes — surfaces | Platform slab, track-bed ballast | `components/case06/canfrancTraversalSurfaces.ts`; bands taken from `canfrancSpatialPlan` (platform `y = 0.30`, track bed `y = -0.15`) and the rendered coarse ballast in `CanfrancRailInfrastructure.tsx`. Test: `scripts/verification/canfranc-surfaces.test.mjs`. In-game pass: **not yet done**; the ballast trip exposure needs tuning confirmation on foot. |
| St Elmo Lighthouse | `case-01` | Partial — support, clearance and coastal zones (in-game F7 pass outstanding) | No — material regions still default | `lib/case01/stElmoGroundSupport.ts` is the single source for the ground edge, the rendered rock-apron sampler and the support answer fed to `PhysicalTraversal`. Support is solid only on the primary ground, the coastal rock apron and structural floors (stairs, decks, interior slabs); slopes follow the shared standard's walkable and absolute standable angles, and water, gaps, unsupported ledges and the world outside the authored bounds are unsupported, so the shared controller falls, lands, injures and recovers. Headroom is fed to the shared probe from the existing overhead raycast, and the Pacific surface ends a fall through the existing escape floor. Tests: `scripts/verification/st-elmo-ground-support.test.mjs`. In-game F7 pass: **not yet done**; shoreline boulder GLBs are still visual-only (not floors), interior sub-scenes keep their authored floor plane at y = 0, and stone, wet rock and shingle material classes still require evidence-based classification. |
| Falkenruh | `case-02` | Pending | — | Gravel yard and ice/snow patches identified in geometry; regions not yet authored. |
| Borovsko | `case-03` | Pending | — | Flooded reservoir structure with the case's own water state; entry/exit and wet deck boarding need authoring together with the water crossing. |
| Wittenoom | `case-04` | Pending | — | Gorge floor (loose scree/gravel) and the mill floor. |
| Sedlec Ossuary | `case-05` | Pending | — | Church paving, gravel path, chapel floors. |
| Vallencourt Estate | `case-08` | Pending | — | Gravel drive, paved terrace, water features. |
| Hashima Island | `case-09` | Pending | — | The richest rubric in the project: collapsed concrete, rubble fields, ledges, sea wall. Every rubric item needs its own evidence. |
| Kamen 12 / Nara Dreamland | `case-12` | Pending | — | Snow and ice coverage on a concrete park. |
| Veyrsk | `case-13` | Pending | — | Snow drifts and ice on stone. |
| Voron-2 | `case-14` | Pending | — | Gravel and ice surfaces near the gate. |
| Kalyra | `case-15` | Pending | — | Ladders exist in the environment; they must be declared through the shared ladder/climb metadata rather than per-case rules. |

## What "authored" means here

- Regions are `SurfaceRegion` values (`lib/physics/surfaceClassification.ts`)
  registered by the environment: through `<TraversalSurfaceLayer>` in the
  Archive, or `EnvironmentAdapterSpec.surfaces` for adapter-driven cases.
  `SurfaceRegion` ids must be prefixed with the environment id and unregister on
  unmount.
- Regions only classify. Geometry, colliders, walkable volume and access rules
  stay with the environment: the shared probe reads collision and refuses
  unsupported tops, so a wall or a locked room cannot be climbed into through a
  surface region.
- A surface is stated only where the environment's own data says what the
  material is (plan constants, rendered materials, layout metadata). Varying
  interiors stay on the default rather than being guessed.

## Verification debt

Outstanding for every configured environment: the in-game F7 pass (fall, ledge
grab, valid and rejected mantle, sidle, ladder, slip, stumble, safe floors and
stairs) described in *Practical verification* of the brief. Nothing in this
table should be read as an in-game confirmation.
