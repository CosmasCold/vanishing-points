extends Node3D
## Verifies TabletWorldTouch: ray from a camera through a screen pixel must reach
## the LCD, tap the Control under it, and resolve hardware buttons outside the glass.
##
##   godot --path . res://godot_tools/verify_world_touch.tscn

const DEVICE_SCENE := "res://addons/rugged_tablet/scene/rugged_field_tablet.tscn"

var _pass := 0
var _fail := 0

var device: TabletDevice
var display: TabletDisplay
var camera: Camera3D
var touch: TabletWorldTouch
var _hits := 0
var _hardware: Array[StringName] = []


func _ready() -> void:
	camera = Camera3D.new()
	camera.position = Vector3(0, 0, 0.72)
	add_child(camera)
	camera.current = true

	device = load(DEVICE_SCENE).instantiate()
	add_child(device)
	device.rotation_degrees = Vector3.ZERO

	display = TabletDisplay.new()
	display.resolution = Vector2i(1280, 800)
	var button := Button.new()
	button.text = "TOUCH TARGET"
	button.size = Vector2(400, 200)
	button.position = Vector2(440, 300)
	button.pressed.connect(func() -> void: _hits += 1)
	add_child(display)
	display.set_content(button)

	touch = TabletWorldTouch.new()
	touch.device = device
	touch.display = display
	touch.camera = camera
	touch.hardware_pressed.connect(func(a: StringName) -> void: _hardware.append(a))
	add_child(touch)

	await get_tree().process_frame
	await get_tree().process_frame
	device.set_screen_texture(display.get_texture())
	await get_tree().process_frame

	_check("display texture is bound", device.screen_texture() != null)

	# -- a tap in the middle of the glass -------------------------------------
	var centre_local: Vector3 = device.screen_uv_to_local(Vector2(0.5, 0.5))
	var centre_px: Vector2 = camera.unproject_position(device.global_transform * centre_local)
	_click(centre_px)
	await get_tree().process_frame
	_check("camera-to-LCD tap reaches the Control", _hits == 1)

	# -- distance guard --------------------------------------------------------
	touch.max_distance = 0.05
	_click(centre_px)
	await get_tree().process_frame
	_check("tap ignored beyond max_distance", _hits == 1)
	touch.max_distance = 3.0

	# -- outside the glass is not a touch --------------------------------------
	var corner_local: Vector3 = device.screen_uv_to_local(Vector2(-0.4, 0.4))
	var corner_px: Vector2 = camera.unproject_position(device.global_transform * corner_local)
	_click(corner_px)
	await get_tree().process_frame
	_check("point outside the glass does not reach the Control", _hits == 1)

	# -- hardware button through the world ray --------------------------------
	var power_mesh := device.find_child("Button_Power", true, false) as MeshInstance3D
	_check("power button found in the device", power_mesh != null)
	if power_mesh:
		# Imported GLB meshes keep an identity transform with the geometry baked into
		# the vertices, so the node position is at the origin: use the AABB centre.
		var power_point: Vector3 = (
			power_mesh.global_transform * power_mesh.get_aabb().get_center())
		var power_px: Vector2 = camera.unproject_position(power_point)
		_click(power_px)
		await get_tree().process_frame
		_check("hardware press dispatched from world ray",
			_hardware.size() == 1 and _hardware[0] == &"power")

	print("\n%d passed, %d failed" % [_pass, _fail])
	print("WORLD_TOUCH_RESULT %s" % ("PASS" if _fail == 0 else "FAIL"))
	get_tree().quit(0 if _fail == 0 else 1)


func _click(px: Vector2) -> void:
	var motion := InputEventMouseMotion.new()
	motion.position = px
	motion.global_position = px
	touch._unhandled_input(motion)
	var down := InputEventMouseButton.new()
	down.button_index = MOUSE_BUTTON_LEFT
	down.pressed = true
	down.position = px
	down.global_position = px
	touch._unhandled_input(down)
	var up := InputEventMouseButton.new()
	up.button_index = MOUSE_BUTTON_LEFT
	up.pressed = false
	up.position = px
	up.global_position = px
	touch._unhandled_input(up)


func _check(label: String, ok: bool) -> void:
	if ok:
		_pass += 1
		print("  PASS  ", label)
	else:
		_fail += 1
		print("  FAIL  ", label)
