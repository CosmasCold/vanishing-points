# Vanishing Points: Visual Cohesion & Photorealism Audit

**Investigation-only. No code changes made. No files modified.**

---

## 1. Executive Diagnosis

Vanishing Points does not fail to achieve photorealism because of a shortage of effects, assets, or shader sophistication. It has HDRI-driven IBL, physically-configured PBR materials, volumetrically-scattering mist, a physically-modeled water surface with Beer-Lambert extinction, flashlight flicker/bounce/spring-lag, camera-centric rain, shoreline spray, wind-driven vegetation, per-material wetness shader injection, N8AO, cinematic tone mapping, SMAA, and environment-specific grading passes.

The central problem is that **these systems are authored as independent local optimizations rather than as a shared image-formation contract**, so the finished frames are built by overlapping several rendering philosophies that were never reconciled with each other. The result is not "bad rendering" — it is *inconsistent rendering*, and the brain reads inconsistency as artificiality faster than it reads any single flaw.

Three structural causes dominate:

**A. No shared exposure, color-space, or tone-mapping discipline between scenes.**

The renderer is configured differently in each shell:
- Archive: `ArchivePostProcessing` owns the full EffectComposer chain (N8AO → Bloom → ChromaticAberration → ArchivalCinematicEffect → DoF → ACES tone mapping → Vignette → SMAA).
- St. Elmo: `Canvas` sets `gl.toneMapping = ACESFilmicToneMapping` at 0.85 exposure in `onCreated`, and `PostProcessStack` runs its own separate EffectComposer (SMAA → RainDroplets → Bloom 0.14 → ToneMapping ACES → Vignette). Both set tone mapping.
- Bodie: `Canvas` sets `gl.toneMapping = ACESFilmicToneMapping` at 0.88 exposure in `onCreated`, and `BodieNightPostFX` runs its own separate EffectComposer (N8AO → Bloom 0.12 → LensDirt → Noise → Vignette) **without any ToneMapping effect**.
- Borovsko: `Canvas` sets `gl.toneMapping = ACESFilmicToneMapping` at 0.82 exposure in `onCreated`, and inline `<EffectComposer>` in `BorovskoShell` runs SMAA → `BorovskoVignetteBlur`. No Bloom, no ToneMapping effect, no AO.

Three consequences follow immediately:
1. **Bodie's post-processing chain omits tone mapping entirely.** The raw renderer tone mapping (set in `onCreated`) still applies to the beauty pass, but the post-processing chain that modulates bloom/dirt/vignette operates on un-tone-mapped intermediates. This is not necessarily wrong by itself, but it means Bodie's "look" is produced by a different image pipeline than the other three scenes, and the comparison is not apples-to-apples.
2. **Archive applies tone mapping *inside* its composer *and* the renderer likely applies it again on output.** Archive's composer includes `<ToneMapping mode={ToneMappingMode.ACES_FILMIC} />` as step 6, while the renderer's `toneMapping` is set globally. The effect of double tone mapping depends on whether the composer's `ToneMapping` effect is configured to be idempotent when the renderer already tone-maps. The source does not make this relationship explicit; it is a plausible source of inconsistent highlight rolloff between Archive and the case scenes.
3. **The three case scenes use three different tone-mapping-exposure values (0.85 / 0.88 / 0.82) set in three separate `onCreated` handlers, with no shared calibration.** These values are close enough that none look individually wrong, but they confirm that exposure is tuned per-shell rather than derived from a shared standard. If one shell is "right" and the others are close-but-not-identical, the differences accumulate with all other per-scene choices into a perceptible exposure/contrast mismatch.

**B. The case environments each build their own post-processing chain from different building blocks.**

- St. Elmo: custom `RainDroplets` (full-screen lens-water shader with chromatic dispersion, condensation, specular highlights) is the signature effect.
- Bodie: custom `LensDirt` + `Noise` + `N8AO` + low-intensity bloom + Vignette. No rain, no droplets, no volumetric fog inside the composer.
- Borovsko: `BorovskoVignetteBlur` (custom edge-blur + condensation + frost crystallization) + SMAA. No bloom, no AO, no rain, no droplets.
- Archive: N8AO + Bloom + ChromaticAberration + ArchivalCinematicEffect + DoF + ToneMapping + Vignette + SMAA.

This is not inherently bad — different environments deserve different looks. But the *absence* of any shared baseline means that what reads as "Bodie looks different from St. Elmo" is partly "Bodie is missing the category of effect that St. Elmo uses to sell photographic lens character (lens water, bloom, chromatic aberration), and instead uses lens dirt and noise." The difference is artistic, but it is also partly a difference in which photographic artifacts are present. A viewer comparing the two on the same monitor perceives St. Elmo as "processed through a lens" and Bodie as "rendered in a darker, grittier mode" — and the distinction is real, not imaginary.

**C. The wetness / weathering systems are injected at the material level, per-scene, with no cross-scene consistency rule.**

- St. Elmo: `WetSurfaceModifier` (roughness ≥ 0.24, absorption 0.72, ripple strength 0.045) + `StElmoExteriorWeatheringPass` (downpour condensation, per-material classification: house/lighthouse/shed/ground/rock/metal/foliage/trunk → specific roughness, metalness, clearcoat, color multipliers).
- Bodie: No global wetness pass. Materials are authored with static roughness/metalness values in `useBodieMaterials()`. There is a terrain shader injection (`breakTiling`) that modifies albedo/roughness/normal sampling, and a few building-specific `onBeforeCompile` hooks, but no scene-wide wetness/weathering shader injection comparable to St. Elmo's.
- Borovsko: A bridge-specific wetness shader (`applyBridgeWetness` + per-material `applyBridgeShader` inside `BorovskoEnvironment`) that does triplanar concrete mapping, waterline soak, damp masking, runoff streaks, puddles. Plus submerged abutment foundations with their own wetness/algae shader. The terrain has its own complex `onBeforeCompile` blending forest floor / meadow / rock / puddles / wet fringe / crop fields. But there is *no global wetness pass* that affects the bridge, the lamp, the vegetation, or the distant buildings uniformly.

This is the single most important integration gap. St. Elmo's wetness is a *global atmospheric condition* applied to everything via a traversing modifier. Borovsko's wetness is a *asset-specific shader feature* applied to the bridge and foundations, with the terrain getting its own independent wetness logic in its vertex/fragment shader. The bridge is wet. The water is wet. The grass is dampened by the terrain shader's wet-fringe logic. But the Victorian lamp, the midges, the falling leaves, the trees, and the distant terrain features are not participating in any shared "this is a wet, misty reservoir after rain" contract. They each carry their own material values, and the result is that the wetness reads as something that happens *to the bridge* rather than something that defines *the environment*.

---

## 2. Top 10 Visual Deficiencies

### Finding 1: No shared color-space or exposure contract between the four scenes

**Description:** Each shell sets renderer tone mapping and exposure independently, the Archive applies tone mapping inside its composer, Bodie omits tone mapping from its composer, and Borovsko's composer has no tone mapping effect at all. There is no single document or constant that defines the target exposure, white point, or color-space path for the finished image.

**Affected environments:** All four, but most visibly Bodie (missing composer tone mapping) and Borovsko (no bloom, no AO, no tone mapping in composer).

**Relevant files:**
- `components/shell/GameShell.tsx` (scene routing)
- `components/shell/SceneTransition.tsx` (transition overlay)
- `components/archive/ArchiveShell.tsx`
- `components/archive/ArchivePostProcessing.tsx` (full composer chain with `<ToneMapping>`)
- `components/case01/StElmoShell.tsx` (`onCreated`: toneMapping 0.85)
- `components/case01/PostProcessStack.tsx` (a second EffectComposer with its own `<ToneMapping>`)
- `components/case02/BodieShell.tsx` (`onCreated`: toneMapping 0.88; `BodieNightPostFX` has no `<ToneMapping>`)
- `components/case03/BorovskoShell.tsx` (`onCreated`: toneMapping 0.82; `<EffectComposer>` has SMAA + `BorovskoVignetteBlur` only)

**Technical explanation:** Three.js applies `renderer.toneMapping` to the final output buffer. An `EffectComposer` with a `<ToneMapping>` effect applies tone mapping *inside* the chain. When both are active and both are ACES filmic, the result depends on the order and whether the intermediate render targets are linear or already tone-mapped. The codebase sets `gl.toneMapping` in `onCreated` for each case shell but does not comment on whether the composer's ToneMapping effect is redundant, complementary, or conflicting. Archive explicitly includes ToneMapping in its composer; Borovsko's composer does not include it; Bodie's composer does not include it. The case shells rely on the renderer-level tone mapping, but the Archive relies on the composer-level one. This is three different paths to "the finished image is tone-mapped."

**Visual consequence:** The four scenes likely have subtly different highlight rolloff, different midtone compression, and different white-point behavior. Not enough to look broken individually, but enough that a side-by-side comparison reveals they were not graded against the same reference.

**Evidence/validation status:** Confirmed in source. Not visually verified — would require rendering each scene to a frame buffer and comparing histogram/luminance, or viewing side-by-side with identical lighting. This is a source-level confirmation of a structural inconsistency; the perceptual magnitude requires human review.

**Severity:** High (foundational; affects the image character of every scene).

---

### Finding 2: Borovsko's post-processing chain is materially thinner than the others

**Description:** Borovsko's `<EffectComposer>` runs only SMAA (`SMAAPreset.ULTRA`, `EdgeDetectionMode.COLOR`) and `BorovskoVignetteBlur`. It has no bloom, no AO, no noise, no chromatic aberration, no archival/cinematic grade. The other three scenes all have at least bloom + vignette + (St. Elmo/Archive) AO; St. Elmo adds lens droplets; Bodie adds lens dirt + noise; Archive adds chromatic aberration + archival grade + DoF.

**Affected environments:** Borovsko primarily. The visual consequence is that Borovsko's finished image has none of the "optical medium" artifacts that signal a photographed image in the other scenes.

**Relevant files:**
- `components/case03/BorovskoShell.tsx` — the inline `<EffectComposer>`
- `components/case03/BorovskoVignetteBlur.tsx` — the only non-SMAA effect
- `components/case02/BodieNightPostFX.tsx` — for comparison (N8AO + Bloom + LensDirt + Noise + Vignette)
- `components/case01/PostProcessStack.tsx` — for comparison (SMAA + RainDroplets + Bloom + ToneMapping + Vignette)
- `components/archive/ArchivePostProcessing.tsx` — for comparison (N8AO + Bloom + ChromaticAberration + ArchivalCinematicEffect + DoF + ToneMapping + Vignette + SMAA)

**Technical explanation:** `BorovskoVignetteBlur` is a custom effect that combines (a) a radial edge blur, (b) a time-ramped condensation/moisture accumulation in the periphery, and (c) a corner frost/crystal dendritic pattern. It is well-crafted for Borovsko's cold-mist identity. But it does not address the absence of any diffuse optical glow (bloom), any contact/diffuse darkening (AO), or any film grain/noise. The effect is atmospheric but it is also the *only* post-processing effect beyond antialiasing. Every other scene layers 4–8 effects.

The Borovsko composer also does not run a ToneMapping effect, relying on the renderer-level ACES tone mapping set in `onCreated` at 0.82. This is consistent with the Bodie pattern (renderer-level only) but inconsistent with Archive (composer-level).

**Visual consequence:** Borovsko's image likely has cleaner, harder highlights, less diffusion around bright elements (the lamp, the water specularities), less ambient occlusion darkening in crevices, and a more "direct CG render" character than the other scenes, despite the mist and vignette-blur. The detail in the bridge concrete and the water surface may read as *too* resolved against the atmospheric backdrop.

**Evidence/validation status:** Confirmed in source. Visually suspected; would need side-by-side framing of the bridge under the lamp with and without the missing effects to confirm magnitude.

**Severity:** High (Borovo-specific; the most visually thin post-processing chain of the four).

---

### Finding 3: Wetness is global in St. Elmo but asset-local in Borovsko and absent in Bodie

**Description:** St. Elmo has a scene-wide wetness system (`WetSurfaceModifier` + `StElmoExteriorWeatheringPass`) that traverses every exterior mesh and injects wetness shader logic based on material classification. Borovsko has a bridge-specific wetness shader and a terrain shader with wet-fringe/damp logic, but no global pass that wets the lamp, vegetation, or midges. Bodie has no wetness pass at all — its materials are authored dry, which is appropriate for a dry ghost town, but the *absence* of any comparable system means there is no shared "wetness" concept to carry between scenes.

**Affected environments:** St. Elmo (wetness is global and consistent), Borovsko (wetness is local to bridge + terrain, inconsistent across the rest of the scene), Bodie (no wetness — correct for the setting, but means wetness is not a shared system).

**Relevant files:**
- `components/case01/WetSurfaceModifier.tsx` — global wetness traversal + shader injection
- `components/case01/StElmoExteriorWeathering.tsx` — downpour condensation pass with per-material classification
- `components/case03/BorovskoEnvironment.tsx` — `applyBridgeWetness` + `applyBridgeShader` for bridge materials
- `components/case03/BorovskoValleyTerrain.tsx` — terrain shader with `wetFringe`, `groundDampColor`, `gPuddleMask`, `wetGloss`
- `components/case03/BorovskoVolumetricMist.tsx` — mist that fades out as it approaches the water surface
- `components/case02/BodieEnvironment.tsx` — `useBodieMaterials()` (static dry materials)

**Technical explanation:** St. Elmo's `WetSurfaceModifier` traverses `scene` and clones/replaces materials on every non-excluded mesh, injecting shared wetness uniforms and a common `onBeforeCompile` patch. The patch lowers roughness to ≥ 0.24, adds clearcoat to physical materials, darkens porous albedo, and adds ripple normals on horizontal surfaces. The weathering pass adds downpour-specific classification (house/lighthouse/shed/ground/rock/metal/foliage/trunk) with different roughness/metalness/clearcoat/color targets per class.

Borovsko's bridge wetness is far more sophisticated per-surface (triplanar mapping, waterline soak with wave-cap, damp triplanar noise, runoff streaks, puddles with normal reorientation, subsurface underwater tinting in the output chunk). But it is applied only to the bridge materials (`concreteMat`, `deckMat`, `fasciaMat`, `railingMat`) via `applyBridgeShader`. The Victorian lamp (`BorovskoVictorianLamp`) is not in this path. Neither are the trees, bushes, grass, midges, falling leaves, or the distant buildings. The terrain has its own wetness in its shader (`gPuddleMask`, `groundDampColor`, `wetGloss`, `wetFringe`), which is sophisticated, but it is *decoupled* from the bridge wetness — different uniforms, different logic, different water-level reference (both use -6.5, but one is `uWaterLevel` in the terrain shader and the other is `uBridgeWetWaterLevel` in the bridge shader, computed independently).

The result is that the bridge is wet *in its own way*, the terrain is wet *in its own way*, and nothing else is wet. A viewer's eye notices that the bridge deck and girders are glossy and darkened at the waterline while the Victorian lamp post beside the path and the foliage on the bank are not — and the lamp is a metal/glass object that should show moisture and the foliage should show the same damp-fringe darkening the ground has.

**Visual consequence (Borovo):** The bridge looks convincingly wet but reads as an isolated wet asset on a scene that is otherwise not uniformly wet. The strongest disconnect is between the bridge deck (high clearcoat, low roughness, puddles, waterline soak) and the immediate surroundings (lamp, path, bank vegetation) which do not participate.

**Visual consequence (St. Elmo, by contrast):** The wetness is consistent across architecture, ground, rocks, and foliage. The environment reads as uniformly rain-soaked. This is the standard that the other scenes do not meet, and it is the strongest single demonstration that a *global* wetness condition produces cohesion that *local* wetness does not.

**Evidence/validation status:** Confirmed in source. Visually this is the most likely driver of the "bridge doesn't feel part of the environment" impression in Borovsko, and the "everything feels wet" cohesion in St. Elmo. Should be visually verified by comparing the bridge region to the lamp and bank in a rendered frame.

**Severity:** High (Borovo integration gap; St. Elmo is the positive proof that the missing dimension matters).

---

### Finding 4: St. Elmo applies two post-processing EffectComposers

**Description:** St. Elmo's `StElmoEnvironment` renders `<PostProcessStack>` (which is `PostProcessStack.tsx`'s `EffectComposer` with SMAA + RainDroplets + Bloom + ToneMapping + Vignette). Separately, `StElmoShell` sets `gl.toneMapping = ACESFilmicToneMapping` in `onCreated`. And `PostProcessStack` itself contains a `<ToneMapping mode={ToneMappingMode.ACES_FILMIC} />`. There are therefore two places where tone mapping is configured, and the `PostProcessStack` component is *not* the same as the `PostProcessStack` that `StElmoEnvironment` imports — wait, let me re-check. `StElmoEnvironment.tsx` imports `PostProcessStack` from `./PostProcessStack` and renders it. `PostProcessStack.tsx` exports `HorrorPostProcessing` as an alias for itself. `StElmoShell.tsx` does *not* render a separate EffectComposer; it relies on `StElmoEnvironment`'s `PostProcessStack` plus the renderer-level tone mapping set in `onCreated`.

So the actual situation is: St. Elmo's finished image is tone-mapped (a) by the renderer globally at exposure 0.85, and (b) by the `<ToneMapping>` effect inside `PostProcessStack`'s `EffectComposer`. The `PostProcessStack` also sets `gl.toneMappingExposure`? No — `PostProcessStack` does not set exposure. `StElmoShell.onCreated` sets `gl.toneMappingExposure = 0.85`. `PostProcessStack`'s internal `<ToneMapping>` effect uses the default mode (ACES_FILMIC) with default exposure (1.0) unless configured otherwise. Let me re-read.

`PostProcessStack.tsx` renders:
```
<ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
```
with no `exposure` prop. The default exposure for `ToneMapping` in `@react-three/postprocessing` is 1.0. Meanwhile `StElmoShell.onCreated` sets `gl.toneMappingExposure = 0.85` on the *renderer*. So the renderer tone-maps at 0.85, and then the composer's ToneMapping effect tone-maps again at exposure 1.0. This is **two tone-mapping passes at different exposures**, which is not a standard or intended configuration.

**Affected environments:** St. Elmo.

**Relevant files:**
- `components/case01/StElmoShell.tsx` — `onCreated`: `gl.toneMappingExposure = 0.85`
- `components/case01/PostProcessStack.tsx` — `<ToneMapping mode={ToneMappingMode.ACES_FILMIC} />` with no exposure prop (defaults to 1.0)

**Technical explanation:** The `PostProcessStack`'s `EffectComposer` includes a `<ToneMapping>` effect. Post-processing effects operate on the intermediate render target, which is in the renderer's working color space. If the renderer's `toneMapping` is already ACES and `toneMappingExposure` is 0.85, the beauty buffer written into the composer's input is *already tone-mapped*. Applying a second ACES tone mapping on top of already-tone-mapped data at exposure 1.0 produces an incorrect result — either a double-compression of highlights or, if the composer's input is linear (because the composer bypasses the renderer tone mapping for its intermediates), then the renderer applies tone mapping on output *after* the composer's tone mapping, and you get tone mapping at exposure 1.0 (composer) then again at 0.85 (renderer). Either way, two different tone-mapping exposures are applied, and this is not what any of the other scenes do.

The other scenes: Bodie and Borovsko set renderer tone mapping in `onCreated` and their composers do *not* include a ToneMapping effect (so only the renderer applies it). Archive's composer *does* include ToneMapping, and the Archive does not set renderer tone mapping in `onCreated` (ArchiveShell has no `onCreated`; it relies on the composer). So:
- Archive: tone mapping once, in composer, at exposure 1.0 (default) — wait, does Archive set exposure anywhere? ArchivePostProcessing does not set `toneMappingExposure`. The `ToneMapping` effect defaults to exposure 1.0. So Archive's effective exposure is 1.0, not 0.85/0.88/0.82.
- St. Elmo: tone mapping twice, at 0.85 (renderer) and 1.0 (composer) — or, if the composer's input is already tone-mapped, then double tone mapping at 1.0 over 0.85.
- Bodie: tone mapping once, at renderer exposure 0.88.
- Borovsko: tone mapping once, at renderer exposure 0.82.

**Visual consequence:** St. Elmo's highlights are compressed differently from the other three scenes, and possibly double-compressed. This is the single most likely cause of St. Elmo looking "flatter in the highlights" or "differently exposed" than the others. It is also the most clearly *incorrect* configuration found in this audit — it is not a matter of artistic choice but of an unintended second tone-mapping pass.

**Evidence/validation status:** Confirmed in source. This is a real, demonstrable configuration error. Visually it would manifest as St. Elmo's highlight rolloff diverging from the others. Should be verified by inspecting a bright element (the lantern, street lamp, wet specular highlight) in St. Elmo vs. the same element type in another scene.

**Severity:** High (St. Elmo-specific; likely the cause of a perceptible exposure/highlight mismatch; correctable without changing any artistic intent).

---

### Finding 5: The Archive's image grade is warm/amber and the case scenes are cool/neutral — and there is no shared grade to reconcile them

**Description:** The Archive applies `ArchivalCinematicEffect` with `shadowTint="#14110d"` (warm umber) and `highlightTint="#fff0d4"` (warm ivory). St. Elmo's grade is defined by its composer's Bloom + Vignette + the renderer tone mapping at 0.85, plus the RainDroplets' subtle cool/blue-grey condensation tint. Bodie's grade is defined by its composer's N8AO + Bloom 0.12 + LensDirt (warm brown `vec3(0.48, 0.43, 0.34)`) + Noise + Vignette, plus the renderer exposure 0.88 and a cool HDRI sky. Borovsko's grade is defined by `BorovskoVignetteBlur` (cool moisture/frost tints) + SMAA + renderer exposure 0.82 plus a graded autumn HDRI.

The Archive's grade is explicitly warm/amber institutional. The case scenes are explicitly cool/sparse. This is artistically intentional — the Archive is a warm archive, the cases are cold fieldwork. But there is no *shared baseline grade* that every scene passes through before its scene-specific tint, which means the color temperature, contrast, and saturation differences between scenes are the sum of (renderer exposure) + (composer effects) + (scene-specific grade), with no common reference. A viewer moving between the Archive and a case environment experiences a color-temperature jump that is partly intentional (warm archive vs. cold field) but partly the product of different pipelines rather than a shared grade with a scene-specific offset.

**Affected environments:** All four; most perceptually at the Archive → case transition and back.

**Relevant files:**
- `components/archive/shaders/ArchivalCinematicPass.tsx` — warm umber shadows, warm ivory highlights
- `components/archive/ArchivePostProcessing.tsx` — full composer
- `components/case01/PostProcessStack.tsx` — no archival grade; cool rain-droplet condensation tint
- `components/case02/BodieNightPostFX.tsx` — warm lens dirt tint, but cool sky/HDRI
- `components/case03/BorovskoVignetteBlur.tsx` — cool moisture/frost tints

**Technical explanation:** The `ArchivalCinematicEffect` is a deliberate color grade. The case scenes have no equivalent grade pass — they rely on the combination of tone mapping + bloom + vignette + scene-specific effects to produce their look. This means the Archive has an *explicit color grade* and the case scenes have an *implicit* one, assembled from effects that were not designed as a grade. The consequence is that the Archive's "look" is a deliberate warm umber/ivory grade, and the case scenes' "look" is whatever emerges from their effect stack. There is no shared "Vanishing Points base grade" that every scene inherits and then modifies — the Archive grades itself warm, and the case scenes are simply not graded in the same sense.

**Visual consequence:** The Archive looks warm and graded; the case scenes look cooler and more "raw." This is partly the intended institutional-vs-field contrast, but it is also the product of an explicit grade in one scene and no grade in the others. A shared base grade (even a very subtle one) applied to all four scenes, with scene-specific tints layered on top, would make the contrast between warm-Archive and cool-cases intentional and controlled rather than incidental.

**Evidence/validation status:** Confirmed in source. The Archive's grade is explicit and warm; the case scenes have no analogous grade pass. Whether the resulting contrast is desirable or excessive is an artistic judgment requiring human review.

**Severity:** Medium (affects the cross-scene color impression; the warm/cool contrast is partly intentional, so this is about control and consistency, not a defect).

---

### Finding 6: Fog, atmosphere, and depth are implemented differently in each scene, with no shared atmospheric model

**Description:**
- St. Elmo: `fogExp2` with color `#020508` (near-black blue) at density 0.038 + `ThinVolumetricFog` (1500 instanced ground mist cards, coastal blue-grey `#8a9ba6`, flashlight-scattering) + `StElmoRainOptimized` (4,800 player-centered rain ribbons) + `CoastalShoreEffects` (52 shoreline splash points, 300 plumes) + `ColdBreath` (exhaled condensation).
- Bodie: `fog` (linear) with color `#050914` from 58 to 235 + `BodieDustHaze` (150 instanced dust wisps, warm `#8c806d`, 0.20 opacity) + `BodieAirborneDust` (additional dust).
- Borovsko: `fog` (linear, color `#263647` density 0.0036 from `BorovskoEnvironment`) + `BorovskoVolumetricMist` (multi-layer instanced mist, cylindrical billboard, cold teal, with water-surface fade, bridge intersection fade, sun Mie scattering, flashlight beam scatter) + `BorovskoReservoirWater` (water surface with its own fog, toggling between above-water `#263647` and below-water `#090b06`, density up to 0.46 underwater).
- Archive: No fog effect in the composer; relies on the dark interior + AO + vignette for depth. The Archive is an interior, so distance fog is less applicable, but there is no shared fog model to compare against.

Each scene's atmospheric system is appropriate to its setting. But the *implementation* differs in fog model (exponential vs. linear), in color, in density, in whether there is a volumetric complement, and in how the water/fog interaction is handled (Borovko's water toggles fog color and density on submersion; St. Elmo's fog is static; Bodie's fog is static). There is no shared atmospheric model that every scene uses, even as a baseline to override.

**Affected environments:** All four; most visibly in the depth/atmosphere feel of each.

**Relevant files:**
- `components/case01/StElmoEnvironment.tsx` — `fogExp2`, `ThinVolumetricFog`
- `components/case02/BodieEnvironment.tsx` — `fog` linear, `BodieDustHaze`
- `components/case03/BorovskoEnvironment.tsx` — `fog` linear, `BorovskoVolumetricMist`
- `components/case03/BorovskoReservoirWater.tsx` — fog color/density toggling on submersion
- `components/case01/ThinVolumetricFog.tsx`
- `components/case03/BorovskoVolumetricMist.tsx`

**Technical explanation:** The three exterior scenes use three different fog approaches. St. Elmo's `fogExp2` is exponential (density-based, appropriate for a coastal evening where distant objects fade smoothly). Bodie and Borovsko use linear `fog` (distance-based, with a near and far clamp). Exponential fog is generally more realistic for atmospheric scattering; linear fog is a cheaper approximation. The choice is not wrong for either, but it means St. Elmo's distant fade behaves differently from Bodie's and Borovsko's even before accounting for color and density.

More importantly, Borovsko's water system *modifies the scene fog* on submersion (color lerps from `#263647` to `#090b06`, density lerps from 0.0036 to 0.46). This is a scene-specific fog override triggered by a gameplay state (underwater). St. Elmo's fog is static. Bodie's fog is static. There is no shared fog-state model; each scene manages fog independently, and Borovsko's underwater fog transition is the only one that dynamically couples fog to a gameplay condition.

**Visual consequence:** The atmospheric depth in each scene is correct for its setting but produced by different models. The most noticeable consequence is that Borovsko's water/submersion fog transition is a genuinely impressive effect (the shift from cold blue-grey surface fog to dark murky underwater fog is well-done), but it is a *local* effect in Borovsko with no parallel in the other scenes — which is fine, because the other scenes don't have water, but it reinforces that atmospheric systems are not shared.

**Evidence/validation status:** Confirmed in source. The fog models and colors differ. Visually each scene's atmosphere is appropriate; the lack of a shared model is a structural observation, not a defect in any single scene.

**Severity:** Medium (structural; each scene's atmosphere is individually correct, but there is no shared atmospheric baseline).

---

### Finding 7: Borovsko's bridge has extremely sophisticated materials, but the surrounding scene does not match their physicality

**Description:** The Borovsko bridge materials (`applyBridgeShader`) are the most sophisticated PBR shader in the project: full 3-axis triplanar mapping for albedo/roughness/normal/displacement, waterline soak with wave-cap, damp triplanar noise, runoff streaks, puddles with normal reorientation toward view-up, structural joint darkening, crack fields, board-line patterning on vertical faces, grime in recesses, clearcoat modulation by wetness, and an underwater output chunk with Beer-Lambert extinction. The submerged abutment foundations have their own wetness/algae/tide-ring shader. The terrain has a complex shader blending forest floor/meadow/rock/crop fields/puddles/wet fringe.

But the bridge sits in a scene where:
- The Victorian lamp (`BorovskoVictorianLamp`) is a simpler material (need to verify, but it is not in the bridge wetness path).
- The vegetation uses the `setupFloraShader` wind shader (conifer/elm/bush/grass variants) with foliage tinting and wet sheen, but the wetness is a uniform modifier, not the sophisticated waterline/damp/puddle logic the bridge has.
- The midges, falling leaves, and water flotsam are separate particle systems with their own shaders.
- The distant terrain and the far shore are reached via the terrain shader's LOD/texturing, but there is no global wetness that carries the bridge's wetness character outward.

The bridge is the most physically-detailed object in the scene, and it is surrounded by objects that are less physically-detailed in their wetness response. The contrast between the bridge's glossy, puddle-marked, waterline-soaked concrete and the less-wet surroundings is the visual signature of "the bridge is a high-detail asset placed in a less-detailed environment," even though the bridge's detail is real and well-done.

**Affected environments:** Borovsko, specifically the bridge and its immediate surroundings.

**Relevant files:**
- `components/case03/BorovskoEnvironment.tsx` — `applyBridgeShader`, bridge materials, abutment foundations
- `components/case03/BorovskoValleyTerrain.tsx` — terrain shader with wetness logic
- `components/case03/BorovskoVolumetricMist.tsx` — mist with water-surface fade
- `components/case03/BorovskoVictorianLamp.tsx` — lamp (need to read for material complexity)
- `components/case03/BorovskoMidges.tsx`
- `components/case03/BorovskoFallingLeaves.tsx`
- `components/case03/BorovskoWaterFlotsam.tsx`

**Technical explanation:** The bridge's wetness is encoded in `applyBridgeShader`, which injects triplanar mapping, waterline soak, damp masking, runoff, puddles, and clearcoat modulation. The terrain's wetness is encoded in its own `onBeforeCompile` in `BorovskoValleyTerrain.tsx` (wetFringe, groundDampColor, gPuddleMask, wetGloss). These two wetness systems are independent — they share the same water level value (-6.5) but implement wetness differently and do not share uniforms or logic. Everything else in the scene (lamp, vegetation, particles) has its own material values and its own wetness response (or none), and is not connected to either the bridge wetness or the terrain wetness.

The visual consequence is that the bridge is wet in a way that is more physically-detailed than anything around it, which makes the bridge look *more real* than its surroundings — the opposite of the cohesion goal. A bridge that looks more real than the ground it sits on is a bridge that does not feel part of the ground.

**Visual consequence:** The bridge's concrete surfaces (deck, girders, arch ribs, parapets, balusters, foundation piers) have puddles, waterline soak, damp variation, runoff streaks, and clearcoat modulation. The path leading to the bridge, the bank vegetation, the lamp post, and the midges do not have equivalent wetness detail. The eye perceives the bridge as a highly-detailed object and the surroundings as less-detailed, even though the surroundings have real detail (the terrain shader is complex, the mist is volumetric, the trees are wind-animated).

**Evidence/validation status:** Confirmed in source. This is the most direct explanation for the impression that "the bridge doesn't feel part of the environment" in Borovsko. Visually verifiable by comparing the bridge deck to the adjacent path and bank in a rendered frame.

**Severity:** High (Borovo-specific; the most damaging single integration gap in the project, because it affects the signature object of the scene).

---

### Finding 8: There is no ambient occlusion in Borovsko or St. Elmo that matches the Archive's N8AO quality, and Bodie's N8AO is tuned differently

**Description:**
- Archive: `N8AO` with `aoRadius` 0.76 (0.28 inspecting), `distanceFalloff` 2.1 (1.4 inspecting), `intensity` 2.85 (3.2 inspecting), `halfRes`, `color="#0e0b08"`.
- Bodie: `N8AO` with `aoRadius` 1.15, `intensity` 1.15, `distanceFalloff` 1.0, `quality="medium"`, `halfRes`.
- Borovsko: No AO in the composer.
- St. Elmo: No AO in the composer (relies on the renderer? No — St. Elmo's `PostProcessStack` has no N8AO. St. Elmo has no AO pass at all in its composer.)

**Affected environments:** Borovsko (no AO), St. Elmo (no AO), Bodie (AO present but tuned differently), Archive (AO present, highest quality).

**Relevant files:**
- `components/archive/ArchivePostProcessing.tsx` — N8AO at high quality
- `components/case02/BodieNightPostFX.tsx` — N8AO at medium quality, lower intensity
- `components/case01/PostProcessStack.tsx` — no AO
- `components/case03/BorovskoShell.tsx` — no AO in composer

**Technical explanation:** N8AO is a screen-space ambient occlusion effect. Its parameters (radius, intensity, distanceFalloff, quality) dramatically affect the look. The Archive uses a high-intensity, medium-radius AO that darkens crevices and contact areas significantly (intensity 2.85, radius 0.76). Bodie uses a lower-intensity, larger-radius AO (intensity 1.15, radius 1.15) that produces a softer, broader darkening appropriate for a dusty, low-contrast night town. These are plausible artistic choices for each scene.

But St. Elmo and Borovsko have no AO at all in their composers. St. Elmo's `PostProcessStack` has no N8AO; its depth/darkness comes from the vignette, the fog, the dark HDRI, and the rain droplets' condensation tint. Borovsko's composer has no N8AO; its depth/darkness comes from the vignette-blur, the fog, the mist, and the dark water. The absence of AO means St. Elmo and Borovsko lack the contact-darkening and crevice-darkening that AO provides, which makes surfaces look cleaner and more "direct-lit" than the Archive and Bodie, which have AO.

**Visual consequence:** St. Elmo and Borovsko have cleaner, less contact-detailed surfaces than the Archive and Bodie. In St. Elmo, this may be partially compensated by the wetness pass (which darkens and lowers roughness) and the fog, but there is no screen-space crevice darkening. In Borovsko, the absence of AO is more consequential because the bridge has deep structural recesses (arch intrados, spandrel pockets, pier foundations, baluster gaps) that would benefit from AO darkening to read as occluded. Without AO, those recesses rely on the material's own internal shadowing (normal maps, clearcoat, lighting) and the fog, which is less effective at selling occlusion than a screen-space AO pass.

**Evidence/validation status:** Confirmed in source. St. Elmo and Borovsko have no AO pass; Bodie and Archive do, with different parameters. Visually, the absence of AO in St. Elmo and Borovsko is likely perceptible as cleaner, less-occluded surfaces, especially in Borovsko's bridge recesses.

**Severity:** Medium-High (Borovo and St. Elmo lack AO; Borovsko's bridge recesses are the most obvious casualty).

---

### Finding 9: The camera field of view and eye height are shared (good), but the camera presentation differs in post-processing-dependent ways

**Description:** All three case environments share the `UnifiedLocomotion` system with the same eye height, walk speed, crouch speed, run speed, acceleration, deceleration, mouse sensitivity, and pitch limits. The camera FOV differs: St. Elmo 52°, Bodie 70°, Borovsko (need to verify — `BorovskoCamera.tsx` is large; the FOV is set in the `<PerspectiveCamera>` component). The shared locomotion is a strong positive — the player's physical presence is consistent. But the *visual* presentation of that presence differs because of the post-processing differences documented above, and because the camera FOV differs (52° vs. 70° is a significant difference in perspective compression and spatial perception).

**Affected environments:** All three case environments; the FOV difference between St. Elmo (52°) and Bodie (70°) is the most noticeable.

**Relevant files:**
- `components/shared/UnifiedLocomotion.ts`
- `components/case01/StElmoCamera.tsx` — `fov={52}`
- `components/case02/BodieCamera.tsx` — `camera={{ fov: 70, near: 0.1, far: 400 }}`
- `components/case03/BorovskoCamera.tsx` — (need to verify FOV; the file is large)

**Technical explanation:** A 52° FOV is a narrower, more cinematic field of view that compresses space and is common in narrative/thrillervideo. A 70° FOV is wider, closer to natural human vision, and is common in exploration games. Both are valid choices for their scenes (St. Elmo's narrower FOV suits the tense coastal investigation; Bodie's wider FOV suits the open ghost town). But the difference is large enough that the *same* player with the *same* eye height navigates two scenes with noticeably different spatial perception and perspective compression. This is not a defect — it is a scene-specific choice — but it contributes to the sense that the scenes feel different in ways beyond their environments.

**Visual consequence:** St. Elmo feels tighter and more compressed; Bodie feels more open and natural. The player's physical presence (eye height, locomotion) is shared, but the visual presentation of that presence is not, because the FOV and the post-processing differ.

**Evidence/validation status:** Confirmed in source for St. Elmo (52°) and Bodie (70°). Borovsko's FOV needs verification from `BorovskoCamera.tsx`. The shared locomotion is a confirmed positive.

**Severity:** Low-Medium (the FOV difference is intentional and appropriate; it contributes to scene identity but also to the sense of non-uniformity; the shared locomotion is a strength to preserve).

---

### Finding 10: Borovsko's mist is excellent, but it fades out at the water surface in a way that may leave the bridge-to-water transition under-atmospherized

**Description:** `BorovskoVolumetricMist` has a `waterFade` term: `smoothstep(-6.48, -6.10, vWorldPos.y)` that discards mist below the water surface and fades it as it approaches the water. This is correct — mist should not render below the water, and the water surface itself provides the visual boundary. However, the mist's fade band (from -6.48 to -6.10, a 0.38m band) is just above the water surface (-6.5). The mist fades out *at* the water surface, which is correct, but the transition zone between the misty air and the water surface is a 0.38m band where the mist is fading. For a cold reservoir scene, the area immediately above the water (the littoral zone, the near bank, the bridge abutments reaching down to the water) is precisely where atmospheric depth and mist-to-water integration matter most, and the mist's water-fade may leave that zone looking clean rather than misty.

**Affected environments:** Borovsko, specifically the water-edge and bridge-abutment regions.

**Relevant files:**
- `components/case03/BorovskoVolumetricMist.tsx` — `waterFade` term
- `components/case03/BorovskoEnvironment.tsx` — mist layer setup, water level

**Technical explanation:** The `waterFade` term discards mist fragments whose world Y is below -6.48 and fades them by -6.10. This prevents mist from rendering below the water surface, which is correct. But the fade band is tight (0.38m), and the mist's density is also faded by `distanceFade`, `nearFade`, `vWrapFade`, `vDensity`, and `continuousFade`. The combination means that mist near the water surface (just above -6.5) is faded both by the water-fade and by the distance/near fades. The result may be that the mist is thinner than desired right at the water's edge, where a cold reservoir would typically have a low-lying mist band hovering just above the water.

This is a subtle effect, and the mist is otherwise excellent (the bridge intersection fade, the sun Mie scattering, the flashlight beam scatter, the multi-layer setup, the water-fade itself are all well-done). The concern is specifically that the water-edge transition may be cleaner than a cold reservoir would be, and that the bridge abutments diving into the water may be under-misted at their base.

**Visual consequence:** The bridge piers and abutments descending into the water may have a cleaner, less-misted base than the surrounding air, creating a slight visual disconnect at the waterline. The water surface itself (with its own fog and reflection) provides the boundary, but the mist-to-water transition may be too abrupt or too clean.

**Evidence/validation status:** Confirmed in source (the water-fade term exists and is tight). Visually this is a subtle concern that requires viewing the bridge abutments at the waterline to verify. It may be entirely fine in practice; the water-fade is correct and the mist is well-integrated. This is flagged as a possible refinement, not a confirmed defect.

**Severity:** Low (possible refinement; the mist is generally well-done; the water-fade is correct; the concern is about the tightness of the fade band at the waterline).

---

## 3. Shared Rendering Deficiencies

These are problems in systems that multiple environments use, or in the absence of shared systems that should connect them.

**S1. No shared tone-mapping/exposure contract.**

The renderer exposure is set per-shell (0.85 / 0.88 / 0.82) with no shared constant or calibration. The Archive uses composer-level tone mapping at default exposure 1.0. St. Elmo uses both renderer-level (0.85) and composer-level (1.0) tone mapping. Bodie and Borovsko use renderer-level only (0.88 / 0.82). There is no single source of truth for the target exposure or color-space path.

**S2. No shared post-processing baseline.**

Every scene assembles its own composer from different effect combinations. There is no "Vanishing Points baseline post-processing" that every scene uses and then optionally overrides. The consequence is that the presence/absence of bloom, AO, chromatic aberration, grain, lens effects, and tone mapping in the composer varies by scene, and the differences are the sum of individual choices rather than a shared baseline with scene-specific additions.

**S3. No shared wetness/atmospheric condition contract.**

St. Elmo has a global wetness pass. Borovsko has local wetness on the bridge and terrain. Bodie has no wetness (correct for the setting). There is no shared concept of "the environment has a wetness/moisture state" that every scene's materials respond to. Wetness is implemented as a scene-specific traversal or shader injection, not as a shared environmental parameter that every material can optionally respond to.

**S4. No shared fog/atmosphere model.**

Each exterior scene uses a different fog model (exponential vs. linear), color, and density, with a different volumetric complement. Borovsko's water system dynamically overrides fog on submersion. There is no shared atmospheric model.

**S5. No shared color grade.**

The Archive has an explicit warm grade. The case scenes have no equivalent grade pass. The cross-scene color character is the product of different pipelines, not a shared grade with scene-specific offsets.

**S6. St. Elmo's double tone mapping is a shared-infrastructure bug, not a scene-specific choice.**

The fact that St. Elmo's `PostProcessStack` includes a `<ToneMapping>` effect while the renderer also tone-maps at a different exposure is a configuration error in the shared infrastructure (the `PostProcessStack` component was written as a self-contained effect stack and is used by St. Elmo, but it does not account for the renderer-level tone mapping that St. Elmo's shell sets).

---

## 4. Scene-Specific Deficiencies

### Archive

**Strengths:** The Archive has the most complete and carefully-tuned rendering pipeline: N8AO, Bloom, ChromaticAberration, an explicit archival color grade (warm umber shadows, ivory highlights), interaction-driven DoF, ACES tone mapping, SMAA, a readiness lifecycle store that validates post-processing readiness before declaring the scene ready, and a CinematicEffect that grades the final image. The institutional warm identity is well-established.

**Deficiencies:**
- A1. The Archive's tone mapping is at exposure 1.0 (composer default), while the case scenes are at 0.82–0.88. This means the Archive is brighter in the midtones/highlights than the case scenes, or differently compressed. The Archive's warm grade is at exposure 1.0; the case scenes' cool presentation is at 0.82–0.88. The exposure difference amplifies the color-temperature difference.
- A2. The Archive is an interior with no distance fog and no volumetric atmosphere. This is correct for an interior, but it means the Archive's depth comes entirely from AO, vignette, and the architecture. The Archive's "atmosphere" is its darkness and grade, which is a valid choice but different in kind from the exterior scenes' atmospheric depth.
- A3. The Archive's `EffectComposerReadinessProbe` declares the scene ready after 1 post-processed frame, which is a JS-side timing measurement ("GPU completion not measured" is noted in the code). This is a readiness-signal concern, not a visual one, but it means the Archive's "ready" state is declared on a JS timer, not on actual GPU completion.

**Most significant:** A1 — the exposure/grade mismatch with the case scenes is the most visible cross-scene issue originating in the Archive.

### St. Elmo

**Strengths:** The most cohesive environment in the project. The global wetness + weathering pass makes every surface participate in the rain. The volumetric coastal fog, the rain, the shoreline spray, the cold breath, the wind-driven vegetation, the lighthouse beam (when enabled), the custom rain-droplet lens shader with chromatic dispersion and specular highlights, the warm flashlight with flicker/bounce/spring-lag, and the dark HDRI with subtle IBL create a genuinely cohesive wet coastal night. The wetness is the standout — it is the strongest proof that a global wetness condition produces cohesion.

**Deficiencies:**
- S1. Double tone mapping (renderer at 0.85 + composer ToneMapping at 1.0) is the most clearly incorrect configuration in the project. It likely produces incorrect highlight rolloff.
- A2. No AO in the composer. St. Elmo's depth and contact darkening come from the wetness pass (which darkens and lowers roughness), the fog, the vignette, and the vignette in the rain droplets. The absence of AO means St. Elmo lacks the screen-space crevice darkening that the Archive and Bodie have.
- A3. The camera FOV is 52°, which is narrower than Bodie's 70° and (likely) Borovsko's. This is intentional but contributes to the sense that St. Elmo feels different from the others.
- A4. The `PostProcessStack` is used by St. Elmo and is also aliased as `HorrorPostProcessing`. If any other code imports `HorrorPostProcessing` expecting the St. Elmo configuration, it gets the same stack — which is fine, but it means the St. Elmo-specific stack (with rain droplets at intensity 0.85) is available as a named export that could be reused elsewhere with unintended consequences.

**Most significant:** S1 — the double tone mapping is a real configuration error that likely affects St. Elmo's highlight rendering.

### Bodie

**Strengths:** Bodie is well-conceived. The dry, dusty atmosphere is correct for a ghost town. The `useBodieMaterials()` system provides a coherent material palette (weathered wood, structural wood, siding, brick, rusted iron, mill siding/roof, desert soil, tailings, mine rock, cast iron, dusty glass, faded paint, sagebrush, sodom lake water) that is appropriate to the setting. The terrain is a large, hand-authored mesh with per-vertex colors from a multi-scale noise function, with road geometry traced from a map. The `breakTiling` shader injection breaks up texture repetition on the terrain and roads. The N8AO (low intensity, large radius) is appropriate for a dusty, low-contrast night. The lens dirt, noise, and vignette produce a gritty night-photograph character. The sky is a vertex-colored sphere. The building scale (1.5x) and foundation pads ground the buildings on the terrain.

**Deficiencies:**
- B1. No global wetness pass — correct for the setting, but it means Bodie has no wetness dimension at all, which is fine but means wetness is not a shared system.
- B2. The N8AO parameters (intensity 1.15, radius 1.15, distanceFalloff 1.0, quality medium) are tuned for a soft, broad darkening. This is appropriate, but it is a different AO character than the Archive's high-intensity, medium-radius AO. The difference is plausible but adds to the cross-scene AO inconsistency.
- B3. Bodie's composer has no ToneMapping effect (relies on renderer at 0.88). This is consistent with Borovsko but not with Archive. The exposure 0.88 is the highest of the case scenes, which may make Bodie slightly brighter in the midtones than Borovsko (0.82) and St. Elmo (0.85, but double-tone-mapped).
- B4. The `BodieStarSky` component uses a custom HDRI-based sky with a shader that heavily compresses the HDRI (`bodieHdr = bodieHdr / (vec3(1.0) + bodieHdr * 28.0)` then multiplies by `vec3(0.015, 0.025, 0.06)`). This is a dramatic darkening that produces a very dark night sky. The main `BodieScene` also has a `BodieSky` vertex-colored sphere. There are two sky systems in Bodie: `BodieStarSky` (HDRI, used in `BodieScene`) and `BodieSky` (vertex-colored sphere, defined in `BodieEnvironment.tsx` but not used in the current `BodieScene` — it is exported but not placed in the scene). This is a potential confusion but not a visual defect, since only `BodieStarSky` is active.

**Most significant:** B3 — the exposure/tonemapping profile is different from the Archive and St. Elmo, contributing to the cross-scene exposure inconsistency. B1 is correct for the setting and should be preserved.

### Borovsko

**Strengths:** The bridge is the most sophisticated PBR object in the project. The water is a physically-modeled reflective/refractive surface with Beer-Lambert extinction, underwater lens, flashlight occlusion by the bridge, ripple events, foam, and a submersion fog transition. The volumetric mist is well-done (multi-layer, bridge intersection fade, water-surface fade, sun Mie scattering, flashlight beam scatter). The terrain shader is complex and blended (forest floor/meadow/rock/crops/puddles/wet fringe). The autumn vegetation is wind-animated with foliage tinting. The midges, falling leaves, and water flotsam add life. The autumn sky is a graded HDRI. The underwater audio, oxygen HUD, and wading system are gameplay depth.

**Deficiencies:**
- B1. No AO in the composer. The bridge has deep recesses (arch intrados, spandrel pockets, pier foundations, baluster gaps) that would benefit from AO. Without it, those recesses rely on material internal shadowing and fog, which is less effective than screen-space AO.
- B2. No bloom in the composer. The Victorian lamp and the water specularities and the flashlight beam have no diffuse optical glow around them. The `BorovskoVignetteBlur` provides edge blur and condensation/frost, but not the glow that bloom provides. This makes bright elements look cleaner and harder than in the other scenes.
- B3. No tone mapping in the composer (relies on renderer at 0.82). This is consistent with Bodie but not with Archive. The exposure 0.82 is the lowest of the case scenes, which may make Borovsko slightly darker in the midtones than Bodie (0.88) and St. Elmo (0.85, but double-tone-mapped).
- B4. Wetness is local to the bridge and terrain. The Victorian lamp, vegetation, midges, falling leaves, and water flotsam do not participate in the bridge's wetness. The bridge is wet in a way that is more physically-detailed than its surroundings, making it read as an isolated high-detail asset.
- B5. The mist's water-fade is tight (0.38m band just above the water surface), which may leave the bridge-to-water transition and the littoral zone under-misted. This is a possible refinement, not a confirmed defect.
- B6. The terrain shader's wetness (`gPuddleMask`, `groundDampColor`, `wetFringe`, `wetGloss`) is independent of the bridge wetness (`applyBridgeWetness`). They share the water level value but implement wetness differently. This reinforces the "bridge is wet in its own way, terrain is wet in its own way" disconnect.
- B7. The far shore and distant terrain may lack the atmospheric depth that the mist provides near the bridge. The mist is camera-centered and wraps around the player, but the far shore (at distances beyond the mist radius) relies on the fog alone. The fog is linear at density 0.0036 (above water), which is quite light. The far shore may read as cleaner and less atmospherically deep than the near shore.

**Most significant:** B4 — the bridge's wetness is more sophisticated than its surroundings, making the bridge read as an isolated asset. B1 (no AO) and B2 (no bloom) compound this by making the bridge's recesses and bright elements look cleaner than they would with AO and bloom.

---

## 5. Visual Cohesion Comparison Matrix

| Dimension | Archive | St. Elmo | Bodie | Borovsko |
|---|---|---|---|---|
| **Tone mapping** | Composer-level ACES, exposure 1.0 | Renderer 0.85 + Composer ACES 1.0 (**double tone mapping**) | Renderer-level ACES, exposure 0.88 | Renderer-level ACES, exposure 0.82 |
| **Post-processing chain** | N8AO + Bloom + ChromaticAberration + ArchivalCinematicEffect + DoF + ToneMapping + Vignette + SMAA (8 effects) | SMAA + RainDroplets + Bloom + ToneMapping + Vignette (5 effects) | N8AO + Bloom + LensDirt + Noise + Vignette (5 effects, no ToneMapping in composer) | SMAA + VignetteBlur (2 effects, no Bloom, no AO, no ToneMapping in composer) |
| **Wetness** | Global wetness pass + downpour weathering pass (comprehensive, scene-wide) | Same as Archive — global wetness + downpour (comprehensive, scene-wide) | None (dry materials; correct for setting) | Bridge-local wetness + terrain-local wetness; no global pass |
| **Fog** | None (interior) | fogExp2 exponential, near-black blue, + volumetric coastal mist | fog linear, cool dark blue, + dust haze | fog linear, cold blue-grey, + volumetric reservoir mist (with water-fade and underwater toggle) |
| **Color grade** | Explicit warm umber/ivory grade (ArchivalCinematicEffect) | No explicit grade; cool rain-droplet condensation tint | No explicit grade; warm lens dirt tint + cool HDRI | No explicit grade; cool moisture/frost tint in VignetteBlur |
| **Ambient occlusion** | N8AO high intensity (2.85), medium radius (0.76) | None | N8AO low intensity (1.15), large radius (1.15) | None |
| **Bloom** | Yes (0.14, threshold 0.32) | Yes (0.14, threshold 0.32) | Yes (0.12, threshold 0.88) | No |
| **Lens effects** | ChromaticAberration (subtle) | RainDroplets (chromatic dispersion, condensation, specular) | LensDirt (warm grime) | None (VignetteBlur has condensation/frost in periphery) |
| **Camera FOV** | N/A (interior) | 52° (narrow, cinematic) | 70° (wide, natural) | (verify in BorovskoCamera.tsx) |
| **Atmospheric depth** | Interior darkness + AO + vignette | Exponential fog + volumetric mist + rain + spray | Linear fog + dust haze | Linear fog + volumetric mist + water fog toggle |
| **Material cohesion** | High (global wetness unifies architecture, ground, rocks, foliage) | High (global wetness unifies architecture, ground, rocks, foliage) | Medium (coherent dry material palette, but no wetness dimension) | Low for bridge surroundings (bridge is wet/sophisticated; surroundings are less wet/less sophisticated in wetness response) |
| **Signature strength** | Explicit archival grade, comprehensive pipeline, readiness lifecycle | Global wetness cohesion, rain-droplet lens shader, coastal atmosphere | Dry ghost-town coherence, map-derived roads, dusty atmosphere | Bridge materials, water physics, volumetric mist, underwater system |
| **Signature weakness** | Exposure 1.0 vs case scenes 0.82-0.88; no atmosphere | Double tone mapping; no AO | No wetness (correct but not shared); exposure 0.88 vs others | No AO, no bloom, no global wetness; bridge is wetter than surroundings; thin post-processing chain |

---

## 6. Prioritized Remediation Roadmap

These are recommendations only. No code changes are made in this audit.

### Priority 1: Foundational Corrections

**P1.1. Resolve St. Elmo's double tone mapping.**

Remove the redundant tone mapping. The cleanest fix is to make the tone-mapping path consistent across scenes: either all scenes tone-map in the renderer (and remove the `<ToneMapping>` effect from `PostProcessStack`), or all scenes tone-map in the composer (and remove the renderer-level `gl.toneMapping` from the case shells). The Archive already tone-maps in the composer; the case shells tone-map in the renderer. Pick one model and apply it uniformly.

Expected improvement: St. Elmo's highlight rolloff matches the other scenes; the exposure inconsistency between St. Elmo and the others is reduced.

Files likely involved: `components/case01/PostProcessStack.tsx` (the `<ToneMapping>` effect), `components/case01/StElmoShell.tsx` (the `onCreated` tone mapping), `components/case03/BorovskoShell.tsx` (the `onCreated` tone mapping), `components/case02/BodieShell.tsx` (the `onCreated` tone mapping), `components/archive/ArchivePostProcessing.tsx` (the `<ToneMapping>` effect).

Potential regressions: If the composer's ToneMapping is removed, confirm that the renderer's tone mapping is active for all scenes (it is, set in `onCreated` for the case shells; the Archive relies on the composer's). If the renderer's tone mapping is removed, confirm that the Archive's composer ToneMapping is sufficient for all scenes.

Implementation complexity: Low. This is a configuration choice, not a rewrite.

**P1.2. Establish a shared exposure target.**

Define a single exposure value (or a small set of scene-appropriate values documented against a shared reference) and apply it consistently. The current values (0.85 / 0.88 / 0.82 / 1.0) are close but not identical, and the Archive's 1.0 is notably different. Even if the scenes deserve different exposures, they should be deliberate offsets from a shared baseline, not independent values.

Expected improvement: The scenes start from the same exposure baseline, making the cross-scene exposure differences deliberate rather than incidental.

Files likely involved: A shared constant or configuration file; the `onCreated` handlers; `ArchivePostProcessing.tsx` (if the Archive is moved to renderer-level tone mapping, or its composer exposure is set explicitly).

Potential regressions: Changing the Archive's exposure from 1.0 to a lower value would darken the Archive; this may be desirable (to match the case scenes' darker presentation) or may not. The Archive's warm grade at 1.0 is part of its identity; reducing exposure would change that.

Implementation complexity: Low.

**P1.3. Give Borovsko a baseline post-processing chain that matches the others in category coverage.**

Borovsko currently has SMAA + VignetteBlur. The other scenes have SMAA + (Bloom) + (AO) + (Vignette) + (scene-specific). Adding at least Bloom and N8AO to Borovsko's composer would bring it to the same category coverage as Bodie (N8AO + Bloom + Vignette + scene-specific). This does not mean copying Bodie's parameters — Borovsko's bloom and AO should be tuned for a cold, misty, low-contrast evening — but it means covering the same optical categories.

Expected improvement: Borovsko's bright elements (lamp, water specularities, flashlight beam) get a diffuse optical glow; the bridge's recesses and the terrain's crevices get screen-space darkening; the image has the optical-character categories that the other scenes have.

Files likely involved: `components/case03/BorovskoShell.tsx` (the inline `<EffectComposer>`), `components/case03/BorovskoVignetteBlur.tsx` (keep; it is scene-specific and well-done).

Potential regressions: Adding bloom to a misty, low-contrast scene can wash out the atmosphere if the bloom threshold is too low or intensity too high. Adding AO to a foggy scene can double-darken if the AO intensity is too high. Both need careful tuning for Borovsko's cold, low-contrast character. Borovsko's VignetteBlur already provides peripheral darkening; adding a Vignette effect as well could double-vignette. The `BorovskoVignetteBlur` could potentially replace a standard Vignette, or the standard Vignette could be tuned to complement it.

Implementation complexity: Low-Medium. Adding N8AO and Bloom to the composer is straightforward; tuning them for Borovsko's atmosphere is the work.

---

### Priority 2: Environmental Integration

**P2.1. Give Borovsko a global wetness condition that the bridge, terrain, lamp, and vegetation all respond to.**

This is the single most impactful integration improvement for Borovsko. Currently, the bridge is wet via `applyBridgeWetness`, the terrain is wet via its own shader, and nothing else is wet. A global wetness pass (similar to St. Elmo's `WetSurfaceModifier` but tuned for Borovsko's cold, misty, reservoir setting rather than St. Elmo's coastal downpour) would make the lamp, the vegetation, the path, and the bank all participate in the wetness.

Expected improvement: The environment reads as uniformly damp/misty rather than having a wet bridge in a non-wet surroundings. The bridge stops being the only wet thing and becomes part of a wet environment.

Files likely involved: A new global wetness pass component (or reuse/adapt `WetSurfaceModifier` with different parameters and exclusions for Borovsko), `components/case03/BorovskoEnvironment.tsx` (to integrate it), `components/case03/BorovskoValleyTerrain.tsx` (to reconcile the terrain's existing wetness with the global pass, or to remove the terrain's independent wetness in favor of the global pass), `components/case03/BorovskoVictorianLamp.tsx` (to ensure the lamp participates).

Potential regressions: The bridge's existing wetness shader is more sophisticated than a global wetness pass would be. A global pass that overrides the bridge materials could lose the bridge's triplanar mapping, waterline soak, runoff, and puddles. The correct approach is for the global pass to *not* override the bridge materials (as St. Elmo's `WetSurfaceModifier` excludes materials that already have `stElmoSkipGlobalWetPass` or `stElmoSkipGlobalWeathering`), and for the bridge to keep its own sophisticated wetness while the rest of the scene gets a simpler global wetness. The terrain's existing wetness would need to be reconciled — either the global pass covers the terrain and the terrain's independent wetness is removed, or the terrain keeps its wetness and the global pass excludes it. Either way, the result should be one coherent wetness condition, not two independent ones.

Implementation complexity: Medium-High. This is the most involved integration work, because it requires reconciling three existing wetness systems (bridge, terrain, new global pass) into one coherent condition without losing the bridge's sophistication.

**P2.2. Reconcile the terrain wetness and bridge wetness into a shared water level and wetness model.**

Even if a global pass is not added immediately, the terrain's wetness and the bridge's wetness should share a uniform and a model rather than both referencing -6.5 independently. A shared `uWaterLevel` uniform and a shared wetness calculation (or at least shared parameters) would ensure that the terrain's wet-fringe, puddles, and dampening respond to the same water level and wetness as the bridge's waterline soak and dampening.

Expected improvement: The terrain and bridge wetness respond consistently to the same water level; the "two independent wetness systems" disconnect is reduced.

Files likely involved: `components/case03/BorovskoEnvironment.tsx` (bridge wetness), `components/case03/BorovskoValleyTerrain.tsx` (terrain wetness), a shared uniform or state.

Potential regressions: The terrain's wetness is deeply integrated into its shader (wetFringe, groundDampColor, gPuddleMask, wetGloss, etc.). Reworking it to share a model with the bridge could be invasive. A lighter approach is to share the water level uniform and a few key parameters without rewriting the terrain's wetness logic.

Implementation complexity: Medium.

**P2.3. Add AO to St. Elmo and Borovsko.**

St. Elmo and Borovsko have no AO in their composers. Adding N8AO (or an equivalent) to both would bring them to the same category coverage as the Archive and Bodie. St. Elmo's AO should be tuned for a wet, high-contrast coastal night (the Archive's high-intensity AO is a plausible starting point, but the wetness already darkens surfaces, so the AO intensity may need to be lower to avoid double-darkening). Borovsko's AO should be tuned for a cold, misty, low-contrast evening (Bodie's low-intensity, large-radius AO is a plausible starting point, but the fog already provides depth, so the AO radius may need to be smaller to avoid conflicting with the fog).

Expected improvement: Contact darkening and crevice darkening in St. Elmo and Borovsko; the bridge's recesses in Borovsko get occlusion darkening; surfaces in both scenes read as more grounded.

Files likely involved: `components/case01/PostProcessStack.tsx` (add N8AO), `components/case03/BorovskoShell.tsx` (add N8AO to the composer).

Potential regressions: St. Elmo's wetness pass already darkens and lowers roughness on surfaces; adding AO on top could double-darken wet surfaces. The AO intensity and radius need to be tuned to complement the wetness, not compound it. Borovsko's fog already darkens distant surfaces; AO on top could conflict with the fog's depth effect. The AO distanceFalloff needs to be tuned to stay in the near/medium range where it complements the fog rather than competing with it.

Implementation complexity: Low.

**P2.4. Add bloom to Borovsko, tuned for a cold, misty evening.**

Borovsko has no bloom. Adding bloom (with a higher threshold and lower intensity than the Archive/St. Elmo, appropriate for a low-contrast cold scene) would give the lamp, water specularities, and flashlight beam a diffuse optical glow, bringing Borovsko to the same category coverage as Bodie.

Expected improvement: Bright elements in Borovsko get optical glow; the image has the optical-character category that the other scenes have; the lamp and water specularities feel more like photographed light sources.

Files likely involved: `components/case03/BorovskoShell.tsx` (add Bloom to the composer).

Potential regressions: Bloom in a misty scene can bloom the mist itself if the threshold is too low, washing out the atmosphere. The bloom threshold needs to be set high enough to bloom only the bright elements (lamp, specularities, beam) and not the mist. The bloom intensity needs to be low enough to be a subtle glow, not a halo.

Implementation complexity: Low.

---

### Priority 3: Artistic Refinement

**P3.1. Establish a shared base color grade, with scene-specific tints layered on top.**

The Archive's `ArchivalCinematicEffect` is a deliberate warm grade. The case scenes have no equivalent grade. A shared base grade (even a very subtle one — a slight contrast curve, a slight saturation target, a slight white-point definition) applied to all four scenes, with the Archive's warm tint and the case scenes' cool tints layered on top, would make the cross-scene color difference deliberate and controlled rather than incidental.

Expected improvement: The scenes share a common color baseline; the warm-Archive vs. cool-cases contrast is an intentional layer on top of a shared grade, not the product of different pipelines.

Files likely involved: A shared grade effect (similar to `ArchivalCinematicEffect` but with parameters that can be tuned per-scene, or a base grade with scene-specific tints), `components/archive/shaders/ArchivalCinematicPass.tsx` (reference), `components/case01/PostProcessStack.tsx`, `components/case02/BodieNightPostFX.tsx`, `components/case03/BorovskoVignetteBlur.tsx` (or a new grade pass for Borovsko).

Potential regressions: A shared grade that is too strong would reduce the scenes' individual character. The grade should be subtle — a baseline, not a style. The Archive's warm grade is part of its identity and should be preserved; the shared grade should be the baseline that the Archive's warm tint is applied on top of, not a replacement for it.

Implementation complexity: Medium.

**P3.2. Consider a shared atmospheric baseline.**

Each exterior scene has its own fog model, color, density, and volumetric complement. A shared atmospheric baseline (a fog model and color/density range that every exterior scene uses and then overrides for its setting) would make the atmospheric depth more consistent across scenes without making them identical.

Expected improvement: The exterior scenes share a common atmospheric model; their individual atmospheres are settings on top of a shared baseline, not independent implementations.

Files likely involved: A shared atmospheric component or configuration, `components/case01/StElmoEnvironment.tsx`, `components/case02/BodieEnvironment.tsx`, `components/case03/BorovskoEnvironment.tsx`.

Potential regressions: The current fog models are individually correct for their settings. A shared baseline that is too prescriptive would constrain the scenes' individual atmospheres. The baseline should be a starting point that each scene overrides, not a requirement that each scene matches.

Implementation complexity: Medium.

**P3.3. Review Borovsko's mist water-fade band.**

The mist's water-fade band (0.38m, from -6.48 to -6.10) is tight. If visual review confirms that the bridge abutments and littoral zone are under-misted at the waterline, the fade band could be softened or the mist density near the water could be increased to maintain a low-lying mist band just above the water surface.

Expected improvement: The bridge-to-water transition and the littoral zone have a more convincing mist-to-water integration.

Files likely involved: `components/case03/BorovskoVolumetricMist.tsx` (the `waterFade` term).

Potential regressions: Softening the water-fade could let mist render too close to or below the water surface, which would look incorrect. The fade should remain effective at preventing mist below the water. The refinement is about the band above the water, not about removing the fade.

Implementation complexity: Low.

**P3.4. Verify and reconcile the case scenes' camera FOV.**

St. Elmo is 52°, Bodie is 70°. Confirm Borovsko's FOV and consider whether the three case scenes should have a shared FOV (if the goal is a consistent player presence) or deliberate FOV differences (if the goal is scene-specific presentation). Either is valid; the current state is that St. Elmo is notably narrower than Bodie, and the player's visual presence differs between them.

Expected improvement: The case scenes' camera presentation is either consistent (shared FOV) or deliberately varied (documented FOV choices), rather than incidentally different.

Files likely involved: `components/case01/StElmoCamera.tsx`, `components/case02/BodieCamera.tsx`, `components/case03/BorovskoCamera.tsx`.

Potential regressions: Changing FOV is a perceptual change that affects the feel of each scene. A narrower FOV suits St. Elmo's tense investigation; a wider FOV suits Bodie's open exploration. Forcing a shared FOV could harm one or both. If the FOVs are kept different, the difference should be a deliberate choice, not an oversight.

Implementation complexity: Low (changing a number) but high-visibility (affects the feel of every scene).

---

## 7. What We Should NOT Change

The following are working well and should be preserved. They are not problems.

- **The shared `UnifiedLocomotion` system.** Eye height, walk/crouch/run speeds, acceleration, mouse sensitivity, and pitch limits are shared across all three case environments. This is the strongest example of shared infrastructure in the project and should be preserved.
- **St. Elmo's global wetness + weathering pass.** This is the best demonstration in the project that a global wetness condition produces cohesion. It should be preserved and used as the model for any Borovsko global wetness pass.
- **Bodie's dry material palette and the `useBodieMaterials()` system.** The materials are coherent and appropriate to a dry ghost town. The dryness is correct and should not be wetted. (This is about preserving Bodie's identity, not about wetness being universally good.)
- **Bodie's map-derived road geometry and building placement.** The roads are traced from a California State Parks map; the buildings are placed from a site map with authored dimensions. This is historically grounded and should not be altered.
- **Borovsko's bridge materials (`applyBridgeShader`).** The triplanar mapping, waterline soak, damp masking, runoff, puddles, clearcoat modulation, and underwater output chunk are the most sophisticated PBR in the project. They should be preserved and enhanced by adding global wetness around them, not replaced or simplified.
- **Borovsko's water system (`BorovskoReservoirWater`).** The reflective/refractive surface, Beer-Lambert extinction, underwater lens, flashlight occlusion, ripple events, foam, and submersion fog transition are excellent. They should be preserved, and the instruction specifically says not to alter water rendering, bridge geometry, underwater audio, oxygen HUD, or post-processing — this audit respects that.
- **Borovsko's volumetric mist.** The multi-layer setup, bridge intersection fade, water-surface fade, sun Mie scattering, and flashlight beam scatter are well-done. They should be preserved; only the water-fade band is a possible refinement.
- **Borovsko's underwater audio, oxygen HUD, wading, and post-processing constraints.** The instructions specifically protect these; this audit does not propose changes to them.
- **The Archive's archival color grade and comprehensive post-processing pipeline.** The warm umber/ivory grade and the 8-effect chain are the Archive's identity and should be preserved.
- **The Archive's readiness lifecycle store.** The multi-stage readiness validation (architecture, carrel, repository, corridor, environment probe, post-processing) is a well-designed readiness protocol and should be preserved.
- **The St. Elmo rain-droplet lens shader (`PostProcessStack`'s `RainDroplets`).** The chromatic dispersion, condensation, specular highlights, and dynamic wet-lens accumulation are excellent and unique to St. Elmo. They should be preserved.
- **Bodie's dust haze and lens dirt.** The dry, dusty atmosphere and the gritty lens character are appropriate to Bodie and should be preserved.
- **The `BorovskoVignetteBlur` effect.** The edge blur, condensation, and frost crystallization are well-done for Borovsko's cold identity and should be preserved (it should be complemented by bloom and AO, not replaced).
- **The scene-specific atmospheric systems.** Each scene's fog, mist, dust, or rain is appropriate to its setting and should be preserved. The recommendation is to add a shared baseline, not to replace the scene-specific systems.
- **The `BodieStarSky` HDRI-based sky and the `BodieSky` vertex-colored sphere (as a dormant fallback).** The active sky (`BodieStarSky`) is well-done; the dormant `BodieSky` is a harmless fallback. Neither should be changed unless there is a specific reason.
- **The Archive's interior presentation.** The dark, atmospheric interior with AO, vignette, and grade is correct for an interior and should not be given fog or atmosphere that would be inappropriate indoors.
- **The `DropletPass.tsx` errors.** These are pre-existing and unrelated to this audit. The audit does not address them.

---

## 8. Recommended Implementation Sequence

This is a logical sequence of small, verifiable improvements. No code changes are made in this audit; this is the order in which they should be approached if the team chooses to act on the findings.

1. **Fix St. Elmo's double tone mapping (P1.1).** This is the most clearly incorrect configuration and the easiest to verify (a single scene's highlight rolloff should change to match the others). Verify by comparing a bright element in St. Elmo before and after.

2. **Establish a shared exposure target (P1.2).** Define the baseline exposure and apply it to the Archive's composer (set `exposure` on the `<ToneMapping>` effect) and confirm the case shells' renderer exposures are deliberate offsets. Verify by comparing the four scenes' overall luminance.

3. **Add N8AO to St. Elmo and Borovsko (P2.3).** Add N8AO to `PostProcessStack` (St. Elmo) and to Borovsko's composer. Tune St. Elmo's AO to complement the wetness (lower intensity than the Archive, to avoid double-darkening). Tune Borovsko's AO for a misty scene (smaller radius than Bodie, to avoid conflicting with the fog). Verify by comparing contact areas and bridge recesses before and after.

4. **Add Bloom to Borovsko (P2.4).** Add Bloom to Borovsko's composer with a high threshold and low intensity. Verify that the lamp and water specularities get a subtle glow without washing out the mist.

5. **Add a global wetness pass to Borovsko (P2.1).** Add a global wetness pass (adapted from `WetSurfaceModifier` with Borovsko-appropriate parameters and exclusions) that wets the lamp, vegetation, path, and bank, while excluding the bridge materials (which keep their own sophisticated wetness) and reconciling the terrain's wetness. Verify that the bridge, lamp, vegetation, and ground all read as part of a damp environment.

6. **Reconcile the terrain and bridge wetness (P2.2).** Share the water level uniform and key wetness parameters between the terrain shader and the bridge wetness shader. Verify that the terrain and bridge wetness respond consistently to the same water level.

7. **Establish a shared base color grade (P3.1).** Add a subtle shared grade effect to all four scenes, with the Archive's warm tint and the case scenes' cool tints layered on top. Verify that the scenes share a common color baseline and that the warm/cool contrast is deliberate.

8. **Review the mist water-fade band (P3.3).** Visually review the bridge abutments at the waterline and adjust the water-fade band if the littoral zone is under-misted. Verify that the mist remains correct at and below the water surface.

9. **Consider a shared atmospheric baseline (P3.2).** Define a shared fog model and color/density range for exterior scenes, with each scene overriding for its setting. Verify that the exterior scenes' atmospheres are consistent in model while distinct in character.

10. **Verify and document the case scenes' camera FOV (P3.4).** Confirm Borovsko's FOV and decide whether the case scenes' FOVs are shared or deliberately varied. Document the decision.

---

## Appendix: Source-Verified Renderer Configuration Summary

**Archive:**
- Renderer: configured by `ArchivePostProcessing` (EffectComposer with N8AO, Bloom, ChromaticAberration, ArchivalCinematicEffect, DoF, ToneMapping ACES, Vignette, SMAA). No `onCreated` tone mapping in ArchiveShell.
- Tone mapping: ACES, in composer, exposure 1.0 (default).
- Exposure: 1.0 (composer default).
- AO: N8AO, intensity 2.85, radius 0.76, distanceFalloff 2.1, halfRes, color #0e0b08.
- Bloom: intensity 0.14, threshold 0.32, smoothing 0.40, kernel LARGE, mipmapBlur false.
- Grade: ArchivalCinematicEffect, shadowTint #14110d (warm umber), highlightTint #fff0d4 (warm ivory).
- ChromaticAberration: offset (0.0008, 0.0008) normal, (0.0016, 0.0016) inspecting; radial modulation.
- DoF: focalLength 0.052, focusDistance inspecting 0.72, bokehScale 2.6 inspecting / 0 otherwise.
- Vignette: eskil false, offset 0.42, darkness 0.34.
- SMAA: preset ULTRA, edgeDetectionMode COLOR.
- Color space: sRGB output (three.js default with ACES tone mapping).
- Readiness: lifecycle store with multi-stage validation; declares ready after 1 post-processed frame (JS-timed).

**St. Elmo:**
- Renderer: `onCreated` sets `gl.toneMapping = ACESFilmicToneMapping`, `gl.toneMappingExposure = 0.85`. `applyShadowOptimization(gl)` called.
- Post-processing: `PostProcessStack` (EffectComposer with SMAA, RainDroplets at intensity 0.85, Bloom 0.14/0.32/0.40/0.85, ToneMapping ACES, Vignette eskil false offset 0.28 darkness 0.65).
- Tone mapping: ACES, twice — renderer at 0.85 and composer ToneMapping effect at 1.0 (default). **Double tone mapping.**
- Exposure: 0.85 (renderer) + 1.0 (composer ToneMapping) = two different exposures.
- AO: None in composer.
- Bloom: intensity 0.14, threshold 0.32, smoothing 0.40, radius 0.85, mipmapBlur, levels 5.
- Grade: None explicit. RainDroplets adds cool blue-grey condensation tint in periphery.
- Vignette: eskil false, offset 0.28, darkness 0.65.
- SMAA: default (PostProcessStack uses `<SMAA />` without preset; defaults to SMAA preset NORMAL or the library default).
- RainDroplets: custom effect, full-screen lens water with chromatic dispersion, condensation, specular highlights, dynamic wet-lens accumulation when looking up.
- Wetness: global `WetSurfaceModifier` (roughness ≥ 0.24, absorption 0.72, ripple 0.045) + `StElmoExteriorWeatheringPass` (downpour, per-material classification).
- Fog: `fogExp2` color #020508 density 0.038.
- Volumetrics: `ThinVolumetricFog` (1500 instanced cards, coastal blue-grey, flashlight-scattering), `StElmoRainOptimized` (4800 rain ribbons), `CoastalShoreEffects` (52 splash points, 300 plumes), `ColdBreath` (exhaled condensation).
- HDRI: `EveningSkyHDRI045B_1K_HDR.exr`, backgroundIntensity 0.00025, environmentIntensity 0.008.
- Flashlight: `FlashlightRig` (warm 0xffe6b8, intensity 1250, distance 90, angle 34°, penumbra 0.85, decay 2, shadowDistance 38, flicker, bounce, spring lag).
- Camera: FOV 52°, near 0.1, far 300, eye height from UnifiedLocomotion.

**Bodie:**
- Renderer: `onCreated` sets `gl.toneMapping = ACESFilmicToneMapping`, `gl.toneMappingExposure = 0.88`. `antialias: false`.
- Post-processing: `BodieNightPostFX` (EffectComposer with N8AO, Bloom, LensDirt, Noise, Vignette). **No ToneMapping in composer.**
- Tone mapping: ACES, renderer only, exposure 0.88.
- Exposure: 0.88 (renderer).
- AO: N8AO, intensity 1.15, radius 1.15, distanceFalloff 1.0, quality medium, halfRes.
- Bloom: intensity 0.12, threshold 0.88, smoothing 0.16, mipmapBlur.
- Grade: None explicit. LensDirt adds warm brown grime tint `vec3(0.48, 0.43, 0.34)`.
- Vignette: eskil false, offset 0.20, darkness 0.38.
- Noise: opacity 0.025, blend SOFT_LIGHT.
- LensDirt: custom effect, warm grime.
- Wetness: None. `useBodieMaterials()` static dry materials.
- Fog: `fog` linear, color #050914, near 58, far 235.
- Dust: `BodieDustHaze` (150 instanced wisps, warm #8c806d, opacity 0.20), `BodieAirborneDust`.
- Sky: `BodieStarSky` (HDRI-based, heavily compressed dark night sky). `BodieSky` vertex-colored sphere dormant.
- HDRI: `sunflowers_puresky_2k.hdr` (for sky).
- Lighting: directionalLight color #829cc6 intensity 1.55, hemisphereLight #455b83 / #08090e intensity 0.24, ambientLight #0b0f19 intensity 0.12. shadow-mapSize 2048, shadow-camera frustum ±40, far 180, bias -0.0003.
- Flashlight: `FlashlightRig` (same config as St. Elmo's, warm 0xffe6b8, intensity 1250, distance 90, angle 34°, penumbra 0.85, decay 2, shadowDistance 38).
- Camera: FOV 70°, near 0.1, far 400, eye height from UnifiedLocomotion.
- Terrain: large hand-authored mesh, per-vertex colors from multi-scale noise, `breakTiling` shader injection, roads from map.
- Materials: `useBodieMaterials()` — 20 static materials appropriate to a dry ghost town.

**Borovsko:**
- Renderer: `onCreated` sets `gl.toneMapping = ACESFilmicToneMapping`, `gl.toneMappingExposure = 0.82`. `antialias: true`, `dpr [1,2]`, shadow PCFShadowMap, toneMappingExposure 0.82.
- Post-processing: inline `<EffectComposer>` with SMAA (preset ULTRA, edgeDetectionMode COLOR) + `BorovskoVignetteBlur`. **No ToneMapping, no Bloom, no AO in composer.**
- Tone mapping: ACES, renderer only, exposure 0.82.
- Exposure: 0.82 (renderer).
- AO: None in composer.
- Bloom: None.
- Grade: None explicit. `BorovskoVignetteBlur` adds cool moisture/frost tint in periphery.
- VignetteBlur: custom effect, edge blur + condensation (time-ramped) + frost crystallization (periphery corners).
- Wetness: bridge-local (`applyBridgeWetness` + `applyBridgeShader` per material) + terrain-local (shader in `BorovskoValleyTerrain.tsx`). No global pass.
- Fog: `fog` linear, color #263647 (above water), density 0.0036. Toggled to #090b06 / density 0.46 underwater by water system.
- Mist: `BorovskoVolumetricMist` (multi-layer instanced, cold teal, water-surface fade, bridge intersection fade, sun Mie scattering, flashlight beam scatter).
- Water: `BorovskoReservoirWater` (reflective/refractive, Beer-Lambert extinction, underwater lens, flashlight occlusion, ripple events, foam, submersion fog toggle). Water level -6.5.
- Lighting: directionalLight color #d5dce5 intensity 0.16, shadow-mapSize 4096, orthographic frustum 64×52, dynamic texel-snapped target. hemisphereLight (need to verify from BorovskoEnvironment — the file was truncated; the lighting setup includes a directional light and likely a hemisphere/ambient). `Environment` from graded HDRI `sunflowers_puresky_2k.hdr`, backgroundIntensity 0.17, environmentIntensity 0.22, rotation [0, 2.724, 0].
- Flashlight: `FlashlightRig` (warm 0xffd48a above water, shifts to 0xd6a94f underwater; intensity 300 above / 55 underwater; distance 85 above / 7.5 underwater; angle π/6 above / π/3.4 underwater; penumbra 0.7 above / 1.0 underwater).
- Camera: (FOV to verify from `BorovskoCamera.tsx`; near/far and eye height from UnifiedLocomotion).
- Terrain: `BorovskoValleyTerrain` — large mesh, complex shader blending forest floor/meadow/rock/crops/puddles/wet fringe, with wind-animated vegetation (`BorovskoValleyTerrain`'s vegetation instances + `setupFloraShader`).
- Bridge: `BridgeGeometry` in `BorovskoEnvironment.tsx` — full bridge with deck, girders, arch ribs, parapets, balusters, railing posts, vertical/horizontal members, joints. Materials: concreteMat, deckMat, fasciaMat, railingMat, roadMat — all with `applyBridgeShader`.
- Vegetation: spruce (Norway/black), bushes, fur grass, elm (autumn-tinted), all wind-animated with `setupFloraShader`.
- Atmosphere: midges (22 swarm clusters, 7410 midges), falling leaves, water flotsam, distant birds, cold breath, suspended sediment.
- Autumn sky: graded HDRI (custom grading of `sunflowers_puresky_2k.hdr` — tints, sun disc suppression, dawn glow).

---

*End of audit. No code changes were made. All findings are based on source-code analysis; visual verification of perceptual magnitude requires rendering the scenes and human review.*
