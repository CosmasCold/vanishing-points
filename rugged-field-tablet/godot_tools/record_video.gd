extends Node
## Records the product demonstration as a PNG sequence at a fixed frame rate.
##
##   godot --path . res://godot_tools/record_video.tscn --fixed-fps 60 -- \
##       --out renders/_frames --fps 60 --frames 1320 --size 1920x1080
##
## `--fixed-fps` advances exactly one frame time per captured frame, so the
## sequence is smooth and identical on every run regardless of how long saving a
## PNG takes. Taps travel the presenter's real input path (canvas -> ray -> LCD ->
## Control) and hardware presses call TabletDevice.press_button(), so the film
## shows the shipped pipeline rather than a scripted animation.
##
## Running order: open, map interaction, documents, equipment status, messages,
## hardware navigation, power off/on, four colourways, then an orbit to the rear.
##
## The timeline is written in seconds and converted to frames, so it survives a
## change of capture rate.

const DEMO := "res://demo/main.tscn"

var _fps := 60
var _total := 1320
var _out_dir := "renders/_frames"
var _frame := 0
var _base_z := 0.0
var _demo: Control
var _presenter: TabletPresenter
var _hud: CanvasItem
var _steps: Array = []


func _ready() -> void:
	var args := _parse(OS.get_cmdline_user_args())
	_fps = maxi(1, int(args.get("fps", str(_fps))))
	_total = maxi(1, int(args.get("frames", str(_total))))
	_out_dir = str(args.get("out", _out_dir))
	var size := str(args.get("size", ""))
	if size.contains("x"):
		var parts := size.split("x")
		get_window().size = Vector2i(int(parts[0]), int(parts[1]))
	DirAccess.make_dir_recursive_absolute(_out_dir)
	_demo = (load(DEMO) as PackedScene).instantiate()
	add_child(_demo)
	_plan()
	_run.call_deferred()


func _parse(argv: PackedStringArray) -> Dictionary:
	var out := {}
	var i := 0
	while i < argv.size():
		if argv[i].begins_with("--"):
			var key := argv[i].substr(2)
			var value := ""
			if i + 1 < argv.size() and not argv[i + 1].begins_with("--"):
				value = argv[i + 1]
				i += 1
			out[key] = value
		i += 1
	return out


## Timeline in seconds. Each entry fires once, when the frame index is reached.
func _plan() -> void:
	_at(2.4, func() -> void: _drag(Vector2(105, 0)))
	_at(3.2, func() -> void: _tap_label("+"))
	_at(3.55, func() -> void: _tap_label("+"))
	_at(4.5, func() -> void: _tap_tab("DOCS"))
	_at(5.3, func() -> void: _tap_by_text("Power and endurance"))
	_at(6.1, func() -> void: _tap_by_text("NEXT"))
	_at(7.0, func() -> void: _tap_tab("STATUS"))
	_at(8.2, func() -> void: _press(&"nav_down"))
	_at(9.0, func() -> void: _tap_thread(1))
	_at(10.2, func() -> void: _press(&"home"))
	_at(11.0, func() -> void: _press(&"power"))
	_at(12.2, func() -> void: _press(&"power"))
	_at(13.0, func() -> void: _show_hud(true))
	_at(13.4, func() -> void: _demo.select_variant(0))
	_at(14.0, func() -> void: _demo.select_variant(1))
	_at(14.6, func() -> void: _demo.select_variant(2))
	_at(15.2, func() -> void: _demo.select_variant(3))
	_at(16.0, func() -> void: _show_hud(false))


func _at(seconds: float, action: Callable) -> void:
	_steps.append([int(round(seconds * _fps)), action])
	_steps.sort_custom(func(a: Array, b: Array) -> bool: return int(a[0]) < int(b[0]))


func _run() -> void:
	# The demo opens itself on its first frame; capture from the very start so the
	# opening animation is part of the film instead of being trimmed off.
	_presenter = _demo.presenter
	_hud = _demo.get_node_or_null("HUD") as CanvasItem
	if _hud:
		_hud.visible = false
	_presenter._resize_stage()
	_base_z = _presenter.camera.position.z
	while _frame < _total:
		for step: Array in _steps:
			if int(step[0]) == _frame:
				(step[1] as Callable).call()
		_drive_camera()
		# Capture after the frame is drawn, one frame per iteration.
		await RenderingServer.frame_post_draw
		var image := get_viewport().get_texture().get_image()
		image.save_png("%s/frame_%04d.png" % [_out_dir, _frame])
		_frame += 1
		if _frame % 240 == 0:
			print("  ", _frame, " / ", _total)
	print("RECORDED ", _frame, " frames to ", _out_dir)
	get_tree().quit()


## Handheld framing, then a turntable.
##
## For most of the film the camera drifts on a slow figure-of-eight with a little
## high-frequency tremor and a gentle dolly: that is what reads as "held in the
## hand" rather than "mounted on a jig". From ORBIT_START it eases into an orbit
## that turns the device to a three-quarter rear, so the film ends on the physical
## model rather than only its screen.
const ORBIT_START := 16.2
const ORBIT_END := 20.0
## Ends at a three-quarter rear rather than dead-on: at 135 degrees the side
## profile, corner overmoulds and palm rail all read, where a true rear shot is
## a flat panel.
const ORBIT_YAW_DEG := 135.0
const ORBIT_PITCH_DEG := 12.0


func _drive_camera() -> void:
	var t := float(_frame) / float(_fps)
	var u := clampf((t - ORBIT_START) / (ORBIT_END - ORBIT_START), 0.0, 1.0)
	var orbit := smoothstep(0.0, 1.0, u)
	var yaw := deg_to_rad(ORBIT_YAW_DEG * orbit)
	var pitch := deg_to_rad(ORBIT_PITCH_DEG * orbit)
	# Drift fades as the model turns away, so the reveal settles instead of wobbling.
	var calm := 1.0 - 0.55 * orbit
	var drift_x := (sin(t * 0.62) * 0.0045 + sin(t * 1.9) * 0.0009) * calm
	var drift_y := (cos(t * 0.48) * 0.0032 + sin(t * 2.3) * 0.0007) * calm
	var distance := _base_z * (1.0 + 0.03 * sin(t * 0.42 - 0.6) + 0.20 * orbit)
	var c := _presenter.camera
	c.position = Vector3(
		sin(yaw) * cos(pitch) * distance + drift_x,
		0.006 + sin(pitch) * distance + drift_y,
		cos(yaw) * cos(pitch) * distance
	)
	c.look_at(Vector3(0, 0.004, 0))
	c.rotation.z += sin(t * 0.31) * 0.0035


func _show_hud(shown: bool) -> void:
	if _hud:
		_hud.visible = shown


# -- input helpers ------------------------------------------------------------

func _tap_uv(uv: Vector2) -> void:
	var canvas := _presenter.canvas_point_at_uv(uv)
	if not canvas.is_finite():
		return
	var press := InputEventMouseButton.new()
	press.button_index = MOUSE_BUTTON_LEFT
	press.pressed = true
	press.position = canvas
	press.global_position = canvas
	_presenter._gui_input(press)
	var release := press.duplicate()
	release.pressed = false
	_presenter._gui_input(release)


func _tap_control(control: Control) -> void:
	if control == null:
		return
	var centre := control.get_global_rect().get_center()
	_tap_uv(centre / Vector2(_presenter.display.resolution))


## Drag across the LCD: press, move, release, exactly as a finger would.
func _drag(delta: Vector2) -> void:
	var start := _presenter.canvas_point_at_uv(Vector2(0.5, 0.45))
	if not start.is_finite():
		return
	var press := InputEventMouseButton.new()
	press.button_index = MOUSE_BUTTON_LEFT
	press.pressed = true
	press.position = start
	press.global_position = start
	_presenter._gui_input(press)
	for i in range(1, 9):
		var motion := InputEventMouseMotion.new()
		motion.position = start + delta * (float(i) / 8.0)
		motion.relative = delta / 8.0
		motion.button_mask = MOUSE_BUTTON_MASK_LEFT
		_presenter._gui_input(motion)
	var up := press.duplicate()
	up.pressed = false
	up.position = start + delta
	up.global_position = start + delta
	_presenter._gui_input(up)


func _press(action: StringName) -> void:
	_presenter.device.press_button(action)


func _tap_tab(label: String) -> void:
	var buttons: Dictionary = _demo.shell.get("_tab_buttons")
	for key: StringName in buttons.keys():
		var button: Button = buttons[key]
		if button.text == label:
			_tap_control(button)
			return


func _tap_thread(index: int) -> void:
	var app: Control = _demo.shell.get("_app_instances").get(&"inbox")
	if app == null:
		return
	var buttons: Array = app.get("_thread_buttons")
	if index < buttons.size():
		_tap_control(buttons[index])


func _tap_by_text(text: String) -> void:
	var app: Control = _demo.shell.get("_app_instances").get(_demo.shell.current_app())
	if app == null:
		return
	var found := _find_button(app, text)
	if found:
		_tap_control(found)


func _tap_label(label: String) -> void:
	_tap_by_text(label)


func _find_button(root: Node, text: String) -> Button:
	for child in root.get_children():
		if child is Button and (child as Button).text == text:
			return child
		var nested := _find_button(child, text)
		if nested:
			return nested
	return null


func _frames(count: int) -> void:
	for i in range(maxi(1, count)):
		await get_tree().process_frame
