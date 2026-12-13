class_name TabletDisplay
extends Node
## The tablet's operating system surface, decoupled from the physical device.
##
## Hosts any Godot Control scene inside a SubViewport and forwards pointer input to
## it in screen pixels. It knows nothing about the physics, materials or gameplay
## of the project it is dropped into.

signal content_ready(control: Control)
signal content_changed(control: Control)

## Pixel size of the offscreen panel. 1280x800 is 2x the authored layout and is
## cheap enough to leave running; raise it for hero close-ups.
@export var resolution: Vector2i = Vector2i(1280, 800)
## The logical size applications are authored against. Content is scaled from here
## to `resolution`, so a 1280x800 app fills a 2560x1600 panel without edits.
@export var design_size: Vector2 = Vector2(1280, 800)
## Scene to load as the screen content. May be left empty and supplied at runtime
## with set_content().
@export var content_scene: PackedScene
## Keep the panel rendering while nothing is looking at it. Turning this off and
## calling set_active(true) around presentation is the main idle-cost lever.
@export var render_always: bool = true
@export var transparent_background: bool = false

var viewport: SubViewport
var content: Control

var _last_pointer := Vector2.ZERO
var _pointer_down := false


func _ready() -> void:
	_build_viewport()
	if content_scene:
		set_content_scene(content_scene)


func _build_viewport() -> void:
	viewport = SubViewport.new()
	viewport.name = "ScreenSurface"
	viewport.size = resolution
	viewport.disable_3d = true
	viewport.transparent_bg = transparent_background
	viewport.handle_input_locally = true
	viewport.gui_embed_subwindows = true
	viewport.render_target_update_mode = (
		SubViewport.UPDATE_ALWAYS if render_always else SubViewport.UPDATE_DISABLED
	)
	add_child(viewport)


# -- content ------------------------------------------------------------------

func set_content_scene(scene: PackedScene) -> void:
	var instance := scene.instantiate()
	if instance is Control:
		set_content(instance as Control)
	else:
		push_error("TabletDisplay: content scene root must be a Control")


func set_content(control: Control) -> void:
	if content and is_instance_valid(content):
		content.queue_free()
	content = control
	viewport.add_child(content)
	# Size the root only after it is in the tree: sizing a full-rect Control before
	# it has a parent makes Godot re-apply the anchors and double the rect.
	content.set_anchors_preset(Control.PRESET_TOP_LEFT)
	content.position = Vector2.ZERO
	content.size = design_size
	content.scale = Vector2(resolution) / design_size
	content_ready.emit(content)
	content_changed.emit(content)


func clear_content() -> void:
	if content and is_instance_valid(content):
		content.queue_free()
	content = null


func get_texture() -> Texture2D:
	return viewport.get_texture() if is_instance_valid(viewport) else null


func screen_size() -> Vector2i:
	return resolution


## Resize the panel at runtime (for example to drop to 640x400 while off-screen).
func set_resolution(value: Vector2i) -> void:
	resolution = value
	if viewport:
		viewport.size = value
	if content:
		content.size = design_size
		content.scale = Vector2(value) / design_size


## Suspends or resumes panel rendering. Pair with the presenter so an off-screen
## tablet costs nothing.
func set_active(active: bool) -> void:
	if viewport == null:
		return
	viewport.render_target_update_mode = (
		SubViewport.UPDATE_ALWAYS if (active or render_always) else SubViewport.UPDATE_DISABLED
	)


# -- input --------------------------------------------------------------------

## Sends a pointer move in normalised panel coordinates (0..1).
func pointer_move(uv: Vector2, buttons: int = 0) -> void:
	var pos := uv * Vector2(resolution)
	var event := InputEventMouseMotion.new()
	event.position = pos
	event.global_position = pos
	event.relative = pos - _last_pointer
	event.button_mask = buttons
	_last_pointer = pos
	viewport.push_input(event, true)


## Sends a press or release in normalised panel coordinates (0..1).
func pointer_button(uv: Vector2, pressed: bool, button_index: int = MOUSE_BUTTON_LEFT) -> void:
	var pos := uv * Vector2(resolution)
	if pressed:
		var motion := InputEventMouseMotion.new()
		motion.position = pos
		motion.global_position = pos
		motion.relative = pos - _last_pointer
		viewport.push_input(motion, true)
	var event := InputEventMouseButton.new()
	event.position = pos
	event.global_position = pos
	event.button_index = button_index
	event.pressed = pressed
	event.button_mask = MOUSE_BUTTON_MASK_LEFT if pressed else 0
	_pointer_down = pressed
	_last_pointer = pos
	viewport.push_input(event, true)


## Convenience tap: press and release at one point.
func tap(uv: Vector2) -> void:
	pointer_button(uv, true)
	pointer_button(uv, false)


func push_key(event: InputEventKey) -> void:
	if viewport:
		viewport.push_input(event, true)


func push_input(event: InputEvent) -> void:
	if viewport:
		viewport.push_input(event, true)


## Stops the panel, frees the hosted content and forgets the pointer state.
## Called on exit, and safe to call before destroying the display by hand.
func release() -> void:
	if is_instance_valid(viewport):
		viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
	clear_content()
	_last_pointer = Vector2.ZERO
	_pointer_down = false


func _exit_tree() -> void:
	release()
