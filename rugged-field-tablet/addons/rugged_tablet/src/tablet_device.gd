class_name TabletDevice
extends Node3D
## The physical Rugged Field Tablet.
##
## Owns presentation state only: housing colourway, display power, LED states,
## hardware button feedback and the screen surface texture. It has no knowledge of
## what is being displayed, and no dependency on any other project.
##
## Node names come straight from the exported model, so a custom build that keeps
## the same part names works without code changes.

signal button_pressed(action: StringName)
signal power_changed(on: bool, state: int)
signal led_changed(index: int, on: bool)

enum PowerState { OFF, ON, DIM }

const SCREEN_NODE := "Display_ActiveArea"
const GLASS_NODE := "Display_CoverGlass"
const BRANDING_NODE := "Plate_BrandingDecal"
const LED_NODES: Array[String] = ["LED_Status_Green", "LED_Status_Amber"]

## Display geometry as exported. Used for touch mapping and screen sizing.
const SCREEN_WIDTH_M := 0.280
const SCREEN_HEIGHT_M := 0.175
const SCREEN_PLANE_Z := 0.0147
## Buttons sit slightly proud of the front face; this is the plane a press is
## tested against.
const BUTTON_PLANE_Z := 0.021

## Live device count. The material and font caches are static, so the last device
## to leave the tree releases them; otherwise their textures outlive the scene and
## the engine reports them as leaked at shutdown.
static var _live_count: int = 0

@export_enum("Graphite", "Olive", "DesertTan", "IndustrialOrange")
var housing_variant: String = "Graphite":
	set(value):
		housing_variant = value
		if is_inside_tree():
			_apply_housing()

@export_range(0.0, 2.0, 0.01) var screen_brightness: float = 1.0:
	set(value):
		screen_brightness = value
		if is_inside_tree():
			_apply_screen()

@export_range(0.0, 1.0, 0.01) var glass_reflection: float = 0.34:
	set(value):
		glass_reflection = value
		if is_inside_tree():
			_apply_glass()

@export var power_state: PowerState = PowerState.ON:
	set(value):
		power_state = value
		if is_inside_tree():
			_apply_screen()
			power_changed.emit(value != PowerState.OFF, int(value))

## Name -> action emitted when that part is pressed. Extend this to map extra
## hardware parts added in a custom model.
@export var button_actions: Dictionary = {
	"Button_Power": &"power",
	"Button_Home": &"home",
	"Button_NavUp": &"nav_up",
	"Button_NavDown": &"nav_down",
}

@export var button_travel := 0.0006
@export var button_press_time := 0.06
@export var button_release_time := 0.12

var _screen: MeshInstance3D
var _glass: MeshInstance3D
var _branding: MeshInstance3D
var _buttons: Array[MeshInstance3D] = []
var _housing_meshes: Array[MeshInstance3D] = []
var _led_meshes: Array[MeshInstance3D] = []
var _led_base_energy: Array[float] = []
var _screen_texture: Texture2D
var _screen_material: StandardMaterial3D
var _glass_material: StandardMaterial3D
var _branding_material: StandardMaterial3D


func _ready() -> void:
	_live_count += 1
	_screen = find_child(SCREEN_NODE, true, false) as MeshInstance3D
	_glass = find_child(GLASS_NODE, true, false) as MeshInstance3D
	_branding = find_child(BRANDING_NODE, true, false) as MeshInstance3D
	for action_name: String in button_actions.keys():
		var node := find_child(action_name, true, false) as MeshInstance3D
		if node:
			_buttons.append(node)
	for led_name: String in LED_NODES:
		var led := find_child(led_name, true, false) as MeshInstance3D
		_led_meshes.append(led)
		_led_base_energy.append(_energy_of(led))
	_collect_housing()
	_apply_housing()
	_apply_glass()
	_apply_screen()
	_apply_branding()


# -- public API ---------------------------------------------------------------

## Supply the LCD image. Usually TabletDisplay.texture.
func set_screen_texture(texture: Texture2D) -> void:
	_screen_texture = texture
	_apply_screen()


func set_power(state: PowerState) -> void:
	power_state = state


func toggle_power() -> void:
	set_power(PowerState.OFF if power_state != PowerState.OFF else PowerState.ON)


func is_powered() -> bool:
	return power_state != PowerState.OFF


func set_led(index: int, on: bool, energy_scale: float = 1.0) -> void:
	if index < 0 or index >= _led_meshes.size():
		return
	var mesh := _led_meshes[index]
	if not is_instance_valid(mesh):
		return
	var mat := mesh.material_override as StandardMaterial3D
	if mat == null:
		var source := mesh.get_active_material(0) as StandardMaterial3D
		if source == null:
			return
		mat = source.duplicate() as StandardMaterial3D
		mesh.material_override = mat
	mat.emission_energy_multiplier = _led_base_energy[index] * energy_scale if on else 0.0
	led_changed.emit(index, on)


## Brief pulse, useful for "touch registered" feedback.
func flash_led(index: int, time: float = 0.12) -> void:
	set_led(index, true, 2.2)
	await get_tree().create_timer(time).timeout
	set_led(index, true, 1.0)


func press_button(action: StringName) -> void:
	for node in _buttons:
		if button_actions.get(node.name, &"") == action:
			_animate_button(node)
			break
	button_pressed.emit(action)


## Which hardware button, if any, is under a point in this device's local space.
func button_at_local(local_point: Vector3) -> StringName:
	if absf(local_point.z - BUTTON_PLANE_Z) > 0.0025:
		return &""
	for node in _buttons:
		var mesh := node.mesh
		if mesh == null:
			continue
		var bounds := mesh.get_aabb()
		var centre := node.position
		var rect := Rect2(
			Vector2(centre.x + bounds.position.x, centre.y + bounds.position.y),
			Vector2(bounds.size.x, bounds.size.y)
		).grow(0.0015)
		if rect.has_point(Vector2(local_point.x, local_point.y)):
			return button_actions.get(node.name, &"")
	return &""


## Maps a point in local space onto the LCD: (0,0) top-left, (1,1) bottom-right.
func local_to_screen_uv(local_point: Vector3) -> Vector2:
	return Vector2(
		local_point.x / SCREEN_WIDTH_M + 0.5,
		0.5 - local_point.y / SCREEN_HEIGHT_M
	)


func screen_uv_to_local(uv: Vector2) -> Vector3:
	return Vector3(
		(uv.x - 0.5) * SCREEN_WIDTH_M,
		(0.5 - uv.y) * SCREEN_HEIGHT_M,
		SCREEN_PLANE_Z
	)


## Projects a world-space ray onto the LCD plane. Returns Vector2.INF on a miss.
func ray_to_screen_uv(world_origin: Vector3, world_direction: Vector3) -> Vector2:
	var inv := global_transform.affine_inverse()
	var origin := inv * world_origin
	var direction := inv.basis * world_direction
	if absf(direction.z) < 0.00001:
		return Vector2.INF
	var t := (SCREEN_PLANE_Z - origin.z) / direction.z
	if t < 0.0:
		return Vector2.INF
	var hit := origin + direction * t
	var uv := local_to_screen_uv(hit)
	if uv.x < 0.0 or uv.x > 1.0 or uv.y < 0.0 or uv.y > 1.0:
		return Vector2.INF
	return uv


func screen_texture() -> Texture2D:
	return _screen_texture


# -- internals ----------------------------------------------------------------

func _collect_housing() -> void:
	_housing_meshes.clear()
	for mesh: MeshInstance3D in find_children("*", "MeshInstance3D", true, false):
		var mat := mesh.get_active_material(0)
		if mat and String(mat.resource_name).contains("Housing"):
			_housing_meshes.append(mesh)


func _apply_housing() -> void:
	var mat := TabletMaterials.housing(housing_variant)
	for mesh in _housing_meshes:
		if is_instance_valid(mesh):
			mesh.material_override = mat


func _apply_screen() -> void:
	if not is_instance_valid(_screen):
		return
	if _screen_material == null:
		_screen_material = TabletMaterials.screen(screen_brightness)
		_screen.material_override = _screen_material
	if power_state == PowerState.OFF:
		_screen_material.albedo_texture = null
		_screen_material.albedo_color = Color(0.020, 0.026, 0.030)
		return
	var level := screen_brightness * (0.35 if power_state == PowerState.DIM else 1.0)
	_screen_material.albedo_texture = _screen_texture
	_screen_material.albedo_color = Color(level, level, level)


func _apply_glass() -> void:
	if not is_instance_valid(_glass):
		return
	_glass_material = TabletMaterials.cover_glass(glass_reflection)
	_glass.material_override = _glass_material
	_glass.visible = glass_reflection > 0.001


func _apply_branding() -> void:
	if not is_instance_valid(_branding):
		return
	_branding_material = TabletMaterials.branding()
	_branding.material_override = _branding_material


func set_branding_texture(texture: Texture2D) -> void:
	if not is_instance_valid(_branding):
		return
	if _branding_material == null:
		_apply_branding()
	_branding_material.albedo_texture = texture


## Drops every reference the device's materials hold to resources owned elsewhere.
## The LCD material points at the `ViewportTexture` owned by `TabletDisplay`; if the
## device outlives that viewport the texture RID is orphaned and the engine reports
## a leak on shutdown. Called automatically on exit.
func release_textures() -> void:
	if is_instance_valid(_screen):
		if _screen_material:
			_screen_material.albedo_texture = null
		_screen.material_override = null
	if is_instance_valid(_branding):
		if _branding_material:
			_branding_material.albedo_texture = null
		_branding.material_override = null
	if is_instance_valid(_glass):
		_glass.material_override = null
	_screen_texture = null
	_screen_material = null
	_branding_material = null
	_glass_material = null


func _exit_tree() -> void:
	release_textures()
	_live_count = maxi(0, _live_count - 1)
	if _live_count == 0:
		TabletMaterials.clear_cache()
		TabletTheme.clear_cache()


func _animate_button(node: MeshInstance3D) -> void:
	var rest := node.position
	var tween := create_tween()
	tween.tween_property(node, "position", rest - Vector3(0, 0, button_travel), button_press_time)
	tween.tween_property(node, "position", rest, button_release_time)


func _energy_of(mesh: MeshInstance3D) -> float:
	if not is_instance_valid(mesh):
		return 1.0
	var mat := mesh.get_active_material(0) as StandardMaterial3D
	return mat.emission_energy_multiplier if mat else 1.0
