# Integration

The tablet is three independent pieces. Use as many as you need.

```
TabletDevice      the physical object: materials, power, LEDs, buttons
TabletDisplay     a SubViewport hosting any Control scene + pointer forwarding
TabletPresenter   optional: renders the device full-screen and maps mouse to touch
```

`TabletDisplay` has no idea a 3D device exists. `TabletDevice` has no idea what is
being displayed. That is what makes it reusable.

---

## Pattern 1 — held / inspected tablet (what the demo does)

Add `addons/rugged_tablet/scene/tablet_presenter.tscn` under a `CanvasLayer`, or as a
child of a full-rect `Control`.

```gdscript
@onready var presenter: TabletPresenter = $Presenter

func _ready() -> void:
    presenter.display.set_content(load("res://ui/my_tablet_ui.tscn").instantiate())
    presenter.hardware_pressed.connect(_on_hardware)
    await get_tree().process_frame
    presenter.present(true)          # animates in

func _on_hardware(action: StringName) -> void:
    match action:
        &"power":    presenter.device.toggle_power()
        &"nav_up":   my_ui.previous_tab()
        &"nav_down": my_ui.next_tab()
        &"home":     my_ui.go_home()

func close() -> void:
    presenter.present(false)         # animates out and releases buffers
```

`TabletPresenter` handles everything else: rendering the device into its own viewport,
converting mouse position into LCD coordinates through the camera ray, forwarding it
to your Control scene, and testing clicks against the hardware buttons.

## Pattern 2 — tablet that lives in your world

```gdscript
# Tablet on a desk, in a level
var device := preload("res://addons/rugged_tablet/scene/rugged_field_tablet.tscn").instantiate()
add_child(device)
device.position = Vector3(0, 1.0, 0)
device.rotation_degrees = Vector3(-60, 0, 0)

var display := TabletDisplay.new()
display.content_scene = preload("res://ui/my_tablet_ui.tscn")
add_child(display)
await get_tree().process_frame

device.set_screen_texture(display.get_texture())

var touch := TabletWorldTouch.new()
touch.device = device
touch.display = display
touch.camera = $Player/Camera3D
add_child(touch)
```

`TabletWorldTouch` ray-casts from the camera through the pointer, projects the hit
onto the LCD plane, and forwards it. It also reports hardware button presses.

## Pattern 3 — headless / test harness

```gdscript
# Drive the UI without a physical device
display.set_content(my_ui)
display.tap(Vector2(0.5, 0.5))                  # normalised LCD coordinates
display.pointer_button(Vector2(0.2, 0.8), true)  # touch down
display.pointer_move(Vector2(0.25, 0.8))         # drag
display.pointer_button(Vector2(0.25, 0.8), false)
```

This is exactly how `godot_tools/verify.tscn` proves the touch path works, and how
the demo video was recorded.

---

## API reference

### `TabletDevice` (Node3D)

The physical device. Expects the exported model as a child, with the part names intact.

| Member | Type | Notes |
|---|---|---|
| `housing_variant` | `String` | `Graphite`, `Olive`, `DesertTan`, `IndustrialOrange` |
| `screen_brightness` | `float` 0–2 | Backlight level |
| `glass_reflection` | `float` 0–1 | Cover-glass sheen. 0 hides the glass mesh entirely |
| `power_state` | `PowerState` | `OFF`, `ON`, `DIM` |
| `button_actions` | `Dictionary` | Part name → action name. Extend for custom hardware |
| `button_travel`, `button_press_time`, `button_release_time` | | Press animation |

Methods: `set_screen_texture(Texture2D)`, `set_power(PowerState)`, `toggle_power()`,
`is_powered()`, `set_led(index, on, energy_scale)`, `flash_led(index, time)`,
`press_button(action)`, `button_at_local(local_point) -> StringName`,
`local_to_screen_uv(local_point) -> Vector2`, `screen_uv_to_local(uv) -> Vector3`,
`ray_to_screen_uv(origin, direction) -> Vector2`, `set_branding_texture(Texture2D)`.

Signals: `button_pressed(action: StringName)`, `power_changed(on: bool, state: int)`,
`led_changed(index: int, on: bool)`.

### `TabletDisplay` (Node)

| Member | Default | Notes |
|---|---|---|
| `resolution` | `1280×800` | Offscreen panel size |
| `design_size` | `1280×800` | Logical size your UI is authored at; scaled to `resolution` |
| `content_scene` | — | `PackedScene` with a `Control` root |
| `render_always` | `true` | Keep rendering while hidden |
| `transparent_background` | `false` | |

Methods: `set_content_scene()`, `set_content(Control)`, `clear_content()`,
`get_texture()`, `screen_size()`, `set_resolution()`, `set_active(bool)`,
`pointer_move(uv, buttons)`, `pointer_button(uv, pressed, index)`, `tap(uv)`,
`push_key(InputEventKey)`, `push_input(InputEvent)`, `release()`.

Signals: `content_ready(control)`, `content_changed(control)`.

### `TabletPresenter` (Control)

| Group | Members |
|---|---|
| Framing | `camera_distance`, `camera_fov`, `rest_position`, `rest_rotation` |
| Animation | `open_offset`, `open_rotation`, `open_move_time`, `open_rotate_time`, `closed_offset`, `closed_rotation`, `close_time`, `open_transition` |
| Quality | `screen_space_aa`, `msaa`, `release_buffers_when_closed`, `reflection_cards` |
| Wiring | `device_scene`, `display_path` |

Methods: `present(open)`, `closed_state()`, `screen_uv_at(canvas_point)`,
`canvas_point_at_uv(uv)`, `local_point_at(canvas_point)`, `is_open()`.

Signal: `hardware_pressed(action: StringName)`.

### `TabletBranding` (Node)

Add it under the device to draw text onto the identification plate.

```gdscript
var branding := TabletBranding.new()
branding.brand_text = "NORTHLINE"
branding.serial_text = "RFT-7 / 0147"
branding.device = device
device.add_child(branding)
```

| Member | Default | Notes |
|---|---|---|
| `brand_text` | `""` | Left-aligned artwork. Empty leaves the plate bare |
| `serial_text` | `""` | Appended after a gap |
| `text_color` | near-white | |
| `plate_pixels` | `1024×58` | Matches the plate's 17.7:1 aspect |
| `font_size` | `34` | In plate pixels |
| `uppercase` | `true` | |

### `TabletApp` (Control)

Optional base class for screen content. Adds `app_id`, `app_title`, `app_subtitle`,
`on_show()`, `on_hide()` and a `navigate(app_id)` signal. Any `Control` works without it.

### `TabletMaterials` (static)

`housing(variant)`, `rubber()`, `cover_glass(reflection)`, `screen(brightness)`,
`screen_off()`, `branding()`, `clear_cache()`, plus `VARIANTS` and `VARIANT_LABELS`.

Materials are cached and shared, so calling `housing("Olive")` a thousand times
creates one material.

### `TabletTheme` (static)

The demo's visual language: `theme()`, `label()`, `mono_label()`, `rule()`, `box()` and
the palette constants. Entirely optional — your UI can use your own theme.

---

## Things that will bite you

- **Listen to one hardware signal, not both.** `TabletDevice.button_pressed` and
  `TabletPresenter.hardware_pressed` both fire for the same press — the presenter
  re-emits the device signal for convenience. Connecting both runs your handler
  twice, which for a toggle (power) cancels itself out.

- **Screen content size.** Give your root `Control` whatever size you like;
  `TabletDisplay` sets it to `design_size` and scales it to `resolution`. Do not set
  full-rect anchors on it — anchors win and overwrite the size.
- **Do not put a `SubViewportContainer` around `TabletDisplay`.** It creates the
  `SubViewport` itself.
- **`TabletPresenter` takes all mouse input over its rect.** If you overlay other UI,
  make sure it has a higher z-order or a smaller rect.
- **`present(false)` shrinks the offscreen buffers to 2×2.** Call `present(true)`
  before showing it again; `closed_state()` is idempotent.
- **The GLB carries its own texture copy.** If you drive the screen and housing through
  `TabletDevice`/`TabletMaterials`, the GLB's embedded copies of those maps are still
  loaded. See `PERFORMANCE.md` for the measured cost and how to avoid it.
