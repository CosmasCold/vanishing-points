class_name TabletBranding
extends Node
## Customisable branding for the identification plate.
##
## The exported model contains no baked-in text. This node renders whatever you
## want onto the plate decal at runtime, so the same physical asset can ship as
## your product, a white label, or a prop for a specific fictional client.
##
## The decal is rasterised **once** into an `ImageTexture` and handed to the
## device, then the temporary viewport is done. Nothing here keeps the plate
## viewport alive while the device runs, and the texture is released on exit, so
## repeatedly creating and destroying a branded tablet leaves nothing behind.

signal texture_ready(texture: Texture2D)

@export var device: TabletDevice
@export var brand_text: String = "":
	set(value):
		brand_text = value
		refresh()
@export var serial_text: String = "":
	set(value):
		serial_text = value
		refresh()
@export var text_color: Color = Color(0.86, 0.88, 0.89):
	set(value):
		text_color = value
		refresh()
## Matches the 0.133 x 0.0075 m decal, at 17.7:1.
@export var plate_pixels: Vector2i = Vector2i(1024, 58):
	set(value):
		plate_pixels = Vector2i(maxi(64, value.x), maxi(16, value.y))
		refresh()
@export var font_size: int = 34
@export_range(0, 40) var letter_spacing: int = 6
@export var uppercase: bool = true

var _viewport: SubViewport
var _label: Label
var _font: FontVariation
var _texture: ImageTexture
var _capture_queued := false


func _ready() -> void:
	if device == null:
		device = _find_device()
	_build()
	refresh()


func _exit_tree() -> void:
	release()


## Lifts the decal off the plate and frees the rasterised texture. Called on exit;
## call it yourself only if you are tearing the device down by hand.
func release() -> void:
	if _capture_queued:
		_capture_queued = false
		if RenderingServer.frame_post_draw.is_connected(_capture):
			RenderingServer.frame_post_draw.disconnect(_capture)
	if device and is_instance_valid(device):
		device.set_branding_texture(null)
	if is_instance_valid(_label):
		_label.text = ""
	_label = null
	_texture = null
	_font = null
	if is_instance_valid(_viewport):
		_viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
	_viewport = null


func _find_device() -> TabletDevice:
	var node := get_parent()
	while node:
		if node is TabletDevice:
			return node
		node = node.get_parent()
	return null


func _build() -> void:
	_viewport = SubViewport.new()
	_viewport.name = "PlateSurface"
	_viewport.size = plate_pixels
	_viewport.disable_3d = true
	_viewport.transparent_bg = true
	_viewport.gui_disable_input = true
	_viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
	add_child(_viewport)

	_font = FontVariation.new()
	_font.base_font = TabletTheme.sans()
	_font.spacing_glyph = letter_spacing

	_label = Label.new()
	_label.name = "PlateText"
	_label.position = Vector2.ZERO
	_label.size = Vector2(plate_pixels)
	_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_label.add_theme_font_override("font", _font)
	_label.add_theme_color_override("font_color", text_color)
	_label.add_theme_font_size_override("font_size", font_size)
	_label.add_theme_constant_override("outline_size", 0)
	_label.add_theme_constant_override("line_spacing", 0)
	_label.text = ""
	# The label must be inside the viewport: an unparented Control never draws,
	# which leaves the decal blank and keeps the node alive outside the tree.
	_viewport.add_child(_label)


func refresh() -> void:
	if not is_inside_tree() or not is_instance_valid(_viewport) or _label == null:
		return
	var text := brand_text
	if uppercase:
		text = text.to_upper()
	if serial_text != "":
		text = ("%s      %s" % [text, serial_text]).strip_edges()
	_viewport.size = plate_pixels
	_label.size = Vector2(plate_pixels)
	_label.text = text
	_font.spacing_glyph = letter_spacing
	_label.add_theme_color_override("font_color", text_color)
	_label.add_theme_font_size_override("font_size", font_size)
	_viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
	if not _capture_queued:
		# A one-shot connection on a freed node is dropped by the engine, which
		# is safer than awaiting a singleton from a node that may be deleted.
		_capture_queued = true
		RenderingServer.frame_post_draw.connect(_capture, CONNECT_ONE_SHOT)


func _capture() -> void:
	_capture_queued = false
	if not is_inside_tree() or not is_instance_valid(_viewport):
		return
	var image := _viewport.get_texture().get_image()
	if image == null or image.is_empty():
		return
	_texture = ImageTexture.create_from_image(image)
	if device == null or not is_instance_valid(device):
		device = _find_device()
	if device:
		device.set_branding_texture(_texture)
	texture_ready.emit(_texture)
