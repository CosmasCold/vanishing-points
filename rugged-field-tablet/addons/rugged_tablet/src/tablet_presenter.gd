class_name TabletPresenter
extends Control
## Full-screen presentation layer for the tablet.
##
## Renders the physical device into its own SubViewport with a lighting rig, shows
## it full-window, and converts screen pointer positions into LCD coordinates and
## hardware-button presses. Use it for a held/inspected tablet; for a tablet that
## lives in your world, use TabletDevice directly with TabletWorldTouch.

signal hardware_pressed(action: StringName)

@export var device_scene: PackedScene
@export var display_path: NodePath = ^"Display"

@export_group("Framing")
@export var camera_distance: float = 0.51
@export_range(5.0, 120.0) var camera_fov: float = 31.0
@export var rest_position: Vector3 = Vector3.ZERO
@export var rest_rotation: Vector3 = Vector3(-0.12, -0.09, -0.012)

@export_group("Animation")
@export var open_offset: Vector3 = Vector3(0.012, -0.22, -0.10)
@export var open_rotation: Vector3 = Vector3(-0.55, -0.08, -0.05)
@export var open_move_time: float = 0.38
@export var open_rotate_time: float = 0.42
@export var closed_offset: Vector3 = Vector3(0.018, -0.24, -0.08)
@export var closed_rotation: Vector3 = Vector3(-0.5, 0.05, 0.025)
@export var close_time: float = 0.23
@export var open_transition: Tween.TransitionType = Tween.TRANS_CUBIC

@export_group("Quality")
@export var screen_space_aa: Viewport.ScreenSpaceAA = Viewport.SCREEN_SPACE_AA_FXAA
@export var msaa: Viewport.MSAA = Viewport.MSAA_DISABLED
## Shrinks the offscreen buffers to 2x2 while closed so an idle tablet costs
## nothing. Disable if you keep the presenter visible for other reasons.
@export var release_buffers_when_closed: bool = true
## Ambient reflection cards give the glass something to reflect. They cost a
## ReflectionProbe render, so this is off by default.
@export var reflection_cards: bool = false

var stage: SubViewport
var camera: Camera3D
var device: TabletDevice
var display: TabletDisplay

var _screen_view: TextureRect
var _motion: Tween
var _last_uv := Vector2.ZERO
var _dragging := false
var _open := false


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	_build_stage()
	_build_screen_view()
	display = get_node_or_null(display_path) as TabletDisplay
	resized.connect(_resize_stage)
	_resize_stage()
	_bind_screen()
	closed_state()


func _build_stage() -> void:
	stage = SubViewport.new()
	stage.name = "HardwareStage"
	stage.own_world_3d = true
	stage.transparent_bg = true
	stage.msaa_3d = msaa
	stage.screen_space_aa = screen_space_aa
	stage.render_target_update_mode = SubViewport.UPDATE_DISABLED
	add_child(stage)

	if device_scene:
		device = device_scene.instantiate() as TabletDevice
		if device == null:
			push_error("TabletPresenter: device_scene root must use TabletDevice")
			return
		stage.add_child(device)
	device.position = rest_position
	device.rotation = rest_rotation

	camera = Camera3D.new()
	camera.name = "Camera"
	camera.position = Vector3(0, 0.006, camera_distance)
	camera.fov = camera_fov
	camera.near = 0.015
	camera.far = 5.0
	stage.add_child(camera)
	camera.look_at(Vector3.ZERO)

	var world := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_CLEAR_COLOR
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.64, 0.74, 0.82)
	env.ambient_light_energy = 0.28
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	env.ssao_enabled = true
	env.ssao_radius = 0.008
	env.ssao_intensity = 1.25
	world.environment = env
	stage.add_child(world)

	_light("Key_Softbox", Vector3(-0.30, 0.20, 0.22), Color(0.90, 0.95, 1.0), 0.62, true)
	_light("Warm_Fill", Vector3(0.30, 0.02, 0.25), Color(1.0, 0.88, 0.76), 0.10, false)
	_light("Top_Rim", Vector3(0.06, 0.28, -0.04), Color(0.64, 0.80, 1.0), 0.40, false)
	_light("Grazing_Side", Vector3(0.34, 0.06, 0.055), Color(0.72, 0.82, 0.92), 0.40, false)
	_light("Edge_Rim", Vector3(-0.18, 0.12, -0.30), Color(0.86, 0.92, 1.0), 0.22, false)

	# Reflection cards sit on render layer 2 so only the probe sees them; the
	# camera is restricted to layer 1 or they show up as bright slabs on the LCD.
	camera.cull_mask = 1
	if reflection_cards:
		for spec in [
			[Vector3(-0.21, 0.23, 0.30), Vector2(0.13, 0.31), Color(0.8, 0.87, 1.0)],
			[Vector3(0.30, 0.08, 0.23), Vector2(0.06, 0.24), Color(0.5, 0.43, 0.36)],
		]:
			var card := MeshInstance3D.new()
			var quad := QuadMesh.new()
			quad.size = spec[1]
			card.mesh = quad
			var mat := StandardMaterial3D.new()
			mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			mat.albedo_color = spec[2]
			mat.cull_mode = BaseMaterial3D.CULL_DISABLED
			card.material_override = mat
			card.layers = 2
			card.position = spec[0]
			stage.add_child(card)
			card.look_at(Vector3.ZERO)
		var probe := ReflectionProbe.new()
		probe.size = Vector3(1, 1, 1)
		probe.cull_mask = 2
		probe.intensity = 0.55
		probe.max_distance = 2.0
		probe.box_projection = false
		probe.update_mode = ReflectionProbe.UPDATE_ONCE
		stage.add_child(probe)

	if device:
		device.button_pressed.connect(func(action: StringName) -> void:
			hardware_pressed.emit(action)
		)


func _light(label: String, pos: Vector3, color: Color, energy: float, shadows: bool) -> void:
	var light := OmniLight3D.new()
	light.name = label
	light.position = pos
	light.light_color = color
	light.light_energy = energy
	light.light_specular = 0.35
	light.omni_range = 1.2
	light.light_size = 0.09
	light.shadow_enabled = shadows
	stage.add_child(light)


func _build_screen_view() -> void:
	_screen_view = TextureRect.new()
	_screen_view.name = "ScreenView"
	_screen_view.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_screen_view.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_screen_view.stretch_mode = TextureRect.STRETCH_SCALE
	_screen_view.texture = stage.get_texture()
	_screen_view.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_screen_view)


func _bind_screen() -> void:
	if device == null:
		return
	if display == null:
		display = get_node_or_null(display_path) as TabletDisplay
	if display and device:
		device.set_screen_texture(display.get_texture())


func _resize_stage() -> void:
	if stage == null:
		return
	var pixels := get_viewport_rect().size
	stage.size = Vector2i(maxi(640, int(pixels.x)), maxi(400, int(pixels.y)))
	if camera == null:
		return
	# Push the camera back on narrow windows so the whole enclosure stays framed.
	var aspect := float(stage.size.x) / maxf(1.0, float(stage.size.y))
	camera.position.z = maxf(camera_distance, camera_distance * (1.45 / aspect))


# -- presentation -------------------------------------------------------------

func present(open: bool) -> void:
	if _motion and _motion.is_running():
		_motion.kill()
	_open = open
	if open:
		_resize_stage()
		stage.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		if display:
			display.set_active(true)
		_bind_screen()
		device.position = open_offset
		device.rotation = open_rotation
		_motion = create_tween().set_parallel(true).set_trans(open_transition).set_ease(Tween.EASE_OUT)
		_motion.tween_property(device, "position", rest_position, open_move_time)
		_motion.tween_property(device, "rotation", rest_rotation, open_rotate_time)
	else:
		_motion = create_tween().set_parallel(true).set_trans(open_transition).set_ease(Tween.EASE_IN)
		_motion.tween_property(device, "position", closed_offset, close_time)
		_motion.tween_property(device, "rotation", closed_rotation, close_time)
		_motion.finished.connect(closed_state)


func closed_state() -> void:
	if not release_buffers_when_closed:
		return
	stage.render_target_update_mode = SubViewport.UPDATE_DISABLED
	stage.size = Vector2i(2, 2)
	if display:
		display.set_active(false)


func is_open() -> bool:
	return _open


# -- coordinate mapping -------------------------------------------------------

## Screen position (canvas pixels) -> normalised LCD coordinate.
func screen_uv_at(canvas_point: Vector2) -> Vector2:
	if stage == null or device == null or camera == null:
		return Vector2.INF
	var p := _to_stage_pixels(canvas_point)
	return device.ray_to_screen_uv(camera.project_ray_origin(p), camera.project_ray_normal(p))


## Normalised LCD coordinate -> canvas position. Inverse of screen_uv_at(), useful
## for placing UI around the device or for automated input testing.
func canvas_point_at_uv(uv: Vector2) -> Vector2:
	if stage == null or device == null or camera == null:
		return Vector2.INF
	var world: Vector3 = device.global_transform * device.screen_uv_to_local(uv)
	var in_stage := camera.unproject_position(world)
	return in_stage / Vector2(stage.size) * get_viewport_rect().size


## Screen position -> point in the device's local space on the hardware plane.
func local_point_at(canvas_point: Vector2) -> Vector3:
	var p := _to_stage_pixels(canvas_point)
	var inv := device.global_transform.affine_inverse()
	var origin := inv * camera.project_ray_origin(p)
	var direction := inv.basis * camera.project_ray_normal(p)
	if absf(direction.z) < 0.00001:
		return Vector3.INF
	var depth := TabletDevice.BUTTON_PLANE_Z
	return origin + direction * ((depth - origin.z) / direction.z)


func _to_stage_pixels(canvas_point: Vector2) -> Vector2:
	var size = get_viewport_rect().size
	return canvas_point / size * Vector2(stage.size)


# -- input --------------------------------------------------------------------

func _gui_input(event: InputEvent) -> void:
	if device == null or display == null:
		return
	if event is InputEventMouse:
		var uv := screen_uv_at(event.position)
		if uv.is_finite():
			if event is InputEventMouseMotion:
				display.pointer_move(uv, event.button_mask)
			elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
				display.pointer_button(uv, event.pressed)
				_dragging = event.pressed
				if event.pressed:
					accept_event()
			return
		# Off the LCD: test the hardware buttons on the surrounding bezel.
		if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
			var local := local_point_at(event.position)
			if local.is_finite():
				var action := device.button_at_local(local)
				if action != &"":
					device.press_button(action)
					accept_event()


func _input(event: InputEvent) -> void:
	if not is_visible_in_tree() or display == null:
		return
	if event is InputEventKey and event.pressed and event.keycode in [KEY_ESCAPE, KEY_TAB]:
		return
	if event is InputEventKey:
		display.push_key(event)
		get_viewport().set_input_as_handled()


func _exit_tree() -> void:
	# Release in dependency order: the stage texture first (it is the newest owner
	# of the render target), then the panel, then the materials that point at it.
	if _motion and _motion.is_valid() and _motion.is_running():
		_motion.kill()
	_motion = null
	if is_instance_valid(_screen_view):
		_screen_view.texture = null
	if display and is_instance_valid(display):
		display.release()
	if device and is_instance_valid(device):
		device.release_textures()
