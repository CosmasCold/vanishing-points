extends SceneTree
## Isolates the sizing of screen content inside a SubViewport.

func _initialize() -> void:
	run.call_deferred()


func run() -> void:
	var viewport := SubViewport.new()
	viewport.size = Vector2i(1280, 800)
	viewport.disable_3d = true
	root.add_child(viewport)

	var probe := ColorRect.new()
	probe.color = Color.RED
	probe.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	viewport.add_child(probe)

	for i in range(3):
		await process_frame
	print("A plain control in subviewport : ", probe.size)

	var shell: Control = (load("res://addons/rugged_tablet/demo_apps/demo_shell.tscn") as PackedScene).instantiate()
	viewport.add_child(shell)
	for i in range(3):
		await process_frame
	print("B shell size                   : ", shell.size)
	print("B shell minimum size           : ", shell.get_combined_minimum_size())

	var content: Control = shell.get_node_or_null("*")
	var deepest := _widest(shell)
	print("C widest descendant min size   : ", deepest)

	quit(0)


func _widest(node: Node) -> String:
	var best := ""
	var best_w := 0.0
	if node is Control:
		var w: float = (node as Control).get_combined_minimum_size().x
		if w > best_w:
			best_w = w
			best = "%s %s min=%s" % [node.name, node.get_class(), (node as Control).get_combined_minimum_size()]
	for child in node.get_children():
		var inner := _widest(child)
		if inner != "":
			best = inner
	return best
