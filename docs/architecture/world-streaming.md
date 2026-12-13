# World streaming

`WorldStreamingManager` (`lib/framework/WorldStreamingManager.ts`) owns *when*
a spatial section is loaded, visible and unloaded. It never builds geometry,
materials, lighting or collision — section definitions supply builders, and the
manager calls each load's returned `dispose` exactly once.

## Section model

A `WorldSectionDef` is an axis-aligned XZ footprint with:

- `loadRadius` — start loading within this distance of the bounds
- `unloadRadius` — unload beyond this distance (hysteresis; must be ≥ load)
- `activationRadius` — visible/active within this distance; loaded sections
  stay active until unloaded, so content never pops at the activation edge
- `critical` — loads on activation and never unloads while the world is active
- `priorityBias` — lower score loads earlier at equal distance

Per-frame `update(pose, velocity)` computes distances, enqueues desired
sections, and starts loads up to `maxConcurrentLoads`, nearest (with a
velocity-predicted point) first.

## Safety guarantees

- **One in-flight load per section.** Queued or loading sections are never
  started twice; an abandoned (cancelled) builder blocks a fresh load until it
  settles, then the queued load starts immediately.
- **Exactly-once disposal.** Loaded content is disposed by its own callback on
  unload; content from a cancelled load is disposed on settle and never
  published.
- **No thrash / no popping.** Load/unload use separate radii; the section
  containing the player and all `critical` sections never unload.
- **Graceful failure.** Failed loads record an error, retry with exponential
  backoff (500 ms → 8 s cap) while still desired, and surface in diagnostics.
- **Shared assets.** Gravel texture and vegetation geometries are owned by a
  critical `shared` section; per-section `dispose` only releases what the
  section created (terrain tile geometry, `InstancedMesh` instances).

## Wittenoom integration (case-04)

16 terrain tiles (512 m, inner 2 km) and the existing 300 m vegetation chunks
are sections. Radii: load 260 m, unload 420 m, activation 260 m, 2 concurrent
loads. The coarse outer ring, roads, buildings, signs, sky, lighting and
post-processing remain a critical, always-present core — nothing visible can
pop or disappear.

Flags:

- `?noStream` — original all-at-once `WittenoomEnvironment` (unchanged code)
- `?streamAll` — every section forced loaded/active (before/after comparison)
- `?streamingDiagnostics` — overlay: loaded/active/queued/loading counts,
  load durations, failures, unloads, FPS/frame time, per-section state
- `window.__worldStreaming.getSnapshot()` — same data programmatically
- `?fieldDiagnostics` provides `window.__wittenoom.pose(x, z, yaw)` for
  teleport tests

## Tests

`scripts/verification/world-streaming.test.mjs` — 11 Node tests covering
duplicate-load protection, hysteresis, cancel-while-loading, retry backoff,
world switching, concurrency cap, `forceAllLoaded`, exactly-once disposal and
snapshots. Run: `node --test scripts/verification/world-streaming.test.mjs`.

Browser-verified (case-04): spawn loads 13 sections (incl. both critical);
teleport to (-600, 400) → 10 unloads / 10 new loads, critical sections intact;
return to spawn → 14 sections loaded, 0 failures, shared texture valid,
renderer stats stable (37 geometries / 55 textures / 36 programs).
Screenshots: `artifacts/captures/streaming/case04-streamed.png` vs
`case04-original.png` (`?noStream`) — same scene, same lighting/post.

## Limitations / next steps

- Only case-04 is sectioned; the Archive and other cases still mount whole.
- Buildings are not streamed (merged batches have no clean split); they stay
  in the critical core.
- In-flight loads cannot be aborted mid-build (builders return promises);
  cancellation means "discard on settle", with disposal guaranteed.
- Memory estimates in `AssetManager.estimateObjectMemory` are CPU-side
  approximations, not GPU residency.
- Section content mounting is React-driven; a section that renders nothing
  while loading relies on the critical core for horizon coverage.
