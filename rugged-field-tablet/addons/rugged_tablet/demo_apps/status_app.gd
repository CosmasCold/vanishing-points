extends TabletApp
## Equipment status. Gauges are drawn natively so the demo has no image assets.

signal gauge_changed

const EQUIPMENT := [
	{"name": "DRILL UNIT", "key": "drill", "value": 0.82, "unit": "%", "state": "NOMINAL", "detail": "Head load within limits"},
	{"name": "POWER CELL", "key": "power", "value": 0.71, "unit": "%", "state": "NOMINAL", "detail": "4 h 10 m remaining"},
	{"name": "SENSOR ARRAY", "key": "sensor", "value": 0.44, "unit": "%", "state": "CALIBRATING", "detail": "Channel 3 settling"},
	{"name": "SAMPLE COOLER", "key": "cooler", "value": 0.93, "unit": "%", "state": "NOMINAL", "detail": "-18 C held for 6 h"},
]

const LOG := [
	["09:12", "Array calibration started", "info"],
	["09:04", "Cooler cycled to -18 C", "info"],
	["08:47", "Drill head load spike 1.4x", "warn"],
	["08:20", "Survey link re-acquired", "ok"],
]

var _gauges: Array[Control] = []
var _values: Array[float] = []
var _phase := 0.0


func _ready() -> void:
	app_id = &"status"
	app_title = "Equipment"
	app_subtitle = "TELEMETRY / 4 DEVICES / LIVE"
	theme = TabletTheme.theme()
	_build()


func _build() -> void:
	var column := VBoxContainer.new()
	column.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	column.add_theme_constant_override("separation", 0)
	add_child(column)

	var bar := PanelContainer.new()
	bar.add_theme_stylebox_override("panel", TabletTheme.box(Color("#0e181d"), TabletTheme.LINE_SOFT, 0, 1, 26, 14))
	column.add_child(bar)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 16)
	bar.add_child(row)
	var titles := VBoxContainer.new()
	titles.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	titles.add_theme_constant_override("separation", 1)
	row.add_child(titles)
	titles.add_child(TabletTheme.mono_label("SYSTEM HEALTH", TabletTheme.WARM, 12))
	titles.add_child(TabletTheme.label("Deployment equipment", TabletTheme.TEXT, 22))
	var pill := PanelContainer.new()
	pill.add_theme_stylebox_override("panel", TabletTheme.box(Color(0.56, 0.88, 0.71, 0.10), Color(0.56, 0.88, 0.71, 0.45), 12, 1, 14, 6))
	pill.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	row.add_child(pill)
	pill.add_child(TabletTheme.mono_label("ALL SYSTEMS NOMINAL", TabletTheme.OK, 12))

	var grid := GridContainer.new()
	grid.columns = 4
	grid.size_flags_vertical = Control.SIZE_EXPAND_FILL
	grid.add_theme_constant_override("h_separation", 16)
	grid.add_theme_constant_override("v_separation", 16)
	var pad := MarginContainer.new()
	pad.size_flags_vertical = Control.SIZE_EXPAND_FILL
	for side in ["left", "right", "top", "bottom"]:
		pad.add_theme_constant_override("margin_" + side, 24)
	pad.add_child(grid)
	column.add_child(pad)

	for item: Dictionary in EQUIPMENT:
		var card := PanelContainer.new()
		card.add_theme_stylebox_override("panel", TabletTheme.box(TabletTheme.SURFACE, TabletTheme.LINE_SOFT, 4, 1, 16, 14))
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		card.size_flags_vertical = Control.SIZE_EXPAND_FILL
		grid.add_child(card)
		var card_column := VBoxContainer.new()
		card_column.add_theme_constant_override("separation", 8)
		card.add_child(card_column)
		card_column.add_child(TabletTheme.mono_label(str(item["name"]), TabletTheme.MUTED, 12))

		var gauge := Control.new()
		gauge.custom_minimum_size = Vector2(0, 150)
		gauge.size_flags_vertical = Control.SIZE_EXPAND_FILL
		var slot := _values.size()
		_values.append(float(item["value"]))
		gauge.draw.connect(_draw_gauge.bind(gauge, slot))
		card_column.add_child(gauge)
		_gauges.append(gauge)

		var state_color := TabletTheme.OK
		if str(item["state"]) != "NOMINAL":
			state_color = TabletTheme.WARN
		card_column.add_child(TabletTheme.mono_label(str(item["state"]), state_color, 12))
		var detail := TabletTheme.mono_label(str(item["detail"]), TabletTheme.DIM, 11)
		detail.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		card_column.add_child(detail)

	var log_panel := PanelContainer.new()
	log_panel.add_theme_stylebox_override("panel", TabletTheme.box(Color("#0b1418"), TabletTheme.LINE_SOFT, 0, 1, 26, 12))
	column.add_child(log_panel)
	var log_row := HBoxContainer.new()
	log_row.add_theme_constant_override("separation", 26)
	log_panel.add_child(log_row)
	log_row.add_child(TabletTheme.mono_label("EVENT LOG", TabletTheme.WARM, 12))
	for entry: Array in LOG:
		var color := TabletTheme.MUTED
		if entry[2] == "warn":
			color = TabletTheme.WARN
		elif entry[2] == "ok":
			color = TabletTheme.OK
		log_row.add_child(TabletTheme.mono_label("%s  %s" % [entry[0], entry[1]], color, 12))


func _draw_gauge(control: Control, slot: int) -> void:
	var item: Dictionary = EQUIPMENT[slot]
	var size := control.size
	var center := Vector2(size.x * 0.5, size.y * 0.62)
	var radius := minf(size.x * 0.30, size.y * 0.52)
	var start := deg_to_rad(140.0)
	var end := deg_to_rad(400.0)
	control.draw_arc(center, radius, start, end, 40, Color(1, 1, 1, 0.10), 9.0, true)
	var value: float = _values[slot]
	var state: String = str(item["state"])
	var color := TabletTheme.ACCENT
	if state != "NOMINAL":
		color = TabletTheme.WARN
	control.draw_arc(center, radius, start, lerpf(start, end, value), 40, color, 9.0, true)
	var percent := "%d" % int(round(value * 100.0))
	control.draw_string(TabletTheme.sans(), center + Vector2(-radius, radius * 0.42),
		percent, HORIZONTAL_ALIGNMENT_CENTER, radius * 2.0, 30, TabletTheme.TEXT)
	control.draw_string(TabletTheme.mono(), center + Vector2(-radius, radius * 0.42 + 18),
		str(item["unit"]), HORIZONTAL_ALIGNMENT_CENTER, radius * 2.0, 11, TabletTheme.DIM)


func _process(delta: float) -> void:
	# Gentle life so the gauges do not look like a static mock-up.
	_phase += delta
	for i in range(_gauges.size()):
		var base: float = float(EQUIPMENT[i]["value"])
		_values[i] = clampf(base + sin(_phase * 0.9 + i) * 0.012, 0.0, 1.0)
		_gauges[i].queue_redraw()
