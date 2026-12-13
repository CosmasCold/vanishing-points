# Framework foundation

Phase 1 formalized the responsibilities that already existed informally in the
shell, input, physics and asset modules. Nothing was rewritten: the framework
layer coordinates existing systems and owns only what did not exist before —
active-world transitions and proximity section streaming.

```
app/page.tsx
└─ components/shell/GameShell.tsx ── mounts/unmounts scenes (unchanged)
   └─ per-environment shell (e.g. WittenoomShell)
      ├─ GameRuntime (lib/framework)
      │   ├─ WorldManager ──▶ WorldStreamingManager   (new, streaming)
      │   ├─ EnvironmentManager  (state snapshot only)
      │   ├─ PhysicsManager      (facade over lib/physics)
      │   └─ InteractionManager  (facade over lib/input/InputManager)
      └─ WorldStreamingDriver (components/shared) ── per-frame pose feed
```

## Responsibilities

| System | File | Real responsibility in Phase 1 |
| --- | --- | --- |
| `GameRuntime` | `lib/framework/GameRuntime.ts` | Start/stop order, subsystem error reporting (`vp:framework-error`). Expedition lifecycle stays in `lib/expedition/manager`. |
| `WorldManager` | `lib/framework/WorldManager.ts` | Active world + transition state (`beginTransition` / `activateWorld` / `abortTransition`). Mounting stays with `GameShell`/`SceneTransition`. |
| `WorldRegistry` | `lib/framework/WorldRegistry.ts` | Which worlds/sections exist; section-id namespace (`sectionId(worldId, name)`). |
| `WorldStreamingManager` | `lib/framework/WorldStreamingManager.ts` | When sections load/unload/activate; priorities, races, retries. See [world-streaming.md](world-streaming.md). |
| `AssetManager` | `lib/framework/AssetManager.ts` | Leases over the existing `lib/sharedTextureCache`, object-memory estimates. |
| `EnvironmentManager` | `lib/framework/EnvironmentManager.ts` | Environmental *state* snapshot/diagnostics. Rendering ownership is unchanged (env components still own sky/lights/post). |
| `PhysicsManager` | `lib/framework/PhysicsManager.ts` | Read-only facade exposing the existing traversal/surface assessment. Ground height functions stay where they are. |
| `InteractionManager` | `lib/framework/InteractionManager.ts` | World-scoped interaction target registry over the existing `inputManager` contexts. |

## Reused, not duplicated

- Lifecycle/teardown: `lib/engine/engineLifecycle.ts`, `lib/sceneDisposer.ts`
- Textures: `lib/sharedTextureCache.ts` (leased, never disposed by sections)
- Input: `lib/input/InputManager.ts` singletons and contexts
- Physics: `lib/physics/*` traversal, surface classification, probes
- Expedition: `lib/expedition/manager.ts` remains the only authority
- Wittenoom builders: extracted unchanged from `WittenoomTerrain` /
  `WittenoomVegetation` into `WittenoomTerrainGeometry.ts` /
  `WittenoomVegetationData.ts`; the original components remain as the
  `?noStream` fallback, bit-for-bit the same code path.

## Shell integration pattern (for the next environment)

1. Define sections (`WorldSectionDef[]`) with the environment's own builders.
2. Create a `GameRuntime`, register sections, activate the world in an effect.
3. Render section content with `<StreamingSection>` / `useStreamingContent`.
4. Mount `<WorldStreamingDriver world={runtime.world} />` inside the Canvas.
5. Keep a non-streamed component as the `?noStream` fallback until the
   streamed version is proven.

Wittenoom (case-04) is the reference implementation:
`components/case04/WittenoomStreamingSections.ts` +
`WittenoomStreamingRuntime.ts`.
