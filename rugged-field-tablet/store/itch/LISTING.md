# itch.io — publication kit

**Product:** FIELD / 01 — Rugged Field Tablet · **Publisher:** Vanishing Tools
(Gabriel Freitas Dentler) · **Version:** 1.0.0 · **Support:** coldcosmas@gmail.com

itch.io buyers are mostly game developers, and most of them are on Godot, Unity or a
custom engine. Lead with the **Interactive Godot Edition**; publish the Model Edition as
a second project, or as a second download on the same page.

**Files in this folder**

| File | Upload as |
|---|---|
| `FIELD-01-Rugged-Field-Tablet-Godot-1.0.0.zip` | Primary download (Godot Edition) |
| `FIELD-01-Rugged-Field-Tablet-Model-1.0.0.zip` | Second download (Model Edition) |
| `images/itch_cover_630x500.png` | Cover image (315:250) |
| `images/fab_gallery_*.jpg` | Screenshots, in the order below |
| `video/rugged_field_tablet_demo.mp4` | Embedded video |
| `CHECKSUMS.txt` | Your record, not an upload |

itch.io accepts the 47 MB ZIPs without any special handling, requires a 630 × 500 cover
(the supplied PNG is exactly that), and takes screenshots at any reasonable size — the
1080p JPEGs here are fine. Set the video to **embed**, not link.

---

## Interactive Godot Edition (primary page)

**Title**

```
FIELD / 01 — Rugged Field Tablet for Godot
```

**Price:** USD $29.99 — "pay what you want" **off** (this is a commercial asset, not a
donation page).

**Tagline** (~120 characters)

```
A field-rated tablet you can drop into any Godot scene: any Control scene becomes its
screen, with real touch, working buttons and power states.
```

**Classification:** Assets → 3D → Props
**Tags:** `godot`, `3d`, `assets`, `ui`, `scifi`, `prop`, `device`, `tablet`

**Description** (paste as-is)

```markdown
# A tablet that runs your UI

Thirty-three centimetres of ruggedised hardware — folded bezel, EPDM corner overmoulds,
Torx-fastened service panel, recessed 16:10 display — and a screen that will host **any
Godot `Control` scene** you give it.

```gdscript
presenter.display.set_content(my_ui_scene.instantiate())
presenter.present(true)
```

That is the integration. The physical device has no idea what is on its screen, and the
screen has no idea what device it is in. Swap the map for your inventory, your terminal,
your settings menu — the hardware keeps working.

## What is inside

**The model** — 37,694 triangles at LOD0, three structural LODs, 86 named parts, 11
materials, four housing colourways, a 1024² PBR set, GLB + FBX + Blender source.

**The components** — `TabletDevice`, `TabletDisplay`, `TabletPresenter`,
`TabletWorldTouch`, `TabletBranding`, `TabletMaterials`, `TabletTheme`. Global class names,
no plugins, nothing to install.

**The demo** — four working applications (site map, field manual, equipment status,
messages) and the shell that switches between them. Delete them, replace them, or keep
them as a starting point.

**The harness** — 40 automated checks plus a world-touch suite and a lifecycle suite. Run
them after you integrate and you will know whether it still works.

## Things that are actually measured

| | |
|---|---|
| LCD ↔ screen coordinate round-trip error | 0.00000 (normalised) |
| Offscreen panel, 1280 × 800 | 0.75 ms/frame |
| Panel with buffers released | 0.48 ms/frame |
| Full demo scene | 267 draw calls, 20,604 primitives |

The performance document states how each number was taken, and what was not measured.

## What it does not do

- **No collision meshes.** It is a prop; the documentation describes three collision
  approaches and their costs.
- **No baked animation.** Opening, button travel and LED pulses are code, so you can retune
  them freely.
- **No fonts shipped.** Text uses the machine's system font.
- **Not tested in Unity or Unreal.** Godot 4.7.2 and Blender 5.3 round-trips were verified;
  nothing else is claimed.

## Requirements

Godot **4.7.2** — the version this release was built and verified with. Forward+ renderer.
No other project, plugin or download. Other Godot versions were not tested.

## Licence

Commercial end-user licence included: use it in unlimited commercial and non-commercial
products, modify it, no attribution required. You may not resell the asset itself or
include it in another asset pack. Third-party provenance and the CC0 text for the texture
derivatives ship with the package. The full text is `LICENSE.md` in the ZIP; itch.io's own
terms and this page's conditions also apply to your purchase.

## AI disclosure

Code, documentation and this copy were developed with AI assistance. The geometry is
procedurally generated and fully parametric; the textures derive from a public-domain
(CC0) scan and mathematical noise. No generative image, texture or 3D model was used.
```

**Screenshots**, in this order: `fab_gallery_01_hero.jpg`, `fab_gallery_06_screen.jpg`,
`fab_gallery_05_variants.jpg`, `fab_gallery_04_detail.jpg`,
`fab_gallery_07_screen_map.jpg`.

---

## Model Edition (second page)

**Title**

```
FIELD / 01 — Rugged Field Tablet 3D Model, 3 LODs, 4 Colourways
```

**Price:** USD $14.99 — "pay what you want" off.

**Tagline**

```
A 330 mm ruggedised field tablet for close inspection: 86 named parts, three structural
LODs, one PBR set in four colourways. GLB, FBX and Blender source.
```

**Classification:** Assets → 3D → Props
**Tags:** `3d`, `assets`, `props`, `scifi`, `hard-surface`, `pbr`, `game-ready`

**Description:** use the Listing A long description from `store/fab/LISTING.md`, but open
with this line, because itch buyers will ask:

```markdown
> This is the model only. The interactive Godot components — touchscreen hosting, hardware
> buttons, power states, demo apps — are the Godot Edition, linked here. It contains no
> engine code.
```

**Screenshots**: hero, back, detail, variants, application screen.

---

## Page settings

- [ ] Both pages priced, "pay what you want" off.
- [ ] Downloads named per edition with the version in the filename.
- [ ] `LICENSE.md` linked in the description (`THIRD_PARTY.md` mentioned).
- [ ] Release status set to **Released**.
- [ ] Cover image uploaded (630 × 500 supplied).
- [ ] Video embedded, not linked.
- [ ] "AI generated" flag answered: the page states AI-assisted code and procedural
      geometry, no generative art.
- [ ] No Unity/Unreal compatibility claim anywhere in the page text.
- [ ] itch.io account identity, payout and tax details completed (not part of this kit —
      see `RELEASE_READY.md`).
