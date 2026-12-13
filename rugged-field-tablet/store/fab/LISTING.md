# Fab — publication kit

**Product:** FIELD / 01 — Rugged Field Tablet · **Publisher:** Vanishing Tools
(Gabriel Freitas Dentler) · **Version:** 1.0.0 · **Support:** coldcosmas@gmail.com

Two listings, because the two editions are different products. Do not merge them: a
buyer looking for a game-ready prop should not have to work out which files are theirs.

> **Fab licensing note — read before filling the form.** Fab content is licensed **only
> under the Fab End User Licence Agreement** selected for the listing; a custom licence
> shipped inside the files does not supersede it. Select **Standard** (Personal tier) and
> do **not** try to impose `LICENSE.md` as the operative licence on this marketplace. The
> `LICENSE.md` in the ZIP is there for direct sales and for buyers who read it; section 7
> of that document already says Fab's terms prevail.

**Files in this folder**

| File | Upload as |
|---|---|
| `FIELD-01-Rugged-Field-Tablet-Model-1.0.0.zip` | Listing A asset file |
| `FIELD-01-Rugged-Field-Tablet-Godot-1.0.0.zip` | Listing B asset file |
| `images/fab_gallery_01..07_*.jpg` | Media gallery, in order |
| `images/fab_cover_1920x1080.jpg` | Listing header / cover |
| `images/fab_thumb_1000x1000.jpg` | Square thumbnail (elsewhere); see note |
| `video/rugged_field_tablet_demo.mp4` | Media gallery video |
| `CHECKSUMS.txt` | Your record, not an upload |

Fab image rules: minimum 1920 × 1080, JPEG or PNG, under 3 MB each, under 25 MB for the
whole 2D gallery — every gallery image here complies (1080p, ≤0.26 MB, ≈1.1 MB total).
Fab thumbnail rule: if the uploader rejects the square, use `fab_cover_1920x1080.jpg`,
which meets the same minimum. Video rule: 1920 × 1080, MP4/MOV/WEBM, ≤300 MB — the
supplied MP4 is 1920 × 1080, 60 fps, 22 s, 6.3 MB.

Upload the ZIP as a `.zip` container. Fab rejects `.rar`, `.7z`, `.gz` and `.tar`.

---

## Listing A — 3D Model Edition

**Price:** USD $14.99 (Personal tier; Fab's minimum is $0.99)
**Licence type:** Standard
**Category:** 3D Models → Props → Industrial (secondary: 3D Models → Props → Electronics)
**Formats:** Blender, GLB, FBX
**AI usage:** see *AI disclosure* below

**Title** (76 characters)

```
FIELD / 01 — Rugged Field Tablet 3D Model, 3 LODs, 4 Colourways
```

**Short description**

```
A 330 mm ruggedised field tablet: machined bezel, EPDM overmoulds, Torx fasteners,
recessed 16:10 display. 37,694 tris at LOD0, three structural LODs, one 1024² PBR
set with four housing colourways. GLB + FBX + Blender source. No baked branding.
```

**Long description** (paste as-is)

```markdown
# FIELD / 01 — Rugged Field Tablet

A field-rated survey tablet modelled for close inspection, not for the middle distance.
Thirty-three centimetres of moulded polymer with a folded metal bezel, EPDM corner
overmoulds, Torx-fastened service panels, rubberised palm rails and a recessed 16:10
display under anti-reflective cover glass.

Every part is a separate, named object. Hide the fasteners, swap a colourway, remove the
service panel — the hierarchy is built to be taken apart.

## What you get

- **Geometry**: 37,694 / 14,654 / 6,582 triangles across three LODs. Reduction is
  structural — arc counts drop, fasteners simplify, small details are omitted — so UVs
  and material assignments are identical at every level and swapping LODs never pops a
  texture.
- **86 named parts** in ten parent groups: housing, display, corners, fasteners, buttons,
  legends, ports, grips, branding, LEDs, rear.
- **11 materials** on one texture set: four housing colourways (graphite, olive drab,
  desert tan, industrial orange), rubber, titanium, machined dark polymer, display liner,
  the LCD face, AR cover glass, legend ink and the branding plate.
- **PBR textures**, 4.4 MB on disk: 4 × 1024² albedo, 1024² tangent normal, 1024² ORM
  (R = AO, G = roughness, B = metallic), 512² rubber normal. Roughly 9 texels per
  millimetre across the device.
- **Formats**: self-contained GLB (geometry, materials and textures in one file), FBX 7.4
  binary with copied and embedded textures, and the editable Blender source with the full
  scene and all four housing materials.
- **Product renders**: hero, front, rear, hardware close-up, screen close-up, the four
  colourways.
- **Build pipeline**: the Python/Blender scripts that generated the model and baked the
  textures. Change a dimension, a palette or a texture resolution and rebuild.

## Scale and orientation

1 unit = 1 metre. glTF is Y-up with +Z out of the screen. Overall 330.0 × 226.5 × 43.5 mm,
measured from the exported files. If your engine works in centimetres, scale by 100.

## Branding

Nothing is branded. The identification plate is a blank decal surface, and the marker
glyphs on the bezel — the power arc, the navigation chevrons — are modelled geometry, so
they survive into any engine with no font or texture dependency.

## Notes

- No collision meshes are included. The documentation gives three approaches with their
  costs.
- No animations are baked; every part is static and independently transformable.
- No fonts are shipped. The demo uses the host machine's system font.
- Textures were derived from a CC0 surface scan (ambientCG Plastic012B,
  https://ambientcg.com/view?id=Plastic012B, CC0 1.0); the full provenance audit and the
  CC0 text ship with the package.
- Verified in Blender 5.3 and Godot 4.7.2. Unity and Unreal Engine were not tested and no
  compatibility is claimed.
```

**Technical information** (required field — paste)

```
Formats: GLB (glTF 2.0 binary, embedded textures), FBX 7.4 binary, Blender .blend.
Scale: 1 unit = 1 metre in GLB; the FBX is centimetre-native. Y-up, +Z out of screen.
Overall dimensions: 330.0 × 226.5 × 43.5 mm. Display active area 280 × 175 mm.
Triangles: 37,694 (LOD0) / 14,654 (LOD1) / 6,582 (LOD2). 86 named mesh parts. 11 materials.
Textures: 4 × 1024² albedo (sRGB), 1024² tangent normal, 1024² ORM (linear), 512² rubber
normal. 4.4 MB.
Dependencies: none. No plugin or engine version required. Blender 5.3 needed only to
rebuild from source; the texture bake additionally needs the CC0 scan from
https://ambientcg.com/view?id=Plastic012B, which is not shipped.
Not included: collision meshes, rigging, animation.
Verified in Blender 5.3 and Godot 4.7.2. Unity and Unreal Engine untested.
```

**Tags**

```
rugged, tablet, field device, industrial, prop, hard surface, pbr, game ready, lod,
military, survey equipment, handheld, electronics, modular
```

**Images**, in order: `fab_gallery_01_hero.jpg`, `02_front`, `03_back`, `04_detail`,
`05_variants`, `06_screen`, `07_screen_map`.

---

## Listing B — Interactive Godot Edition

**Price:** USD $29.99 (Personal tier)
**Licence type:** Standard
**Category:** Game Systems → UI (secondary: 3D Models → Props → Industrial)
**Formats:** Blender, GLB, FBX (plus the Godot project in the ZIP)
**AI usage:** see *AI disclosure* below

**Title** (78 characters)

```
FIELD / 01 — Rugged Field Tablet for Godot, Interactive Touchscreen Device
```

**Short description**

```
The full rugged tablet plus a Godot 4 component set: any Control scene becomes the
screen, real ray-cast touch, hardware buttons, power states, four colourways and four
demo applications. 40-point verification included. Built and verified on Godot 4.7.2.
```

**Long description**

```markdown
# FIELD / 01 — Rugged Field Tablet for Godot

The same 330 mm field tablet, wired up. Drop the presenter into a scene, hand the display
any Godot `Control` scene, and you have a working touchscreen device in about four lines
of code.

```gdscript
presenter.display.set_content(my_ui_scene.instantiate())
presenter.present(true)
```

The device does not know what is on its screen. The display does not know what device it
is in. That separation is the point: the same tablet can run your inventory UI, a map, a
terminal, or four different apps in one session.

## Included

- **`TabletDevice`** — housing colourway, display power (on / dim / off), LED states with
  flash, configurable brightness and glass reflection, hardware button travel and release
  timing, and a full hit-test API for presses on the bezel.
- **`TabletDisplay`** — hosts any `Control` scene in a `SubViewport` at a configurable
  resolution, with a separate design size that content is scaled from. Pointer moves,
  clicks and key events are forwarded into the UI in panel pixels.
- **`TabletPresenter`** — frames the device in a handheld view with its own lighting rig,
  plays an opening/closing animation, converts screen positions into LCD coordinates, and
  releases both viewports when the tablet is closed so an idle device costs nothing.
- **`TabletWorldTouch`** — for a tablet that lives in the 3D world: camera ray to LCD,
  distance guard, hardware presses from a world ray.
- **`TabletBranding`** — renders your product name and serial onto the plate at runtime.
  The shipped model has no baked-in text.
- **`TabletMaterials` / `TabletTheme`** — the material set and a dark instrument UI style,
  both plain Godot resources.
- **Four demo applications** — site map, field manual, equipment status, messages — and the
  shell that switches between them. Replace or delete them.
- **Verification harness** — 40 checks across geometry, texture binding, coordinate
  round-trip, touch and drag through the presenter, hardware hit testing, power states and
  all four colourways, plus a world-touch suite and a lifecycle suite that opens, closes,
  instantiates and destroys the device until it proves nothing is left behind.

## Measured, not estimated

- LCD ↔ screen coordinate round-trip error: **0.00000** in normalised units.
- Offscreen panel at 1280 × 800: **0.75 ms/frame** on an RTX 4050, and **0.48 ms** with
  the buffers released.
- Full demo scene: 267 draw calls, 20,604 primitives.

The performance document states exactly how each figure was taken and what was not
measured.

## Requirements

Godot **4.7.2** — the version this release was built, run and verified with. Forward+
renderer. No plugins, no add-ons, no external downloads, no other project. Other Godot
versions were not tested.

## Notes

- Verified in Godot 4.7.2 and Blender 5.3. Unity and Unreal were not tested and no
  compatibility is claimed, though the same GLB and FBX are in the package.
- The demo resolves an operating-system font at runtime; no font file is shipped.
```

**Technical information**

```
Engine: Godot 4.7.2 (verified). Forward+ renderer. The material set assumes a PBR renderer.
Contents: the full 3D model (GLB ×3, FBX, .blend, PBR set) plus the Godot project,
reusable GDScript components, four demo applications and three verification scenes.
Screen: any Godot Control scene, hosted in a SubViewport; default 1280 × 800, no hard limit.
Display active area 280 × 175 mm.
Dependencies: none. No plugin, add-on or external download.
Textures: 4 × 1024² albedo, 1024² normal, 1024² ORM, 512² rubber normal; 4.4 MB.
Not included: collision meshes, rigging, baked animation, audio, font files.
Verification: 40 asset checks + 6 world-touch checks + lifecycle suite, all passing.
```

**Tags**

```
godot, godot 4, tablet, touchscreen, ui, prop, device, interactive, gdscript,
subviewport, industrial, hud, in-game computer, sci-fi
```

**Images**: gallery 01–07, with `06_screen` first if you prefer the UI to lead.

---

## AI disclosure

Fab asks for AI-usage selection on every listing. The accurate answer:

> Code, documentation and marketplace copy were developed with AI assistance. The 3D
> geometry is procedurally generated and fully parametric from those scripts. The textures
> are derived from a public-domain (CC0) photographic scan and mathematical noise. No
> generative image, texture or 3D model was used.

Full detail ships in `docs/AI_DISCLOSURE.md` inside the package.

## Bundle note

If Fab lets you publish both, cross-link them and say plainly in Listing A: *"The
interactive Godot components are a separate edition, linked on this page."* Do not imply
the Model Edition includes code.

## Pre-publish checklist

- [ ] Licence type **Standard** selected; Personal tier priced $14.99 / $29.99.
- [ ] Professional tier: set deliberately or confirm Fab allows Personal only. *Business
      decision — not set by this kit.*
- [ ] Technical information pasted into the required field (Fab requires dependencies and
      prerequisites to be stated).
- [ ] CC0 source cited with its link (required when public-domain content is used).
- [ ] AI usage selections answered.
- [ ] Gallery images in order, total under 25 MB, each under 3 MB and ≥1920 × 1080.
- [ ] Video attached (1920 × 1080 MP4, ≤300 MB).
- [ ] No Unity or Unreal compatibility claim anywhere in the text.
- [ ] Publisher identity and payout/tax details completed in the Fab seller account
      (not part of this kit — see `RELEASE_READY.md`).
