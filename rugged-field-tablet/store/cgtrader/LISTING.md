# CGTrader — publication kit

**Product:** FIELD / 01 — Rugged Field Tablet · **Publisher:** Vanishing Tools
(Gabriel Freitas Dentler) · **Version:** 1.0.0 · **Support:** coldcosmas@gmail.com

CGTrader is a model marketplace first. Lead with the **Model Edition**; list the Godot
Edition separately only if you want to carry a code product there, and make the
difference unmissable in the first line of the description.

> **CGTrader licensing note.** CGTrader products are licensed under the **CGTrader
> licence you select for the listing** (Royalty Free for commercial use, or Editorial for
> non-commercial). Select **Royalty Free** and do not attempt to substitute `LICENSE.md`
> as the operative licence. Section 7 of `LICENSE.md` already states that the marketplace's
> terms prevail.
>
> From 15 May 2026, standard CGTrader listings are no longer eligible for AI-training
> licensing; buyers needing that must go through a CGTrader enterprise agreement. The
> listing's AI disclosure below is unaffected.

**Files in this folder**

| File | Upload as |
|---|---|
| `FIELD-01-Rugged-Field-Tablet-Model-1.0.0.zip` | Model file (all formats in one archive) |
| `FIELD-01-Rugged-Field-Tablet-Godot-1.0.0.zip` | Only if you list the Godot Edition here |
| `images/cgtrader_cover_1200x900.jpg` | Cover |
| `images/cgtrader_square_2048.jpg` | Square upload |
| `images/fab_gallery_01..07_*.jpg` | Preview images |
| `video/rugged_field_tablet_demo.mp4` | Preview video, if your tier supports it |
| `CHECKSUMS.txt` | Your record, not an upload |

CGTrader requires textures and scenes packed into a single `.zip` or `.rar` archive, which
is exactly what these ZIPs are: the archive holds `assets/models/`, `assets/textures/`,
`blender/`, `docs/`, `renders/` and `tools/` in a clear hierarchy. Its FBX rule — **binary
FBX, version 7100 or later** — is satisfied (binary FBX 7.4).

---

## Model Edition

**Price:** USD $14.99
**Licence type:** Royalty Free
**Category:** 3D Models → Electronics → Computers
**Secondary category:** 3D Models → Props → Other

**Title** (~100 characters allowed)

```
FIELD / 01 Rugged Field Tablet | 37k tris, 3 LODs, 4 Colourways, PBR, GLB FBX Blend
```

**Description** (paste as-is)

```markdown
A ruggedised field tablet modelled for close inspection: 330 mm of moulded polymer with a
folded metal bezel, EPDM corner overmoulds, Torx-fastened service panels, rubberised palm
rails and a recessed 16:10 display under anti-reflective cover glass.

Every component is a separate, named object, so the device can be taken apart, restyled or
partially hidden without editing geometry.

## Geometry

| LOD | Meshes | Triangles | Use |
|---|---|---|---|
| LOD0 | 86 | 37,694 | Hero, close inspection |
| LOD1 | 68 | 14,654 | Mid distance |
| LOD2 | 41 | 6,582 | Background props |

LOD reduction is structural, not decimated: cross-section arc counts fall from 96 to 48 to
32, fasteners simplify from Torx heads to cylinders, and the smallest details are omitted.
UVs and material assignments are identical at every level, so swapping LODs never causes a
texture pop. Shading is flat and faceted, matching the design's folded-metal and
moulded-polymer look.

## Materials and textures

Eleven materials on one PBR set:

- 4 × 1024² base colour — graphite, olive drab, desert tan, industrial orange
- 1024² tangent normal
- 1024² ORM (R = ambient occlusion, G = roughness, B = metallic)
- 512² rubber micrograin normal

4.4 MB on disk. Texel density is roughly 9 texels per millimetre across the device. The ORM
packing is the glTF convention, so the maps drop into any PBR workflow. Normal and ORM maps
are linear; only the base colour maps are sRGB.

## Formats

- **GLB** — glTF 2.0 binary, self-contained: geometry, materials and textures in a single
  file. Three LODs.
- **FBX** — 7.4 binary (version 7400, above CGTrader's 7100 minimum), centimetre-native,
  textures copied next to the file and embedded. LOD0.
- **Blender** — `.blend` with the full LOD0 scene, the part hierarchy and all four housing
  materials, three of them unassigned.

Scale is 1 unit = 1 metre in GLB. Y-up, +Z out of the screen. Overall dimensions
330.0 × 226.5 × 43.5 mm, measured from the exported files. Display active area 280 × 175 mm.

## Also included

- Product renders: hero, front, rear, hardware close-up, screen close-up, the four
  colourways.
- The Python/Blender pipeline that generated the geometry and baked the textures, so the
  asset is reproducible rather than a one-off export.
- A 22-second 1080p60 demonstration showing the same asset driven live.
- Documentation: technical specification, installation, editions, AI disclosure, licence,
  third-party provenance audit.

## Notes

- No collision meshes. Three approaches with their costs are documented.
- No rigging, no animation; every part is static and independently movable.
- No branding is baked in. The identification plate is blank and the bezel glyphs are
  geometry.
- No fonts are shipped.
- Textures derive from a CC0 surface scan (ambientCG Plastic012B, CC0 1.0); provenance and
  the CC0 text ship with the package.
- Verified in Blender 5.3 and Godot 4.7.2. Not tested in Unity or Unreal Engine; no
  compatibility is claimed.
```

**Tags**

```
tablet, rugged, industrial, field, survey, prop, device, sci-fi, pbr, game ready,
low poly, lod, hard surface, electronics, military
```

**Model form fields**

| Field | Value |
|---|---|
| Polygons | 37,694 (LOD0) |
| Vertices | see `assets/models/counts.txt` in the archive |
| Textures | Yes |
| Materials | Yes |
| UV mapping | Yes, non-overlapping |
| Rigged | No |
| Animated | No |
| Low-poly | Yes (LOD2, 6,582 tris) |
| PBR | Yes (metalness/roughness, ORM packed) |
| File formats | GLB, FBX, BLEND |
| AI usage | AI-assisted code and procedural geometry; no generative imagery |

**Images** (CGTrader picks the first as the cover):

1. `cgtrader_cover_1200x900.jpg`
2. `fab_gallery_01_hero.jpg`
3. `fab_gallery_02_front.jpg`
4. `fab_gallery_03_back.jpg`
5. `fab_gallery_04_detail.jpg`
6. `fab_gallery_05_variants.jpg`
7. `fab_gallery_06_screen.jpg`
8. `fab_gallery_07_screen_map.jpg`

---

## Interactive Godot Edition (only if you carry it here)

**Price:** USD $29.99 · **Licence:** Royalty Free
**Category:** 3D Models → Electronics → Computers

**Title**

```
FIELD / 01 Rugged Field Tablet for Godot 4 | Interactive Touchscreen + Demo Apps
```

Open the description with:

> This listing is the **Interactive Godot Edition**. It contains the full 3D model *and*
> the Godot 4 components, demo applications and verification harness. If you only need the
> model for Blender or another engine, the Model Edition is a separate listing.

Then use the Godot-edition description from `store/fab/LISTING.md` (Listing B), replacing
"Godot 4.7.2 verified" wording as written there.

---

## Upload checklist

- [ ] Royalty Free licence selected.
- [ ] Single archive uploaded per edition, textures and scenes inside it.
- [ ] FBX confirmed binary, version 7100+ (this release is 7400).
- [ ] Cover 1200 × 900 and the 2048² square both uploaded.
- [ ] "Textures included" and "PBR" flags set.
- [ ] Preview video uploaded if your tier supports it.
- [ ] AI usage field answered.
- [ ] No Unity/Unreal compatibility claim in the description.
- [ ] Seller payment agreement and Hyperwallet account activated (required before any
      upload can be published — see `RELEASE_READY.md`).
