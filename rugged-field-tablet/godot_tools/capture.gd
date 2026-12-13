extends Node
## Capture harness. Boots the demo scene, drives it deterministically and writes
## images for the documentation and product renders.
##
## godot --path . res://godot_tools/capture_main.tscn -- \
##     --out renders/_screen_demo.png --variant 0 --app map --frames 30

var _args: Dictionary = {}
var _demo: Control


func _ready() -> void:
	_args = _parse(OS.get_cmdline_user_args())
	var scene: PackedScene = load("res://demo/main.tscn")
	_demo = scene.instantiate()
	add_child(_demo)
	_run.call_deferred()


func _parse(argv: PackedStringArray) -> Dictionary:
	var out := {}
	var i := 0
	while i < argv.size():
		var token := argv[i]
		if token.begins_with("--"):
			var key := token.substr(2)
			var value := ""
			if i + 1 < argv.size() and not argv[i + 1].begins_with("--"):
				value = argv[i + 1]
				i += 1
			out[key] = value
		i += 1
	return out


func _run() -> void:
	await _wait_frames(6)

	var variant := int(_args.get("variant", "0"))
	if _demo.has_method("select_variant"):
		_demo.select_variant(variant)
	var app := str(_args.get("app", ""))
	if app != "" and _demo.has_method("open_app"):
		_demo.open_app(StringName(app))
	if _args.has("power_off") and _demo.has_method("toggle_power"):
		_demo.toggle_power()
	if _args.has("glass") and _demo.device:
		_demo.device.glass_reflection = float(_args["glass"])

	await _wait_frames(int(_args.get("frames", "24")))

	if _args.has("out"):
		var path := str(_args["out"])
		var display = _demo.presenter.display
		var image: Image = display.viewport.get_texture().get_image()
		image.save_png(path)
		print("CAPTURED_SCREEN ", path, " ", image.get_size())

	if _args.has("window"):
		await _wait_frames(2)
		var shot := get_viewport().get_texture().get_image()
		shot.save_png(str(_args["window"]))
		print("CAPTURED_WINDOW ", str(_args["window"]), " ", shot.get_size())

	get_tree().quit()


func _wait_frames(count: int) -> void:
	for i in range(maxi(1, count)):
		await get_tree().process_frame
