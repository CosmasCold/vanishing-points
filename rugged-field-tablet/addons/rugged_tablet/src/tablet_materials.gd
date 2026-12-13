@tool
class_name TabletMaterials
extends RefCounted
## Cached material factory for the Rugged Field Tablet.
##
## Everything here is a plain StandardMaterial3D reading the portable PBR map set
## in res://assets/textures/polymer, so it renders identically in Godot, and
## matches the Blender / GLB / FBX builds of the same device.

const TEXTURE_DIR := "res://assets/textures/polymer/"
const VARIANTS: Array[String] = ["Graphite", "Olive", "DesertTan", "IndustrialOrange"]
const VARIANT_LABELS := {
	"Graphite": "Graphite",
	"Olive": "Olive Drab",
	"DesertTan": "Desert Tan",
	"IndustrialOrange": "Industrial Orange",
}

## Matches the exported normal map strength baked into the Blender source.
const HOUSING_NORMAL_STRENGTH := 0.46
const RUBBER_NORMAL_STRENGTH := 0.55

static var _cache: Dictionary = {}


static func housing(variant: String) -> StandardMaterial3D:
	var key := "housing_" + variant
	if _cache.has(key):
		return _cache[key]
	var albedo := _texture("T_Housing_BaseColor_%s.png" % variant)
	var orm := _texture("T_Housing_ORM.png")
	var mat := StandardMaterial3D.new()
	mat.resource_name = "TabletHousing_" + variant
	mat.albedo_texture = albedo
	mat.albedo_color = Color.WHITE
	# ORM packing: R = ambient occlusion, G = roughness, B = metallic.
	mat.roughness_texture = orm
	mat.roughness_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_GREEN
	mat.metallic_texture = orm
	mat.metallic_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_BLUE
	mat.metallic = 1.0
	mat.ao_enabled = true
	mat.ao_texture = orm
	mat.ao_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_RED
	mat.normal_enabled = true
	mat.normal_texture = _texture("T_Housing_Normal.png")
	mat.normal_scale = HOUSING_NORMAL_STRENGTH
	mat.metallic_specular = 0.33
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	_cache[key] = mat
	return mat


static func rubber() -> StandardMaterial3D:
	if _cache.has("rubber"):
		return _cache["rubber"]
	var mat := StandardMaterial3D.new()
	mat.resource_name = "TabletRubber_EPDM"
	mat.albedo_color = Color(0.014, 0.017, 0.019)
	mat.roughness = 0.79
	mat.metallic_specular = 0.4
	mat.normal_enabled = true
	mat.normal_texture = _texture("T_Rubber_Normal.png")
	mat.normal_scale = RUBBER_NORMAL_STRENGTH
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	_cache["rubber"] = mat
	return mat


## Cover glass. `reflection` drives how present the anti-reflective sheen is and
## maps directly onto the exported shader's slider range.
static func cover_glass(reflection: float = 0.34) -> StandardMaterial3D:
	var key := "glass_%.3f" % reflection
	if _cache.has(key):
		return _cache[key]
	var mat := StandardMaterial3D.new()
	mat.resource_name = "TabletCoverGlass_%.2f" % reflection
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.albedo_color = Color(0.018, 0.034, 0.040, 0.035 + reflection * 0.24)
	mat.roughness = lerpf(0.26, 0.11, reflection)
	mat.metallic = 0.0
	# The cover is anti-reflective coated. A normal specular lobe here turns the
	# key light into a white slab across the LCD and destroys the UI.
	mat.metallic_specular = 0.03
	mat.cull_mode = BaseMaterial3D.CULL_BACK
	mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_MIX
	_cache[key] = mat
	return mat


## Self-lit LCD surface. Unshaded so the supplied Control scene keeps its authored
## contrast instead of being re-lit by the scene.
static func screen(brightness: float = 1.0) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.resource_name = "TabletLCD"
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(brightness, brightness, brightness)
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	return mat


## Dark pressed screen (powered down / standby).
static func screen_off() -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.resource_name = "TabletLCD_Off"
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(0.020, 0.026, 0.030)
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	return mat


## Blank branding strip on the identification plate. Assign `albedo_texture` for
## your own artwork, or use TabletBranding to render text at runtime.
static func branding() -> StandardMaterial3D:
	if _cache.has("branding"):
		return _cache["branding"]
	var mat := StandardMaterial3D.new()
	mat.resource_name = "TabletBranding"
	mat.albedo_color = Color(0.72, 0.74, 0.75)
	mat.roughness = 0.52
	mat.metallic = 0.0
	mat.metallic_specular = 0.45
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	_cache["branding"] = mat
	return mat


static func clear_cache() -> void:
	_cache.clear()


static func _texture(file: String) -> Texture2D:
	var path := TEXTURE_DIR + file
	if not ResourceLoader.exists(path):
		push_warning("Rugged Field Tablet: missing texture %s" % path)
		return null
	return load(path) as Texture2D
