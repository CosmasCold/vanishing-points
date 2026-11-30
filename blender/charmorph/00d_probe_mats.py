import bpy, sys, os
def log(*a): print("[MP]", *a); sys.stdout.flush()
bpy.ops.wm.open_mainfile(filepath=os.path.abspath("blender/charmorph/lookdev.blend"))
for o in bpy.data.objects:
    log("obj", o.name, o.type, "hide_render", o.hide_render, "dims", tuple(round(x,2) for x in o.dimensions))
body = bpy.data.objects["InvOne_Body"]
log("vgroups", [g.name for g in body.vertex_groups])
log("mods", [(m.name, m.type) for m in body.modifiers])
for mtl in body.data.materials:
    log("MTL", mtl.name, "nodes", [(n.name, n.type, n.label) for n in mtl.node_tree.nodes])
log("images")
for i in bpy.data.images:
    log("  img", i.name, tuple(i.size), "source", i.source, "has_data", i.has_data, "filepath", i.filepath[:80])
