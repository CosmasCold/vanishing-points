class_name TabletWorldTouch
extends Node
## Lets the player touch a tablet that lives in the 3D world.
##
## Ray-casts from a Camera3D through the pointer, projects the hit onto the LCD and
## forwards it to a TabletDisplay. Buttons outside the glass are reported as
## hardware presses.

signal hardware_pressed(action: StringName)

@export var device: TabletDevice
@export var display: TabletDisplay
@export var camera: Camera3D
## Optional: only react while this node (usually the player) can see the device.
@export var max_distance: float = 3.0
@export var enabled: bool = true

var _last_uv := Vector2.INF
var _pressed := false


func _ready() -> void:
	if camera == null:
		camera = get_viewport().get_camera_3d()


func _unhandled_input(event: InputEvent) -> void:
	if not enabled or device == null or display == null or camera == null:
		return
	if event is InputEventMouse:
		var mouse := event as InputEventMouse
		var origin := camera.project_ray_origin(mouse.position)
		var direction := camera.project_ray_normal(mouse.position)
		var uv := device.ray_to_screen_uv(origin, direction)
		if uv != Vector2.INF:
			# Distance guard so the tablet cannot be operated through walls.
			var focus := device.global_transform * device.screen_uv_to_local(Vector2(0.5, 0.5))
			if origin.distance_to(focus) > max_distance:
				return
			_last_uv = uv
			if event is InputEventMouseMotion:
				display.pointer_move(uv, mouse.button_mask)
			elif event is InputEventMouseButton and mouse.button_index == MOUSE_BUTTON_LEFT:
				display.pointer_button(uv, mouse.pressed)
				_pressed = mouse.pressed
				if mouse.pressed:
					get_viewport().set_input_as_handled()
			return
		if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
			var inv := device.global_transform.affine_inverse()
			var local_origin := inv * origin
			var local_dir := inv.basis * direction
			if absf(local_dir.z) < 0.00001:
				return
			var t := (TabletDevice.BUTTON_PLANE_Z - local_origin.z) / local_dir.z
			if t <= 0.0:
				return
			var action := device.button_at_local(local_origin + local_dir * t)
			if action != &"":
				device.press_button(action)
				hardware_pressed.emit(action)
				get_viewport().set_input_as_handled()
	elif event is InputEventKey and event.pressed and not event.echo:
		display.push_key(event)
