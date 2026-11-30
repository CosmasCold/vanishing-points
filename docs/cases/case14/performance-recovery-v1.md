# Voron-2 performance recovery V1

## Status

Source optimizations and build validation are complete. Runtime performance and visual equivalence are **unverified** because no browser was available in this session. The 60 FPS target cannot yet be claimed.

## Baseline and comparison

The baseline below is the user's Checkpoint Approach HUD reading. It was collected before this pass with an inconsistent profiler window; its counters cover renderer work across passes. The browser needed to capture matching after readings and screenshots was unavailable.

| Checkpoint Approach metric | Before (reported) | After |
| --- | ---: | ---: |
| FPS | ~8 | Unverified |
| Frame time | 133.5 ms | Unverified |
| P95 frame time | 1,007.6 ms | Unverified |
| Render calls/frame | 2,287 | Unverified |
| Submitted triangles/frame | 95,928,462 | Unverified |
| Shader programs | 63 | Unverified |
| Geometry objects | 1,441 | Unverified |
| Texture objects | 230 | Unverified |
| JavaScript heap | 578.4 MB | Unverified |

The old P95 could exceed the displayed peak because P95 used up to 600 frames while “Peak Spike” used only 60. The HUD now derives FPS, average time, P95, P99, peak, render calls, and triangles from the same latest 120 frames. Renderer counters include the main scene, shadows, and post-processing; they are not GPU timer readings or a main-scene-only count.

## Costs found in source

1. High-detail vegetation is the largest **geometry-cost candidate**. Its source GLBs contain 202,448 triangles per small tree, 143,190 per Norway spruce, and 79,355 per black spruce. These are instanced and spatially chunked already, but 90 m near chunks can submit many high-detail trees together when a chunk intersects the view.
2. Voron architectural and radar instance batches explicitly disabled frustum culling. Radar batches span several hundred meters, making offscreen geometry eligible for submission. Their exact live triangle share was not measurable here.
3. The survey pose callback triggered React state updates every frame, causing scene reconciliation work while the survey was closed. The development profiler also searched the scene for the flashlight every frame.

This ranking is based on geometry counts and source behavior. A live per-system isolation benchmark is still required to confirm relative GPU costs.

## Changes

- Split Voron-only instanced boxes, cylinders, and radar members into 48 m XZ cells. Every original transform remains present. Each cell gets an independently computed bounding sphere and uses frustum culling for main and shadow views.
- Reduced Voron-only vegetation chunk widths from 90/150/240 m to 60/96/160 m for near/mid/far groups. Tree and shrub counts, GLBs, materials, wind shaders, transforms, and shadow flags are unchanged. Borovsko files were not edited.
- Publish survey pose at 10 Hz, update survey React state only while it is open, and memoize the environment. Cache the profiler's flashlight reference.
- Fixed profiler sampling and identified the HUD's render counters as combined-pass submissions.

## Validation

- TypeScript check: passed.
- Production build: passed.
- Voron engineering and spatial partition tests: 15 passed. The new tests verify instance preservation and that local spheres reject offscreen radar bays.
- Browser traversal, before/after captures, GPU timing, flashlight shadow comparison, Archive round trip, and identical-location runtime measurements: unavailable.

No renderer resolution, DPR, texture quality, shadow resolution, vegetation count, radar structure, or shared post-processing setting was reduced.

## Next measurement pass

Use the same viewport, DPR, camera pose, flashlight state, and build mode before and after. Capture warm 120-frame windows at Checkpoint Approach, forest road, dense woodland, distant and near radar, between arrays, technical compound, an interior, and underground. Capture cold load and shader compilation separately. Profile main scene, shadow, and post-processing passes independently, then isolate vegetation and radar in development to rank actual submitted geometry and GPU time. Check culling transitions and shadow continuity in screenshots before accepting the performance result.
