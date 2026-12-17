# H-28 Hydrophone — In-Game Visual Integration Test

**Phase:** H-28.1 (controlled, isolated inspection — not production integration)  
**Date:** 2026-12-16  
**Asset under test:** `tools/hydrophone.glb` (6,664,044 bytes; 47/47 standalone GLB checks passed previously)  
**Test route:** `/dev/hydrophone` (dev-only)  
**Capture method:** Headless Chrome 158 via DevTools Protocol on NVIDIA GeForce RTX 4050 Laptop GPU (ANGLE D3D11, WebGL 2.0), 1600 × 900 CSS viewport at 1.5 DPR → **2400 × 1350 PNG**  
**Runtime checks:** **19/19 PASS** · **Console errors:** 0 · **Textures:** 9/9 loaded · **Materials:** 12/12 intact

---

## 1. Recommendation

**Ready for integration.** The H-28 hydrophone loads cleanly into the existing Vanishing Points renderer, keeps its authored materials and textures intact, measures correctly at real-world scale, and reads as a compact professional field instrument under both environmental and flashlight lighting. No asset revision is required.

Non-blocking notes for production integration:

1. **Lighting / material (minor):** under the bay’s small, bright practical lamp, the brushed-steel barrel’s specular band clips at close range (1.96% of pixels ≥ 254 in the guard close-up; 1.83% in the nameplate close-up). The studio renders use large softboxes and do not clip. Use a softer/larger local source or lower practical intensity near the steel, or consider a small roughness/base-colour adjustment in a future asset pass. Do not change global exposure or tone mapping.
2. **Lighting / pipeline / viewing distance (minor):** at 1.5 m with the shared flashlight, the viewmodel-offset beam hotspot lands on the bench in front of the hydrophone and produces a bright bloom pool (0.154% of pixels ≥ 254; 0.674% ≥ 250), while the instrument itself stays small and unclipped. This is existing shared `FlashlightRig` behaviour, not an asset defect. Inspect the instrument closer, or place it where the beam hotspot falls naturally.
3. **Asset optimisation note (non-visual):** all 12 materials load `DoubleSide` because the GLB was authored with `doubleSided=true`. This is not a game-pipeline override and causes no visual defect, but it adds overdraw on closed meshes. An optional future export pass can switch closed meshes to `FrontSide`.
4. **Viewing angle (minor):** black anodized hardware is very dark under direct torch at the connector close-up angle (mean luma 32.63; 10.19% pure black), though shape and material remain readable. The environmental connector close-up shows the anodized finish clearly.

---

## 2. Repository changes and files created

### Protection of existing work

- Existing uncommitted tracked changes and untracked files were left untouched. No tracked file was modified, staged, committed, stashed, reset or discarded by this phase.
- No dependencies were added.
- No case registries, case layouts, production routes, asset manifests, gameplay systems, shared rendering/lighting components or investigator/waders code were modified.
- The hydrophone was **not** added to any case, registry, manifest or production world.
- The source asset (`tools/hydrophone.glb`, `.blend`, textures, studio renders, manifest and validation JSONs) was **not** modified. No asset fixes were applied.

### New files

| File | Purpose |
| --- | --- |
| `app/dev/hydrophone/page.tsx` | Dev-only `/dev/hydrophone` page: HUD inspector, shot/lighting controls, Canvas renderer configuration, `?shot=` and `?hud=0` URL parameters, `window.__hydrophoneTestView` API. |
| `app/dev/hydrophone/HydrophoneTestScene.tsx` | Isolated test bay, 15-shot camera/lighting list, GLB loader, shared post/framework/flashlight wiring, runtime diagnostics and live-state API. |
| `app/dev/hydrophone/hydrophone-glb/route.ts` | Node dynamic GET route serving `tools/hydrophone.glb` at `/dev/hydrophone/hydrophone-glb` as `model/gltf-binary` with `Cache-Control: no-store`. Confirmed HTTP 200, 6,664,044 bytes, byte-identical (`cmp`) to `tools/hydrophone.glb`. No copy was placed in `public/`. The directory avoids the repository’s `*.glb` ignore rule. |
| `tools/capture_hydrophone_game_test.mjs` | Reproducible headless-Chrome CDP capture helper. Uses Node built-ins only (no npm packages); waits for page readiness/settle flags, records console output and live scene state. |
| `tools/hydrophone_game_image_analysis.py` | Pillow-only screenshot statistics and downscaled review-preview helper. |
| `tools/hydrophone_game_integration_evidence.json` | Runtime diagnostics, per-shot live state, console log, GPU/viewport and capture metadata. |
| `tools/hydrophone_game_integration_image_stats.json` | Per-image luminance, highlight-clipping and dark-pixel statistics. |
| `tools/renders/game_test/*.png` | 14 final screenshots (5 required + 9 supporting). |
| `tools/HYDROPHONE_GAME_INTEGRATION_TEST.md` | This report. |

### Verification

- `npx tsc --noEmit` → **exit 0**, 0 errors.
- `git status --short` for the new paths shows the route handler and report as untracked, and the files included in the external commit `de9cfbe2` that were re-captured after the URL change as modified. Pre-existing modified tracked files outside this scope remain as they were.
- Temporary `_wip_*` captures and review previews were removed.

### Repository state note

During this phase an external commit `de9cfbe2 update` (author Gabriel, 2026-12-16 12:57:30) appeared in the repository. It was not created by this task’s commands and includes the new test scene and captures alongside pre-existing work. The GLB route handler was initially placed at `app/dev/hydrophone/hydrophone.glb/route.ts`, but the repository’s `.gitignore` rule `*.glb` (line 46) ignored that directory. The handler was moved to `app/dev/hydrophone/hydrophone-glb/route.ts` and the test URL changed to `/dev/hydrophone/hydrophone-glb`; the old ignored directory was removed. The route handler and this report remain untracked, and the files included in that commit that were re-captured after the URL change show as modified in the working tree. No commit, stage, reset or discard was performed by this task.

---

## 3. Existing rendering pipeline findings

### 3.1 How existing GLB props are loaded

- Existing props use drei’s `useGLTF` hook, for example `components/archive/ArchiveObject.tsx`, `components/case01/StElmoShedInterior.tsx` and `components/shared/FlashlightModel.tsx`.
- Loaded scenes are cloned per instance; draw flags such as `castShadow` / `receiveShadow` are set on meshes. No global project material-override utility was found in the loading path.
- The test scene follows the same convention: `useGLTF("/dev/hydrophone/hydrophone-glb")`, one clone per instance, and only `castShadow = true` / `receiveShadow = true` are set. Materials, textures, UVs and culling flags are left as `GLTFLoader` produced them.

### 3.2 Physical scale

- glTF units are metres (1 unit = 1 m). Existing props are placed at real-world scale with no global scale factor.
- Gameplay cameras use a **55° vertical FOV** (for example `BorovskoCamera`, `StElmoCamera`, `VoronCamera`). Near/far planes vary by case (Borovsko 0.1/500); the test scene uses near 0.02 / far 60 so the 0.074 m nameplate close-up is not clipped.
- The hydrophone root is placed at `[0, 0.794, 0.02]` m with scale `[1, 1, 1]`; its lowest body point rests on the 0.78 m bench top.

### 3.3 Renderer, tone mapping, exposure, colour space and shadows

- Case shells configure the Canvas with `shadows={{ enabled: true, type: THREE.PCFSoftShadowMap }}`, `gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.NoToneMapping, toneMappingExposure: 1.0 }}`, `dpr={[1, 1.5]}`, and `gl.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))` (see `components/case03/BorovskoShell.tsx` and other shells).
- The test page uses the same Canvas settings. Live renderer state during capture:
  - `toneMapping = NoToneMapping`, `toneMappingExposure = 1.08` (visual exposure and ACES are applied by `UnifiedSensorGradePass` inside `SharedPostProcessing`), `outputColorSpace = srgb`.
  - `shadowMap.enabled = true`, effective `shadowMapType = PCFShadowMap` (the shared rendering profile overrides the Canvas `PCFSoftShadowMap` request), `shadowAutoUpdate = true` on the renderer.
  - `pixelRatio = 1.5`, drawing buffer `2400 × 1350`.
- The test scene does not call `applyShadowOptimization`; shadows update every frame for the single bay practical and the flashlight. Production cases use the shared shadow optimisation hook.
- `RenderingFrameworkBinding` records `shadowAutoUpdate: false` in its configuration while the live renderer reports `true`; this is existing shared-framework behaviour, not a test-scene change.

### 3.4 Post-processing

- `SharedPostProcessing preset="borovsko"` is mounted with the canonical campaign profile and optics; no overrides are passed.
- Registered framework passes in the live scene:
  - `scene:shadow:dev-hydrophone`
  - `scene:render:dev-hydrophone`
  - `post:borovsko:ao`
  - `post:borovsko:bloom`
  - `post:borovsko:grade`
  - `post:borovsko:smaa`
- The composer order is N8AO → Bloom → `UnifiedSensorGradePass` (ACES, exposure, grade) → SMAA. The renderer itself stays `NoToneMapping`; sRGB output is preserved.

### 3.5 Flashlight illumination

- The shared `FlashlightRig` is used with `DEFAULT_FLASHLIGHT_CONFIG` defaults (destructured excluding `enabled`):
  - spot intensity **650**, colour `#ffe8cd`, distance **65**, angle **35°**, penumbra **0.95**, decay **2**, cast shadow, lens cookie, viewmodel.
  - bounce point light derived from the shared rig; live intensity was **5.06–5.76** in flashlight captures (proximity-scaled) and **0** in environment captures.
- The rig’s viewmodel carry offset is `(0.19, -0.165, -0.46)` in camera space, with the beam target 12 m along camera forward. `solveFlashlightOptics` locks the spotlight origin to the modelled lens. Because the torch sits lower-right of the eye, the beam hotspot lands in front of the camera’s aim point; this is visible in the 1.5 m flashlight gameplay capture.
- Test-only props for deterministic stills: `enableFlicker={false}`, `waterInteraction={false}`. The rig is keyed by lighting mode so it starts settled in each condition.
- Live flashlight state in torch captures: `investigator-flashlight-spot` intensity 650, angle 35°, penumbra 0.95, decay 2, distance 65, `castShadow=true`, `hasCookie=true`, `viewmodelPresent=true`.

### 3.6 Environment lighting convention used by the test bay

- Campaign HDRI `public/hdri/overcast_soil_puresky_1k.hdr` at `environmentIntensity = 0.32` (CubeUV mapping, code 303).
- Low hemisphere light `#93a6b5 / #17120e` at 0.22 and ambient `#93a4ae` at 0.05.
- Fog `#070c0e`, near 4.0, far 11.5; background `#05090b`.
- One local practical work lamp, `test-bay-practical`: warm `#ffe1bf`, intensity 36, distance 7.5, angle 0.72 rad, penumbra 0.82, decay 2, 2048 shadow map, `castShadow`.
- **Environment mode:** practical on, flashlight off. **Flashlight mode:** practical off, only the shared `FlashlightRig` on. No fill or rim lights were added to flatter the asset. The practical is a fixture of the test bay environment, not a production lighting recommendation.

### 3.7 Material handling by `GLTFLoader`

- glTF metallic-roughness packing binds each roughness texture to both `roughnessMap` and `metalnessMap`.
- Normal maps use `TangentSpaceNormalMap` with `normalScale = [s, -s]` (glTF green-channel convention).
- Base-colour maps use sRGB; roughness/normal data maps use `NoColorSpace` (`""`); all textures have `flipY = false`.
- Materials load `DoubleSide` because the GLB exports `doubleSided=true`; this is the asset’s authored state, not a project override.

---

## 4. Test scene architecture

### 4.1 Route and page

- `/dev/hydrophone` is a dev-only route. It is not referenced by any case registry, production route, manifest or gameplay system.
- The GLB is served from `tools/hydrophone.glb` by `app/dev/hydrophone/hydrophone-glb/route.ts` at `/dev/hydrophone/hydrophone-glb`; no asset copy exists in `public/`.
- The page renders a full-viewport R3F `<Canvas>` with the case-shell renderer settings and a HUD inspector showing runtime checks, lighting override buttons, shot buttons and measured dimensions.
- `?shot=<id>` selects a shot; `?hud=0` hides the HUD, Next dev portal and the global flashlight tuner button for clean captures.
- Test APIs: `window.__hydrophoneTest` (`ready`, `shotId`, `lighting`, `getDiagnostics()`, `getLiveState()`), `window.__hydrophoneTestView` (`setShot`, `setLightingOverride`), `window.__hydrophoneDiagnostics`. HTML dataset flags `data-hydrophone-ready` and `data-hydrophone-settled` drive capture readiness.

### 4.2 Test bay

- Small wet-service/sump-like concrete chamber: 8 × 7 m floor, walls at `z = -0.53`, `x = ±2.6`, ceiling at `y = 2.9`, using existing concrete textures (`/textures/case03/concrete_floor_damaged_01_*`).
- Dark epoxy-topped service bench: 1.92 × 0.82 m, top at `y = 0.78` m, front edge trim, cabinet below.
- 300 mm bench scale rule at `z = 0.085` m, aligned with the sensor axis, shown in hero/gameplay/orientation shots. Its face is a neutral grey (`#8c8e87`) with dark ticks and numerals so it reads as a scale reference without clipping.
- No other props, no artificial fill lights, no post-processing overrides.
- Hydrophone root: `[0, 0.794, 0.02]` m, scale `[1, 1, 1]`.

### 4.3 Scene composition

- `CameraDirector` sets the 55° FOV, near 0.02, far 60 and per-shot camera position/target.
- `HydrophoneTestBay` + `ScaleRule` + `BayLamp`.
- `RenderingFrameworkBinding caseId="dev-hydrophone"` with a copy of `BOROVSKO_RENDERING_PROFILE` where only `caseId` and `label` differ.
- `HydrophoneAssembly` loads the GLB via `useGLTF`, clones it, sets only `castShadow` / `receiveShadow`, and runs `collectHydrophoneDiagnostics`.
- `FlashlightRig` with shared defaults and test-only deterministic props.
- `SharedPostProcessing preset="borovsko"`.
- `HydrophoneTestApi` publishes diagnostics/live state and the readiness flags.

### 4.4 Shots captured

All shots use the gameplay 55° vertical FOV. Distances are real scene distances; only camera position/target and lighting mode change.

| Shot ID | File | Lighting | Camera position (m) | Target (m) | Purpose |
| --- | --- | --- | --- | --- | --- |
| `env-hero` | `environment_lighting_hero.png` | environment | `[0.05, 0.99, 0.34]` | `[0.025, 0.795, -0.01]` | **Required** — environmental hero, ~0.38 m from sensor |
| `flashlight-hero` | `flashlight_hero.png` | flashlight | `[0.05, 0.99, 0.34]` | `[0.025, 0.795, -0.01]` | **Required** — same camera, shared flashlight only |
| `gameplay-1.5m` | `gameplay_distance_1_5m.png` | environment | `[0.06, 1.55, 1.48]` | `[0.02, 0.82, -0.01]` | **Required** — 1.5 m gameplay view |
| `guard-env` | `acoustic_guard_closeup.png` | environment | `[-0.021, 0.824, 0.088]` | `[-0.065, 0.794, 0.0]` | **Required** — acoustic guard/inner stack close-up |
| `connector-env` | `connector_cable_closeup.png` | environment | `[0.138, 0.85, 0.132]` | `[0.08, 0.792, -0.01]` | **Required** — gland, boot and cable close-up |
| `gameplay-1m` | `gameplay_distance_1m.png` | environment | `[0.06, 1.32, 0.96]` | `[0.02, 0.805, -0.01]` | 1.0 m bench-distance comparison |
| `gameplay-2.5m` | `gameplay_distance_2_5m.png` | environment | `[0.06, 1.6, 2.42]` | `[0.025, 0.85, -0.01]` | 2.5 m standing-distance comparison |
| `gameplay-1.5m-torch` | `flashlight_gameplay_distance_1_5m.png` | flashlight | `[0.06, 1.55, 1.48]` | `[0.02, 0.82, -0.01]` | 1.5 m gameplay view under flashlight |
| `guard-torch` | `flashlight_acoustic_guard_closeup.png` | flashlight | `[-0.018, 0.838, 0.11]` | `[-0.065, 0.794, 0.0]` | Guard close-up under flashlight |
| `connector-torch` | `flashlight_connector_cable_closeup.png` | flashlight | `[0.13, 0.855, 0.15]` | `[0.082, 0.793, -0.01]` | Gland/cable close-up under flashlight |
| `nameplate` | `nameplate_closeup.png` | environment | `[0.004, 0.8, 0.108]` | `[0.004, 0.795, 0.034]` | Nameplate legibility at ~0.074 m |
| `orientation-acoustic` | `orientation_acoustic_end.png` | environment | `[-0.2, 0.98, 0.43]` | `[0.005, 0.797, -0.01]` | Acoustic-end three-quarter orientation |
| `orientation-top` | `orientation_top_three_quarter.png` | environment | `[0.1, 1.27, 0.24]` | `[0.055, 0.79, -0.03]` | High three-quarter view of cable loop/resting stance |
| `orientation-connector` | `orientation_connector_end.png` | environment | `[0.32, 0.97, 0.28]` | `[0.035, 0.795, -0.02]` | Connector-end three-quarter orientation |

### 4.5 Capture method and limitations

- The in-app preview tab paused WebGL frames when hidden, so final captures were taken with the installed Chrome in headless mode through the DevTools protocol. This runs the same local route, page, renderer, post stack and GPU; it does not alter the app.
- Captures are 1600 × 900 CSS pixels at 1.5 DPR (2400 × 1350 PNG), matching the game’s capped pixel ratio.
- Flicker and water interaction were disabled for deterministic stills; underwater behaviour, flicker, animation, interaction and long-duration temporal stability were not tested.
- Only one GPU (NVIDIA RTX 4050, ANGLE D3D11) was tested; low-end/mobile GPUs were not tested.

---

## 5. Physical scale verification

Measured at runtime from the loaded GLB hierarchy (world-space bounds, glTF Y-up axes):

| Item | Target | Runtime measurement | Result |
| --- | --- | --- | --- |
| Sensor length | 180 mm | **180.000 mm** (X −90.00 … +90.00 mm) | Pass |
| Main housing diameter | 28 mm | **Y 28.000 mm, Z 28.000 mm** | Pass |
| Body envelope height | — | **28.000 mm** | Pass |
| Body width across raised nameplate | 28 mm + plate | **28.285 mm** (plate adds 0.285 mm) | Pass |
| Cable diameter | 5 mm nominal | **5.001 mm** from 125 sampled vertices; spread 0.0573 mm (offline Blender measured 5.03 mm at straight exit) | Pass |
| Body bounds | — | X −90.0 … +90.0 mm; Y −14.0 … +14.0 mm; Z −14.0 … +14.285 mm | Pass |
| Full asset bounds (with cable) | — | X −90.0 … +250.103 mm; Y −14.0 … +14.0 mm; Z −106.94 … +14.285 mm | Pass |
| Root placement | — | local position `[0, 0.794, 0.02]` m; scale `[1, 1, 1]` | Pass |
| Cable/connector presence | full cable + connector | `Cable_MarineGrade` present (9,120 triangles, `M_Hydrophone_Rubber_Cable`); six gland/fitting nodes present | Pass |

Axis note: the standalone report lists Blender axes (full asset Y −14.285 … +106.94 mm, Z −14 … +14 mm). After glTF Y-up conversion the runtime bounds are Y −14 … +14 mm and Z −106.94 … +14.285 mm, which is the same geometry.

Visual scale check: in the hero and gameplay shots the 180 mm sensor spans about 60% of the 300 mm bench rule; the cable loop extends beyond the rule. The model reads as a compact handheld/deployed instrument, not an oversized industrial prop.

---

## 6. Material and texture validation

### 6.1 Runtime checks (19/19 pass)

| Check | Result |
| --- | --- |
| Asset nodes | 20/20 expected nodes; none missing or unexpected |
| Runtime primitives | 26 (expected 26) |
| Triangles | 77,628 (expected 77,628) |
| Vertices | 65,856 (expected 65,856) |
| Assembly hierarchy | `Hydrophone_H28` + six assembly groups present |
| Materials | 12/12 expected materials; none missing or extra |
| Material assignments | 20 mesh nodes match manifest material slots and parent groups |
| Textures loaded | 9/9 unique textures; none missing, wrong size or undecoded |
| Texture colour spaces | 2 sRGB colour bindings, 19 linear data bindings; no problems |
| Normal maps | 9 materials with normal maps; `normalScale = [s, -s]`; no problems |
| PBR opaque response | 12 `MeshStandardMaterial`s: opaque, depth-writing, non-emissive; steel metallic, anodized dark, rubber/polymer/ceramic dielectric; side as exported (12 `DoubleSide`) |
| PBR texture binding | Steel base colour and Steel/Guard/Anodized/Cable/Boot roughness maps bound to the correct materials |
| Sensor length | 180.000 mm |
| Housing diameter | Y 28.000 mm, Z 28.000 mm |
| Body envelope | Height 28.000 mm, width with plate 28.285 mm |
| Cable diameter | 5.001 mm (125 vertices, spread 0.0573 mm) |
| Cable/connector present | Cable + six gland/fitting nodes present; full bounds include cable loop |
| Asset clean | 0 lights, 0 cameras, 0 animations, 0 skins in the loaded hierarchy |
| Renderer output | sRGB output, renderer `NoToneMapping`; exposure 1.08 and ACES handled by `UnifiedSensorGradePass` |

### 6.2 Embedded textures

All nine textures load successfully with `flipY = false`, `minFilter = 1008` (LinearMipmapLinear) and `magFilter = 1006` (Linear).

| Texture | Size | Slot(s) | Colour space | Used by |
| --- | --- | --- | --- | --- |
| `T_Hydrophone_Steel_BaseColor` | 1024² | `map` | sRGB | `M_Hydrophone_316L_Brushed`, `M_Hydrophone_316L_Perforated` |
| `T_Hydrophone_Steel_Roughness` | 1024² | `roughnessMap`, `metalnessMap` | linear (`""`) | `M_Hydrophone_316L_Brushed` |
| `T_Hydrophone_Guard_Roughness` | 1024² | `roughnessMap`, `metalnessMap` | linear (`""`) | `M_Hydrophone_316L_Perforated` |
| `T_Hydrophone_Steel_Normal` | 1024² | `normalMap` | linear (`""`) | `M_Hydrophone_316L_Brushed`, `M_Hydrophone_316L_Perforated` |
| `T_Hydrophone_Anodized_Roughness` | 512² | `roughnessMap`, `metalnessMap` | linear (`""`) | `M_Hydrophone_Anodized_Black` |
| `T_Hydrophone_Anodized_Normal` | 512² | `normalMap` | linear (`""`) | `M_Hydrophone_316L_Plate`, `M_Hydrophone_Anodized_Black`, `M_Hydrophone_Anodized_EdgeWear`, `M_Hydrophone_Piezo_Ceramic` |
| `T_Hydrophone_Cable_Roughness` | 512² | `roughnessMap`, `metalnessMap` | linear (`""`) | `M_Hydrophone_Rubber_Cable` |
| `T_Hydrophone_Boot_Roughness` | 512² | `roughnessMap`, `metalnessMap` | linear (`""`) | `M_Hydrophone_Rubber_Boot` |
| `T_Hydrophone_Rubber_Normal` | 512² | `normalMap` | linear (`""`) | `M_Hydrophone_Rubber_Boot`, `M_Hydrophone_Rubber_Cable`, `M_Hydrophone_Seal_EPDM` |

### 6.3 Materials

All 12 materials are `MeshStandardMaterial`, opaque, `depthWrite = true`, `transparent = false`, `opacity = 1`, emissive zero, `envMapIntensity = 1`, and `side = DoubleSide` as authored.

| Material | Users | Metalness | Roughness | Normal scale | Maps |
| --- | --- | ---: | ---: | --- | --- |
| `M_Hydrophone_316L_Brushed` | `Housing_MainBarrel`, `Acoustic_Guard_CollarFront`, `Acoustic_Guard_CollarRear` | 1.0 | 1.0 (map) | 0.22 | Steel BaseColor, Steel Normal, Steel Roughness |
| `M_Hydrophone_316L_Perforated` | `Acoustic_Guard_PerforatedTube` | 1.0 | 1.0 (map) | 0.20 | Steel BaseColor, Steel Normal, Guard Roughness |
| `M_Hydrophone_316L_Plate` | `ID_Plate_EtchedSteel` | 0.92 | 0.47 | 0.10 | Anodized Normal |
| `M_Hydrophone_Anodized_Black` | `EndCap_Front`, `EndCap_Rear`, `Gland_CompressionNut`, `Gland_Ferrule`, `Gland_NutCollar`, `Gland_ThreadedBody` | 0.78 | 1.0 (map) | 0.10 | Anodized Normal, Anodized Roughness |
| `M_Hydrophone_Anodized_EdgeWear` | same six anodized parts | 0.88 | 0.30 | 0.07 | Anodized Normal |
| `M_Hydrophone_Mark_Etched` | `ID_Markings_Etched` | 0.15 | 0.48 | — | none |
| `M_Hydrophone_Rubber_Cable` | `Cable_MarineGrade` | 0.0 | 1.0 (map) | 0.36 | Rubber Normal, Cable Roughness |
| `M_Hydrophone_Rubber_Boot` | `Gland_StrainReliefBoot` | 0.0 | 1.0 (map) | 0.36 | Rubber Normal, Boot Roughness |
| `M_Hydrophone_Seal_EPDM` | `Gland_ORing_RearCap`, `Gland_SealRing` | 0.0 | 0.55 | 0.18 | Rubber Normal |
| `M_Hydrophone_Piezo_Ceramic` | `Acoustic_Core_PiezoStack` | 0.0 | 0.33 | 0.05 | Anodized Normal |
| `M_Hydrophone_Brass_Electrode` | `Acoustic_Core_Electrodes` | 1.0 | 0.30 | — | none |
| `M_Hydrophone_Core_Polymer` | `Acoustic_Core_Mandrel`, `Acoustic_Core_Isolators` | 0.0 | 0.54 | — | none |

### 6.4 Normal maps, overrides and errors

- **Normal maps:** 9 materials carry normal maps; all use `TangentSpaceNormalMap` and `normalScale = [s, -s]` (steel 0.22, guard 0.20, anodized/plate 0.10, edge wear 0.07, piezo 0.05, cable/boot 0.36, seal 0.18). No inverted-green or missing-normal problems were observed.
- **No unexpected overrides:** the test loader sets only `castShadow` and `receiveShadow`; no material, texture, UV or culling properties are changed. All 20 mesh nodes match the manifest material slots and parent groups.
- **Console:** **0 errors**. Four warnings were recorded:
  1. `THREE.Clock: This module has been deprecated. Please use THREE.Timer instead.` (library deprecation warning).
  2. Three `THREE.WebGLProgram: Program Info Log` warnings from the ANGLE/D3D shader compiler for shared post-processing shaders: a gradient-in-loop warning, an uninitialised `f_e0SampleMotionBlur` warning, and double-precision sum warnings. These are compiler info-log warnings, not shader compile/link errors, and are not specific to the hydrophone materials.
- **Missing textures / shader errors:** none.

### 6.5 Shadows, reflections and culling

- All 20 asset nodes are visible, `castShadow = true`, `receiveShadow = true`, `frustumCulled = true`, with identity local transforms.
- Shadows from the body, guard, gland and cable are visible on the bench; no shadow acne or peter-panning was observed.
- Environment reflections are present: `scene.environment` is set (CubeUV mapping 303) at intensity 0.32; brushed steel picks up the HDRI and local practical highlights.
- Cable node `Cable_MarineGrade` is present in every shot. `inFrustum = true` in all wide/hero/gameplay/connector/orientation shots; it is `false` only in the tight guard close-ups where the cable lies outside the frame. It is not accidentally culled.

---

## 7. Visual assessment

### A. Normal environmental lighting

Captures: `environment_lighting_hero.png`, `acoustic_guard_closeup.png`, `connector_cable_closeup.png`, `nameplate_closeup.png`, gameplay/orientation shots.

- **Stainless steel:** brushed 316L response reads convincingly; circumferential streaks, subtle roughness variation and soft environment reflections are visible. The barrel highlight is bright and narrow under the practical lamp; at close range it clips (see problems).
- **Black anodized surfaces:** satin dark finish reads well in the connector close-up; end cap, threaded gland, hex nut, ferrule and boot are distinguishable, with restrained edge-wear highlights on handling chamfers.
- **Guard perforations:** crisp and readable in the guard close-up; real geometry, no alpha-cutout artefacts. At gameplay distances they merge into a textured band as expected.
- **Internal piezo stack:** partially visible as warm brass/copper glints through several perforations in the guard close-up; the full stack is not readable because the guard geometry and lighting limit the view. This matches the studio acoustic render, where the stack is also only glimpsed through the holes.
- **Nameplate:** fully legible at the 0.074 m close-up (`H-28 HYDROPHONE`, `S/N 0417-2291`, `MAX DEPTH 500 m`, `316L STAINLESS`); readable in the connector close-up; at hero distance it reads as a light plate with faint text; at gameplay distances the text naturally disappears.
- **Hero exposure:** mean luma 72.30/255, p99 238, clipped pixels 0.042%, near-white 0.133%. The 300 mm scale rule is readable with ticks and numerals, not blown.

### B. Flashlight illumination

Captures: `flashlight_hero.png`, `flashlight_acoustic_guard_closeup.png`, `flashlight_connector_cable_closeup.png`, `flashlight_gameplay_distance_1_5m.png`.

- **Flashlight hero:** mean luma 23.19, p99 132, **0.000% clipped pixels**, 22.41% pure black (dark bay background). The hydrophone is lit by the upper part of the beam; steel highlights are moderate, with no blown highlights or excessive bloom. The anodized parts read dark but distinct; the cable loop is visible.
- **Guard under flashlight:** mean 49.00, p99 199, 0.000% clipped. Perforations remain readable, inner brass/copper glints are visible, and the nameplate is legible. No blown highlights or unnatural brightness.
- **Connector under flashlight:** mean 32.63, p99 182, 0.000% clipped, 10.19% pure black. The gland, nut, boot and cable are visible in silhouette and low-key highlights, but the anodized finish is very dark at this angle; the environmental connector close-up is the better view of the anodized material.
- **Gameplay 1.5 m under flashlight:** mean 36.04, p99 246, 0.154% clipped, 0.674% ≥ 250. The shared flashlight’s hotspot lands on the bench in front of the hydrophone, creating a large bloom pool and a bright bench edge; the hydrophone itself sits above the hotspot, small and unclipped. This is consistent with the shared rig’s lower-right viewmodel offset and parallel aim, plus the dark glossy bench and the shared bloom pass. It is not an asset material failure.

### C. Gameplay-distance inspection

Captures: `gameplay_distance_1_5m.png`, `gameplay_distance_1m.png`, `gameplay_distance_2_5m.png`, `flashlight_gameplay_distance_1_5m.png`.

- At 1.5 m with 55° FOV the 180 mm sensor spans roughly 7% of the frame width; the full instrument, cable loop and 300 mm rule are in frame. It reads as a small, compact professional instrument.
- At 1.0 m it is larger but still small; at 2.5 m it is a small object on the bench. Small markings are not legible at any of these distances and naturally disappear; the nameplate reads as a light patch.
- The 300 mm rule confirms the scale: the sensor is clearly shorter than the rule, and the cable loop is proportionate. The model does not read as an oversized industrial prop.
- The 1.5 m flashlight view shows the shared rig’s bench hotspot/bloom issue described above; the instrument remains small and readable but is not the brightest part of the frame.

### D. Close inspection

Captures: `acoustic_guard_closeup.png`, `connector_cable_closeup.png`, `nameplate_closeup.png`, `flashlight_acoustic_guard_closeup.png`, `flashlight_connector_cable_closeup.png`.

- **Acoustic guard:** 216 real perforations are crisp; no z-fighting, transparency artefacts or missing faces. The guard collars, barrel grooves and front end cap transitions are clean. Inner brass/copper glints are visible through the holes.
- **Connector/gland:** threaded body, hex compression nut, collar, seal, ferrule, ribbed strain-relief boot and cable exit are all present and cleanly joined; no gaps, intersections or inverted normals visible. The cable is smooth with subtle ribbing and continues into a full loop.
- **Nameplate:** raised plate and etched lettering are clean and legible; no texture swimming or aliasing beyond normal screen sampling.
- **Issues:** steel highlight clipping in the guard and nameplate close-ups (1.96% and 1.83% of pixels ≥ 254); anodized hardware is dark under direct torch at the connector angle; the guard close-up crops the nameplate text at the right edge (composition only; the dedicated nameplate close-up covers it). No texture-loading problems, z-fighting, transparency issues or material inconsistencies were found.

### E. Orientation and handling

Captures: `orientation_acoustic_end.png`, `orientation_top_three_quarter.png`, `orientation_connector_end.png`.

- Multiple angles show consistent geometry, materials and cable routing; the cable loop reads clearly from above and from the connector end.
- **Sensible presentation orientation:** resting horizontally on its side with the nameplate facing up, acoustic guard forward/left, cable gland and cable trailing back/right in a gentle loop. This is the orientation used for the hero and gameplay shots and is suitable for a bench/deployed presentation.
- **Handheld suggestion (not implemented):** grip the main barrel behind the guard with the guard forward and the cable exiting back/down; the 28 mm barrel and 180 mm sensor length are plausible for a one-handed field instrument. No interaction or animation was implemented.

---

## 8. Comparison with studio renders

Studio baseline: Cycles CPU, 128 samples, AgX, five area lights (softboxes), basalt-slate cyclorama, 1600 × 1200. In-game: real-time WebGL, shared Borovsko post stack (ACES/exposure 1.08, bloom, AO, SMAA), bay practical + HDRI/hemisphere/ambient, 2400 × 1350.

| Aspect | Studio render | In-game capture | Assessment |
| --- | --- | --- | --- |
| Stainless steel realism | Broad, soft highlights; satin brushed streaks | Brushed streaks and reflections preserved; narrower, brighter highlight band from the small practical; clips at close range | Good; lighting-driven highlight difference |
| Anodized metal finish | Clearly readable satin black with soft highlights and edge wear | Darker and higher-contrast; readable in environment connector close-up; very dark under direct torch | Good; viewing/lighting dependent |
| Acoustic guard visibility | Perforations crisp; inner brass/copper rings visible through holes | Perforations crisp; warm inner glints visible through holes; full stack not readable | Matches studio intent |
| Internal component readability | Partial through guard holes | Partial through guard holes; glints visible in guard close-ups | Matches studio intent |
| Cable appearance | Grey/charcoal rubber with subtle sheen and full loop | Grey/olive under warm practical, dark under torch; full loop preserved | Good |
| Scale and proportions | Compact 180 mm × 28 mm instrument | Runtime dimensions exact; 300 mm rule confirms compact scale | Accurate |
| Overall photographic credibility | High (offline studio) | High for a real-time game capture; low-key bay lighting and ACES grade read naturally | Good |

The main differences are **lighting/environment** (small practical vs large softboxes) and **rendering pipeline** (real-time ACES/bloom vs offline AgX), not asset geometry or material authoring.

---

## 9. Identified problems and recommended fixes

| # | Observation | Evidence | Classification | Severity | Recommendation |
| --- | --- | --- | --- | --- | --- |
| 1 | Brushed-steel highlight clips under the bay practical at close range | Guard close-up: 1.96% pixels ≥ 254, 3.54% ≥ 250; nameplate close-up: 1.83% ≥ 254, 3.32% ≥ 250; hero only 0.042% ≥ 254 | **Lighting/environment** (primary); **Material-level** (secondary) | Minor, non-blocking | Use a softer/larger local source or lower practical intensity near the steel in production; optionally raise steel roughness slightly or lower base colour in a future asset pass. Do not change global exposure/tone mapping. |
| 2 | 1.5 m flashlight hotspot lands on the bench in front of the hydrophone and blooms | `flashlight_gameplay_distance_1_5m.png`: 0.154% ≥ 254, 0.674% ≥ 250; hydrophone small and unclipped | **Lighting/environment** + **Rendering-pipeline** (shared flashlight viewmodel offset/aim + bloom) + **Camera/viewing-distance** | Minor, non-blocking | Inspect at closer range or place the object where the beam hotspot falls naturally; do not modify the shared flashlight for this asset. Consider production placement/lighting. |
| 3 | Anodized hardware is very dark under direct torch at the connector angle | Flashlight connector close-up: mean 32.63, p99 182, 10.19% pure black; no clipping | **Camera/viewing-distance** + **Lighting/environment** | Minor, non-blocking | Use a slightly different viewing angle or local fill in production if anodized detail must read under torch; the material matches the studio render. |
| 4 | All 12 materials load `DoubleSide` | Runtime material check: 12/12 `DoubleSide`; GLB authored `doubleSided=true` | **Asset-level** (optimisation note) | Non-blocking | Optional future asset export pass: use `FrontSide` for closed meshes to reduce overdraw. No visual defect. |
| 5 | Guard close-up crops nameplate text at the right edge | `acoustic_guard_closeup.png` shows partial text; dedicated `nameplate_closeup.png` shows full text | **Camera/viewing-distance** (composition) | Cosmetic | Optional reframe; not an asset issue. |
| 6 | Diagnostic scale rule initially clipped under the practical | Initial WIP hero/gameplay captures | **Test-scene issue** (fixed) | Resolved | Darkened rule face from `#c9c5b8` to `#8c8e87`, roughness 0.72, metalness 0.0. Not an asset change. |
| 7 | Hero framing initially left the instrument small in frame | Initial WIP hero captures | **Test-scene issue** (fixed) | Resolved | Tightened hero camera from `[0.062, 1.06, 0.46]` to `[0.05, 0.99, 0.34]`, target `[0.025, 0.795, -0.01]`. Not an asset change. |
| 8 | Four console warnings, zero errors | `THREE.Clock` deprecation + three ANGLE/D3D shader-compiler info-log warnings from shared post-processing shaders | **Rendering-pipeline** (existing shared/driver warnings) | Informational | No asset action. No shader compile/link errors; warnings are not hydrophone-material-specific. |
| 9 | Effective shadow type is `PCFShadowMap` (Canvas requests `PCFSoftShadowMap`); live exposure is 1.08 (Canvas sets 1.0) | Live renderer/framework state | **Rendering-pipeline** (existing shared-framework authority) | Informational | Documented for accuracy; no change made. |
| 10 | Test limitations | Flicker/water disabled; single GPU; no animation/interaction; no production case lighting | **Test coverage** | Limitation | Validate in the intended production case lighting/placement during integration; no further asset investigation required. |

No asset-level geometry, UV, texture, transparency or material-assignment defects were found. No asset files were modified.

---

## 10. Screenshot index and image statistics

All captures are 2400 × 1350 PNG. Statistics are full-frame: `clip254` = fraction of pixels with any channel ≥ 254; `near250` = any channel ≥ 250; `black2` = fraction of pixels with luma ≤ 2.

| File | Test | Lighting | Mean luma | p99 | clip254 | near250 | black2 |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| `renders/game_test/environment_lighting_hero.png` | A — environmental hero (**required**) | environment | 72.30 | 238 | 0.042% | 0.133% | 2.29% |
| `renders/game_test/flashlight_hero.png` | B — flashlight hero (**required**) | flashlight | 23.19 | 132 | 0.000% | 0.000% | 22.41% |
| `renders/game_test/gameplay_distance_1_5m.png` | C — gameplay 1.5 m (**required**) | environment | 23.95 | 166 | 0.009% | 0.019% | 0.45% |
| `renders/game_test/acoustic_guard_closeup.png` | D — guard close-up (**required**) | environment | 85.21 | 254 | 1.964% | 3.537% | 0.43% |
| `renders/game_test/connector_cable_closeup.png` | D — connector/cable close-up (**required**) | environment | 89.57 | 199 | 0.008% | 0.022% | 0.47% |
| `renders/game_test/gameplay_distance_1m.png` | C — gameplay 1.0 m | environment | 43.34 | 175 | 0.019% | 0.038% | 4.18% |
| `renders/game_test/gameplay_distance_2_5m.png` | C — gameplay 2.5 m | environment | 18.41 | 148 | 0.003% | 0.009% | 1.13% |
| `renders/game_test/flashlight_gameplay_distance_1_5m.png` | B/C — 1.5 m under flashlight | flashlight | 36.04 | 246 | 0.154% | 0.674% | 0.19% |
| `renders/game_test/flashlight_acoustic_guard_closeup.png` | B/D — guard under flashlight | flashlight | 49.00 | 199 | 0.000% | 0.000% | 13.10% |
| `renders/game_test/flashlight_connector_cable_closeup.png` | B/D — connector under flashlight | flashlight | 32.63 | 182 | 0.000% | 0.000% | 10.19% |
| `renders/game_test/nameplate_closeup.png` | D — nameplate legibility | environment | 97.88 | 253 | 1.830% | 3.324% | 0.54% |
| `renders/game_test/orientation_acoustic_end.png` | E — acoustic-end 3/4 | environment | 90.79 | 241 | 0.068% | 0.146% | 0.36% |
| `renders/game_test/orientation_top_three_quarter.png` | E — top 3/4 | environment | 114.21 | 197 | 0.022% | 0.093% | 0.32% |
| `renders/game_test/orientation_connector_end.png` | E — connector-end 3/4 | environment | 94.59 | 157 | 0.000% | 0.002% | 1.65% |

### Required screenshots

![Environmental lighting hero](renders/game_test/environment_lighting_hero.png)

![Flashlight hero](renders/game_test/flashlight_hero.png)

![Gameplay distance 1.5 m](renders/game_test/gameplay_distance_1_5m.png)

![Acoustic guard close-up](renders/game_test/acoustic_guard_closeup.png)

![Connector and cable close-up](renders/game_test/connector_cable_closeup.png)

---

## 11. Reproduction

With the dev server running at `http://127.0.0.1:3000`:

```bash
# Type-check the new dev route/scene
npx tsc --noEmit

# Capture all 14 screenshots + evidence JSON (headless Chrome via CDP, no npm deps)
node tools/capture_hydrophone_game_test.mjs

# Optional: capture a subset or write temporary _wip_ files
node tools/capture_hydrophone_game_test.mjs --only=env-hero,guard-env
node tools/capture_hydrophone_game_test.mjs --wip

# Recompute image statistics / review previews
python tools/hydrophone_game_image_analysis.py stats
python tools/hydrophone_game_image_analysis.py preview tools/renders/game_test/environment_lighting_hero.png
```

The capture helper accepts `CHROME_PATH` and `HYDROPHONE_TEST_URL` environment overrides. It waits for the page’s own `data-hydrophone-ready` / `data-hydrophone-settled` flags, records console output and live state, and writes `tools/hydrophone_game_integration_evidence.json`.

---

## 12. Completion boundary

This phase ends with this report and the screenshots in `tools/renders/game_test/`. It did **not**:

- add the hydrophone to a case;
- add it to a registry or asset manifest;
- create player interaction or deployment mechanics;
- modify the investigator or build the waders;
- modify shared rendering or lighting;
- modify the hydrophone asset.

**Final recommendation: Ready for integration.** No asset revision is required. Address the non-blocking lighting/placement notes during production integration, and optionally switch closed meshes to `FrontSide` in a future asset optimisation pass.
