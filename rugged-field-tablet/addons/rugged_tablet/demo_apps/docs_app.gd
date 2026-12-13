extends TabletApp
## Document reader. Placeholder field-manual content written for this package.

const DOCUMENTS := [
	{
		"id": "startup",
		"title": "Instrument start-up",
		"tag": "PROCEDURE 01",
		"body": """[b]Scope[/b]
This procedure covers cold start of the field instrument in ambient temperatures between -20 C and +55 C.

[b]Steps[/b]
1. Confirm the perimeter gasket is seated and free of grit.
2. Press and hold the power key for two seconds. The status lamp pulses green once the panel has warmed.
3. Wait for the position solution. A solid green lamp indicates a fix; amber indicates a degraded fix and the instrument will continue to record.
4. Verify the site sheet matches the assigned survey area before leaving the vehicle.

[b]Notes[/b]
A cold panel may appear dim for the first thirty seconds. This is expected and is not an indication of a failing backlight.""",
	},
	{
		"id": "control",
		"title": "Control and datum",
		"tag": "PROCEDURE 04",
		"body": """[b]Datum[/b]
All coordinates are recorded against the project datum and are expressed in metres. Elevations are reduced to the sheet datum, not to sea level.

[b]Control points[/b]
Existing control is marked on the plan with a filled circle. Do not occupy a control point for longer than necessary; the markers are friable and repeated occupation damages the cap.

[b]Tolerance[/b]
Closure within 12 mm over a 200 m loop is accepted. Beyond that, re-observe the loop before submitting the sheet.

[b]Recording[/b]
Each observation is written with the point identifier, the time, and the instrument height. Unlabelled observations are treated as provisional and are excluded from the adjusted network.""",
	},
	{
		"id": "power",
		"title": "Power and endurance",
		"tag": "TECHNICAL 02",
		"body": """[b]Cell[/b]
The instrument uses a sealed pack rated for 14 hours of continuous survey at nominal brightness. Brightness above 80 percent reduces endurance by roughly a quarter.

[b]Charging[/b]
Charge through the weather-capped port only. The cap must be refitted before the instrument returns to the field; the retention loops are rated for 4000 cycles.

[b]Cold weather[/b]
Below -5 C, keep the instrument inside the outer layer between observations. The panel will dim automatically as the cell cools and recovers when it warms.

[b]Storage[/b]
Store at half charge. A fully discharged pack left for more than a season may not recover.""",
	},
	{
		"id": "care",
		"title": "Care of the enclosure",
		"tag": "TECHNICAL 05",
		"body": """[b]Cleaning[/b]
Wipe the glass with a damp microfibre cloth. Solvents attack the anti-reflective coat and the elastomer overmould.

[b]Impact[/b]
The corner overmoulds are replaceable. A corner that has been deformed by impact should be replaced before the next deployment even if the enclosure appears intact.

[b]Water[/b]
The instrument is rated for driving rain, not immersion. If the port cap is open during rain, power the instrument down, dry the port, and do not charge until it is confirmed dry.

[b]Service[/b]
The rear service panel is retained by four recessed fasteners. Torque to 0.6 Nm; over-tightening deforms the gasket seat.""",
	},
	{
		"id": "handover",
		"title": "Field handover",
		"tag": "PROCEDURE 09",
		"body": """[b]Before handover[/b]
Confirm every observation has a point identifier and a time. Export the sheet and check that the exported file opens on a second device.

[b]Handover record[/b]
Record the instrument serial, the cell state, and any damage observed during the deployment. Damage that is not recorded at handover is treated as occurring on the receiving shift.

[b]Do not[/b]
Do not clear the observation store before the exported sheet has been verified by the receiving surveyor.""",
	},
]

var _list: VBoxContainer
var _title: Label
var _tag: Label
var _body: RichTextLabel
var _index: Label
var _current := 0
var _buttons: Array[Button] = []


func _ready() -> void:
	app_id = &"docs"
	app_title = "Field Manual"
	app_subtitle = "DOCUMENTS / 5 ENTRIES"
	theme = TabletTheme.theme()
	_build()
	_show_document(0)


func _build() -> void:
	var row := HBoxContainer.new()
	row.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	row.add_theme_constant_override("separation", 0)
	add_child(row)

	var sidebar := PanelContainer.new()
	sidebar.custom_minimum_size = Vector2(360, 0)
	sidebar.add_theme_stylebox_override("panel", TabletTheme.box(Color("#0d171c"), TabletTheme.LINE_SOFT, 0, 1, 22, 18))
	row.add_child(sidebar)
	var list_column := VBoxContainer.new()
	list_column.add_theme_constant_override("separation", 8)
	sidebar.add_child(list_column)
	list_column.add_child(TabletTheme.mono_label("LIBRARY", TabletTheme.WARM, 12))
	list_column.add_child(TabletTheme.rule())
	_list = VBoxContainer.new()
	_list.add_theme_constant_override("separation", 6)
	list_column.add_child(_list)
	for i in range(DOCUMENTS.size()):
		var doc: Dictionary = DOCUMENTS[i]
		var button := Button.new()
		button.text = str(doc["title"])
		button.alignment = HORIZONTAL_ALIGNMENT_LEFT
		button.toggle_mode = true
		button.focus_mode = Control.FOCUS_NONE
		button.custom_minimum_size = Vector2(0, 50)
		button.add_theme_font_size_override("font_size", 15)
		var index := i
		button.pressed.connect(func() -> void: _show_document(index))
		_list.add_child(button)
		_buttons.append(button)

	var page := MarginContainer.new()
	page.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	for side in ["left", "right", "top", "bottom"]:
		page.add_theme_constant_override("margin_" + side, 26)
	row.add_child(page)
	var column := VBoxContainer.new()
	column.add_theme_constant_override("separation", 10)
	page.add_child(column)

	_tag = TabletTheme.mono_label("PROCEDURE 01", TabletTheme.WARM, 12)
	column.add_child(_tag)
	_title = TabletTheme.label("Instrument start-up", TabletTheme.TEXT, 30)
	column.add_child(_title)
	column.add_child(TabletTheme.rule(Color(0.886, 0.698, 0.424, 0.45), 2))

	_body = RichTextLabel.new()
	_body.bbcode_enabled = true
	_body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_body.add_theme_color_override("default_color", TabletTheme.TEXT)
	_body.add_theme_font_override("normal_font", TabletTheme.sans())
	_body.add_theme_font_size_override("normal_font_size", 16)
	_body.add_theme_font_override("bold_font", TabletTheme.sans())
	_body.add_theme_constant_override("line_separation", 6)
	column.add_child(_body)

	var nav := HBoxContainer.new()
	nav.add_theme_constant_override("separation", 12)
	column.add_child(nav)
	var previous := Button.new()
	previous.text = "PREVIOUS"
	previous.focus_mode = Control.FOCUS_NONE
	previous.custom_minimum_size = Vector2(0, 44)
	previous.pressed.connect(func() -> void: _show_document(_current - 1))
	nav.add_child(previous)
	var next := Button.new()
	next.text = "NEXT"
	next.focus_mode = Control.FOCUS_NONE
	next.custom_minimum_size = Vector2(0, 44)
	next.pressed.connect(func() -> void: _show_document(_current + 1))
	nav.add_child(next)
	var spacer := Control.new()
	spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	nav.add_child(spacer)
	_index = TabletTheme.mono_label("", TabletTheme.MUTED, 13)
	_index.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	nav.add_child(_index)


func _show_document(index: int) -> void:
	_current = posmod(index, DOCUMENTS.size())
	var doc: Dictionary = DOCUMENTS[_current]
	_title.text = str(doc["title"])
	_tag.text = str(doc["tag"])
	_body.text = str(doc["body"])
	_index.text = "%d / %d" % [_current + 1, DOCUMENTS.size()]
	for i in range(_buttons.size()):
		_buttons[i].button_pressed = i == _current
