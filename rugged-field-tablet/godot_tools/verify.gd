extends Node
## Asset verification. Run with:
##   godot --path . res://godot_tools/verify.tscn
##
## Checks the device scene, the touch pipeline end to end, hardware hit testing,
## power and variant state, and reports render cost. Exits non-zero on failure.

var _failures: Array[String] = []
var _notes: Array[String] = []
var _demo: Control


func _ready() -> void:
	_demo = (load("res://demo/main.tscn") as PackedScene).instantiate()
	add_child(_demo)
	run.call_deferred()


func _check(condition: bool, label: String, detail: String = "") -> void:
	if condition:
		print("  PASS  ", label, ("  (" + detail + ")") if detail != "" else "")
	else:
		print("  FAIL  ", label, ("  (" + detail + ")") if detail != "" else "")
		_failures.append(label)


func _note(text: String) -> void:
	print("  ·     ", text)
	_notes.append(text)


func run() -> void:
	await _frames(8)
	var presenter: TabletPresenter = _demo.presenter
	var device: TabletDevice = presenter.device
	var display: TabletDisplay = presenter.display
	var shell: Node = _demo.shell

	print("\n=== DEVICE SCENE ===")
	var meshes: Array[Node] = device.find_children("*", "MeshInstance3D", true, false)
	var tris := 0
	var surfaces := 0
	for mesh in meshes:
		var instance := mesh as MeshInstance3D
		if instance.mesh == null:
			continue
		for s in range(instance.mesh.get_surface_count()):
			surfaces += 1
			var arrays := instance.mesh.surface_get_arrays(s)
			var indices: PackedInt32Array = arrays[Mesh.ARRAY_INDEX]
			if indices.size() > 0:
				tris += indices.size() / 3
			else:
				var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
				tris += verts.size() / 3
	_check(meshes.size() >= 80, "named mesh parts present", "%d meshes" % meshes.size())
	_note("%d surfaces, %d triangles in the device scene" % [surfaces, tris])

	for required in ["Housing_RearShell", "Housing_FrontBezel", "Display_ActiveArea",
			"Display_CoverGlass", "Button_Power", "Button_Home", "Button_NavUp",
			"Button_NavDown", "Plate_Identification", "Plate_BrandingDecal",
			"LED_Status_Green", "LED_Status_Amber", "Screw_TorxHead_01",
			"Corner_Overmold_NE", "Port_USB_C_Cap", "Rear_PalmRail_L"]:
		_check(device.find_child(required, true, false) != null, "part " + required)

	print("\n=== SCREEN SURFACE ===")
	_check(display.resolution == Vector2i(1280, 800), "display resolution",
		str(display.resolution))
	_check(display.get_texture() != null, "display texture exposed")
	_check(shell != null, "content scene hosted")
	_check(_demo.shell.has_method("set_app"), "content is an application shell")
	var screen: MeshInstance3D = device.find_child("Display_ActiveArea", true, false)
	var screen_mat: StandardMaterial3D = screen.material_override
	_check(screen_mat != null and screen_mat.albedo_texture != null,
		"LCD texture bound to the physical screen")

	print("\n=== TOUCH MAPPING ===")
	# Round-trip five points through both directions of the mapping.
	var worst := 0.0
	for uv in [Vector2(0.02, 0.02), Vector2(0.5, 0.5), Vector2(0.97, 0.03),
			Vector2(0.03, 0.97), Vector2(0.62, 0.41)]:
		var canvas: Vector2 = presenter.canvas_point_at_uv(uv)
		var back: Vector2 = presenter.screen_uv_at(canvas)
		worst = maxf(worst, (back - uv).length())
	_check(worst < 0.004, "LCD <-> screen round trip", "max error %.5f uv" % worst)
	_check(not presenter.screen_uv_at(Vector2(4, 4)).is_finite(),
		"points outside the glass are rejected")

	print("\n=== TOUCH ACTIVATION ===")
	var started := Time.get_ticks_usec()
	var tab := _find_tab(shell, "STATUS")
	_check(tab != null, "STATUS tab located in screen space")
	if tab != null:
		var centre: Vector2 = tab.get_global_rect().get_center()
		var uv := centre / Vector2(display.resolution)
		var canvas: Vector2 = presenter.canvas_point_at_uv(uv)
		var press := InputEventMouseButton.new()
		press.button_index = MOUSE_BUTTON_LEFT
		press.pressed = true
		press.position = canvas
		press.global_position = canvas
		presenter._gui_input(press)
		var release := press.duplicate()
		release.pressed = false
		presenter._gui_input(release)
		var dispatch_ms := (Time.get_ticks_usec() - started) / 1000.0
		await _frames(3)
		var current := String(shell.current_app())
		_check(current == "status", "tap switched application", "now '%s'" % current)
		_note("pointer dispatch into the UI took %.3f ms" % dispatch_ms)

	# A drag must reach the map canvas and pan it.
	await shell.set_app(&"map")
	await _frames(2)
	var map: Control = shell.get("_app_instances").get(&"map")
	if map:
		var pan_before: Vector2 = map.get("pan")
		var start_canvas: Vector2 = presenter.canvas_point_at_uv(Vector2(0.5, 0.45))
		var move := InputEventMouseButton.new()
		move.button_index = MOUSE_BUTTON_LEFT
		move.pressed = true
		move.position = start_canvas
		presenter._gui_input(move)
		var motion := InputEventMouseMotion.new()
		motion.position = start_canvas + Vector2(40, 0)
		motion.relative = Vector2(40, 0)
		motion.button_mask = MOUSE_BUTTON_MASK_LEFT
		presenter._gui_input(motion)
		var up := move.duplicate()
		up.pressed = false
		up.position = start_canvas + Vector2(40, 0)
		presenter._gui_input(up)
		await _frames(2)
		_check(map.get("pan") != pan_before, "drag pans the map",
			"%s -> %s" % [pan_before, map.get("pan")])

	print("\n=== HARDWARE BUTTONS ===")
	var hit: StringName = device.button_at_local(Vector3(0.153, 0.057, TabletDevice.BUTTON_PLANE_Z))
	_check(hit == &"power", "power button hit test", String(hit))
	hit = device.button_at_local(Vector3(-0.153, 0.014, TabletDevice.BUTTON_PLANE_Z))
	_check(hit == &"nav_up", "nav up hit test", String(hit))
	hit = device.button_at_local(Vector3(0.0, 0.0, TabletDevice.BUTTON_PLANE_Z))
	_check(hit == &"", "screen centre is not a button", "'%s'" % String(hit))

	var pressed_count := [0]
	device.button_pressed.connect(func(_a: StringName) -> void: pressed_count[0] += 1)
	var power_before := device.power_state
	device.press_button(&"power")
	await _frames(2)
	_check(pressed_count[0] == 1, "hardware press emits signal")
	# One press must produce one state change. Two handlers listening to the same
	# press toggled twice and cancelled out, which is exactly what this catches.
	_check(device.power_state != power_before, "hardware press changes state once",
		"%d -> %d" % [power_before, device.power_state])

	print("\n=== POWER AND VARIANTS ===")
	# The hardware press above really changed the device state, so start from a
	# known one rather than assuming what the previous section left behind.
	device.set_power(TabletDevice.PowerState.ON)
	await _frames(2)
	await _demo.toggle_power()
	await _frames(2)
	_check(device.power_state == TabletDevice.PowerState.OFF, "power off state")
	_check(screen_mat.albedo_texture == null, "screen texture cleared when powered off")
	await _demo.toggle_power()
	await _frames(2)
	_check(device.is_powered(), "power restored")

	for i in range(TabletMaterials.VARIANTS.size()):
		_demo.select_variant(i)
		await _frames(1)
		var housing: MeshInstance3D = device.find_child("Housing_RearShell", true, false)
		var mat: StandardMaterial3D = housing.material_override
		var expected := "TabletHousing_" + TabletMaterials.VARIANTS[i]
		_check(mat != null and mat.resource_name == expected,
			"variant " + TabletMaterials.VARIANTS[i],
			mat.resource_name if mat else "none")
	_demo.select_variant(0)

	print("\n=== RENDER COST ===")
	# Frame timings are only comparable with vsync off, and a 30-frame window is
	# inside the noise. Sample alternating runs and take the fastest of each.
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	Engine.max_fps = 0
	await _frames(20)
	var draws := int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME))
	var prims := int(Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME))
	var tex_mem := Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED)
	var vid_mem := Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED)
	_note("draw calls %d, primitives %d" % [draws, prims])
	_note("engine texture memory %.1f MB, video memory %.1f MB"
		% [tex_mem / 1048576.0, vid_mem / 1048576.0])

	var active_ms := 9999.0
	var idle_ms := 9999.0
	for pass_index in range(3):
		presenter.present(true)
		await _frames(20)
		active_ms = minf(active_ms, await _average_frame_ms(80))
		presenter.closed_state()
		await _frames(20)
		idle_ms = minf(idle_ms, await _average_frame_ms(80))
	presenter.present(true)
	_note("frame %.3f ms with the panel live, %.3f ms with buffers released"
		% [active_ms, idle_ms])
	_note("offscreen panel costs %.3f ms per frame at 1280x800" % maxf(0.0, active_ms - idle_ms))
	_check(idle_ms <= active_ms * 1.08, "releasing buffers does not regress frame cost",
		"%.3f vs %.3f ms" % [idle_ms, active_ms])

	print("\n=== SUMMARY ===")
	print("  %d checks failed" % _failures.size())
	if _failures.size() > 0:
		for f in _failures:
			print("    - ", f)
	print("VERIFY_RESULT ", "PASS" if _failures.is_empty() else "FAIL")
	await _frames(2)
	get_tree().quit(0 if _failures.is_empty() else 1)


func _average_frame_ms(frames: int) -> float:
	var start := Time.get_ticks_usec()
	for i in range(frames):
		await get_tree().process_frame
	return (Time.get_ticks_usec() - start) / (float(frames) * 1000.0)


func _find_tab(shell: Node, label: String) -> Button:
	var buttons: Dictionary = shell.get("_tab_buttons")
	for key: StringName in buttons.keys():
		var button: Button = buttons[key]
		if button.text == label:
			return button
	return null


func _frames(count: int) -> void:
	for i in range(maxi(1, count)):
		await get_tree().process_frame
