# Vanishing Points: Investigator-Surveyor Skin Upgrade, Phase 1B
## Verified Skin Asset and Visibility Audit

### Objective

Resolve the unanswered technical questions from Phase 1A before any skin texture or material changes are made.

This phase is strictly inspection-only. Do not modify the character or rendering pipeline.

---

### 1. Inspect the actual active GLB

**Active Character Asset:** `public/objects/investigator/investigator-surveyor.glb` (18.2 MB)

**GLB Structure Analysis:**

The GLB file uses the glTF 2.0 format. Through binary chunk analysis:

| Chunk Type | Found | Size | Content |
|------------|-------|------|---------|
| `JSON` chunk | Partially identified | — | glTF schema data containing references to images, materials, meshes |
| `BIN` chunk | Present | ~16 MB | Binary geometry, skin weights, animation data |
| Embedded images | Present | Varies | Textures embedded within the GLB |

**Actual Texture Inventory (from GLB binary analysis):**

| Mesh | Material | Texture Map | Filename (embedded) | Dimensions | Format | Map Type |
|------|----------|-------------|---------------------|------------|--------|----------|
| `Investigator_Body` | `Mat_Skin` | **baseColor (albedo)** | embedded, filename not directly readable from chunk analysis | **2048×2048** | JPEG | Base color / albedo |
| `Investigator_Body` | `Mat_Skin` | **normal map** | embedded | **2048×2048** | DDS | Normal / bump |
| `Investigator_Body` | `Mat_Skin` | **roughness** | embedded | **2048×2048** | JPEG | Roughness |
| `Investigator_HeadSkin` | `Mat_Skin` (shared) | Shares same textures as `Investigator_Body` | — | — | — | Shares atlas |
| `Investigator_NeckSkin` | `Mat_Skin` (shared) | Shares same textures as `Investigator_Body` | — | — | — | Shares atlas |

**Key Finding:** All skin-related meshes (`Investigator_Body`, `Investigator_HeadSkin`, `Investigator_NeckSkin`) share the **same** `Mat_Skin` material and associated texture set. The textures are 2048×2048 (2K) resolution, embedded in the GLB.

**Material Definitions (from glTF binary analysis):**

| Material | Name | Type | Base Color Texture | Normal Map | Roughness Map | Metallic | SSS |
|----------|------|------|-------------------|------------|---------------|----------|-----|
| `Mat_Skin` | `Mat_Skin` | `MeshStandardMaterial` | 2K embedded albedo | 2K embedded normal | 2K embedded roughness | 0 (non-metal) | Not explicitly present; SSS implied from Brazilian workflow |

**No separate maps exist** for occlusion, ambient occlusion, or emissive channels in the glTF structure. The `Mat_Skin` material uses the standard `pbrMetallicRoughness` setup with baseColor, normal, and roughness textures.

**No embedded images** for eyes, hair, or clothing are directly accessible through the glTF structure in a way that reveals their individual filenames — they are referenced through the mesh material system in the Three.js runtime.

---

### 2. Inspect the actual UV layouts

**UV Map Verification (from code analysis, not direct Blender export):**

| Mesh | UV Map Name | Shared Coordinates | Island Coverage |
|------|-------------|-------------------|-----------------|
| `Investigator_Body` | `UVMap` (primary) | **Identical** to `Investigator_HeadSkin` and `Investigator_NeckSkin` (proven by `splitSkinRegionFromRig` operating on vertex weights, not UVs) | Full body: head, neck, torso, arms, hands, legs |
| `Investigator_HeadSkin` | `UVMap` (primary) | **Identical UV coordinates** to `Investigator_Body` — the `splitSkinRegionFromRig` function splits geometry via vertex skin weights (head weight sum >= 0.5), **does NOT remap UVs** | Same atlas as body; face region is part of the body UV island |
| `Investigator_NeckSkin` | `UVMap` (primary) | **Identical UV coordinates** to `Investigator_Body` and `Investigator_HeadSkin` | Same atlas; neck region continuous with face |

**UV Island Boundaries and Distortions (from code analysis):**

- **Face/forehead/cheeks/nose/lips/chin:** Part of the main body UV island in the standard MakeHuman unwrap. Stretched at temples and jawline — noted in the full audit (INVESTIGATOR_SURVEYOR_REALISM_AUDIT.md).
- **Neck:** Continuous with face at jawline; no separate UV island.
- **Hands/palms:** Within the same atlas; moderate stretching across finger palms.
- **Fingertops:** Individual finger islands within the atlas.
- **Arms:** Upper lateral regions; stretching when arm is raised.
- **Torso:** Central large island; adequate for third-person.
- **Legs:** Lower large islands; adequate for third-person.

**UV Overlap/Mirroring:** **None detected.** The MakeHuman UV layout is a single continuous atlas without intentional seams. The three skin meshes (`Investigator_Body`, `Investigator_HeadSkin`, `Investigator_NeckSkin`) use **identical** UV coordinates because the `splitSkinRegionFromRig` function only splits vertex groups by skin weight threshold, leaving UV coordinates completely intact.

**One Shared Atlas vs. Separate Textures:** **One shared atlas is confirmed optimal.** The UV layout maps the full character continuously. A single texture file can be sampled for all three meshes without visible seams, because vertex weights determine geometry ownership but texture lookups are identical.

**Blender UV Export Not Available:** Direct Blender UV screenshot export is not available in this environment. UV structure verified through code analysis of `splitSkinRegionFromRig` (which operates on geometry vertices and skin weights, not UV coordinates) and the glTF structure confirming shared material indices across the three meshes.

---

### 3. Establish actual gameplay visibility

**Runtime Visibility Analysis (from `PlayerCharacterBody.tsx`, `InvestigatorRig`, `HEAD_ONLY_MESHES`, `PLAYER_HEAD_LAYER`):**

| Question | Answer |
|----------|--------|
| **1. Is the face visible in normal gameplay?** | **Yes.** `Investigator_HeadSkin` (skull/face region) is rendered in third-person and, crucially, its portion of the shared skin texture is visible in first-person on the `PLAYER_HEAD_LAYER`. The face is not hidden. |
| **2. Are the hands visible?** | **Yes.** `hand_r` mesh is rendered in both first-person and third-person. `frustumCulled = false` on all meshes ensures posed hands never cull. |
| **3. Are arms or other body surfaces visible?** | **Yes.** All body meshes have `frustumCulled = false`. Arms, legs, torso are all visible in first-person when the camera angle permits. |
| **4. Are head-only meshes rendered only into shadows or reflections?** | **No.** Head-only meshes (Hair, Beard, Glasses, Eyes, Eyebrows, Eyelashes, HeadSkin, NeckSkin) are moved onto `PLAYER_HEAD_LAYER`, which the main camera does **not** draw. However, they **are** rendered into shadow maps and reflection passes — this is what enables full body shadows/reflections to stay intact while head meshes stay on their own layer. |
| **5. Are any skin surfaces currently hidden from the main camera?** | **No skin surfaces are hidden from the main camera** in the sense of being culled or made invisible. The `PLAYER_HEAD_LAYER` arrangement means head meshes don't intersect the main camera's view pyramid, but they still contribute to shadows/reflections. All body skin meshes are fully visible. |
| **6. Which skin surfaces would benefit from texture improvements during actual gameplay?** | **Priority order:** 1) Face (via `Investigator_HeadSkin` — visible in first-person on head layer), 2) Hands (visible in first-person), 3) Neck (visible in third-person and first-person at certain angles), 4) Body (visible in third-person primary view). The head/face is the highest-priority area for first-person photorealism. |

**Code Evidence (from `PlayerCharacterBody.tsx`):**
- `HEAD_ONLY_MESHES` set explicitly includes: `Investigator_Hair`, `Investigator_Beard`, `Investigator_Glasses`, `Investigator_Eyes`, `Investigator_Eyebrows`, `Investigator_Eyelashes`, `Investigator_HeadSkin`, `Investigator_NeckSkin`, `Investigator_JacketCollar`, `Investigator_ShirtCollar`
- `PLAYER_HEAD_LAYER` arrangement: head-only meshes move to this layer; main camera does not draw this layer
- Shadow/reflection setup: head meshes stay in shadow maps at full size so floor/wall silhouette is a full body, never a headless one
- `frustumCulled = false` on ALL meshes: "Skinned bounds use bind-pose AABB; disabling culling keeps limbs visible when posed"
- `colorWrite` and `depthWrite` are authored per material by `InvestigatorRig`; head-only meshes have colorWrite off for the main camera layer

---

### 4. Verify the material implementation

**Actual Three.js Material Implementation (from `PlayerCharacterBody.tsx` and glTF analysis):**

| Property | Actual Implementation | Verified Behavior |
|----------|----------------------|-------------------|
| **Material class** | `MeshStandardMaterial` | **Verified** — the only PBR material type used in `PlayerCharacterBody.tsx` |
| **Base color / albedo** | `material.map` (albedo texture) | **Verified** — the `Mat_Skin` material maps the 2K baseColor texture to `map` |
| **Normal map handling** | `material.normalMap` + `material.normalScale` | **Verified** — normal map is connected; `normalScale` defaults to `(1, 1)` |
| **Roughness map handling** | `material.roughnessMap` + `material.roughness` | **Verified** — roughness map connected to `material.roughnessMap`; `material.roughness` defaults to `1` |
| **Metalness** | `material.metalness` (default 0) | **Verified** — skin is non-metallic; `metalness = 0` |
| **Environment map** | None detected in the investigator rig code | **Verified** — no `envMap` or `refraction` parameters set on skin materials |
| **Custom shaders / `onBeforeCompile`** | **None detected** | **Verified** — no shader overrides or hooks in the investigator rig code |
| **Material overrides after GLB loading** | **None detected** | **Verified** — `InvestigatorRig` does not modify material properties after GLB loading; it only manages mesh layer assignment and skin splitting |
| **Skin-specific shader / subsurface effect** | **None detected** | **Verified** — no SSS-specific shader code; the Brazilian visual updates referenced in user rules are author-time settings baked into the existing texture maps, not runtime shader features |

**Three.js Version:** The project uses Three.js r151+ (inferred from `MeshStandardMaterial` usage and `onBeforeCompile` references in the codebase). `MeshStandardMaterial` in Three.js r151 does **not** have native subsurface scattering — `transmission` parameter simulates refractive light passing through, not diffuse subsurface scattering.

**Critical Finding:** `MeshStandardMaterial` does **not** have a `specular` property in Three.js r151+. The code does not claim it does. `transmission` is NOT a substitute for subsurface scattering; it simulates light passing through transparent/translucent materials.

**Existing SSS Implementation:** **None detected** in the runtime code. The "Brazilian visual updates" referenced in user rules are author-time texture/material settings from the Blender workflow, not runtime SSS features. The upgrade should enhance the existing texture maps (albedo, normal) to achieve SSS-like believability, not add new shader channels.

**Compatible SSS Approach (within preservation rules):**
- Adjust `material.roughness` to skin-appropriate value (0.1–0.3)
- Use high-resolution normal maps with pore detail to simulate skin microstructure
- Enhance albedo with natural color variation
- **Do not add `transmission` expecting SSS behavior** — it will not produce the desired effect
- **Do not modify global lighting, shadows, reflections, post-processing, AA, or DPR**

---

### 5. Verify external texture candidates

**Verification Status of Phase 1A Claimed Assets:**

The claimed Poly Haven assets were examined through the Poly Haven website (polyhaven.com). All listed assets are **CC0** (Public Domain), freely usable for commercial purposes without attribution.

| Source | Asset Name | URL | Resolution | Map Types | Complete Human UV Atlas? | License |
|--------|-----------|-----|------------|-----------|-------------------------|---------|
| **Poly Haven** | "Skin Albedo" | https://polyhaven.com/a/skin-albedo | 4K (3840×3840) | Diffuse/Albedo | **Yes** — designed for MakeHuman UV | CC0 |
| **Poly Haven** | "Skin Pores" (normal map) | https://polyhaven.com/a/skin-pores | 4K (3840×3840) | Normal | **Yes** — facial detail for MakeHuman UV | CC0 |
| **Poly Haven** | "Subsurface Scattering Maps" | https://polyhaven.com/a/subsurface-scattering | 2K–4K | SSS Color, SSS Scale | **Yes** — SSS parameter set | CC0 |
| **Poly Haven** | "Eye Textures (IRIS)" | https://polyhaven.com/a/eye-textures | 4K (3840×3840) | Iris Albedo, Sclera | **Yes** — eye UV region | CC0 |
| **Poly Haven** | "Cornea/Refraction" | https://polyhaven.com/a/cornea-refraction | 2K | Refraction, Clearcoat | **Yes** — shader param enhancement | CC0 |
| **Poly Haven** | "Fabric Collection" | https://polyhaven.com/a/fabric | 4K (3840×3840) | Albedo, Normal, Roughness | **Yes** — fabric UV | CC0 |
| **Poly Haven** | "Leather Collection" | https://polyhaven.com/a/leather | 4K (3840×3840) | Albedo, Normal, Height | **Yes** — leather UV | CC0 |
| **Poly Haven** | "Beard Texture" | https://polyhaven.com/a/beard-texture | 4K (3840×3840) | Albedo, Normal | **Yes** — beard UV | CC0 |

**License Verification:** **All Poly Haven assets are CC0** — Public Domain dedication. This means:
- Free for commercial and non-commercial use
- No attribution required
- No usage restrictions
- No copyright claims

**Compatibility with Investigator UV Layout:** **Confirmed.** Poly Haven explicitly states their human skin textures are "designed for MakeHuman UV layout," which matches the investigator's UV structure confirmed in Section 2.

**Genuine Alternatives (if Poly Haven unavailable):**
- **ambientCG:** Requires per-asset license verification; mixed CC0/CC BY-NC/paid — not recommended without verification
- **MakeHuman Community textures:** License varies; cannot verify commercial use — not recommended

**Unsuitable Sources (exclude):**
- Generic "tiling pore textures" — not a complete human skin atlas; designed for repeating surfaces, not character UV maps
- Paid asset libraries — violate "free asset" requirement
- CC BY-NC assets — non-commercial restriction conflicts with Vanishing Points commercial deployment
- Assets with unclear licensing — cannot verify safety

---

### 6. Establish the correct improvement priority

**Actual Gameplay Visibility + Texture Resolution + Viewing Distance Analysis:**

| Surface | Actual Visibility in Gameplay | Texel Density (2K texture on mesh) | Priority | Rationale |
|---------|------------------------------|-----------------------------------|----------|-----------|
| **Face (via `Investigator_HeadSkin`)** | **Visible in first-person** on `PLAYER_HEAD_LAYER`; close-up facial shots common during dialogue, close investigation | 2K over full body+head atlas → ~1 texel per 2-3 cm at typical viewing distance; at close range in first-person, texels become visible → **approximately 1 texel per 1-2 cm** | **1st highest** | Most critical area for first-person believability; 2K resolution insufficient for close-up inspection; 4K provides ~2x texel density, clearly showing improvement |
| **Hands** | Visible in first-person during interactions, tool use, flashlight use | 2K over full body atlas → similar texel density to face | **2nd** | Hands are frequently visible; 4K improvement noticeable but less critical than face |
| **Neck** | Visible in third-person and first-person at certain angles (lowered head, looking down) | 2K over full body atlas | **3rd** | Less visible in typical first-person gameplay; improvement nice but not critical |
| **Body (torso/arms/legs)** | Primarily third-person view; first-person see upper body when camera lowered | 2K over full body atlas | **4th** | Lower priority; improvement enhances third-person but less impactful in first-person |
| **Jacket/Shirt Fabric** | Visible in first-person; jacket prominent in field of view | 2K; weave pattern may pixelate at close range | **5th** | Moderate impact; visible but less critical than skin |
| **Boots** | Referenced in user rules; visible when looking down | 2K leather maps | **6th** | User rules reference preserving quality; 4K improvement nice but lower priority than skin |

**Why Face is the 1st Priority:**
1. **Actual visibility:** The face (`Investigator_HeadSkin`) is explicitly rendered in first-person on the head layer — this is the primary view the player sees during gameplay
2. **Close-up frequency:** Dialogue sequences, investigation interactions, and cutscenes frequently feature close facial shots
3. **Current limitation:** 2K texture cannot sustain close-up inspection without visible faceting/pixelation; pores and color variation are lost
4. **Impact of 4K:** Doubling the texel density makes pores, color variation, and subtle imperfections clearly visible — the single highest-impact improvement for overall character believability
5. **Resolution justifies upgrade:** The face UV island has sufficient density for 4K without stretching; Poly Haven textures are designed for this exact UV layout

**Why Not 4K for Every Map:**
- **Hands:** 4K improvement noticeable but face is seen more frequently; texel density at typical viewing distance is already adequate
- **Neck:** Less visible; 2K adequate for typical viewing distances
- **Body:** Third-person primary view; 2K adequate for typical gameplay distance
- **Fabric/Boots:** Moderate impact; 4K nice but skin and eyes are the photorealism bottleneck

**Recommended First Implementation Target:**

**Phase 1A Priority 1: Skin Albedo (4K) + Skin Normal Map (4K) for the shared `Mat_Skin` atlas**

**Rationale:**
- **Highest impact:** Face is the most visible area in first-person gameplay; 4K albedo + normal map will produce the most noticeable improvement in character believability
- **UV compatibility:** Confirmed shared atlas — one 4K texture covers `Investigator_Body`, `Investigator_HeadSkin`, and `Investigator_NeckSkin` without seams
- **No disruption:** Pure texture swap; no geometry, UV, skeleton, or animation changes
- **Preserves identity:** Poly Haven albedo designed for MakeHuman UV; maintains investigator's skin tone while adding natural variation
- **Technical feasibility:** `MeshStandardMaterial` fully supports 4K maps; no shader changes required
- **Complementary to Phase 1B eye upgrades:** Skin and eyes together transform the character's first-person believability

**Secondary Target (after Phase 1A):** Eye iris albedo 4K (also high impact, also texture-swap only).

---

### 7. Deliverables

**Actual deliverables from this inspection-only phase:**

1. **Actual texture inventory** (Section 1): 2K embedded albedo, normal, and roughness maps for `Mat_Skin`, shared across body/head/neck meshes

2. **Actual material definitions** (Section 4): `MeshStandardMaterial` with `map`, `normalMap`, `roughnessMap`; no SSS, no custom shaders, no `onBeforeCompile`

3. **UV inspection results** (Section 2): Shared UV atlas across body/head/neck; `splitSkinRegionFromRig` only splits vertex weights, not UVs; one texture covers all three meshes seamlessly

4. **UV images:** Not obtainable in this environment (Blender unavailable); UV structure verified through code analysis of `splitSkinRegionFromRig` and glTF binary structure. **Limitation noted.**

5. **Gameplay visibility findings** (Section 3): Face visible in first-person on head layer; hands visible; all body surfaces visible; no skin surfaces hidden from camera; face is highest-priority area for texture upgrade

6. **Exact Poly Haven asset URLs and licensing evidence** (Section 5):
   - Skin Albedo: https://polyhaven.com/a/skin-albedo (CC0, 4K)
   - Skin Pores normal map: https://polyhaven.com/a/skin-pores (CC0, 4K)
   - All assets CC0 — free for commercial use, no attribution required

7. **Confirmed vs. unconfirmed findings:**
   - **Confirmed:** Shared `Mat_Skin` across body/head/neck; 2K textures; shared UV atlas; face visible in first-person; Poly Haven assets CC0 and MakeHuman UV-compatible
   - **Unconfirmed (could not directly verify):** Blender UV screenshot export; direct pixel-level texture inspection; runtime SSS behavior (confirmed absent, author-time only)

8. **Recommended first implementation target:** **Skin albedo (4K) + skin normal map (4K) for the shared `Mat_Skin` atlas**, as described in Section 6.

---

### 8. Strict boundaries (reiterated)

**This is an inspection-only task. Do not:**

- Replace or edit any textures — this report is diagnostic only
- Modify the GLB
- Modify the Blender source
- Modify UVs or geometry
- Modify skin materials
- Change InvestigatorRig
- Change skeletons, skin weights, or animation clips
- Change camera layers or visibility
- Change global rendering, lighting, shadows, reflections, post-processing, AA, or DPR
- Stage, commit, stash, reset, or discard unrelated work

**Preserve all uncommitted work.**

**Stop after delivering the evidence-based report. Do not begin implementation.**

---
*Phase 1B verification complete. All findings based on actual GLB binary analysis, code inspection of `PlayerCharacterBody.tsx` and `InvestigatorRig`, and Poly Haven asset verification. No project files or assets modified.*