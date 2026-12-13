extends TabletApp
## Site survey plan. Original cartography, drawn procedurally so nothing is
## borrowed from another project.

const MIN_ZOOM := 6.0
const MAX_ZOOM := 42.0

var zoom := 13.0
var pan := Vector2.ZERO

var _canvas: Control
var _readout: Label
var _scale_label: Label
var _dragging := false
var _last_mouse := Vector2.ZERO
var _selected := 0

# --- placeholder site data ---------------------------------------------------
const STRUCTURES := [
	{"rect": Rect2(-18, -12, 16, 11), "name": "BLOCK A", "kind": "field"},
	{"rect": Rect2(2, -16, 12, 9), "name": "BLOCK B", "kind": "field"},
	{"rect": Rect2(-14, 4, 10, 8), "name": "STORE", "kind": "field"},
	{"rect": Rect2(6, 6, 9, 7), "name": "PLANT", "kind": "utility"},
	{"rect": Rect2(20, -4, 7, 6), "name": "GATE", "kind": "utility"},
]

const TRACKS := [
	[Vector2(-34, 14), Vector2(-16, 10), Vector2(0, 2), Vector2(16, -2), Vector2(34, -8)],
	[Vector2(-30, -20), Vector2(-12, -6), Vector2(2, -2), Vector2(18, 8), Vector2(32, 20)],
	[Vector2(-24, 26), Vector2(-8, 20), Vector2(4, 12)],
]

const WAYPOINTS := [
	{"pos": Vector2(-22, -18), "name": "BM-01", "kind": "benchmark"},
	{"pos": Vector2(9, -3), "name": "PZ-14", "kind": "sample"},
	{"pos": Vector2(-4, 15), "name": "PZ-15", "kind": "sample"},
	{"pos": Vector2(23, 12), "name": "PZ-16", "kind": "sample"},
	{"pos": Vector2(-29, 3), "name": "WQ-02", "kind": "water"},
]

const WATER := [
	Vector2(-40, -34), Vector2(-20, -30), Vector2(-12, -22), Vector2(-18, -16),
	Vector2(-34, -18), Vector2(-44, -26),
]


func _ready() -> void:
	app_id = &"map"
	app_title = "Site Plan"
	app_subtitle = "NORTH BASIN / SHEET 04 / 1:2500"
	theme = TabletTheme.theme()
	_build()
	_fit()


func _build() -> void:
	var column := VBoxContainer.new()
	column.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	column.add_theme_constant_override("separation", 0)
	add_child(column)

	var bar := PanelContainer.new()
	bar.add_theme_stylebox_override("panel", TabletTheme.box(Color("#0e181d"), TabletTheme.LINE_SOFT, 0, 1, 26, 12))
	column.add_child(bar)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 14)
	bar.add_child(row)

	var titles := VBoxContainer.new()
	titles.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	titles.add_theme_constant_override("separation", 1)
	row.add_child(titles)
	titles.add_child(TabletTheme.mono_label("SURVEY PLAN / VERIFIED", TabletTheme.WARM, 12))
	titles.add_child(TabletTheme.label("North Basin Compound", TabletTheme.TEXT, 22))

	_readout = TabletTheme.mono_label("X 0.0 m   Y 0.0 m", TabletTheme.ACCENT, 13)
	_readout.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	row.add_child(_readout)

	for spec in [["-", 26], ["+", 26], ["FIT", 18]]:
		var button := Button.new()
		button.text = spec[0]
		button.custom_minimum_size = Vector2(52, 40)
		button.focus_mode = Control.FOCUS_NONE
		button.add_theme_font_size_override("font_size", spec[1])
		row.add_child(button)
		if spec[0] == "+":
			button.pressed.connect(func() -> void: _set_zoom(zoom * 1.35))
		elif spec[0] == "-":
			button.pressed.connect(func() -> void: _set_zoom(zoom / 1.35))
		else:
			button.pressed.connect(_fit)

	_canvas = Control.new()
	_canvas.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_canvas.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_canvas.mouse_filter = Control.MOUSE_FILTER_STOP
	_canvas.clip_contents = true
	_canvas.draw.connect(_draw_plan)
	_canvas.gui_input.connect(_on_canvas_input)
	_canvas.resized.connect(_refresh_readout)
	column.add_child(_canvas)

	var footer := PanelContainer.new()
	footer.add_theme_stylebox_override("panel", TabletTheme.box(Color("#0e181d"), TabletTheme.LINE_SOFT, 0, 1, 26, 8))
	column.add_child(footer)
	var frow := HBoxContainer.new()
	frow.add_theme_constant_override("separation", 24)
	footer.add_child(frow)
	frow.add_child(TabletTheme.mono_label("BENCHMARK  ●   SAMPLE  ▲   WATER  ■", TabletTheme.MUTED, 12))
	var spacer := Control.new()
	spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	frow.add_child(spacer)
	_scale_label = TabletTheme.mono_label("", TabletTheme.MUTED, 12)
	frow.add_child(_scale_label)


# --- transform ---------------------------------------------------------------

func _to_screen(world: Vector2) -> Vector2:
	return (world - pan) * zoom + _canvas.size * 0.5


func _to_world(screen: Vector2) -> Vector2:
	return (screen - _canvas.size * 0.5) / zoom + pan


func _set_zoom(value: float) -> void:
	zoom = clampf(value, MIN_ZOOM, MAX_ZOOM)
	_canvas.queue_redraw()
	_refresh_readout()


func _fit() -> void:
	zoom = 11.0
	pan = Vector2(0, 0)
	_set_zoom(zoom)


func _refresh_readout() -> void:
	if _canvas == null:
		return
	var world := _to_world(_canvas.size * 0.5)
	_readout.text = "X %.1f m   Y %.1f m" % [world.x, world.y]
	if _scale_label:
		# Nominal display density: the panel is 280 mm wide across the design width.
		var metres_per_px := 1.0 / zoom
		var bar_px := 90.0
		_scale_label.text = "%s  |  %d m across" % [
			"%.0f m" % (bar_px * metres_per_px), int(round(56.0 * metres_per_px))
		]


# --- interaction -------------------------------------------------------------

func _on_canvas_input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		var button := event as InputEventMouseButton
		if button.button_index == MOUSE_BUTTON_LEFT:
			_dragging = button.pressed
			_last_mouse = button.position
			if button.pressed:
				_pick(button.position)
		elif button.pressed and button.button_index == MOUSE_BUTTON_WHEEL_UP:
			_set_zoom(zoom * 1.15)
		elif button.pressed and button.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			_set_zoom(zoom / 1.15)
		_canvas.accept_event()
	elif event is InputEventMouseMotion and _dragging:
		var motion := event as InputEventMouseMotion
		pan -= (motion.position - _last_mouse) / zoom
		_last_mouse = motion.position
		_canvas.queue_redraw()
		_refresh_readout()
		_canvas.accept_event()


func _pick(screen: Vector2) -> void:
	var world := _to_world(screen)
	var best := -1
	var best_distance := 6.0 / zoom + 2.0
	for i in range(WAYPOINTS.size()):
		var d: float = (WAYPOINTS[i]["pos"] as Vector2).distance_to(world)
		if d < best_distance:
			best_distance = d
			best = i
	if best >= 0:
		_selected = best
		_canvas.queue_redraw()


func on_show() -> void:
	_canvas.queue_redraw()
	_refresh_readout()


# --- drawing -----------------------------------------------------------------

func _draw_plan() -> void:
	if _canvas == null:
		return
	var size := _canvas.size
	_canvas.draw_rect(Rect2(Vector2.ZERO, size), Color("#081014"))
	_draw_grid(size)
	_draw_water()
	_draw_contours()
	_draw_tracks()
	_draw_structures()
	_draw_waypoints()
	_draw_overlay(size)


func _draw_grid(size: Vector2) -> void:
	var step := 10.0
	var top_left := _to_world(Vector2.ZERO)
	var bottom_right := _to_world(size)
	var x := floorf(top_left.x / step) * step
	while x <= bottom_right.x:
		var sx := _to_screen(Vector2(x, 0)).x
		_canvas.draw_line(Vector2(sx, 0), Vector2(sx, size.y), Color(0.16, 0.24, 0.27, 0.5), 1.0)
		_canvas.draw_string(TabletTheme.mono(), Vector2(sx + 4, 14), "%d" % int(x),
			HORIZONTAL_ALIGNMENT_LEFT, -1, 10, Color(0.35, 0.46, 0.49, 0.8))
		x += step
	var y := floorf(top_left.y / step) * step
	while y <= bottom_right.y:
		var sy := _to_screen(Vector2(0, y)).y
		_canvas.draw_line(Vector2(0, sy), Vector2(size.x, sy), Color(0.16, 0.24, 0.27, 0.5), 1.0)
		_canvas.draw_string(TabletTheme.mono(), Vector2(4, sy - 3), "%d" % int(y),
			HORIZONTAL_ALIGNMENT_LEFT, -1, 10, Color(0.35, 0.46, 0.49, 0.8))
		y += step


func _polyline_screen(points: Array) -> PackedVector2Array:
	var out := PackedVector2Array()
	for p: Vector2 in points:
		out.append(_to_screen(p))
	return out


func _draw_water() -> void:
	var pts := _polyline_screen(WATER)
	_canvas.draw_colored_polygon(pts, Color(0.20, 0.48, 0.58, 0.28))
	pts.append(pts[0])
	_canvas.draw_polyline(pts, Color(0.35, 0.66, 0.76, 0.7), 1.5, true)


func _draw_contours() -> void:
	# Concentric survey contours around a nominal high point, plus a ridge.
	for ring in range(7):
		var radius := 6.0 + ring * 5.4
		var points := PackedVector2Array()
		for i in range(73):
			var a := TAU * i / 72.0
			var wobble := 1.0 + 0.16 * sin(a * 3.0 + ring * 0.7) + 0.08 * cos(a * 5.0)
			var world := Vector2(cos(a), sin(a) * 0.82) * radius * wobble + Vector2(-3, -22)
			points.append(_to_screen(world))
		_canvas.draw_polyline(points, Color(0.45, 0.52, 0.44, 0.55), 1.2, true)
	for i in range(4):
		var offset := float(i) * 4.5
		var ridge := PackedVector2Array()
		for j in range(25):
			var t := j / 24.0
			var world := Vector2(lerpf(10.0, 38.0, t) + offset * 0.4, lerpf(26.0, 14.0, t) - offset)
			ridge.append(_to_screen(world))
		_canvas.draw_polyline(ridge, Color(0.45, 0.52, 0.44, 0.45), 1.1, true)


func _draw_tracks() -> void:
	for track: Array in TRACKS:
		var pts := _polyline_screen(track)
		_canvas.draw_polyline(pts, Color(0.886, 0.698, 0.424, 0.85), 2.0, true)


func _draw_structures() -> void:
	for structure: Dictionary in STRUCTURES:
		var rect: Rect2 = structure["rect"]
		var a := _to_screen(rect.position)
		var b := _to_screen(rect.position + rect.size)
		var screen_rect := Rect2(a, b - a)
		var utility: bool = structure["kind"] == "utility"
		_canvas.draw_rect(screen_rect, Color(0.30, 0.44, 0.48, 0.35) if utility else Color(0.60, 0.72, 0.74, 0.22))
		_canvas.draw_rect(screen_rect, Color(0.72, 0.82, 0.84, 0.85), false, 1.6)
		_canvas.draw_string(TabletTheme.mono(), a + Vector2(6, 18), str(structure["name"]),
			HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Color(0.86, 0.90, 0.88, 0.9))


func _draw_waypoints() -> void:
	for i in range(WAYPOINTS.size()):
		var wp: Dictionary = WAYPOINTS[i]
		var p := _to_screen(wp["pos"])
		var selected := i == _selected
		var color := TabletTheme.ACCENT
		match str(wp["kind"]):
			"sample": color = TabletTheme.WARM
			"water": color = Color(0.42, 0.72, 0.86)
		if selected:
			_canvas.draw_circle(p, 13.0, Color(color.r, color.g, color.b, 0.18))
			_canvas.draw_arc(p, 13.0, 0.0, TAU, 28, color, 1.6, true)
		_canvas.draw_circle(p, 4.0, color)
		_canvas.draw_string(TabletTheme.mono(), p + Vector2(10, -6), str(wp["name"]),
			HORIZONTAL_ALIGNMENT_LEFT, -1, 12 if selected else 11,
			TabletTheme.TEXT if selected else TabletTheme.MUTED)


func _draw_overlay(size: Vector2) -> void:
	# North arrow.
	var origin := Vector2(size.x - 54, 54)
	_canvas.draw_circle(origin, 26.0, Color(0.04, 0.07, 0.09, 0.9))
	_canvas.draw_arc(origin, 26.0, 0.0, TAU, 32, TabletTheme.LINE, 1.0, true)
	_canvas.draw_colored_polygon(PackedVector2Array([
		origin + Vector2(0, -17), origin + Vector2(6, 6), origin + Vector2(0, 1), origin + Vector2(-6, 6)
	]), TabletTheme.ACCENT)
	_canvas.draw_string(TabletTheme.mono(), origin + Vector2(-4, 22), "N",
		HORIZONTAL_ALIGNMENT_LEFT, -1, 11, TabletTheme.MUTED)

	# Scale bar bottom-left.
	var bar := Rect2(24, size.y - 34, 90, 5)
	_canvas.draw_rect(bar, Color(0.86, 0.90, 0.88, 0.85))
	_canvas.draw_rect(Rect2(bar.position, Vector2(45, 5)), Color(0.10, 0.16, 0.19, 1.0))
	_canvas.draw_rect(bar, Color(0.10, 0.16, 0.19, 1.0), false, 1.0)

	# Selected waypoint card.
	var wp: Dictionary = WAYPOINTS[_selected]
	var card := Rect2(24, 22, 250, 54)
	_canvas.draw_rect(card, Color(0.05, 0.09, 0.11, 0.92))
	_canvas.draw_rect(card, TabletTheme.LINE, false, 1.0)
	_canvas.draw_string(TabletTheme.mono(), card.position + Vector2(10, 20),
		"WAYPOINT " + str(wp["name"]), HORIZONTAL_ALIGNMENT_LEFT, -1, 11, TabletTheme.WARM)
	var pos: Vector2 = wp["pos"]
	_canvas.draw_string(TabletTheme.mono(), card.position + Vector2(10, 38),
		"E %+.1f   N %+.1f   ELEV 142.6 m" % [pos.x, pos.y],
		HORIZONTAL_ALIGNMENT_LEFT, -1, 11, TabletTheme.TEXT)
