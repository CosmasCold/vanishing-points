# Customization

## Branding

The delivered model contains **no text**. The identification plate has a dedicated
decal surface, `Plate_BrandingDecal`, that you control in three ways.

### 1. Runtime text (fastest)

```gdscript
var branding := TabletBranding.new()
branding.brand_text = "NORTHLINE"
branding.serial_text = "RFT-7 / 0147"
branding.text_color = Color(0.88, 0.90, 0.91)
branding.font_size = 34
branding.device = device
device.add_child(branding)
```

It rasterises once and assigns the result to the plate; call `branding.refresh()` after
changing the text. `font_size` and `letter_spacing` are in plate pixels. The typeface
comes from `TabletTheme.sans()`; assign your own `Font` to the `PlateText` child before
refreshing to change it, and ship only fonts you have the right to redistribute.

### 2. Your logo as a texture

```gdscript
device.set_branding_texture(load("res://branding/my_logo.png"))
```

Author the artwork at **17.7:1** (the plate is 133 × 7.5 mm). 1024 × 58 is the sweet
spot; 2048 × 116 is the maximum worth using. White artwork on transparency reads best,
because the plate itself is a lit metallic surface.

### 3. Edit the geometry

The plate is `Plate_Identification` (a bead-blasted titanium insert) and the decal is
`Plate_BrandingDecal`. Both are separate meshes — move, resize or delete them in
Blender without touching anything else. `tools/build_tablet.py` builds them in
`Device.build()`, in the `# Identification plate + branding` block.

There is also a hardware legend set (`Legends` group) made of geometry rather than
text: a power arc, two chevrons and a square. They are deliberately font-free so the
asset carries no typographic licence risk. Replace them with your own glyphs by
editing `Device.legend()`.

## Housing colourways

Four material variants ship, all driven by one shared normal/ORM set and four albedo
maps:

| Variant | Material | Albedo mean (sRGB) |
|---|---|---|
| Graphite | `TabletHousing_Graphite` | 0.127, 0.135, 0.143 |
| Olive Drab | `TabletHousing_Olive` | 0.248, 0.263, 0.206 |
| Desert Tan | `TabletHousing_DesertTan` | 0.377, 0.345, 0.291 |
| Industrial Orange | `TabletHousing_IndustrialOrange` | 0.435, 0.253, 0.150 |

Switch at runtime:

```gdscript
device.housing_variant = "Olive"       # or "DesertTan", "IndustrialOrange", "Graphite"
```

Or in the inspector, via the enum on `TabletDevice`.

### Adding your own colourway

1. Duplicate `assets/textures/polymer/T_Housing_BaseColor_Olive.png`.
2. Recolour it — the map is a near-neutral base with subtle scan detail, so a
   Hue/Saturation or colour-balance pass is usually enough. Keep the luminance.
3. Add it to `TabletMaterials.VARIANTS` and `VARIANT_LABELS`, and add a branch to
   `housing()` that points at your file.
4. Add the name to the `@export_enum` list on `TabletDevice.housing_variant`.

To bake additional variants from the original scan, edit `VARIANTS` at the top of
`tools/bake_textures.py` and re-run it — it will produce a matching set with the same
roughness and micro-normal behaviour.

## Screen content

Anything that is a `Control` can be the screen.

```gdscript
presenter.display.set_content(load("res://ui/inventory.tscn").instantiate())
```

Respect these rules and it will map perfectly:

- Author at `design_size` (default 1280 × 800, i.e. 16:10 — the same aspect as the
  280 × 175 mm panel). Other shapes are scaled non-uniformly.
- The root `Control` must not use full-rect anchors; `TabletDisplay` owns its size.
- Touch coordinates arrive as ordinary mouse events inside the SubViewport, so
  `Button`, `LineEdit`, `ItemList`, `ScrollContainer` and custom `_gui_input` all work
  unchanged.
- Keyboard events are forwarded too, so text entry works if you focus a `LineEdit`.

### Changing display resolution

```gdscript
presenter.display.set_resolution(Vector2i(2560, 1600))   # 2× supersample
```

Cost scales with area. See `PERFORMANCE.md` for measured numbers — at 1280 × 800 the
panel costs about 0.75 ms per frame on the test machine; 2560 × 1600 is roughly 4× that.

## Presentation and animation

```gdscript
presenter.open_offset   = Vector3(0.02, -0.30, -0.12)   # where it flies in from
presenter.open_rotation = Vector3(-0.7, -0.1, -0.06)
presenter.open_move_time = 0.28
presenter.open_rotate_time = 0.32
presenter.close_time = 0.18
presenter.open_transition = Tween.TRANS_BACK
presenter.rest_position = Vector3(0, 0, 0.02)           # settled pose
presenter.rest_rotation = Vector3(-0.08, -0.05, 0)
```

Framing:

```gdscript
presenter.camera_distance = 0.44    # closer
presenter.camera_fov = 34.0         # wider lens
```

The camera pulls back automatically on narrow windows so the enclosure stays framed.

## Power states

```gdscript
device.set_power(TabletDevice.PowerState.DIM)   # dimmed, still legible
device.toggle_power()
device.power_changed.connect(func(on, state): hud.show_power(on))
```

`DIM` runs the backlight at 35 %. `OFF` clears the texture and drops the panel to a
dark glass colour.

## Status LEDs

```gdscript
device.set_led(0, true)              # green, nominal
device.set_led(1, true, 2.5)         # amber, overdriven
device.flash_led(0, 0.1)             # pulse for a touch acknowledgement
```

Index 0 is the green lamp, index 1 the amber one.

## Adding hardware

To add a button in Blender:

1. Add a mesh under the `Buttons` group named `Button_Something`.
2. Run `tools/build_tablet.py` to regenerate the GLB.
3. Register the action:
   ```gdscript
   device.button_actions["Button_Something"] = &"something"
   ```
4. Optionally add a legend in `Device.legend()`.

`TabletDevice` discovers buttons by name at `_ready()`, so nothing else changes. The
press animation moves the mesh along local −Z by `button_travel`.

## Removing features you do not need

| To remove | Delete |
|---|---|
| Cover glass entirely | Set `device.glass_reflection = 0.0`, or delete `Display_CoverGlass` in Blender |
| Rear hardware | The `Rear` group in Blender |
| Side grip flutes | The `Grips` group |
| Screws | The `Fasteners` group (LOD2 already omits most) |
| Branding plate | `Plate_Identification` + `Plate_BrandingDecal` |
| Demo apps | `addons/rugged_tablet/demo_apps/` |

## Changing the physical dimensions

Edit the constants at the top of `tools/build_tablet.py`:

```python
BODY_W, BODY_H, BODY_D = 0.330, 0.222, 0.035
DISPLAY_W, DISPLAY_H   = 0.280, 0.175
DISPLAY_Z              = 0.0147
```

If you change the display size, update `SCREEN_WIDTH_M`, `SCREEN_HEIGHT_M` and
`SCREEN_PLANE_Z` in `tablet_device.gd` to match, or touch mapping will drift.

## Re-lighting

`TabletPresenter` builds its own lighting rig in `_build_stage()`: a key softbox, a
warm fill, two rims and SSAO. If you prefer your project's environment, replace that
block — the device uses ordinary `StandardMaterial3D` surfaces and will respond to any
lighting you give it.
