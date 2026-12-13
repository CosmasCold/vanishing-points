extends Node
## Lifecycle verification: resource ownership across repeated use.
##
##   godot --path . res://godot_tools/verify_lifecycle.tscn
##
## Exercises the paths that leak in practice — opening and closing the presenter,
## instantiating and destroying the device on its own, replacing screen content,
## and building/tearing down the whole demonstration — then reports the object
## delta. The shutdown leak report itself is on stderr: a clean run prints no
## "leaked ... at exit" lines (tools/verify_lifecycle.py checks that).
##
## Exits non-zero on failure.

const DEMO := preload("res://demo/main.tscn")
const PRESENTER := preload("res://addons/rugged_tablet/scene/tablet_presenter.tscn")
const DEVICE := preload("res://addons/rugged_tablet/scene/rugged_field_tablet.tscn")
const SHELL := preload("res://addons/rugged_tablet/demo_apps/demo_shell.tscn")
const DISPLAY_SCRIPT := preload("res://addons/rugged_tablet/src/tablet_display.gd")

const DEVICE_CYCLES := 25
const DISPLAY_CYCLES := 25
const PRESENTER_CYCLES := 12
const OPEN_CLOSE_CYCLES := 15

var _failures: Array[String] = []


func _ready() -> void:
	run.call_deferred()


func _check(condition: bool, label: String, detail: String = "") -> void:
	if condition:
		print("  PASS  ", label, ("  (" + detail + ")") if detail != "" else "")
	else:
		print("  FAIL  ", label, ("  (" + detail + ")") if detail != "" else "")
		_failures.append(label)


func _objects() -> int:
	return int(Performance.get_monitor(Performance.OBJECT_COUNT))


func _nodes() -> int:
	return int(Performance.get_monitor(Performance.OBJECT_NODE_COUNT))


func run() -> void:
	await _frames(4)

	print("\n=== OPEN / CLOSE CYCLES ===")
	var presenter: TabletPresenter = PRESENTER.instantiate()
	add_child(presenter)
	presenter.display.set_content(SHELL.instantiate())
	await _frames(4)
	var lcd: MeshInstance3D = presenter.device.find_child(
		TabletDevice.SCREEN_NODE, true, false)
	print("  ·      %d open/close pairs" % OPEN_CLOSE_CYCLES)
	for i in range(OPEN_CLOSE_CYCLES):
		presenter.present(true)
		await get_tree().create_timer(0.5).timeout
		if i == 0:
			_check(presenter.stage.size.x >= 640, "stage resized while open",
				str(presenter.stage.size))
			_check(presenter.stage.render_target_update_mode == SubViewport.UPDATE_ALWAYS,
				"stage rendering while open")
			_check(presenter.display.get_texture() != null, "panel texture available")
		presenter.present(false)
		await get_tree().create_timer(0.32).timeout
		_check(presenter.stage.size == Vector2i(2, 2), "buffers released while closed",
			str(presenter.stage.size))
		_check(presenter.stage.render_target_update_mode == SubViewport.UPDATE_DISABLED,
			"stage idle while closed")
	# Re-opening must re-bind the same panel texture to the LCD material.
	presenter.present(true)
	await get_tree().create_timer(0.5).timeout
	var screen_mat := lcd.material_override as StandardMaterial3D
	_check(screen_mat != null and screen_mat.albedo_texture != null,
		"LCD re-binds the panel after reopening")
	_check(screen_mat == presenter.device.screen_texture() or
		screen_mat.albedo_texture == presenter.display.get_texture(),
		"LCD texture is the panel texture", "shared ViewportTexture")
	var device_ref := presenter.device
	presenter.queue_free()
	await _frames(5)
	_check(not is_instance_valid(device_ref), "presenter frees its device")
	_check(not is_instance_valid(lcd), "presenter frees its meshes")

	print("\n=== DEVICE INSTANTIATE / DESTROY ===")
	var device_leak := await _cycle_devices(DEVICE_CYCLES)
	_check(device_leak <= 0, "device cycles leave no objects behind",
		"%+d objects over %d cycles" % [device_leak, DEVICE_CYCLES])

	print("\n=== DISPLAY INSTANTIATE / DESTROY ===")
	var display_leak := await _cycle_displays(DISPLAY_CYCLES)
	_check(display_leak <= 0, "display cycles leave no objects behind",
		"%+d objects over %d cycles" % [display_leak, DISPLAY_CYCLES])

	print("\n=== FULL DEMO INSTANTIATE / DESTROY ===")
	var demo_leak := await _cycle_demo(PRESENTER_CYCLES)
	_check(demo_leak <= 0, "demo cycles leave no objects behind",
		"%+d objects over %d cycles" % [demo_leak, PRESENTER_CYCLES])

	print("\n=== TREE STATE ===")
	var orphans := int(Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT))
	_check(orphans == 0, "no orphan nodes", str(orphans))
	print("  ·      %d objects, %d nodes live" % [_objects(), _nodes()])

	print("\n=== SUMMARY ===")
	print("  %d checks failed" % _failures.size())
	for f in _failures:
		print("    - ", f)
	print("LIFECYCLE_RESULT ", "PASS" if _failures.is_empty() else "FAIL")
	await _frames(2)
	get_tree().quit(0 if _failures.is_empty() else 1)


func _cycle_devices(count: int) -> int:
	# Warm the resource cache first so the measurement is about nodes, not the
	# first load of the GLB and its textures.
	var warm: TabletDevice = DEVICE.instantiate()
	add_child(warm)
	await _frames(3)
	warm.queue_free()
	await _frames(4)
	var baseline := _objects()
	for i in range(count):
		var device: TabletDevice = DEVICE.instantiate()
		add_child(device)
		await _frames(1)
		device.housing_variant = TabletMaterials.VARIANTS[i % TabletMaterials.VARIANTS.size()]
		device.set_power(TabletDevice.PowerState.OFF)
		device.set_power(TabletDevice.PowerState.ON)
		device.set_led(0, i % 2 == 0)
		device.queue_free()
		await _frames(2)
	return _objects() - baseline


func _cycle_displays(count: int) -> int:
	var display := Node.new()
	display.set_script(DISPLAY_SCRIPT)
	add_child(display)
	await _frames(2)
	display.set_content(SHELL.instantiate())
	await _frames(2)
	display.queue_free()
	await _frames(3)
	var baseline := _objects()
	for i in range(count):
		var panel := Node.new()
		panel.set_script(DISPLAY_SCRIPT)
		add_child(panel)
		await _frames(1)
		panel.set_content(SHELL.instantiate())
		await _frames(1)
		# Replace the content a couple of times: freeing a hosted Control while a
		# texture view still points at the panel is the classic ownership bug.
		for k in range(3):
			panel.set_content(SHELL.instantiate())
			await _frames(1)
		if i == 0:
			_check(panel.get_texture() != null, "display exposes a texture")
		panel.queue_free()
		await _frames(2)
	return _objects() - baseline


func _instantiate_demo() -> Control:
	var demo: Control = DEMO.instantiate()
	add_child(demo)
	return demo


func _cycle_demo(count: int) -> int:
	var warm := _instantiate_demo()
	await _frames(6)
	warm.queue_free()
	await _frames(6)
	var baseline := _objects()
	for i in range(count):
		var demo := _instantiate_demo()
		await _frames(6)
		if i == 0:
			_check(demo.presenter.device != null, "demo presenter builds a device")
		demo.presenter.present(false)
		await get_tree().create_timer(0.32).timeout
		demo.queue_free()
		await _frames(3)
	return _objects() - baseline


func _frames(count: int) -> void:
	for i in range(maxi(1, count)):
		await get_tree().process_frame
