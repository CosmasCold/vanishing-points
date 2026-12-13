# FIELD / 01 — Rugged Field Tablet

**Vanishing Tools** · commercial 3D asset · version 1.0.0
Gabriel Freitas Dentler, publishing as Vanishing Tools · Amazonas, Brazil
Support: coldcosmas@gmail.com · © 2026 Gabriel Freitas Dentler

---

A self-contained ruggedised field tablet: a physically modelled device with working
hardware, a decoupled touchscreen that hosts **any** Godot `Control` scene, and four
demonstration applications. No gameplay systems, no fictional branding, no dependency
on any other project.

Two editions, same physical model:

| | Model Edition | Interactive Godot Edition |
|---|---|---|
| Package | `FIELD-01-Rugged-Field-Tablet-Model-1.0.0.zip` | `FIELD-01-Rugged-Field-Tablet-Godot-1.0.0.zip` |
| Price | USD $14.99 | USD $29.99 |
| Contains | GLB ×3 LODs, FBX, `.blend`, PBR set, renders, build pipeline | all of that **plus** the Godot project, components, demo apps and harness |
| For | any DCC tool or engine | Godot 4 (verified on 4.7.2) |

Full comparison: [docs/EDITIONS.md](docs/EDITIONS.md).

```
├─ assets/          GLB ×3 LODs, FBX source, PBR texture set
├─ addons/rugged_tablet/
│   ├─ src/         reusable components (device, display, presenter, branding…)
│   ├─ scene/       native Godot scenes
│   └─ demo_apps/   map, documents, equipment status, messages + shell
├─ blender/         editable .blend source
├─ demo/            demonstration project entry scene
├─ docs/            installation, integration, customization, spec, performance
├─ godot_tools/     verification, capture and recording harnesses
├─ renders/         product renders, screen captures, demo video
├─ tools/           Blender/Python build, package and verification pipeline
├─ packaging/       per-edition READMEs copied into each archive
├─ store/           marketplace publication kits (not shipped to customers)
├─ LICENSES/        full CC0 1.0 text for the texture derivatives
├─ dist/            the two built archives + checksums
└─ RELEASE_READY.md release handoff summary
```

## Quick start

1. Open this folder in **Godot 4.7.2** (the version this release was verified with).
2. Press **F5**. The tablet opens; click the screen to use it.

To put the tablet in your own project:

1. Copy `addons/rugged_tablet/`, `assets/models/` and `assets/textures/polymer/`.
2. Add `addons/rugged_tablet/scene/tablet_presenter.tscn` under a `CanvasLayer`.
3. Give it your screen content:
   ```gdscript
   presenter.display.set_content(my_control_scene.instantiate())
   presenter.present(true)
   ```

Full detail: [docs/INSTALLATION.md](docs/INSTALLATION.md) and
[docs/INTEGRATION.md](docs/INTEGRATION.md).

## Documentation

| | |
|---|---|
| [Installation](docs/INSTALLATION.md) | Both editions, import settings, verifying the install |
| [Integration](docs/INTEGRATION.md) | Usage patterns and the full component API |
| [Customization](docs/CUSTOMIZATION.md) | Branding, colourways, screen content, motion, extra hardware |
| [Technical specification](docs/TECHNICAL_SPECIFICATION.md) | Dimensions, hierarchy, materials, UV and texture maths, formats |
| [Performance](docs/PERFORMANCE.md) | Measured geometry, draw calls, viewport cost and memory |
| [Editions](docs/EDITIONS.md) | Model Edition vs Interactive Godot Edition |
| [AI disclosure](docs/AI_DISCLOSURE.md) | Exactly which parts were machine-assisted |
| [Third party](THIRD_PARTY.md) | Provenance and licence of every included asset |

## Renders and video

`renders/` holds the product imagery. Everything in it is rendered from the delivered
model — none of it is retouched geometry.

| File | Content |
|---|---|
| `product_hero.png` | Three-quarter product shot, graphite |
| `product_front.png` | Straight-on front, screen live |
| `product_back.png` | Rear, showing the service panel and palm rails |
| `product_detail_hardware.png` | Button cluster and bezel close-up |
| `product_screen_closeup.png` | Display close-up for glass and legibility |
| `variant_{graphite,olive,deserttan,industrialorange}.png` | The four colourways, identical framing |
| `screen_{map,docs,status,inbox}.png` | The four demonstration applications at 1280 × 800 |
| `rugged_field_tablet_demo.mp4` | 22 s, 1920 × 1080, 60 fps, 6.3 MB |

`_screen_demo.png` is the LCD capture the render rig pastes onto the model; it is an
input to `tools/render_tablet.py`, not a marketing render.

The video was recorded from the running project at a fixed frame rate by driving the
real input pipeline (`godot_tools/record_video.gd`) — taps go through the presenter's
canvas → ray → LCD → Control path, and hardware presses call `TabletDevice.press_button`.
It is not a composited animation.

## Highlights

| | |
|---|---|
| **Physical model** | 330.0 × 226.5 × 43.5 mm overall (measured from the GLBs), 280 × 175 mm display, 86 named parts in ten groups |
| **Triangles** | 37,694 / 14,654 / 6,582 across three structural LODs |
| **Materials** | 11 surfaces, one texture set, four housing colourways |
| **Screen** | any `Control` scene, configurable resolution, ray-cast touch mapping |
| **Textures** | 4.4 MB total, 1024² PBR, engine-agnostic ORM packing |
| **Branding** | none baked in — the plate artwork is a texture or rendered at runtime |
| **Verified** | geometry, exports, touch round-trip, hardware hit tests, power states, colourways, lifecycle |

## What is verified, and what is not

Checked on this machine by `godot_tools/verify.tscn` (40 checks),
`godot_tools/verify_world_touch.tscn` (6 checks),
`godot_tools/verify_lifecycle.tscn` (open/close, instantiate/destroy, leak-free
shutdown), `tools/verify_exports.py` and `tools/verify_package.py`:

- the device loads with 86 named mesh parts and 37,694 triangles, matching Blender exactly;
- LCD ↔ screen coordinate round-trip error is 0.00000 in normalised units;
- a synthetic tap travels the full ray path and switches application;
- a drag reaches the map canvas and pans it;
- hardware button hit tests resolve power / navigation and correctly ignore the glass;
- a hardware press emits exactly one signal and toggles power exactly once;
- power-off clears the LCD texture; all four housing variants apply;
- the presenter releases both offscreen buffers when closed and re-binds the panel
  texture when reopened, across 15 open/close cycles;
- 25 device instantiations, 25 display instantiations (with content replaced three
  times each) and 12 full-demo instantiations leave **zero net objects** behind;
- shutdown prints **no** RID, ObjectDB or RasterizerDummy leak warnings;
- the GLB and FBX both re-import with identical bounds, 11 materials and every part
  name intact, and the FBX is self-contained;
- the world-touch driver maps a camera ray onto the LCD, respects its distance guard,
  rejects points outside the glass and dispatches hardware presses from a world ray;
- both shipped archives were extracted into clean directories and re-verified there.

Not verified, and worth checking on your target hardware:

- appearance in your own lighting rigs and colour pipelines;
- performance on hardware other than the machine used here;
- Godot versions other than **4.7.2**, and Blender versions other than **5.3**;
- import into Unity or Unreal Engine — only Blender and Godot were tested, and no
  compatibility with those engines is claimed;
- behaviour on real touch hardware (input was tested through synthetic pointer events).

## Known limitations

- **The FBX is LOD0 only.** Use the GLBs for LOD1 and LOD2.
- **No collision meshes.** The device is a prop; `docs/TECHNICAL_SPECIFICATION.md`
  gives three collision approaches and their costs.
- **The GLB carries its own copy of the textures.** That is the price of a portable
  single file; `docs/PERFORMANCE.md` measures the duplication and explains how to
  avoid it in a Godot-first build.
- **No baked animation.** Opening motion, button travel and LED pulses are code, so
  they are free to retune.

## Requirements

- **Godot 4.7.2** — the only version built, run and verified. Forward+ renderer; the
  material set assumes a PBR renderer. No other version is claimed.
- **Blender 5.3** only if you want to rebuild the model from `blender/` or `tools/`.

## Regenerating everything

```bash
# Textures: needs the CC0 scan, which is NOT shipped (see below).
py -3 tools/bake_textures.py

# Geometry, exports and renders.
blender --background --factory-startup --python tools/build_tablet.py
blender --background --factory-startup --python tools/verify_exports.py
blender --background --factory-startup --python tools/render_tablet.py   # all renders

# Video.
godot --path . res://godot_tools/record_video.tscn --fixed-fps 60 -- \
      --out renders/_frames --fps 60 --frames 1320 --size 1920x1080
py -3 tools/encode_video.py renders/_frames renders/rugged_field_tablet_demo.mp4 60

# Marketplace images, packages and checksums.
py -3 tools/make_store_images.py
py -3 tools/package.py
py -3 tools/publish_kit.py
py -3 tools/verify_package.py --godot "<path to Godot>" --blender "<path to Blender>"
```

### The texture bake needs a download

`tools/bake_textures.py` reads the ambientCG `Plastic012B` surface scan, which is CC0
but **not included in any package** (17 MB of 2K JPEGs that would only duplicate the
baked 1024² set). To rebake:

1. <https://ambientcg.com/view?id=Plastic012B> → download the **2K-JPG** variant.
2. Extract `Plastic012B_2K-JPG_{Color,NormalGL,Roughness,Displacement}.jpg` into
   `tools/_source/plastic012b/`.
3. Run `py -3 tools/bake_textures.py`.

The script names any missing file and stops. The delivered set is already baked, so this
is only needed to change the palette, resolution or roughness remap.

The video encoder needs FFmpeg. If it is not on `PATH`:
`py -3 -m pip install --target tools/_vendor imageio-ffmpeg==0.8.2` supplies a static binary
without changing anything system-wide. `tools/_vendor/` is never packaged.

## Distribution

`py -3 tools/package.py` stages each edition in `build/staging/<edition>` from an
explicit file list, writes that edition's README at the archive root, and zips from
the staged directory — so an archive can only contain what was staged. Development
content (the vendored FFmpeg, the 2K source scans, captured frame sequences, editor
caches, Blender backups and every seller-side script) is excluded by name.

`py -3 tools/verify_package.py` then checks both archives for that exclusion, for
unresolved release placeholders and for content from the unrelated game the device's
design language came from, then extracts them into clean directories and re-runs the
Godot and Blender verification there.

`py -3 tools/publish_kit.py` assembles the three marketplace folders under `store/`
(package, images, video, listing copy, checksums) from the approved material.

Marketplace kits: [store/README.md](store/README.md). Nothing has been published or
uploaded.

## Licence

Commercial end-user licence for all original content: [LICENSE.md](LICENSE.md). The
PBR maps derive from a CC0 surface scan; provenance is in [THIRD_PARTY.md](THIRD_PARTY.md)
and the full CC0 text in [LICENSES/CC0-1.0.txt](LICENSES/CC0-1.0.txt). AI assistance
disclosure: [docs/AI_DISCLOSURE.md](docs/AI_DISCLOSURE.md).

Purchases through a marketplace are governed by that marketplace's licence terms, which
take precedence where they differ — see section 7 of the licence.
