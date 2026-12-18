# Case 15: St Kilda — Phase 2.2 Report

## Storm-Night Atmosphere, Wet Ground, Clear Rain, Camera-Lens Droplets and Atlantic Sea

Final state after in-browser visual review rounds. Phase 2.1 geography, materials
layout, shared systems, water interactions and the canonical post-processing
profile are preserved. No building reconstruction was begun.

> **Concurrent-edit note.** During this milestone a second agent edited the same
> working tree (notably a CPU-simulated `CameraRainDroplets`, a rebuilt
> `CoastalSeaSpray`, tablet-glass rain, and removal of scene fog). Those changes
> were preserved and tuned rather than overwritten, except where they conflicted
> with direct user direction on this thread (sea spray removed again; fog stays
> removed). `components/shared/CoastalSeaSpray.tsx` still exists as a shared
> component but is **not mounted** in St Kilda.

## 1. Root Cause of the Ground Reflection

Three interacting causes (Phase 2.1 state):

1. **Unmasked HDRI indirect specular** — `MeshStandardMaterial` sampled the St
   Elmo evening HDRI across grazing terrain slopes (`envMapIntensity` high).
2. **Low roughness on wet shore/grass** — broad mirror-like GGX sheen at grazing
   angles read as a silvery-blue "moonlight patch".
3. **Directional-light specular** — the twilight key light drove a wide specular
   lobe on slopes facing it.

## 2. Wet Ground (no moonlight mirror, no overlay plane)

`components/case15/StKildaStreamedTerrain.tsx` (cache keys
`stkilda-st-elmo-terrain-v4` / `stkilda-st-elmo-path-v4`):

- Irregular two-octave wetness mask with flatness bias and low-frequency puddle
  basins in world space; diffuse is darkened where saturated.
- Roughness lowered only inside the wet mask (saturated grass/rock/path), so
  puddles read under the flashlight, not under the sky.
- `reflectedLight.indirectSpecular = vec3(0.0)` retained — the HDRI can never
  mirror on the ground. Wet response comes from masked `directSpecular`.
- Shared St Elmo textures are read only; cached textures are never mutated.

## 3. Sky and Lighting (same HDRI, much darker)

- Same asset: `/objects/case01/EveningSkyHDRI045B_1K_HDR.exr` (not replaced).
- `environmentIntensity={0.0035}`, darker sky dome/background (`#04070b`,
  zenith `#020407`, horizon `#05080c`, glow `#060a0e`), directional `0.10`,
  hemisphere `0.12`. The earlier flat grey "haze/fog wash" over the whole
  scene (tablet display stayed clear because it is emissive/unlit) was traced
  to this ambient+dome lift: every distant surface rendered at one mid-grey
  value. With ambient cut, blacks fall to near-black (St Elmo-like) and the
  flashlight is the key light; there is no fog object in the St Kilda graph.
- No global exposure change; canonical post-processing profile untouched.
- St Elmo's `<Environment>` config is unchanged.

## 4. Falling Rain — Clear, Glint-Only

`components/shared/CoastalRain.tsx` gained additive props (defaults preserve
legacy/St Elmo behaviour exactly):

- `sizeVariation`, `lengthVariation`, per-drop speed jitter, secondary gust
  octave, wider width distribution (heavier, more natural storm rain).
- `glintStrength` (default `5.0` legacy) and `clearRain` (default `false`).

St Kilda mounts two layers (`stkilda-rain-near`, `stkilda-rain-far`) with
`clearRain` and `glintStrength={2.2}`, shared storm wind `[-3.6, -1.6]`, gust
`1.8`. In clear mode the streak alpha and colour are gated by the flashlight
glint term (`alpha *= 0.08 + 0.62 * clearGate`, `col *= 0.30 + 0.70 * clearGate`):
rain is essentially invisible against the dark sky and only glints where the
torch catches it — never white streaks.

## 5. Camera-Lens Droplets (first-person, over the raised tablet)

`components/shared/CameraRainDroplets.tsx` — post-process effect mounted via
`SharedPostProcessing postPasses` in `components/case15/StKildaShell.tsx`
(`intensity={1.15}`, storm wind, shelter/suppression checks). Because it runs
on the final frame it also covers the raised 3D survey tablet, as requested;
DOM panels stay above the canvas and suppress droplets while open.

- CPU droplet simulation (spawn, pinning, runoff, merging, evaporation) feeding
  a 32-drop / 16-trail uniform array; organic meniscus contour in the shader.
- Optically clear: outside drops alpha is exactly `0` (no screen tint/wash);
  inside, a subtle dome refraction (sample blended 55% toward the untouched
  frame so a drop can bend light but never darken into a disc), rim-only
  chromatic aberration, restrained Fresnel rim and flashlight glint.
- User-review fixes applied: trails **removed entirely** (visible tails read as
  artefact streaks), runner elongation capped at `1.18`, smaller drops
  (`r ≈ 0.0022–0.011`), faster life/runoff, weaker rim/specular.
- Shelter: `isStKildaCameraSheltered()` (underwater + village pads) drops
  exposure to ~0.01–0.06; panel-open suppression to 0.
- Diagnostic: `window.__cameraRainDroplets = { exposure, activeDrops, activeTrails }`.

Tablet glass: `components/shared/survey/tablet/TabletGlassRain.ts` (registered
via `registerTabletWeatherProvider("case-15", …)`) renders matching droplets on
the 3D tablet surface, with the same no-tails / clear-glass treatment.

## 6. Fog — Removed Per User Direction

Volumetric fog billboards produced visible strata and hard ground lines, and
the user directed removal. Final St Kilda state: **no `<fogExp2>`, no
`CoastalVolumetricFog` mount**. The water shader's fog uniforms (`uFogDensity`/
`uFogColor`) safely fall back to `0.0` with no scene fog. Shared
`CoastalVolumetricFog` additive props (`groundFadeHeight`, `wrapFadeWidth`,
`minGroundY`, `softGroundFade`) remain available/default-preserving for other
cases but are unused here. Distant sea/sky separation now comes from the dark
sky dome gradient and water reflection falloff; offshore shots are very dark
by design.

## 7. Atlantic Water — Stormier

`components/case15/StKildaSeaWater.tsx`:

- JS `sampleSurfaceWaveOffset` and GLSL `surfaceWave` kept in sync: larger
  steepened swellA/B/cross/chop, steeper fragment normals, restrained
  crest-break whitecaps, plane segments `224`.
- Darker sky-reflection canvas; flashlight specular sheen reduced
  (`specGlint 0.72 → 0.5`, softer fine-break noise) so the sea stays a dark
  storm surface, not a mirror.

## 8. Sea Spray — Removed Per User Direction

Spray was built, judged unacceptable in review ("looks terrible"), removed,
rebuilt by the concurrent agent, and finally unmounted again per direct user
instruction ("get rid of the sea spray"). `CoastalSeaSpray` is not mounted in
St Kilda; the shared component remains for other cases.

## 9. Shared-System Changes and St Elmo / Archive Regression Safety

- `CoastalRain`: additive props only; defaults byte-equivalent behaviour.
- `CameraRainDroplets`: new shared component, mounted only by St Kilda shell.
- `CoastalVolumetricFog`: additive default-preserving props (unused by St Kilda now).
- `TabletGlassRain`: provider registration is per-case (`case-15`).
- St Elmo capture: no `__cameraRainDroplets`, no console errors, defaults
  unchanged. Archive untouched. No serialized IDs renamed.

## 10. Captures (acceptance shots)

Script: `scripts/verification/st-kilda-phase2-2-browser.mjs` →
`artifacts/captures/verification/case15-p2_2b/`:

- `01-village-overview.png`, `02-village-street-wet.png`,
  `03-flashlight-rain-wet.png`, `04-camera-droplets.png`,
  `05-camera-droplets-turn.png`, `06-wet-stone-puddles.png`,
  `08-shoreline-spray-fog.png` (jetty, no spray/fog), `09-offshore-fog-water.png`,
  `10-elevated-island.png`, `11-sheltered-droplets-cleared.png`,
  `11b-tablet-droplets.png`, `12-st-elmo-comparison.png`.

Droplet diagnostics from the final run: exposed `1.15`, sheltered `0.016`,
panel-suppressed `0`, St Elmo `null` (absent). No console errors.

## 11. Performance / Memory (final capture run)

`performance.memory` used JS heap: boot `66.3 MB`, St Kilda first `191.2 MB`,
after journey `199.5 MB` (stable; geometry count 41 → 53 streamed, textures
69 constant). St Elmo measured later in the same page (`646 MB`) includes
cross-case accumulation in that page and is not a St Kilda regression figure.
Composer `calls` reads `1` (post-processing info reset) — draw-call counts were
not used as evidence.

## 12. Verification Results (final state)

- `npx tsc --noEmit -p tsconfig.json` — PASS
- `npm test` — PASS (382/382)
- `npm run verify:movement` — PASS (85/85)
- `npm run verify:advanced` — PASS (57/57)
- `npm run verify:terrain` — PASS (10/10)
- `npm run build` — PASS
- Browser capture suite above — PASS, no console errors

## 13. Known Limitations

- A few of the largest lens drops can still read as faint discs against a
  uniform dark sky/tablet screen (refraction sample vs. background); kept
  subtle by the 55% blend, 0.5 alpha cap and small radii. Further reduction
  would make drops invisible over bright ground.
- Without scene fog the distant water meets the sky dome at a soft but visible
  horizon line offshore; accepted per user direction to remove fog.
- The concurrent-agent edits noted above mean St Kilda atmosphere files may
  receive further changes from that thread; spray/fog removal should be
  respected (user-directed).
- Visual acceptance remains the user's in-browser judgement; captures are
  evidence, not a substitute. A hard reload / dev-server restart may be needed
  to pick up the final droplet/spray state if HMR served an intermediate bundle.
