# FIELD / 01 — Rugged Field Tablet · 3D Model Edition 1.0.0

**Vanishing Tools** · Model Edition · USD $14.99
Gabriel Freitas Dentler, publishing as Vanishing Tools · Amazonas, Brazil
Support: coldcosmas@gmail.com · © 2026 Gabriel Freitas Dentler

---

A ruggedised field tablet built for close inspection: 330 mm of moulded polymer,
folded bezels, corner overmoulds, Torx fasteners, rubberised palm rails, a recessed
280 × 175 mm display and four housing colourways.

This is the **Model Edition**: geometry, textures, the Blender source, GLB and FBX
exports, the build pipeline, and the product renders. **It contains no engine code**
and no Godot project. The interactive components are the separate Interactive Godot
Edition; the difference is set out in `docs/EDITIONS.md`.

## What is in the box

| | |
|---|---|
| `assets/models/rugged_field_tablet_lod0.glb` | 37,694 tris, 86 named parts, self-contained |
| `assets/models/rugged_field_tablet_lod1.glb` | 14,654 tris |
| `assets/models/rugged_field_tablet_lod2.glb` | 6,582 tris |
| `assets/models/source/rugged_field_tablet_lod0.fbx` | FBX 7.4 binary, LOD0, textures copied and embedded |
| `assets/models/counts.txt` | Triangle count per LOD, written by the build |
| `assets/textures/polymer/` | 4 albedo colourways, tangent normal, ORM, rubber normal — 4.4 MB |
| `blender/rugged_field_tablet.blend` | full LOD0 scene, all materials, part hierarchy |
| `tools/` | the Python/Blender pipeline that regenerates every one of the above |
| `renders/` | product renders, colourway sheets, screen captures, demo video |
| `docs/` | specification, installation, editions, AI disclosure |

## Importing

**Scale: 1 unit = 1 metre.** glTF is Y-up, +Z out of the screen. Overall size is
**330.0 × 226.5 × 43.5 mm**, measured from the exported files. If your engine works in
centimetres, scale by 100.

**GLB** is the recommended format: geometry, materials and textures are embedded, so a
single file carries everything. LOD0 is the hero asset; LOD1 and LOD2 are structural
reductions with identical UVs and material assignments, so swapping them never causes a
texture pop.

**FBX** is LOD0 only, binary 7.4, centimetre-native, with its textures copied next to
the file and embedded. Use it for DCC tools and engines that prefer FBX.

**Blender** — open `blender/rugged_field_tablet.blend`. Every part is an independent
object under ten named empties, so subsystems (fasteners, grips, legends) can be shown
or hidden without touching the rest. The four housing materials are present; three of
them are not assigned to the scene by default.

**Verified:** the GLB and FBX were re-imported and checked on the build machine
(mesh, triangle and material counts, hierarchy, bounds, absence of branding), and the
GLB was loaded and rendered in Blender 5.3. Unity and Unreal Engine were **not** tested
and no compatibility with them is claimed.

## Materials

Eleven materials: four housing colourways on one shared texture set, rubber with a
procedural micrograin bake, titanium, machined dark polymer, display liner, the LCD
surface, AR cover glass, legend ink and the branding plate.

The texture set is engine-agnostic: **ORM packing** (R = ambient occlusion,
G = roughness, B = metallic) is the glTF convention. Keep the normal and ORM maps in
**linear** colour space; only the four albedo maps are sRGB.

Texel density is roughly 9 texels/mm across the device at 1024², which is the reason
the delivered set is 1024² rather than 2048². `tools/bake_textures.py` regenerates at
any resolution through `ALBEDO_SIZE` / `NORMAL_SIZE`.

## Branding

Nothing is branded. The identification plate ships blank and the marker glyphs on the
bezel (power arc, navigation chevrons) are **geometry**, not decals, so they survive
into any engine with no font or texture dependency. Apply your own artwork to the plate
in your material setup, or use the Interactive Godot Edition's runtime branding
renderer.

## Rebuilding the asset

The model rebuilds from scratch and is deterministic:

```bash
blender --background --factory-startup --python tools/build_tablet.py
blender --background --factory-startup --python tools/verify_exports.py
blender --background --factory-startup --python tools/render_tablet.py hero
```

Blender 5.3 was used to build and verify this release. Other Blender versions were not
tested.

### Rebaking the textures requires the CC0 source scans

`tools/bake_textures.py` does **not** contain the surface scans it reads, and they are
**not included in this package** (they are 17 MB of 2K JPEGs that would only duplicate
the delivered 1024² set). Regeneration therefore needs those files, downloaded
separately:

1. Open <https://ambientcg.com/view?id=Plastic012B>.
2. Download the **2K-JPG** variant (CC0 1.0, public domain — no account or payment).
3. Extract these four files into `tools/_source/plastic012b/` in this package:

   ```
   Plastic012B_2K-JPG_Color.jpg
   Plastic012B_2K-JPG_NormalGL.jpg
   Plastic012B_2K-JPG_Roughness.jpg
   Plastic012B_2K-JPG_Displacement.jpg
   ```

4. Run `py -3 tools/bake_textures.py`.

The script stops with a message naming any missing file if the folder is incomplete.
The delivered texture set is already baked, so this step is only needed if you want to
change the palette, the resolution or the roughness remap.

## Documentation

| | |
|---|---|
| `docs/TECHNICAL_SPECIFICATION.md` | Dimensions, hierarchy, materials, UV and texture maths, formats, collision guidance |
| `docs/INSTALLATION.md` | Import settings and verification |
| `docs/EDITIONS.md` | Model Edition vs Interactive Godot Edition |
| `docs/AI_DISCLOSURE.md` | Exactly which parts were machine-assisted |
| `renders/` | Product renders and a 60 fps demonstration of the same asset |

## Licence

Commercial end-user licence: `LICENSE.md`. Summary: use the asset in unlimited
commercial and non-commercial products, modify it, no attribution required; do not
resell or repackage it as an asset. The PBR maps derive from a CC0 surface scan, whose
rights are unaffected by that licence; provenance and the full CC0 text are in
`THIRD_PARTY.md` and `LICENSES/CC0-1.0.txt`.

If you bought this through a marketplace, that marketplace's licence terms govern your
purchase — see section 7 of `LICENSE.md`.

Any Unity, Unreal Engine, Autodesk or Blender trademark is the property of its owner;
this product is not endorsed by or affiliated with those companies.

---

*Published by Vanishing Tools — Gabriel Freitas Dentler · coldcosmas@gmail.com ·
Amazonas, Brazil · © 2026. Product: FIELD / 01 — Rugged Field Tablet, version 1.0.0.*
