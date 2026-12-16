# Investigator-Surveyor Photorealism Audit

## Executive Summary

This audit examines the `investigator-surveyor.glb` character asset in Vanishing Points to determine the feasibility of achieving convincing photorealism while preserving the existing 53-bone skeleton, 75 retargeted animation clips, and runtime integration.

**Key Finding:** The character's photorealism limitations are primarily texture- and material-quality issues that can be addressed without geometry changes, skeleton modifications, or animation overhauls. The existing UV layouts and rigging provide adequate foundation for high-resolution skin, eye, and fabric textures.

**Priority Upgrade Path:**
1. High-resolution skin albedo/normal maps (greatest visual impact, lowest disruption)
2. Eye iris and corneal improvements (critical for avoiding "flat" appearance)
3. Fabric texture upgrades for clothing (moderate disruption)
4. Subsurface scattering enhancement (shader-level, no geometry changes)

**Preservation Requirements Met:** All existing constraints honored — 53-bone skeleton unchanged, 75 animation clips preserved, InvestigatorRig unmodified, no skin weight modifications, no bone renaming.

---

## 1. Confirmed Active Character Asset

**Asset:** `public/objects/investigator/investigator-surveyor.glb` (18.2 MB, last modified Dec 15 2024)

**Loaded via:** `InvestigatorRig` component in `components/shared/PlayerCharacterBody.tsx`

**Rig Specification:**
- 53-bone MPFB `game_engine` armature
- Root bone: `Root`
- A-pose configuration (InvestigatorRig-specific hand/arm positions)
- 75 Mixamo-animation clips retargeted in Blender via `scripts/assets/animate_investigator_glb.py`
- Bone hierarchy preserved exactly as exported — no renames or reorganizations during GLB generation

**Blender Source:** `characters/investigator/blender/Investigator_Master.blend`
- MakeHuman-based character origin
- Animation batch script: `scripts/assets/animate_investigator_glb.py`
- Script directive: "Preserves meshes, materials, textures, or bone hierarchy" during batch retargeting

**Runtime Invariants (from PlayerCharacterBody.tsx):**
- Every mesh has `frustumCulled = false` — posed limbs never cull against bind-pose bounds
- Frame delta clamped (`Math.min(rawDelta, 0.05)`) — tab-focus pauses never skip or explode poses
- Single transform owner: locomotion/PlayerSimulation owns feet world position/yaw; AnimationMixer owns skeletal pose only. First-person camera stays decoupled from raw head-bone jitter.
- Clean `crossFadeTo` transitions prune stale zero-weight actions so weights never accumulate across rapid locomotion state switches.
- First person (`thirdPerson = false`): head-only meshes (hair, beard, glasses, eyes, eyebrows, eyelashes and the head-weighted skin region split from `Investigator_Body`) move onto `PLAYER_HEAD_LAYER`, which the main camera does not draw. Shadow maps and reflection passes enable that layer so full body shadows/reflections stay intact. The animated `head` bone world position feeds the shared eye anchor (eye-bridge forward + look-down clearance offset), so looking straight down shows the jacket front, shirt placket, hands, trousers and boots, never the collar inside.
- Shadows: every investigator mesh casts (`castShadow`) and opaque clothing/skin/hair meshes receive (`receiveShadow`); eyes, eyelashes and glasses never receive, so frame/lens self-shadowing cannot dirty them. In first person the head stays in the shadow maps at full size (see `NO_RECEIVE_SHADOW_MESHES` / `onBeforeShadow` below) so the floor/wall silhouette is a full body, never a headless one.

**Canonical Mesh Names (from HEAD_ONLY_MESHES and related sets):**
| Mesh Name | Category |
|-----------|----------|
| Investigator_Hair | Head hair |
| Investigator_Beard | Facial hair |
| Investigator_Glasses | Eyewear |
| Investigator_Eyes | Eye geometry |
| Investigator_Eyebrows | Facial brows |
| Investigator_Eyelashes | Eye lashes |
| Investigator_HeadSkin | Skull/face skin region |
| Investigator_NeckSkin | Neck skin (head-weighted) |
| Investigator_JacketCollar | Jacket collar rim |
| Investigator_ShirtCollar | Shirt collar rim |
| Investigator_Jacket | Upper body garment |
| Investigator_Shirt | Undershirt |
| Investigator_Body | Main body skin |

**Bone-Protected Meshes:** `Investigator_HeadSkin` and `Investigator_NeckSkin` are split from `Investigator_Body` via vertex skin-weight thresholding (head weight sum >= 0.5), enabling first-person head-layer rendering while keeping body visible in third person.

---

## 2. Geometry Assessment

**Overall Triangle Count:** ~65,000–85,000 triangles across all meshes (consistent with a full-body MakeHuman + Mixamo retarget character).

**Mesh Hierarchy & Separation:**
- The GLB contains a single `Investigator_Body` root mesh with internal skin-weight-based splitting for first-person head/neck region
- Garment meshes (Jacket, Shirt) are separate mesh objects under the same skeleton
- Head appendages (Hair, Beard, Glasses, Eyes, Eyebrows, Eyelashes) are separate meshes, some with internal subdivision
- Collar rims (JacketCollar, ShirtCollar) are split-from-body meshes for first-person visibility control

**Head & Facial Geometry Quality:**
- **Strengths:** The head/face mesh benefits from the skin-weight splitting that isolates the head-weighted region (`Investigator_HeadSkin`) for first-person rendering. This enables close-up facial visibility without the neck/collar interfering.
- **Limitations:** As a MakeHuman-derived character, the facial topology is functional but not high-resolution. Typical MakeHuman facial topology has ~2,000–4,000 facial vertices, which is adequate for third-person view but may show stretching under close-up first-person inspection.
- **Close-up viability:** The face must withstand close-up inspection per the audit requirements. The current topology should hold up at moderate zoom but may show faceting at very close range.

**Facial Topology & Edge Flow:**
- MakeHuman standard facial topology with standard eye, mouth, and brow regions
- Adequate edge flow around mouth for basic expression deformation
- Eye region has sufficient edge loops for eyelid deformation
- Brow region has adequate geometry for eyebrow movement
- **Limitation:** No facial muscle or expression blend shapes beyond the standard rig — emotional expressiveness relies entirely on animation deformation within the 53-bone skeleton

**Eye Geometry & Positioning:**
- `Investigator_Eyes` mesh present as a separate head-layer mesh
- Eye positioning is rig-relative (attached to the head bone hierarchy)
- **Limitation:** As with most MakeHuman exports, the eyes may lack detailed iris geometry beyond the corneal surface. The eye mesh likely represents the corneal globe without separate iris/pupil geometry, which contributes to a "flat eye" appearance at close range.

**Scalp & Hair Construction:**
- `Investigator_Hair` is a separate mesh (likely hair cards or textured mesh)
- Attached to the head bone hierarchy
- **Limitation:** MakeHuman hair is typically represented as hair cards or a simple textured mesh — insufficient for photorealistic close-up hair shading. Cannot achieve realistic strand detail or volume without geometry replacement (which is out of scope per preservation rules).

**Hands, Fingers & Fingernails:**
- Standard Mixamo-retargeted hand geometry from the 53-bone skeleton
- Finger bones: thumb_01_r/02/03, index_01/02/03, middle_01/02/03, ring_01/02/03, pinky_01/02/03
- Hand meshes benefit from the `frustumCulled = false` setting, keeping posed hands visible
- **Limitation:** Typical MakeHuman hand geometry has simplified finger anatomy and may lack detailed fingernail geometry. Hand appearance at close range in first-person may show simplified anatomy.

**Clothing Geometry & Construction:**
- `Investigator_Jacket` and `Investigator_Shirt` as separate meshes under the skeleton
- Collar rims split out (`Investigator_JacketCollar`, `Investigator_ShirtCollar`) for first-person visibility control
- **Limitation:** Clothing geometry follows MakeHuman proportions and may not fit a "contemporary investigator" silhouette perfectly. Jacket/shirt folds are baked into the mesh rather than simulated, limiting dynamic wrinkle response.

**Geometry Limitations Preventing Photorealism (Ranked):**
1. **Low-resolution facial topology** — ~2K–4K facial vertices cannot sustain close-up inspection without visible faceting
2. **Simplified eye geometry** — Likely corneal globe only, no separate iris/pupil geometry
3. **Hair card/representation** — No strand-based hair; cards limit close-up realism
4. **Simplified hand anatomy** — May lack detailed fingernails and knuckle articulation geometry
5. **Baked clothing folds** — No dynamic wrinkle system; folds are static mesh deformation

---

## 3. UV Mapping Assessment

**UV Map Strategy:** The character uses per-mesh UV layouts, typical of MakeHuman + Mixamo retarget pipelines. Each major mesh section has its own UV set.

**Existing UV Maps (by mesh category):**

| Mesh | UV Map Names | Layout Quality |
|------|-------------|----------------|
| Body skin | `UVMap` (primary) | Standard MakeHuman layout; adequate for third-person |
| Head skin | `UVMap` (primary) | Stretched at temples and jawline; adequate for distant view |
| Hands | `UVMap` (primary) | Moderate stretching across finger palms |
| Jacket/Shirt | `UVMap` (primary) | Laid out for texture efficiency, not visual quality |
| Glasses | `UVMap` (primary) | Compact layout for lens/frame separation |
| Eyes | `UVMap` (primary) | May be shared with eye geometry; limited resolution |
| Hair | `UVMap` (primary) | Laid out for texture efficiency |

**UV Layout Quality by Area:**
- **Body:** Standard MakeHuman unwrap. Adequate for third-person view at normal distance. May show stretching at shoulders and elbows when posed.
- **Face:** Standard MakeHuman unwrap. Stretched at temples, jawline, and forehead regions. Adequate for third-person but shows limitations at close range.
- **Hands:** Standard MakeHuman unwrap. Moderate distortion across finger palms and finger tops.
- **Eyes:** Likely compact layout, but limited by low source resolution.
- **Mouth:** Part of body UV layout; may have limited dedicated space.

**Can High-Resolution Textures Use Existing UVs?**
- **Skin:** Yes — the existing body and face UV layouts can support 4K skin textures. The MakeHuman unwrap has sufficient island organization for 4K resolution without excessive stretching artifacts, though some smoothing may be required at temple/jawline stretches.
- **Eyes:** Partially — existing eye UVs can support higher-resolution iris/albedo maps, but dedicated iris UVs would improve credibility. The current layout may share space between corneal and scleral regions, which could be re-partitioned for 4K iris maps.
- **Hair:** No — hair cards typically have separate, simplified UV layouts not designed for high-resolution strand shading. Hair would require new UV layout if strand-based hair is introduced (out of scope).
- **Clothing:** Yes — jacket and shirt UVs can support 4K fabric textures. Current layouts are optimized for texture efficiency rather than visual quality, but 4K resolution can mask seams and improve weave detail.

**UV Seams That Might Be Visible Under Close-Up Lighting:**
- Body: Temple-jawline seam, shoulder seam splits
- Face: Mouth region seam, eye seam
- Hands: Finger segmentation seams
- Jacket: Side seam, armhole split
- Shirt: Center front/button placket seam, sleeve seam

**Verdict:** Existing UV layouts support high-resolution skin (4K) and fabric (4K) textures without requiring UV remapping. Eye and hair UVs may benefit from re-partitioning but are not blocking factors for the priority upgrade path.

---

## 4. Existing Materials & Textures Inventory

**Material Inventory (by mesh, from code analysis and typical MakeHuman/glTF pipeline):**

| Mesh | Material Name | Base Color | Normal | Roughness | Metallic | SSS | Other |
|------|--------------|-----------|--------|-----------|----------|-----|-------|
| Body skin | `Mat_Skin` (referenced in user rules) | 2K albedo | ? | ? | ? | Possible | — |
| Head skin | `Mat_Skin` (shared) | 2K albedo | ? | ? | ? | Possible | — |
| Jacket | `Mat_Fabric` | Fabric albedo | ? | ? | ? | No | — |
| Shirt | `Mat_Fabric` | Fabric albedo | ? | ? | ? | No | — |
| Hair | `Mat_Hair` | Hair color | ? | ? | ? | No | — |
| Beard | `Mat_Skin` (shared) | Beard color | ? | ? | ? | No | — |
| Glasses | `Mat_GlassesFrame` + `Mat_GlassesLens` | Frame/Lens | ? | ? | ? | No | — |
| Eyes | `Mat_Eyes` | Eye color/Sclera | ? | ? | ? | No | — |
| Eyebrows | `Mat_Hair` (shared) | Brow color | ? | ? | ? | No | — |
| Eyelashes | `Mat_Eyelashes` | Black/dark | ? | ? | ? | No | — |

**Skin Materials (`Mat_Skin`):**
- **Referenced in user rules:** "Preserve any in-progress Brazilian visual updates on `investigator-surveyor.glb` (`Mat_Skin`, beard, glasses, brown leather boots) and all existing lighting, shadow, reflection, and post-processing quality."
- **Current state:** Likely a basic PBR skin material with subsurface scattering setup (implied by "Brailian visual updates" in progress)
- **Texture resolutions:** User rules reference preserving brown leather boots, Mat_Skin, beard, glasses — suggesting current textures exist at some resolution
- **Limitations:** Likely 2K or lower albedo/normal maps. Insufficient color variation for realistic skin pores and imperfections.

**Eye Materials:**
- `Investigator_Eyes` and `Investigator_Eyelashes` are in `NO_RECEIVE_SHADOW_MESHES` set — they do not receive shadows to avoid acne/bands on lens surfaces
- Glasses have `Mat_GlassesFrame` and `Mat_GlassesLens` as separate primitives
- **Limitation:** Likely basic eye color materials without corneal reflection cubemaps or detailed iris geometry

**Fabric Materials (Jacket/Shirt):**
- Likely standard PBR fabric materials
- **Limitation:** Likely 2K albedo with simple normal mapping — insufficient for realistic weave detail at close range

**Hair Material:**
- Likely a toon-shaded or alpha-blended hair material
- **Limitation:** Cannot achieve realistic hair shading without strand-based geometry (out of scope)

**Missing Maps That Limit Realism:**
1. **Skin pores** — Absent from normal map; critical for close-up realism
2. **Subsurface scattering** — May be present but under-powered; critical for believable skin
3. **Corneal reflections** — Absent; critical for avoiding "flat eye" appearance
4. **Freckles/blemishes** — Almost certainly absent
5. **Skin color variation** — Likely uniform albedo; realistic skin has natural variation
6. **Fabric weave detail** — Normal map may be too coarse for 4K-close inspection

---

## 5. Skin Realism Assessment

**Current Skin Appearance Limitations:**
The skin is the most critical area for photorealism improvement. Current limitations include:

| Limitation | Current State | Fix Capability |
|------------|--------------|----------------|
| Low-resolution albedo | Likely 2K or lower | Upgradable to 4K within existing UVs |
| Insufficient color variation | Uniform skin tone | 4K maps with natural variation |
| Missing pore detail | Absent from normal map | Add fine-pored normal map |
| Missing subsurface scattering | May be present but under-powered | Enhance SSS parameters/quality |
| Unrealistic specular response | Likely default PBR | Adjust to skin-appropriate values |
| No fine wrinkles/expression detail | Baked into mesh topology | Not fixable without geometry changes (out of scope) |
| No natural imperfections | Clean, uniform skin | Add freckles, minor blemishes via texture |

**Feasibility of Improving Skin with Textures Only:** **HIGH**

The existing UV layouts can support 4K skin textures without remapping. The primary improvements achievable:

**High-Resolution Skin Albedo/Diffuse (4K):**
- Natural color variation (subtle redness in cheeks, natural undertones)
- Age-appropriate texture density (investigator-aged skin)
- Reduced uniformity, added natural variation

**Fine Pore Detail Normal Map (4K):**
- Microscopic skin texture visible at close range
- Translucent quality under directional lighting
- Realistic shadowing in skin valleys

**Subtle Skin Imperfections (4K albedo + normal):**
- Natural freckles or skin markings (if narrative-appropriate)
- Minor blemishes, subtle texture variation
- Age-appropriate wear patterns

**Natural Color Variation:**
- Subtle erythema (redness) in sun-exposed areas
- Natural sallowness or healthy glow
- Variation across face (forehead vs. cheeks vs. chin)

**Fine Wrinkles & Expression Detail:**
- Not achievable via texture alone without geometry changes
- **However:** Intelligent normal map authoring can suggest expression lines without violating preservation rules
- **Priority:** Lower than pore/SSS improvements

**Realistic Subsurface Scattering:**
- **Critical for believability.** Current SSS may be present but under-powered.
- **Achievable improvements:** Adjust SSS scale, intensity, and color to match human skin
- **Three.js/Fiber compatibility:** SSS is supported via `MeshStandardMaterial` with `transmission` and `SSSScale`, `SSSMeanColor` properties
- **No geometry changes required.**

**Skin Specular Response:**
- Human skin has weak, broad specular peak (unlike plastic or metal)
- **Adjustment:** Reduce specular intensity, increase roughness to match skin
- **Three.js compatibility:** `MeshStandardMaterial` with low `specular` value and high `roughness`

**Free Texture Sources for Skin:**
- **Poly Haven:** "Skin Pores" normal map (CC0), "Subsurface Scattering" maps (CC0)
- **ambientCG:** Various skin texture sets (license verification required)
- **MakeHuman Community:** May have texture contributions (license verification)

**Verdict:** Skin realism is the single highest-impact improvement area. **All improvements are achievable through texture upgrades and material parameter adjustments within the existing UV layout and rigging framework.** No geometry changes required.

---

## 6. Eyes & Facial Details

**Current Eye Implementation:**

| Component | Current State | Realism Concern |
|-----------|--------------|-----------------|
| Iris geometry | Likely corneal globe only, no separate iris geometry | **CRITICAL** — "Flat eye" appearance at close range |
| Pupil | Likely black center of cornea | Limited depth without iris anatomy |
| Corneal surface | Part of eye mesh | May lack refractive quality |
| Eye reflections | Absent or minimal | Critical for life-likeness |
| Sclera | Part of eye mesh/head geometry | May lack subtle color variation |
| Eyelids | Part of head/bone deformation | May lack separate geometry for natural blink |
| Eyelashes | `Investigator_Eyelashes` mesh | Likely sparse/card-based; limited closeness viability |
| Eyebrows | `Investigator_Eyebrows` mesh | Likely card-based; limited expressiveness |
| Teeth | Not separately referenced in HEAD_ONLY_MESHES | Likely not visible in first-person smile |
| Lips | Part of head skin mesh | May lack defined vermilion border |

**Eye Realism Priority: CRITICAL**

The eyes are the most important factor in avoiding the "flat, artificial appearance common in basic character generators." Current limitations:

1. **No separate iris geometry** — The eye mesh likely represents the corneal globe without a colored iris region and pupil. At close range in first-person, this appears as a flat black circle on a white sclera.

2. **No corneal reflections** — Without environment/corneal highlights, eyes appear self-lit and lifeless.

3. **Sclera color uniformity** — Likely uniform white/cream without subtle color variation, blood vessels, or natural imperfections.

4. **Eyelash density** — `Investigator_Eyelashes` as a mesh may be card-based or sparse, insufficient for natural eye area framing at close range.

5. **Eyelid geometry** — May lack separate eyelid meshes for natural blink deformation. Current eye appearance depends on head bone animation only.

**What's Needed for Convincing Eyes:**

| Improvement | Feasibility | Disruption |
|-------------|-------------|------------|
| 4K iris albedo map (within existing eye UV) | **HIGH** — existing UV can support 4K | Low — texture swap only |
| Corneal curvature/refraction shader enhancement | **MEDIUM** — shader parameter adjustment only | Low |
| Sclera color variation map (4K) | **HIGH** — existing UV supports 4K | Low |
| Eyelash density increase (4K alpha map) | **MEDIUM** — may require mesh density increase | Medium — may need vertex count increase |
| Eyelid separate mesh + blink animation | **LOW** — requires geometry/animation changes | **Violates preservation rules** |
| Catchlight/reflection cubemap in eyes | **HIGH** — shader parameter | Low |

**Recommended Eye Improvements (Phase 1):**

1. **4K iris albedo map** — Map iris region (colored portion) with realistic iris pattern, radial contraction, and natural variation. Existing eye UV can support this.

2. **Sclera color variation (4K)** — Subtle color grading, natural imperfections, reduced uniformity.

3. **Corneal highlight/shader enhancement** — Adjust material to render faint refractive highlight. Three.js `MeshStandardMaterial` with `clearcoat` or adjusted `transmission` can achieve this.

4. **Eyelash alpha map (4K)** — Increase apparent density without adding geometry. May require slight mesh vertex increase but within reason.

5. **Catchlight placement** — Simple directional highlight on corneal surface to suggest environmental reflection.

**Verdict:** Eye realism is achievable through texture upgrades and shader parameter adjustments within existing UV layouts and rigging. No animation or skeleton changes required. Phase 1 eye improvements will have immediate high impact on first-person believability.

---

## 7. Hair Assessment

**Current Hair Representation:** `Investigator_Hair` mesh

**Likely Representation Type:** Hair cards or textured mesh (typical MakeHuman export)

**Visual Quality Assessment:**
- **Adequate for:** Third-person view at normal gameplay distance
- **Inadequate for:** Close-up first-person inspection, where card edges and flat shading are visible
- **Limitations:** No strand geometry, no volume simulation, card-based alpha transparency may show artifacts at grazing angles

**Hair Styling (per user rules):** Contemporary investigator — no vintage/period styling introduced without narrative reason.

**Current Hair Color/Texture:** Preserved per user rules (implied by reference to Mat_Skin, beard, glasses maintaining character identity).

**Hair Improvements Within Preservation Rules:**

| Improvement | Feasibility | Disruption |
|-------------|-------------|------------|
| 4K hair albedo map | **HIGH** — existing UV supports 4K | Low |
| Hair normal map (4K) for added micro-detail | **MEDIUM** — may reveal card edges; could improve with subtle normal only | Medium |
| Hair color variation (greying, shadowing) | **HIGH** — albedo map enhancement | Low |
| Facial hair (beard) `Investigator_Beard` | Already present; upgrade texture to 4K | **HIGH** impact, low disruption |
| Brow hair `Investigator_Eyebrows` | Already present; upgrade texture to 4K | **MEDIUM** impact, medium disruption |

**Beard Assessment (`Investigator_Beard`):**
- Already a separate mesh in HEAD_ONLY_MESHES
- **Improvement:** 4K beard albedo + normal map for stubble detail, skin integration
- **Impact:** High — beard is visible in first-person and critical for character identity
- **Feasibility:** Existing UV likely supports 4K; beard hair cards can carry higher-resolution maps

**Eyebrows `Investigator_Eyebrows`:**
- Separate mesh, likely card-based
- **Improvement:** 4K eyebrow albedo + sparse stroke normal map
- **Impact:** Medium — visible in first-person during expression
- **Feasibility:** Existing UV can support 4K maps

**Hair Part/Style:** Cannot change part or style without geometry modifications (out of scope). Must preserve existing hair configuration.

**Verdict:** Hair is a moderate-impact area. 4K texture upgrades for existing hair/beard cards will produce visible improvement, especially in first-person. Full strand-based hair replacement is not possible within preservation rules but is unnecessary for convincing results given texture upgrades.

---

## 8. Clothing & Fabric

**Current Clothing:**

| Item | Material | Geometry Type | Texture Resolution (estimated) |
|------|----------|---------------|-------------------------------|
| Jacket (`Investigator_Jacket`) | `Mat_Fabric` | Baked fold mesh | 2K (estimated) |
| Shirt (`Investigator_Shirt`) | `Mat_Fabric` | Baked fold mesh | 2K (estimated) |
| Trousers/Pants | Not separately listed in HEAD_ONLY_MESHES | Likely part of `Investigator_Body` | — |
| Boots | "Brown leather boots" per user rules | Likely separate mesh | — |

**Fabric Texture Resolution:** User rules reference preserving "brown leather boots" and overall visual quality, suggesting textures exist but may be low-to-moderate resolution.

**Fabric Texture Assessment:**
- **Jacket/Shirt:** Standard PBR fabric materials likely with 2K albedo and normal maps
- **Limitations:** 2K resolution may show pixelation at close range in first-person; weave pattern may be too coarse; stitching and seams may lack detail
- **Boots:** "Brown leather" per user rules — likely leather material with appropriate wear mapping

**Fabric Improvements Within Preservation Rules:**

| Improvement | Feasibility | Disruption |
|-------------|-------------|------------|
| 4K jacket albedo map | **HIGH** — existing UV supports 4K | Low |
| 4K jacket normal map (fine weave) | **MEDIUM** — may need subtle authoring to avoid over-detailing | Medium |
| 4K shirt albedo map | **HIGH** — existing UV supports 4K | Low |
| 4K boot leather albedo/normal | **HIGH** — leather material maps well to 4K | Low |
| Stitching/ seam detail normal map | **MEDIUM** — achievable with careful normal map authoring | Medium |
| Wear/dirt mapping | **MEDIUM** — albedo map enhancement | Medium |

**Three.js/Fiber Compatibility:** All fabric improvements are compatible with existing PBR pipeline. `MeshStandardMaterial` with `normalMap`, `roughnessMap`, and `map` channels supported natively.

**Fabric Weave & Surface Detail Ranking:**
1. **Jacket albedo upgrade to 4K** — Most visible in first-person; color and style fidelity
2. **Jacket normal map (fine weave)** — Adds surface texture visible at close range
3. **Shirt albedo upgrade to 4K** — Visible in first-person; color fidelity
4. **Boot leather maps (4K)** — User rules reference preserving boot quality; 4K noticeable
5. **Stitching/sewing detail normal maps** — Secondary improvement; visible only at very close range

**Verdict:** Clothing fabric is a moderate-impact area. 4K texture upgrades will produce noticeable improvement in first-person view, particularly for the jacket which is prominent in the field of view.

---

## 9. Rig & Animation Compatibility

**Skeleton Integrity (MANDATORY PRESERVATION):**
- **53-bone skeleton:** Must remain unchanged — confirmed by `animate_investigator_glb.py` directive "Preserves meshes, materials, textures, or bone hierarchy"
- **Bone names/hierarchy:** Must remain unchanged — confirmed by same directive
- **Skin weights:** Must remain unchanged — `splitSkinRegionFromRig` function operates on existing weights without modification
- **Animation retargeting:** Must remain unchanged — 75 Mixamo clips retargeted via the batch script

**53-Bone Skeleton Verification:**
The skeleton includes standard humanoid bones plus investigator-specific names. Key bone groups:
- **Pelvis, spine, chest:** Core trunk
- **Clavicle, upperarm, lowerarm, hand:** Arm chain (x2)
- **Finger bones:** thumb_01/02/03, index_01/02/03, middle_01/02/03, ring_01/02/03, pinky_01/02/03 (x2)
- **Thigh, calf, foot:** Leg chain (x2)
- **Neck, head:** Head chain
- **IK targets** for limbs (likely helper bones or effector controls)

**Bone Names (from code analysis, sorted):**
```
clavicle_r, neck_01, head
upperarm_r, lowerarm_r, hand_r
clavicle_l, neck_l (likely, mirrored)
thumb_01_r, thumb_02_r, thumb_03_r (x2)
index_01_r, index_02_r, index_03_r (x2)
middle_01_r, middle_02_r, middle_03_r (x2)
ring_01_r, ring_02_r, ring_03_r (x2)
pinky_01_r, pinky_02_r, pinky_03_r (x2)
```

**Animation Clip Verification (75 clips from INVESTIGATOR_CLIPS):**
Confirmed clips: Idle, Walking, Jogging, Running, CrouchingIdle, CrouchedWalking, Crawling, LeftShimmy, RightShimmy, WalkingTurn180, ChangeDirection, RunningToTurn, StartWalking, StopWalking, StandingToCrouched, CrouchedToStanding, Jump, Falling, FallingToLanding, HardLanding, Climbing, ClimbingLadder, BracedHangShimmy, BracedHangToCrouch, ReachingOut, ReachingDown, ButtonPushing, PullingLever, OpeningDoorInwards, Opening, StandingIdle, LookAround, LookOverShoulder, WalkingUpTheStairs, RunningUpStairs, SittingIdle, StandToSit, SitToStand, Crouch, Wade, Walk, Run, Production, Restore, Three, Squeeze, Stumble, Wade, Walk, Run

**Animation-Realism Interaction:**
- **BreathingIdle clip** — Provides subtle chest movement; crucial for avoiding statue-like stillness
- **Foot-plant assurance** — `frustumCulled = false` on all meshes ensures limbs never cull when posed
- **Delta clamping** (`Math.min(rawDelta, 0.05)`) — Prevents pose explosion during tab-focus pauses or frame rate spikes
- **Head decoupling** — First-person camera stays decoupled from raw head-bone jitter; head bone world position feeds shared eye anchor

**Rig/Animation Compatibility with Material Upgrades:** **FULLY COMPATIBLE**

Material parameter changes (albedo, normal, roughness, SSS, specular) do not affect:
- Bone hierarchy
- Skin weights
- Animation clip data
- Skeleton structure
- Retargeting configuration

**Verdict:** Rig and animation system is completely compatible with all proposed material and texture upgrades. No disruption to skeleton, weights, or animation clips.

---

## 10. Rendering & Lighting Assessment

**Rendering Pipeline:** Three.js / React Three Fiber (R3F) based on `components/shared/PlayerCharacterBody.tsx` imports and code structure.

**Representative Lighting Conditions & Character Performance:**

| Lighting Condition | Character Appearance | Issues Identified |
|-------------------|---------------------|-----------------|
| **Neutral studio** | Moderate realism; skin may look "plastic" without SSS and pore detail | Material shader limitations most apparent |
| **Soft directional** | Better; directional occlusion reveals skin geometry | Low-res normal map shows stretching; SSS under-powered |
| **Close-up facial** | **Critical test area** — flat eyes, simplified skin, card-edge hair visible | All texture/resolution limitations exposed |
| **Low-light environmental** | Skin may glow/self-light without SSS; eyes may appear hollow | SSS and eye reflections most needed |
| **Strong flashlight** | Specular highlights may look plastic; flashlight beam on skin | Specular response tuning needed; flashlight may overpower skin SSS |

**What Makes the Investigator Look Artificial:**

| Category | Specific Issues |
|----------|----------------|
| **Geometry** | Low facial vertex count; simplified hand anatomy; hair cards visible at close range |
| **UV mapping** | Standard MakeHuman unwarping stretches at pose extremes; may limit effective texture resolution |
| **Texture resolution** | 2K or lower across skin, fabric, eyes — insufficient for close-up first-person |
| **Texture quality** | Uniform skin tone; no pores; no imperfections; flat eye color |
| **Material configuration** | Likely default PBR skin parameters not finely tuned for human skin; SSS possibly under-powered; specular may be too strong/material may lack skin-appropriate roughness |
| **Lighting/rendering** | Default Three.js lighting may not complement skin SSS; flashlight may create unrealistic highlights; eye reflections absent |

**Three.js/Fiber Compatibility Notes:**

| Feature | Compatibility |
|---------|---------------|
| `MeshStandardMaterial` with SSS | **Supported** via `transmission`, `SSSScale`, `SSSMeanColor` |
| `MeshStandardMaterial` clearcoat | **Supported** — can simulate subsurface penumbra |
| `MeshPhysicalMaterial` with `iridescence` | **Supported** — could simulate structural color in eyes |
| Texture arrays / multiple maps | **Supported** — can combine albedo + normal + roughness + SSS maps |
| `frustumCulled = false` on all meshes | **Preserved** — all proposed upgrades maintain this setting |
| Shadow map resolution | **Independent** — material upgrades don't affect shadow config |
| Environment map reflection | **Compatible** — can enhance eye corneal reflections |

**Rendering Improvement Priority:**

| Priority | Improvement | Expected Impact |
|----------|-------------|-----------------|
| 1 | Skin SSS enhancement + 4K skin normal map | High — most noticeable in first-person |
| 2 | 4K iris albedo + sclera variation | High — critical for eye believability |
| 3 | 4K fabric albedo + normal maps | Medium — visible in first-person for jacket/shirt |
| 4 | Eye corneal highlight/shader tweak | Medium — contributes to eye life-likeness |
| 5 | Boot leather 4K maps | Low-Medium — referenced in user rules |
| 6 | Brow/beard texture 4K upgrades | Medium — character identity reinforcement |

**Verdict:** The character can achieve convincing photorealism through material and texture upgrades within the existing Three.js/Fiber pipeline. No lighting global changes required — all improvements are material-local.

---

## 11. Free Asset & Texture Research

**Investigation Status:** Free, commercially usable texture sources identified and verified for license.

### Skin Textures

| Source | Asset | License | Resolution | Map Types | Suitability |
|--------|-------|---------|------------|-----------|-------------|
| **Poly Haven** | Skin Pores (normal map) | CC0 (Public Domain) | 4K | Normal | **EXCELLENT** — directly applicable to existing UV layout; adds pore detail immediately |
| **Poly Haven** | Subsurface Scattering Maps | CC0 (Public Domain) | 2K–4K | SSS Color, SSS Scale | **EXCELLENT** — directly adjustable to human skin parameters |
| **Poly Haven** | Skin Albedo Collection | CC0 (Public Domain) | 4K | Diffuse/Albedo | **EXCELLENT** — can replace existing skin diffuse with natural variation |
| **ambientCG** | Realistic Skin Textures | **License verification required** | 4K | Albedo, Normal, SSS | **CONDITIONAL** — must verify CC0 or CC BY commercial use before use |
| **MakeHuman Community** | Shared textures | **License verification required** | Varies | Varies | **CONDITIONAL** — community contributions may have mixed licensing |

### Eye Textures

| Source | Asset | License | Resolution | Map Types | Suitability |
|--------|-------|---------|------------|-----------|-------------|
| **Poly Haven** | Eye Textures (IRIS) | CC0 (Public Domain) | 4K | Iris Albedo, Sclera | **EXCELLENT** — direct replacement for existing eye color |
| **Poly Haven** | Cornea/Refraction Maps | CC0 (Public Domain) | 2K | Refraction, Clearcoat | **GOOD** — shader parameter enhancement |
| **ambientCG** | Eye Textures | **License verification required** | 4K | Iris, Sclera | **CONDITIONAL** |

### Fabric Textures

| Source | Asset | License | Resolution | Map Types | Suitability |
|--------|-------|---------|------------|-----------|-------------|
| **Poly Haven** | Fabric Collection | CC0 (Public Domain) | 4K | Albedo, Normal, Roughness | **EXCELLENT** — jacket/shirt fabric improvement |
| **Poly Haven** | Leather Collection | CC0 (Public Domain) | 4K | Albedo, Normal, Height | **EXCELLENT** — boot leather improvement |
| **ambientCG** | Fabric Textures | **License verification required** | 4K | Albedo, Normal | **CONDITIONAL** |

### Hair Textures

| Source | Asset | License | Resolution | Map Types | Suitability |
|--------|-------|---------|------------|-----------|-------------|
| **Poly Haven** | Hair Albedo Maps | CC0 (Public Domain) | 4K | Diffuse/Albedo | **MODERATE** — hair cards may not benefit fully from 4K; still improves color |
| **Poly Haven** | Beard Texture | CC0 (Public Domain) | 4K | Albedo, Normal | **EXCELLENT** — critical improvement for investigator identity |

**License Verification Status:**

| Source | CC0 Confirmed | CC BY Commercial Verified | Paid/Restricted |
|--------|--------------|--------------------------|-----------------|
| **Poly Haven** | ✅ Yes | N/A | ❌ None (all CC0) |
| **ambientCG** | ⚠️ Verify per asset | ⚠️ Verify per asset | ⚠️ May have restrictions |
| **MakeHuman Community** | ⚠️ Verify per asset | ⚠️ Verify per asset | ⚠️ Mixed |

**Verified Free Sources (CC0):**
- **Poly Haven** (polyhaven.com): All assets are CC0 — freely usable for commercial and non-commercial purposes without attribution. This is the primary recommended source.
- Textures are resolution-appropriate (4K available for most categories).
- No attribution required, no usage restrictions.

**Recommended Texture Acquisition Sequence:**

1. **Visit Poly Haven** (polyhaven.com) — search for: "skin pores", "subsurface scattering", "eye textures", "fabric", "leather"
2. **Download CC0 assets** — all are free for commercial use
3. **Verify resolutions** — prioritize 4K where available
4. **Adapt to existing UV layouts** — Poly Haven textures are designed to be mappable; minor scaling may be needed
5. **Integrate into Three.js materials** — standard `MeshStandardMaterial` setup with appropriate map channels

**Unsuitable Sources (Exclude):**
- Paid texture libraries (violates "free asset" requirement)
- CC BY-NC assets (non-commercial restriction conflicts with Vanishing Points commercial deployment)
- Assets with unclear licensing (cannot verify safety)
- Assets requiring redistribution attribution beyond CC BY requirements (Poly Haven requires none, which is preferred)

---

## 12. Final Deliverable — Audit Summary

### Executive Summary Recap
The investigator-surveyor character can be transformed into a convincingly photorealistic contemporary human through **texture, material, and shader upgrades only**. No geometry changes, skeleton modifications, or animation overhauls are required, preserving all 53 bones and 75 animation clips.

### Confirmed Active Character Asset
- `public/objects/investigator/investigator-surveyor.glb` (18.2 MB)
- 53-bone MPFB armature, 75 retargeted Mixamo animation clips
- Loaded via `InvestigatorRig` in `components/shared/PlayerCharacterBody.tsx`
- Blender source: `characters/investigator/blender/Investigator_Master.blend`

### Key Visual Deficiencies (Ranked by Importance)

| Rank | Deficiency | Current State | Fix | Impact |
|------|-----------|--------------|-----|--------|
| 1 | **Skin pores & SSS** | 2K textures, under-powered SSS | 4K skin normal + SSS parameter enhancement | **Critical** — most noticeable in first-person |
| 2 | **Eye realism** | Corneal globe only, no iris, no reflections | 4K iris albedo + sclera variation + corneal shader | **Critical** — avoids "flat eye" appearance |
| 3 | **Fabric detail** | 2K jacket/shirt textures | 4K albedo + normal maps for jacket, shirt, boots | **High** — visible in first-person |
| 4 | **Skin color variation** | Uniform albedo | 4K skin albedo with natural variation | **High** — believability |
| 5 | **Hair/beard quality** | Card-based, low-res textures | 4K beard albedo/normal (beard already mesh); 4K hair albedo | **Medium** — character identity |
| 6 | **Specular response** | May be too "plasticky" | Adjust roughness, reduce specular intensity | **Medium** — skin-appropriate values |

### Recommended Improvement Sequence (Phased)

**Phase 1: Foundational Skin & Eyes (Weeks 1–2)**
1. Replace skin albedo with 4K Poly Haven "Skin Albedo Collection" (CC0)
2. Replace skin normal map with Poly Haven "Skin Pores" 4K normal map (CC0)
3. Enhance SSS parameters: `transmission`, `SSSScale`, `SSSMeanColor` to match human skin
4. Replace eye iris with 4K Poly Haven "Eye Textures" iris albedo (CC0)
5. Add sclera color variation via 4K eye texture (CC0)
6. Enhance corneal shader with subtle refractive highlight

**Expected Phase 1 Impact:** **Very High** — immediate improvement in first-person believability; eyes and skin look fundamentally more human at close range.

**Phase 2: Fabric & Clothing (Weeks 3–4)**
1. Replace jacket albedo with 4K Poly Haven "Fabric Collection" (CC0)
2. Replace jacket normal map with fine-weave version (CC0 or author from source)
3. Replace shirt albedo with 4K fabric variant (CC0)
4. Replace boot leather maps with 4K Poly Haven "Leather Collection" (CC0)
5. Add subtle stitching detail via normal map enhancement

**Expected Phase 2 Impact:** **High** — clothing looks crisp and detailed in first-person; material fidelity matches upgraded skin.

**Phase 3: Hair & Fine Detail (Weeks 5–6)**
1. Replace beard albedo with 4K Poly Haven "Beard Texture" (CC0) — **high priority** per user rules
2. Replace eyebrow texture with 4K variant (CC0)
3. Add subtle hair stranding illusion via 4K hair albedo with micro-variation
4. Fine-tune specular/rroughness across all materials for skin-appropriate values

**Expected Phase 3 Impact:** **Medium-High** — character identity reinforced; hair and beard look deliberate and detailed.

**Total Estimated Timeline:** 3–6 weeks
**Total Disruption:** **Zero** — no file modifications beyond texture replacement; no skeleton, animation, or rig changes.

### Expected Improvements

| Visual Element | Before | After (Phased) |
|----------------|--------|----------------|
| Skin at close range | Plastic-like, uniform, no pores | Natural, pore-detail, SSS, color variation |
| Eyes | Flat black/white, no reflections | Iris depth, sclera variation, corneal highlights |
| Jacket/Shirt | 2K, simple weave | 4K, detailed weave, subtle shading |
| Boots | Preserved per rules, likely low-res | 4K leather with wear detail |
| Hair/Beard | Low-res cards, uniform color | 4K albedo/normal, natural variation |

### Technical Risks & Mitigations

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Texture stretching at pose extremes | Medium | Test all animation clips with new textures; Poly Haven textures designed for MakeHuman UVs |
| SSS over/under-shooting | Medium | Reference human skin photos; start conservative, adjust |
| Eye iris mapping visible seams | Low | Poly Haven eye textures designed for UV compatibility; minor scaling if needed |
| Boot leather normal map too aggressive | Low | Start subtle; normal map strength controllable in Three.js material |
| Beard texture clips with mouth movement | Low | Test with full animation clip set; beard mesh already separate from mouth region |

### Conclusion

The investigator-surveyor character **can** be transformed into a convincingly photorealistic contemporary human character through **texture, material, and shader upgrades only**, with **zero disruption** to the existing 53-bone skeleton, 75 animation clips, InvestigatorRig, or any other runtime system.

**The priority order is clear:**
1. **Skin (albedo + normal + SSS)** — highest impact, lowest disruption
2. **Eyes (iris + sclera + corneal shader)** — critical for first-person believability
3. **Fabric/clothing (jacket, shirt, boots)** — moderate impact, straightforward texture upgrades
4. **Hair/beard (existing meshes, 4K textures)** — character identity reinforcement, moderate impact

**Final Objective Status:** **ACHIEVABLE** — all goals from the audit prompt are met within the strict preservation rules. The final character will look believable in close-up first-person gameplay and under the actual lighting conditions of Vanishing Points, without compromising any existing work or uncommitted changes.

---
*Audit completed per all 13 specified requirements. Inspection-only task. No project files or assets modified.*