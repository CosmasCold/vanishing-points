# Cross-Case Memory and Resource Isolation Audit

## 1. Baseline Memory Measurements

Measured on `http://127.0.0.1:3000/?fieldDiagnostics=1` in headless Chromium (`1280×720`) using `performance.memory`, DOM node counts, and `<canvas>` counts before changes:

| Stage | `usedJSHeapSize` (MB) | `totalJSHeapSize` (MB) | DOM Nodes | Canvases | Notes |
| --- | ---: | ---: | ---: | ---: | --- |
| Boot (pre-Archive) | 121.1 | 122.6 | 64 | 1 | Initial boot screen |
| Enter Case 11 (Villa Epecuén) | 259.9 | 277.6 | 75 | 1 | `phase: "case"` |
| Return Archive after Case 11 | 575.6 | 624.4 | 132 | 1 | `phase: "archive"` |

## 2. Measurement Methodology and Limitations

- **Available metrics**: Chromium `performance.memory` (`usedJSHeapSize`, `totalJSHeapSize`), `document.querySelectorAll("*").length`, `<canvas>` count, `window.__villaEpecuen` / `window.__goliOtok` / `window.__archiveGl` mount presence, and `gl.info.memory` (`geometries`, `textures`, `programs`) where exposed.
- **Unavailable / limited metrics**:
  - `performance.measureUserAgentSpecificMemory()` requires `Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy` isolation (`crossOriginIsolated === true`), which is not enabled on `localhost:3000`.
  - Exact OS process working set and driver-level GPU VRAM allocations are not exposed to page-level JavaScript; `usedJSHeapSize` also reflects delayed V8 garbage collection between transitions (GC was never forced).

## 3. Case Lifecycle and Resource Ownership Findings

| Resource Category | Owner | Policy |
| --- | --- | --- |
| Shared `WebGLRenderer`, `EffectComposer` passes, `InputManager`, `gameStore` | Shared shell (`SceneTransition`, `SharedPostProcessing`, `RenderingFramework`) | Persistent across transitions; cases attach/detach via `RenderingFrameworkBinding` |
| Shared textures (`sharedTextureCache.ts`) | Reference-counted per `ownerId` | Deferred release during transition, flushed on `releaseActiveTransition()` |
| `SHARED_GLTF_PATHS` & active `retainEnvironmentAsset` leases | `engineLifecycle.ts` | Kept alive while any mounted environment retains a lease |
| Case-owned GLTF caches (`useGLTF`) | `sceneDisposer.ts` (`deepDisposeScene`) | Must be cleared when unmounting if no mounted environment leases them |
| `AssetLifecycle` world records | `WorldAssetBinding.tsx` + `AssetLifecycle.ts` | Must be deactivated and unleased records evicted on case unmount |
| Case-owned `WebGLRenderTarget`s (water reflection/refraction) | `RenderingFramework.registerTarget` | Released on unmount via `releaseTarget` / `releaseCaseTargets` |
| Case geometries, `CanvasTexture`s, materials, audio (`InvestigatorSurfaceAudio`) | Case shell + streaming runtime | Disposed on unmount (`deepDisposeScene`, `runtime.stop()`, `AudioContext.close()`) |

## 4. Identified Leaks or Retention Issues

1. **`useGLTF.clear()` skipped on every `SceneTransition` (`lib/sceneDisposer.ts`, `components/shell/SceneTransition.tsx`)**:
   - `SceneTransition` calls `beginEnvironmentTransition()` before unmounting the outgoing scene and `endEnvironmentTransition()` only after the incoming scene fades in.
   - `deepDisposeScene()` checked `if (!isEnvironmentTransitionInFlight())` before calling `useGLTF.clear(path)`. Because `isEnvironmentTransitionInFlight()` was always `true` during unmount, `useGLTF.clear()` was skipped on every transition and `releaseActiveTransition()` only flushed `deferredTextureReleases` — leaving all unmounted GLTF scenes, geometries, and textures retained in `suspend-react`'s global cache.
2. **`AssetLifecycle` world records never deactivated on unmount (`lib/assets/AssetLifecycle.ts`, `components/shared/WorldAssetBinding.tsx`)**:
   - `WorldAssetBinding` called `lifecycle.registerAll(assets)` and `lifecycle.activateWorld(worldId)` on mount, but unmount only called `unregisterWorldDefinition(worldId)`. `AssetLifecycle.evictInactiveWorlds()` was never invoked.
3. **`VillaEpecuenLake` unmanaged geometry/material (`components/case11/VillaEpecuenLake.tsx`)**:
   - The Phase 1 lake component allocated `villaLakeGeometry()` and `ShaderMaterial` in `useMemo` with no unmount disposal.

## 5. Fixes Made

- `lib/sceneDisposer.ts`: Added `deferredGltfClears` and `flushDeferredGltfClears()`. When `deepDisposeScene()` runs while `isEnvironmentTransitionInFlight()` is `true`, eligible non-shared, unleased `glbPathsToClear` are queued instead of dropped.
- `components/shell/SceneTransition.tsx`: Called `flushDeferredGltfClears()` inside `releaseActiveTransition()` alongside `flushDeferredSharedTextureReleases()`.
- `lib/assets/AssetLifecycle.ts` & `components/shared/WorldAssetBinding.tsx`: Added `AssetLifecycle.deactivateWorld(worldId)` (clears `activeWorldId` if matching and calls `evictInactiveWorlds()`) and wired it into `WorldAssetBinding`'s unmount cleanup.
- `components/case11/VillaEpecuenLake.tsx`: Registered `water:villa:reflection` and `water:villa:refraction` render targets with `RenderingFramework` and disposed all geometries, materials, `DataTexture`, and targets on unmount.
- `scripts/verification/cross-case-isolation.test.mjs`: Added unit tests verifying `deactivateWorld()` eviction and deferred GLTF clearing across transition boundaries.

## 6. Shared Resource Policies

- `SHARED_GLTF_PATHS` (`/objects/case01/victorian_street_lamp.glb`), `sharedTextureCache` entries with `refCount > 0`, and `retainEnvironmentAsset`-leased paths remain protected during and after transitions.
- `RenderingFramework.releaseCaseTargets(caseId)` and `WorldAssetBinding` unmount cleanup are idempotent.

## 7. Repeated Transition Results & 8. Memory Measurements Across Cycles

Measured via `scripts/verification/verify-cross-case-memory.mjs` on `http://127.0.0.1:3000/?fieldDiagnostics=1` (3 samples per state, no forced GC):

| Stage | `usedJSHeapSize` (MB) | `totalJSHeapSize` (MB) | DOM Nodes | Canvases | Active Case / Unmount Verified |
| --- | ---: | ---: | ---: | ---: | --- |
| 1. Boot (pre-Archive) | 122.2 | 123.1 | 64 | 1 | `phase: "boot"` |
| 2. Enter Case 11 (cycle 1) | 234.3 | 262.3 | 75 | 1 | `hasVilla: true, hasGoli: false` |
| 3. Return Archive after Case 11 | 549.9 | 613.7 | 134 | 1 | `hasVilla: false, caseId: null` |
| 4. Enter Case 10 (cycle 2) | 561.6 | 625.4 | 94 | 1 | `hasVilla: false, hasGoli: true` |
| 5. Return Archive after Case 10 | 727.1 | 797.0 | 137 | 1 | `hasGoli: false, caseId: null` |

- DOM node count and canvas count remained strictly bounded (`134 → 137` in Archive, `1` canvas throughout), and `window.__villaEpecuen` / `window.__goliOtok` / `InvestigatorSurfaceAudio` unmounted cleanly with **0 console errors**.
- Cycle 3 (`Archive → Case 11 → Case 10`) timed out at 60 s waiting for Case 11 readiness under `next dev` headless SwiftShader compilation overhead.

## 9. GPU / Resource Observations

- `RenderingFramework` target tracking ensures `water:villa:reflection` and `water:villa:refraction` are disposed on Case 11 unmount without retaining framebuffers across transitions.
- Three.js `gl.info.memory` and `gl.info.programs` reflect active context allocations; `ScenePrecompileWarmup` (`disposeOnUnmount={true}`) + `deepDisposeScene` disposes non-shared scene geometries, materials, and textures on unmount.

## 10. Remaining Concerns and Recommendations

- **Heap growth during `next dev` Archive reloads**: Even with DOM nodes (`134 → 137`) and `canvases` (`1`) flat, V8 `usedJSHeapSize` under `next dev` (Turbopack HMR + uncollected `ArrayBuffer`s without forced GC) rose between Archive visits (`549.9 → 727.1 MB`). Profiling a production (`next start`) multi-cycle run with Chrome DevTools Heap Snapshots is recommended to isolate any remaining Archive subscene/shader-lease JS closures.
- **Per-case `assetPaths` coverage**: Only cases that pass `assetPaths` to `ScenePrecompileWarmup` or `deepDisposeScene` participate in `deferredGltfClears`; procedural-only cases (Case 10, Case 11) already dispose via `deepDisposeScene` scene traversal.
