# FIELD / 01 — Rugged Field Tablet · Interactive Godot Edition 1.0.0

**Vanishing Tools** · Interactive Godot Edition · USD $29.99
Gabriel Freitas Dentler, publishing as Vanishing Tools · Amazonas, Brazil
Support: coldcosmas@gmail.com · © 2026 Gabriel Freitas Dentler

---

A ruggedised field tablet for Godot: a fully modelled physical device with working
hardware, plus a decoupled touchscreen that hosts **any** Godot `Control` scene as its
display.

This is the **Interactive Godot Edition**. It contains the complete physical model
(GLB, FBX, Blender source, PBR textures) *and* the reusable Godot components, four demo
applications and the verification harness. If you only need the model for another
engine, see the Model Edition — the difference is set out in `docs/EDITIONS.md`.

## Quick start

1. Extract the archive.
2. Open the extracted folder in **Godot 4.7.2** (the only version this release was built
   and verified with; other versions were not tested).
3. Press **F5**.

The tablet opens in a handheld view. Click the screen to use it: drag the map, tap the
tabs, press the physical buttons on the bezel. The bar along the bottom switches
housing colourway, power, glass reflection and backlight.

## What is in the box

```
addons/rugged_tablet/
  src/            reusable components (device, display, presenter, branding, materials)
  scene/          native Godot scenes: the device, the presenter
  demo_apps/      map, documents, equipment status, messages, and the app shell
assets/models/    GLB ×3 LODs (self-contained) and the FBX in source/
assets/textures/  PBR set: 4 albedo colourways, normal, ORM, rubber normal
blender/          editable .blend source
demo/             the demonstration entry scene
docs/             installation, integration, customization, specification, performance
godot_tools/      verification, capture and video-recording harnesses
renders/          product renders, screen captures and the demo video
tools/            the Blender/Python pipeline that regenerates every asset
LICENSES/         full text of the third-party licence the textures derive from
```

## Using it in your own project

Copy these three, preserving paths:

```
addons/rugged_tablet/          ->  res://addons/rugged_tablet/
assets/models/*.glb            ->  res://assets/models/
assets/textures/polymer/*.png  ->  res://assets/textures/polymer/
```

Put `addons/rugged_tablet/scene/tablet_presenter.tscn` under a `CanvasLayer`, then:

```gdscript
presenter.display.set_content(my_control_scene.instantiate())
presenter.present(true)
```

That is the whole integration. The display does not care what your `Control` is, and
the device does not know what is on its screen.

For a tablet that lives in the 3D world instead of filling the screen, instance
`addons/rugged_tablet/scene/rugged_field_tablet.tscn` and add `TabletWorldTouch` with
your camera. Full API and patterns: `docs/INTEGRATION.md`.

## Verify the installation

```bash
godot --path . res://godot_tools/verify.tscn
godot --path . res://godot_tools/verify_world_touch.tscn
godot --headless --path . res://godot_tools/verify_lifecycle.tscn
```

The first prints a 40-point checklist (geometry, texture binding, coordinate
round-trip, touch and drag through the presenter, hardware hit tests, power states,
all four colourways, render cost). The second covers world-space touch. The third
opens and closes the presenter 15 times and instantiates and destroys the device,
display and full demo 25/25/12 times, then verifies that nothing is left behind and
that shutdown prints no resource leaks.

Each prints `..._RESULT PASS` and exits non-zero on failure. All pass under Godot 4.7.2
on the build machine.

## Documentation

| | |
|---|---|
| `docs/INSTALLATION.md` | Import settings, both editions, verifying the install |
| `docs/INTEGRATION.md` | Usage patterns and the full component API |
| `docs/CUSTOMIZATION.md` | Branding, colourways, screen content, motion, extra hardware |
| `docs/TECHNICAL_SPECIFICATION.md` | Dimensions, hierarchy, materials, UV and texture maths, formats |
| `docs/PERFORMANCE.md` | Measured geometry, draw calls, viewport cost and memory |
| `docs/EDITIONS.md` | Model Edition vs Interactive Godot Edition |
| `docs/AI_DISCLOSURE.md` | Exactly which parts were machine-assisted |
| `THIRD_PARTY.md` | Provenance and licence of every included asset |

## Requirements

- **Godot 4.7.2** — the version this release was built, run and verified with. It uses
  no version-specific APIs beyond Godot 4, but no other version was tested and none is
  claimed.
- Forward+ renderer; the material set assumes a PBR renderer.
- No plugins, no add-ons, no external downloads, no other project.
- **Blender 5.3** only if you want to rebuild the model from `blender/` or `tools/`.

## Rebuilding the model and textures

```bash
blender --background --factory-startup --python tools/build_tablet.py
blender --background --factory-startup --python tools/verify_exports.py
```

`tools/bake_textures.py` needs the CC0 surface scans it reads, which are **not
included** in this package. To rebake the texture set: download the **2K-JPG** variant
of `Plastic012B` from <https://ambientcg.com/view?id=Plastic012B> (CC0, no account
needed), extract `Plastic012B_2K-JPG_{Color,NormalGL,Roughness,Displacement}.jpg` into
`tools/_source/plastic012b/`, then run `py -3 tools/bake_textures.py`. The delivered
maps are already baked, so this is only needed to change the palette, resolution or
roughness remap. The script names any missing file and stops.

## Licence

Commercial end-user licence: `LICENSE.md`. Third-party components and full CC0 text:
`THIRD_PARTY.md` and `LICENSES/CC0-1.0.txt`. If you bought this through a marketplace,
that marketplace's licence terms govern your purchase — see section 7 of `LICENSE.md`.

Any Unity, Unreal Engine, Autodesk or Blender trademark is the property of its owner;
this product is not endorsed by or affiliated with those companies. Unity and Unreal
import were not tested and no compatibility is claimed.

---

*Published by Vanishing Tools — Gabriel Freitas Dentler · coldcosmas@gmail.com ·
Amazonas, Brazil · © 2026. Product: FIELD / 01 — Rugged Field Tablet, version 1.0.0.*
