extends Control
## Rugged Field Tablet demo.
##
## Shows the intended integration in a few lines: hand the display any Control
## scene, then let the presenter drive the physical device.

const SHELL_PATH := "res://addons/rugged_tablet/demo_apps/demo_shell.tscn"
const VARIANTS := ["Graphite", "Olive", "DesertTan", "IndustrialOrange"]

@onready var presenter: TabletPresenter = $Presenter
@onready var backdrop: ColorRect = $Backdrop

var device: TabletDevice
var shell: Control

var _variant_buttons: Array[Button] = []
var _power_button: Button
var _glass_slider: HSlider
var _brightness_slider: HSlider
var _status: Label


func _ready() -> void:
	device = presenter.device
	shell = (load(SHELL_PATH) as PackedScene).instantiate()
	presenter.display.set_content(shell)
	_build_branding()
	_build_hud()
	# Only one of the two signals: the presenter re-emits the device's
	# button_pressed as hardware_pressed, so listening to both toggled every
	# button twice and cancelled itself out.
	presenter.hardware_pressed.connect(_on_hardware_pressed)
	await get_tree().process_frame
	presenter.present(true)


func _build_branding() -> void:
	var branding := TabletBranding.new()
	branding.name = "Branding"
	branding.brand_text = "NORTHLINE"
	branding.serial_text = "RFT-7 / 0147"
	branding.font_size = 26
	branding.device = device
	device.add_child(branding)


func _build_hud() -> void:
	var hud := VBoxContainer.new()
	hud.name = "HUD"
	hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_theme_constant_override("separation", 0)
	add_child(hud)

	var top := HBoxContainer.new()
	top.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var top_margin := MarginContainer.new()
	for side in ["left", "top"]:
		top_margin.add_theme_constant_override("margin_" + side, 34)
	top_margin.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top_margin.add_child(top)
	hud.add_child(top_margin)

	var titles := VBoxContainer.new()
	titles.mouse_filter = Control.MOUSE_FILTER_IGNORE
	titles.add_theme_constant_override("separation", 0)
	top.add_child(titles)
	var title := TabletTheme.label("RUGGED FIELD TABLET", Color(0.92, 0.94, 0.93), 20)
	titles.add_child(title)
	_status = TabletTheme.mono_label("GRAPHITE · DISPLAY 1280 x 800 · LOD0", TabletTheme.DIM, 13)
	titles.add_child(_status)

	var spacer := Control.new()
	spacer.size_flags_vertical = Control.SIZE_EXPAND_FILL
	spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	spacer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(spacer)

	var bottom_margin := MarginContainer.new()
	for side in ["left", "right", "bottom"]:
		bottom_margin.add_theme_constant_override("margin_" + side, 30)
	hud.add_child(bottom_margin)
	var bar := HBoxContainer.new()
	bar.add_theme_constant_override("separation", 10)
	bottom_margin.add_child(bar)

	for variant: String in VARIANTS:
		var button := Button.new()
		button.text = TabletMaterials.VARIANT_LABELS.get(variant, variant)
		button.toggle_mode = true
		button.focus_mode = Control.FOCUS_NONE
		button.custom_minimum_size = Vector2(0, 40)
		button.add_theme_font_size_override("font_size", 14)
		button.add_theme_color_override("font_color", Color(0.82, 0.86, 0.85))
		button.add_theme_stylebox_override("normal", TabletTheme.box(Color(0, 0, 0, 0.45), Color(1, 1, 1, 0.16), 6, 1, 16, 8))
		button.add_theme_stylebox_override("hover", TabletTheme.box(Color(0, 0, 0, 0.6), Color(1, 1, 1, 0.3), 6, 1, 16, 8))
		button.add_theme_stylebox_override("pressed", TabletTheme.box(Color(1, 1, 1, 0.14), TabletTheme.ACCENT, 6, 1, 16, 8))
		var id := VARIANTS.find(variant)
		button.pressed.connect(func() -> void: select_variant(id))
		bar.add_child(button)
		_variant_buttons.append(button)

	var divider := VSeparator.new()
	divider.custom_minimum_size = Vector2(18, 0)
	bar.add_child(divider)

	_power_button = _hud_button("POWER", func() -> void: toggle_power())
	bar.add_child(_power_button)

	var glass_label := TabletTheme.mono_label("GLASS", TabletTheme.DIM, 12)
	glass_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	bar.add_child(glass_label)
	_glass_slider = _hud_slider(0.0, 1.0, 0.34, func(v: float) -> void:
		device.glass_reflection = v
	)
	bar.add_child(_glass_slider)

	var bright_label := TabletTheme.mono_label("BACKLIGHT", TabletTheme.DIM, 12)
	bright_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	bar.add_child(bright_label)
	_brightness_slider = _hud_slider(0.15, 1.4, 1.0, func(v: float) -> void:
		device.screen_brightness = v
	)
	bar.add_child(_brightness_slider)

	select_variant(0)


func _hud_button(text: String, action: Callable) -> Button:
	var button := Button.new()
	button.text = text
	button.focus_mode = Control.FOCUS_NONE
	button.custom_minimum_size = Vector2(0, 40)
	button.add_theme_font_size_override("font_size", 14)
	button.add_theme_color_override("font_color", Color(0.82, 0.86, 0.85))
	button.add_theme_stylebox_override("normal", TabletTheme.box(Color(0, 0, 0, 0.45), Color(1, 1, 1, 0.16), 6, 1, 16, 8))
	button.add_theme_stylebox_override("hover", TabletTheme.box(Color(0, 0, 0, 0.6), Color(1, 1, 1, 0.3), 6, 1, 16, 8))
	button.pressed.connect(action)
	return button


func _hud_slider(minimum: float, maximum: float, value: float, action: Callable) -> HSlider:
	var slider := HSlider.new()
	slider.min_value = minimum
	slider.max_value = maximum
	slider.step = 0.01
	slider.value = value
	slider.custom_minimum_size = Vector2(110, 0)
	slider.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	slider.focus_mode = Control.FOCUS_NONE
	slider.value_changed.connect(action)
	return slider


# -- public controls (also used by the capture tooling) -----------------------

func select_variant(index: int) -> void:
	var variant: String = VARIANTS[clampi(index, 0, VARIANTS.size() - 1)]
	device.housing_variant = variant
	for i in range(_variant_buttons.size()):
		_variant_buttons[i].button_pressed = i == index
	if _status:
		_status.text = "%s · DISPLAY %d x %d · %s" % [
			String(TabletMaterials.VARIANT_LABELS.get(variant, variant)).to_upper(),
			presenter.display.resolution.x,
			presenter.display.resolution.y,
			viewer_lod(),
		]


func viewer_lod() -> String:
	return "LOD0"


func toggle_power() -> void:
	device.toggle_power()
	if _power_button:
		_power_button.text = "POWER: ON" if device.is_powered() else "POWER: OFF"


func open_app(app_id: StringName) -> void:
	if shell and shell.has_method("set_app"):
		shell.set_app(app_id)


func _on_hardware_pressed(action: StringName) -> void:
	match action:
		&"power":
			toggle_power()
		&"nav_up":
			if shell and shell.has_method("cycle_app"):
				shell.cycle_app(-1)
		&"nav_down":
			if shell and shell.has_method("cycle_app"):
				shell.cycle_app(1)
		&"home":
			open_app(&"map")
