extends TabletApp
## Message inbox. All content is original placeholder copy.

const THREADS := [
	{
		"from": "Base Camp",
		"subject": "Grid 12 cleared",
		"time": "09:41",
		"unread": true,
		"messages": [
			["Base Camp", "09:41", "Grid 12 is cleared for occupation. Access from the north track only; the east gate is chained until Thursday."],
			["Base Camp", "09:43", "Confirm when the instrument is running so we can log the deployment window."],
		],
	},
	{
		"from": "Logistics",
		"subject": "Replacement seal dispatched",
		"time": "08:58",
		"unread": true,
		"messages": [
			["Logistics", "08:58", "Two corner overmoulds and one perimeter gasket are on the morning run. They will be at the store hut by 14:00."],
		],
	},
	{
		"from": "Weather Desk",
		"subject": "Wind advisory after 16:00",
		"time": "08:12",
		"unread": false,
		"messages": [
			["Weather Desk", "08:12", "Westerly gusts to 55 km/h from 16:00. Secure loose sheeting on the plant roof and avoid the east ridge after 15:30."],
			["Weather Desk", "08:14", "Advisory is expected to lift before dawn."],
		],
	},
	{
		"from": "Archive Sync",
		"subject": "Sample log synced",
		"time": "07:40",
		"unread": false,
		"messages": [
			["Archive Sync", "07:40", "42 observations from yesterday's loop were accepted. Closure was 8 mm, within tolerance."],
		],
	},
]

var _list: VBoxContainer
var _thread: VBoxContainer
var _subject: Label
var _meta: Label
var _current := 0
var _thread_buttons: Array[Button] = []
# THREADS is a const, so its dictionaries are read-only; unread state lives here.
var _unread: Array[bool] = []


func _ready() -> void:
	app_id = &"inbox"
	app_title = "Messages"
	app_subtitle = "INBOX / 2 UNREAD"
	theme = TabletTheme.theme()
	for thread: Dictionary in THREADS:
		_unread.append(bool(thread["unread"]))
	_build()
	_open(0)


func _build() -> void:
	var row := HBoxContainer.new()
	row.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	row.add_theme_constant_override("separation", 0)
	add_child(row)

	var sidebar := PanelContainer.new()
	sidebar.custom_minimum_size = Vector2(420, 0)
	sidebar.add_theme_stylebox_override("panel", TabletTheme.box(Color("#0d171c"), TabletTheme.LINE_SOFT, 0, 1, 0, 14))
	row.add_child(sidebar)

	var side := VBoxContainer.new()
	side.add_theme_constant_override("separation", 4)
	sidebar.add_child(side)
	var header := MarginContainer.new()
	for s in ["left", "right", "top"]:
		header.add_theme_constant_override("margin_" + s, 22)
	side.add_child(header)
	header.add_child(TabletTheme.mono_label("THREADS", TabletTheme.WARM, 12))

	_list = VBoxContainer.new()
	_list.add_theme_constant_override("separation", 0)
	side.add_child(_list)
	for i in range(THREADS.size()):
		var thread: Dictionary = THREADS[i]
		var button := Button.new()
		button.alignment = HORIZONTAL_ALIGNMENT_LEFT
		button.focus_mode = Control.FOCUS_NONE
		button.toggle_mode = true
		button.custom_minimum_size = Vector2(0, 78)
		button.add_theme_stylebox_override("normal", TabletTheme.box(Color.TRANSPARENT, Color.TRANSPARENT, 0, 0, 22, 10))
		button.add_theme_stylebox_override("hover", TabletTheme.box(Color(1, 1, 1, 0.04), Color.TRANSPARENT, 0, 0, 22, 10))
		button.add_theme_stylebox_override("pressed", TabletTheme.box(Color(0.29, 0.60, 0.64, 0.16), TabletTheme.ACCENT, 0, 0, 22, 10))
		button.add_theme_font_size_override("font_size", 15)
		button.add_theme_color_override("font_pressed_color", TabletTheme.TEXT)
		var index := i
		button.pressed.connect(func() -> void: _open(index))
		_list.add_child(button)
		_thread_buttons.append(button)
	_refresh_threads()

	var detail := PanelContainer.new()
	detail.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	detail.add_theme_stylebox_override("panel", TabletTheme.box(Color("#0a1216"), Color.TRANSPARENT, 0, 0, 0, 0))
	row.add_child(detail)

	var body := VBoxContainer.new()
	body.add_theme_constant_override("separation", 10)
	var pad := MarginContainer.new()
	for s in ["left", "right", "top", "bottom"]:
		pad.add_theme_constant_override("margin_" + s, 28)
	pad.add_child(body)
	detail.add_child(pad)

	_subject = TabletTheme.label("", TabletTheme.TEXT, 26)
	body.add_child(_subject)
	_meta = TabletTheme.mono_label("", TabletTheme.WARM, 12)
	body.add_child(_meta)
	body.add_child(TabletTheme.rule(TabletTheme.LINE_SOFT, 1))

	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	body.add_child(scroll)
	_thread = VBoxContainer.new()
	_thread.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_thread.add_theme_constant_override("separation", 12)
	scroll.add_child(_thread)


func _refresh_threads() -> void:
	for i in range(_thread_buttons.size()):
		var thread: Dictionary = THREADS[i]
		var button := _thread_buttons[i]
		button.text = "%s%s\n%s   %s" % [
			"●  " if _unread[i] else "",
			thread["subject"],
			thread["from"],
			thread["time"],
		]
		button.add_theme_color_override("font_color",
			TabletTheme.TEXT if _unread[i] else TabletTheme.MUTED)
		button.button_pressed = i == _current


func _open(index: int) -> void:
	_current = index
	var thread: Dictionary = THREADS[index]
	_unread[index] = false
	_refresh_threads()
	_subject.text = str(thread["subject"])
	_meta.text = "%s  ·  %s" % [str(thread["from"]).to_upper(), thread["time"]]
	for child in _thread.get_children():
		child.queue_free()
	for message: Array in thread["messages"]:
		var bubble := PanelContainer.new()
		bubble.add_theme_stylebox_override("panel",
			TabletTheme.box(TabletTheme.SURFACE_HIGH, TabletTheme.LINE_SOFT, 6, 1, 18, 14))
		_thread.add_child(bubble)
		var column := VBoxContainer.new()
		column.add_theme_constant_override("separation", 6)
		bubble.add_child(column)
		column.add_child(TabletTheme.mono_label("%s  ·  %s" % [message[0], message[1]], TabletTheme.ACCENT, 11))
		var text := TabletTheme.label(str(message[2]), TabletTheme.TEXT, 15)
		text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		text.custom_minimum_size = Vector2(380, 0)
		column.add_child(text)

