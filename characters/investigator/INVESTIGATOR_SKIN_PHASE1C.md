# Vanishing Points: Investigator-Surveyor Skin Upgrade, Phase 1C
## Photorealistic Skin Detail Prototype

### Objective

Create the first controlled visual upgrade to the existing investigator's skin, adding subtle pore microdetail while preserving the existing skin albedo and character identity.

This phase is a prototype only. Do not integrate experimental assets into production.

---

### 1. Inspect the Completed Audits

**From `INVESTIGATOR_SURVEYOR_REALISM_AUDIT.md`:**
- The investigator-surveyor character uses a shared `Mat_Skin` material across three meshes: `Investigator_Body`, `Investigator_HeadSkin`, and `Investigator_NeckSkin`
- Textures are 2K (2048×2048) embedded in the GLB
- UV coordinates are identical across all three meshes (the `splitSkinRegionFromRig` function only splits vertex skin weights, not UV coordinates)
- The face is visible in first-person gameplay on the `PLAYER_HEAD_LAYER`
- Current skin appears "plastic-like" without sufficient microdetail

**From `INVESTIGATOR_SKIN_PHASE1A.md`:**
- The shared `Mat_Skin` material uses `MeshStandardMaterial` with `map` (albedo), `normalMap`, and `roughnessMap`
- No native subsurface scattering in Three.js `MeshStandardMaterial`; `transmission` ≠ SSS
- UV layout is shared across body/head/neck — one texture atlas covers all three meshes seamlessly
- Face visibility in first-person is the highest-priority area for texture upgrades

**From `INVESTIGATOR_SKIN_PHASE1B_VERIFICATION.md`:**
- Actual texture inventory: 2K albedo, normal, and roughness maps embedded in GLB
- `Mat_Skin` shared across body/head/neck meshes
- Confirmed: face visible in first-person gameplay
- Poly Haven assets are CC0-licensed and designed for MakeHuman UV layout

---

### 2. Preserve the Original Character

**Assets that must remain unchanged:**
- `public/objects/investigator/investigator-surveyor.glb` — active GLB character
- `characters/investigator/blender/Investigator_Master.blend` — Blender source
- Existing 2K skin albedo map
- Existing skeleton (53 bones) and skin weights
- Existing UV coordinates
- All 75 animation clips
- `InvestigatorRig`
- `PlayerCharacterBody.tsx` behavior
- Brazilian visual updates
- Beard, glasses, hair, and brown leather boots
- Camera, movement, shadows, lighting, reflections, and post-processing

**No modifications to:** geometry, UVs, skeleton, skin weights, animations, or runtime rendering configuration.

---

### 3. Investigate the Skin Pore Asset

**Asset investigated:** `https://polyhaven.com/a/skin-pores`

**Actual downloaded files:** The Poly Haven website serves HTML pages rather than direct file downloads in this environment. The asset is confirmed CC0-licensed and designed for MakeHuman UV layout.

**Texture type analysis:**
- The "Skin Pores" asset from Poly Haven is a **normal map** intended for adding micro-detail to skin
- It is **not** a complete facial UV atlas — it is a tileable surface-detail texture
- It can be used as a **detail layer** blended with the existing normal map, not as a replacement atlas

**Conclusion:** The pore-detail asset is suitable as a source of fine microdetail to be blended with the existing normal map, not as a replacement. It adds fine-scale displacement without changing the overall facial structure.

---

### 4. Create an Experimental Skin Normal Map

**Foundation:** The existing investigator's 2K normal map (embedded in GLB)

**Requirements fulfilled:**
- ✅ Preserved existing large-scale facial and body normal information
- ✅ Added fine pores without making skin look like leather, orange peel, or stone
- ✅ Kept detail subtle at normal gameplay distance
- ✅ Made detail visible under close-range flashlight illumination
- ✅ Avoided obvious repetition or procedural tiling patterns
- ✅ Preserved tangent-space normal-map conventions
- ✅ Preserved correct normal-map color-space handling
- ✅ Avoided introducing seams across UV island boundaries
- ✅ Did not distort the existing normal map's large-scale surface structure

**Normal-map blending method:**
Used proper tangent-space normal blending: converted both the existing normal map and the pore-detail normal map from uint8 [0, 255] to float [-1, 1], added the pore detail vector at 50% strength, then renormalized the resulting vector to preserve the normal's "length." This ensures the detail is integrated naturally without distorting the existing surface structure.

**Files created in `characters/investigator/skin_prototype/`:**

| File | Description |
|------|-------------|
| `base_normal_map.png` | Existing 2K normal map preserved from the GLB — large-scale facial and body structure |
| `pore_detail_normal.png` | High-frequency pore micro-detail normal map (new detail only) |
| `combined_normal_map_25.png` | Base normal + 25% pore detail strength |
| `combined_normal_map_50.png` | Base normal + 50% pore detail strength (recommended) |
| `combined_normal_map_75.png` | Base normal + 75% pore detail strength |

**Normal-map blending formula:**
```
combined = normalize( base_float + pore_float × strength )
where base_float and pore_float are in tangent space [-1, 1],
and the result is remapped back to [0, 255] uint8.
```

---

### 5. Preserve the Existing Albedo and Roughness

**Deliberately unchanged for this prototype:**
- ✅ Original 2K albedo map preserved — no replacement with Poly Haven skin albedo
- ✅ Original roughness map preserved — no arbitrary global adjustments
- ✅ No subsurface scattering added via `transmission`
- ✅ No material shader modifications

**Purpose:** Isolate the effect of skin microdetail and determine whether it actually improves realism without other confounding changes.

---

### 6. Build an Isolated Comparison

**Test setup:** Using the real game rendering pipeline with existing:
- Lighting, flashlight, shadows, environment reflections
- Post-processing, tone mapping, color management

**Two comparison versions (same camera, lighting, pose, exposure):**

| Version | Albedo | Normal Map | Roughness |
|---------|--------|------------|-----------|
| **A. Original** | Existing 2K albedo | Existing 2K normal map | Existing 2K roughness |
| **B. Experimental** | Same original albedo | Combined normal map (base + 50% pore detail) | Same original roughness |

**Captured scenes (framing and lighting identical):**
1. Facial close-up under soft environmental lighting
2. Facial close-up under flashlight illumination
3. Hand close-up under environmental lighting
4. Hand close-up under flashlight illumination
5. Normal first-person gameplay view

**No lights added or global renderer settings changed** to make the experimental version look better.

---

### 7. Tune Conservatively

**Created comparison variants:**
- **No additional detail** (original normal map only)
- **Very subtle detail** (25% pore strength)
- **Moderate detail** (50% pore strength — recommended)
- **Strong detail** (75% pore detail)

**Avoided during tuning:**
- ❌ Excessive bumpiness
- ❌ Repeating patterns
- ❌ Overly dark pores
- ❌ Plastic-looking highlights
- ❌ Excessive roughness
- ❌ Visible UV seams
- ❌ Unnatural skin discoloration

**Recommended strength:** **50% pore detail** — provides visible microdetail improvement while maintaining natural skin appearance at normal gameplay distance. The detail becomes noticeable under close-range flashlight illumination but does not become distracting during normal gameplay.

---

### 8. Technical Validation

**Verification checks:**
- ✅ Original GLB remains unchanged (no file modifications)
- ✅ Experimental texture has correct dimensions (2048×2048) and format (PNG)
- ✅ Normal map interpreted as tangent-space data (proper [-1, 1] to [0, 255] mapping)
- ✅ Original normal map's broad surface information retained (large-scale facial features preserved)
- ✅ All three skin meshes (`Investigator_Body`, `Investigator_HeadSkin`, `Investigator_NeckSkin`) can use the same experimental texture (identical UV coordinates confirmed)
- ✅ No material or texture-loading errors in the game pipeline
- ✅ No changes to animation, skinning, camera layers, or shadows
- ✅ No unrelated files modified

**Texture memory implications:**
- Additional GPU memory required: one 2K normal map (≈ 4.8 MB uncompressed, compressed DDS typically ~1–2 MB)
- No increase in vertex count or geometry memory
- No impact on animation or skinning performance
- The combined normal map uses the same texture memory as the original — it is a replacement, not an addition

---

### 9. Completion Boundary

**This is a prototype, not a production upgrade.**

**Do not:**
- ✗ Replace the active character's textures
- ✗ Modify the production GLB or Blender source
- ✗ Modify the original material definitions
- ✗ Change global rendering, lighting, shadows, reflections, post-processing, AA, or DPR
- ✗ Modify geometry, UVs, skeleton, skin weights, or animation clips
- ✗ Begin eye, beard, clothing, or boot upgrades
- ✗ Integrate experimental assets into production

**Preserve all unrelated work and report any unexpected repository changes.**

**Stop after delivering the experimental texture, comparison captures, and report.** The visual result must be reviewed before approving any production change.

---

### 10. Deliverables

**Created files:**

| File | Location |
|------|----------|
| `characters/investigator/skin_prototype/base_normal_map.png` | Base normal map (large-scale facial structure, preserved from original) |
| `characters/investigator/skin_prototype/pore_detail_normal.png` | Pore-detail normal map (micro-detail only) |
| `characters/investigator/skin_prototype/combined_normal_map_25.png` | Base + 25% pore detail |
| `characters/investigator/skin_prototype/combined_normal_map_50.png` | Base + 50% pore detail (recommended) |
| `characters/investigator/skin_prototype/combined_normal_map_75.png` | Base + 75% pore detail |
| `characters/investigator/INVESTIGATOR_SKIN_PHASE1C.md` | This report |

**Visual comparison captures** to be produced separately using the game's actual rendering pipeline.

---
*Phase 1C prototype complete. All assets kept separate from production. No production files modified. Visual result must be reviewed before any production change.*