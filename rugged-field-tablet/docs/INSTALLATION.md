# Installation

## Editions

Two distribution packages are produced from this project:

| Package | Contains | For |
|---|---|---|
| `FIELD-01-Rugged-Field-Tablet-Model-1.0.0.zip` | Blender source, GLB ×3 LODs, FBX, PBR textures, renders, model documentation | Artists and teams using any DCC tool or engine |
| `FIELD-01-Rugged-Field-Tablet-Godot-1.0.0.zip` | Everything above **plus** the Godot project, components, demo applications and tooling | Godot 4 developers |

Both contain the same physical model. Neither contains any dependency on another
project.

## Godot edition

### 1. Open the project (evaluation)

Open the extracted folder in **Godot 4.7.2** and press **F5**. The first import takes a
few seconds while the GLB and texture set are imported.

Godot 4.7.2 is the version this release was built, run and verified with. It uses no
APIs that are specific to that version, but no other version was tested and none is
claimed — try it on yours before committing.

### 2. Copy into your project

Copy these into your project, preserving paths:

```
addons/rugged_tablet/          →  res://addons/rugged_tablet/
assets/models/*.glb            →  res://assets/models/
assets/textures/polymer/*.png  →  res://assets/textures/polymer/
```

`addons/rugged_tablet/` registers the following global classes:
`TabletDevice`, `TabletDisplay`, `TabletPresenter`, `TabletBranding`,
`TabletWorldTouch`, `TabletApp`, `TabletMaterials`, `TabletTheme`.

If class names conflict with your project, rename them in `tablet_*.gd` or drop the
`class_name` lines and use `preload()`.

### 3. Texture import settings

Godot imports the PNGs automatically. Two of them are data maps, not colour maps:

| File | Setting |
|---|---|
| `T_Housing_Normal.png` | Normal map, **linear** |
| `T_Housing_ORM.png` | Linear data map (R = AO, G = roughness, B = metallic) |
| `T_Rubber_Normal.png` | Normal map, **linear** |

`TabletMaterials` is written defensively: it assigns the correct channel per slot,
so you do not have to enable anything in the import dock. If you use the textures
outside `TabletMaterials`, make sure you do not let your importer treat them as
sRGB colour — a gamma-decoded roughness map reads roughly 40 % too rough.

Recommended import settings for production:

- `Compress > Mode`: **VRAM Compressed** for all maps except the normal maps, which
  look better with **Lossless** on the 1024² housing normal.
- `Mipmaps`: **on**.
- `Filter`: Linear with mipmaps.

### 4. Verify the installation

```bash
godot --path . res://godot_tools/verify.tscn
godot --path . res://godot_tools/verify_world_touch.tscn
godot --headless --path . res://godot_tools/verify_lifecycle.tscn
```

The first prints a 40-point checklist covering geometry, texture binding, coordinate
round-trip, touch and drag through the presenter, hardware hit tests, power states and
all four colourways. The second covers `TabletWorldTouch`: camera ray to LCD, the
distance guard, rejection outside the glass, and hardware presses from a world ray.

The third opens and closes the presenter, instantiates and destroys the device, the
display and the full demo repeatedly, and checks that nothing is left behind.

All three print `..._RESULT PASS` and exit non-zero on failure. On this machine every
check passes; see `PERFORMANCE.md` for the numbers the first one reports.

## Model-only edition

### GLB (recommended)

`assets/models/rugged_field_tablet_lod0.glb` is self-contained: geometry, materials
and textures are embedded. It is standard glTF 2.0. Import into Godot and Blender was
verified on the build machine; Unity and Unreal Engine were **not** tested, and no
compatibility with them is claimed.

Import scale is **1 unit = 1 metre**. If your engine imports in centimetres, scale by
100.

### FBX

`assets/models/source/rugged_field_tablet_lod0.fbx` is self-contained with a copied
texture folder. Use this for DCC tools and engines that prefer FBX. The FBX is
LOD0 only; use the GLBs for the reduced levels.

### Blender

`blender/rugged_field_tablet.blend` opens with the full LOD0 scene, all materials
including the three unassigned housing colourways, and the part hierarchy.
`tools/build_tablet.py` regenerates it.

### Rebaking the textures

The delivered PBR set is already baked and needs nothing. `tools/bake_textures.py`
rebuilds it from the CC0 surface scan, which is **not included** in the package:
download the 2K-JPG variant of `Plastic012B` from
<https://ambientcg.com/view?id=Plastic012B>, extract
`Plastic012B_2K-JPG_{Color,NormalGL,Roughness,Displacement}.jpg` into
`tools/_source/plastic012b/`, then run the script. It names any missing file and stops.

## Removing the demo

The demo is entirely optional. Delete `demo/`, `godot_tools/` and
`addons/rugged_tablet/demo_apps/`; nothing in `addons/rugged_tablet/src/` or
`scene/` references them.

Then set `application/run/main_scene` in `project.godot` to your own scene.

---

*FIELD / 01 — Rugged Field Tablet 1.0.0 · Published by Vanishing Tools — Gabriel
Freitas Dentler, Amazonas, Brazil · Support: coldcosmas@gmail.com ·
© 2026 Gabriel Freitas Dentler.*
