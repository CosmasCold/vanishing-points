@tool
class_name TabletTheme
extends RefCounted
## Visual language for screen content.
##
## Applications are ordinary Controls, so they can use any theme. This one is the
## demo style: dark slate surfaces, cyan instrumentation, warm amber for headings.

const BG := Color("#0a1014")
const SURFACE := Color("#101a20")
const SURFACE_HIGH := Color("#16242c")
const LINE := Color(0.239, 0.365, 0.412, 0.75)
const LINE_SOFT := Color(0.239, 0.365, 0.412, 0.35)
const ACCENT := Color("#7ad6de")
const WARM := Color("#e2b26c")
const TEXT := Color("#ecf0ec")
const MUTED := Color("#96a8ac")
const DIM := Color("#6b7c81")
const OK := Color("#8fe0b4")
const WARN := Color("#e8a45e")
const DANGER := Color("#e07a68")

static var _sans: SystemFont
static var _mono: SystemFont


## Drops the cached system fonts. `TabletDevice` calls this when the last device
## leaves the tree: a static `SystemFont` outlives the scene, and the engine
## reports its RIDs as leaked at shutdown if nothing clears it.
static func clear_cache() -> void:
	_sans = null
	_mono = null


static func sans() -> Font:
	if _sans == null:
		_sans = SystemFont.new()
		_sans.font_names = PackedStringArray(["Segoe UI", "Inter", "Helvetica Neue", "Arial"])
		_sans.antialiasing = TextServer.FONT_ANTIALIASING_GRAY
	return _sans


static func mono() -> Font:
	if _mono == null:
		_mono = SystemFont.new()
		_mono.font_names = PackedStringArray(["Cascadia Mono", "Consolas", "Menlo", "DejaVu Sans Mono", "Courier New"])
		_mono.antialiasing = TextServer.FONT_ANTIALIASING_GRAY
	return _mono


static func box(bg: Color, border: Color = Color.TRANSPARENT, radius: int = 0,
		border_width: int = 1, pad_h: int = 14, pad_v: int = 10) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(border_width if border.a > 0.0 else 0)
	sb.set_corner_radius_all(radius)
	sb.content_margin_left = pad_h
	sb.content_margin_right = pad_h
	sb.content_margin_top = pad_v
	sb.content_margin_bottom = pad_v
	return sb


static func theme() -> Theme:
	var t := Theme.new()
	t.default_font = sans()
	t.default_font_size = 15

	t.set_stylebox("panel", "PanelContainer", box(SURFACE, LINE))

	t.set_stylebox("normal", "Button", box(SURFACE_HIGH, LINE, 5, 1, 12, 7))
	t.set_stylebox("hover", "Button", box(Color("#1d3038"), Color(0.55, 0.78, 0.82, 0.6), 5, 1, 12, 7))
	t.set_stylebox("pressed", "Button", box(Color(0.29, 0.60, 0.64, 0.28), ACCENT, 5, 1, 12, 7))
	t.set_stylebox("disabled", "Button", box(Color(1, 1, 1, 0.03), LINE_SOFT, 5, 1, 12, 7))
	t.set_stylebox("focus", "Button", box(Color.TRANSPARENT, ACCENT, 5, 1, 12, 7))
	t.set_color("font_color", "Button", TEXT)
	t.set_color("font_hover_color", "Button", Color.WHITE)
	t.set_color("font_pressed_color", "Button", ACCENT)
	t.set_color("font_disabled_color", "Button", DIM)
	t.set_font_size("font_size", "Button", 15)

	t.set_font("font", "Label", sans())
	t.set_color("font_color", "Label", TEXT)

	t.set_stylebox("normal", "LineEdit", box(Color("#0c1519"), LINE, 4, 1, 10, 6))
	t.set_color("font_color", "LineEdit", TEXT)
	t.set_color("caret_color", "LineEdit", ACCENT)

	t.set_stylebox("panel", "ScrollContainer", box(Color.TRANSPARENT, Color.TRANSPARENT, 0, 0, 0, 0))
	t.set_stylebox("panel", "ItemList", box(Color("#0c1519"), LINE, 4, 1, 6, 6))
	t.set_color("font_color", "ItemList", TEXT)
	return t


static func label(text: String, color: Color = TEXT, size: int = 15,
		font_kind: String = "sans") -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_color_override("font_color", color)
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_font_override("font", mono() if font_kind == "mono" else sans())
	return l


static func mono_label(text: String, color: Color = MUTED, size: int = 13) -> Label:
	return label(text, color, size, "mono")


static func rule(color: Color = LINE_SOFT, height: int = 1) -> ColorRect:
	var r := ColorRect.new()
	r.color = color
	r.custom_minimum_size = Vector2(0, height)
	return r
