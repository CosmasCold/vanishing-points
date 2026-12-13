extends Control
## Demonstration operating-system shell.
##
## Shows the pattern for hosting content: a header, a tab rail and an app host.
## Replace it entirely with your own Control scene - the tablet does not care.

const APPS := [
	{"id": &"map", "label": "MAP", "scene": "res://addons/rugged_tablet/demo_apps/map_app.tscn"},
	{"id": &"docs", "label": "DOCS", "scene": "res://addons/rugged_tablet/demo_apps/docs_app.tscn"},
	{"id": &"status", "label": "STATUS", "scene": "res://addons/rugged_tablet/demo_apps/status_app.tscn"},
	{"id": &"inbox", "label": "INBOX", "scene": "res://addons/rugged_tablet/demo_apps/messages_app.tscn"},
]

var _host: Control
var _title: Label
var _subtitle: Label
var _clock: Label
var _battery: Label
var _tab_buttons: Dictionary = {}
var _app_instances: Dictionary = {}
var _current: StringName = &""


func _ready() -> void:
	theme = TabletTheme.theme()
	_build()
	set_app(&"map")


func _build() -> void:
	var root := VBoxContainer.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_theme_constant_override("separation", 0)
	add_child(root)

	root.add_child(_build_header())

	_host = Control.new()
	_host.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_host.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_host.clip_contents = true
	root.add_child(_host)

	root.add_child(_build_tabbar())

	# A thin amber line under the header, like a printed survey sheet rule.
	var rule := ColorRect.new()
	rule.color = Color(0.886, 0.698, 0.424, 0.55)
	rule.custom_minimum_size = Vector2(0, 2)
	rule.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	rule.offset_top = 84
	add_child(rule)


func _build_header() -> Control:
	var panel := PanelContainer.new()
	panel.custom_minimum_size = Vector2(0, 84)
	panel.add_theme_stylebox_override("panel", TabletTheme.box(Color("#0c1519"), Color.TRANSPARENT, 0, 0, 32, 0))
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 20)
	row.alignment = BoxContainer.ALIGNMENT_BEGIN
	panel.add_child(row)

	var mark := Control.new()
	mark.custom_minimum_size = Vector2(46, 46)
	mark.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	mark.draw.connect(_draw_mark.bind(mark))
	row.add_child(mark)

	var titles := VBoxContainer.new()
	titles.add_theme_constant_override("separation", 2)
	titles.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	titles.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	row.add_child(titles)
	_title = TabletTheme.label("Field Operations", TabletTheme.TEXT, 26)
	titles.add_child(_title)
	_subtitle = TabletTheme.mono_label("NORTH BASIN / SITE SURVEY", TabletTheme.MUTED, 13)
	titles.add_child(_subtitle)

	var right := VBoxContainer.new()
	right.add_theme_constant_override("separation", 2)
	right.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	right.alignment = BoxContainer.ALIGNMENT_END
	row.add_child(right)
	_clock = TabletTheme.label("00:00", TabletTheme.TEXT, 26)
	_clock.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	right.add_child(_clock)
	_battery = TabletTheme.mono_label("BATTERY --", TabletTheme.ACCENT, 13)
	_battery.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	right.add_child(_battery)
	return panel


func _draw_mark(control: Control) -> void:
	var c := control.size * 0.5
	control.draw_arc(c, 19.0, 0.0, TAU, 40, TabletTheme.ACCENT, 2.0, true)
	control.draw_line(c + Vector2(0, -19), c + Vector2(0, 0), TabletTheme.ACCENT, 2.0, true)
	control.draw_line(c, c + Vector2(15, 9), TabletTheme.WARM, 2.0, true)
	control.draw_circle(c, 2.5, TabletTheme.WARM)


func _build_tabbar() -> Control:
	var panel := PanelContainer.new()
	panel.custom_minimum_size = Vector2(0, 78)
	panel.add_theme_stylebox_override("panel", TabletTheme.box(Color("#0c1519"), TabletTheme.LINE_SOFT, 0, 0, 26, 0))
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 12)
	panel.add_child(row)
	for entry: Dictionary in APPS:
		var button := Button.new()
		button.text = entry["label"]
		button.toggle_mode = true
		button.focus_mode = Control.FOCUS_NONE
		button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		button.custom_minimum_size = Vector2(0, 54)
		button.add_theme_font_size_override("font_size", 17)
		button.pressed.connect(func() -> void: set_app(entry["id"]))
		row.add_child(button)
		_tab_buttons[entry["id"]] = button
	return panel


func set_app(id: StringName) -> void:
	if _current == id:
		return
	if _current != &"" and _app_instances.has(_current):
		var previous: Control = _app_instances[_current]
		if previous.has_method("on_hide"):
			previous.on_hide()
		previous.visible = false
	if not _app_instances.has(id):
		for entry: Dictionary in APPS:
			if entry["id"] == id:
				var scene: PackedScene = load(entry["scene"])
				var instance: Control = scene.instantiate()
				instance.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
				_host.add_child(instance)
				_app_instances[id] = instance
				if instance.has_signal("navigate"):
					instance.navigate.connect(set_app)
				break
	var current: Control = _app_instances.get(id)
	if current == null:
		return
	_current = id
	current.visible = true
	if current.has_method("on_show"):
		current.on_show()
	for key: StringName in _tab_buttons.keys():
		(_tab_buttons[key] as Button).button_pressed = (key == id)
	for entry: Dictionary in APPS:
		if entry["id"] == id:
			_title.text = str(entry.get("title", current.get("app_title")))
			_subtitle.text = str(current.get("app_subtitle"))
			break


## Moves to the next tab, used by the physical navigation keys.
func cycle_app(delta: int) -> void:
	var index := 0
	for i in range(APPS.size()):
		if APPS[i]["id"] == _current:
			index = i
			break
	set_app(APPS[posmod(index + delta, APPS.size())]["id"])


func current_app() -> StringName:
	return _current


func _process(_delta: float) -> void:
	var t := Time.get_time_dict_from_system()
	_clock.text = "%02d:%02d" % [int(t["hour"]), int(t["minute"])]
	_battery.text = "BATTERY %d%%   LINK 4" % (72 + int(t["minute"]) % 27)
