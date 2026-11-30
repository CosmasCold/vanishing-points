import bpy, sys, time, traceback

def log(*a):
    print("[IMP]", *a); sys.stdout.flush()

t0 = time.time()
bpy.ops.preferences.addon_enable(module="CharMorph")
from CharMorph.lib import charlib
from CharMorph import common

ui = bpy.context.window_manager.charmorph_ui
ui.base_model = "Vitruvian"
ui.material_mode = "NS"
ui.material_local = True
ui.tex_set = "4K"
ui.tex_downscale = "4K"
ui.use_sk = True
ui.import_morphs = True
ui.import_expressions = False
ui.import_cursor_z = False
log("ui set", time.time()-t0)

try:
    r = bpy.ops.charmorph.import_char()
    log("import_char:", r, time.time()-t0)
except Exception:
    traceback.print_exc(); raise

obj = bpy.context.object
log("active:", obj.name, obj.type)
log("verts", len(obj.data.vertices), "polys", len(obj.data.polygons))
sk = obj.data.shape_keys
log("shapekeys", len(sk.key_blocks) if sk else 0)
log("first keys", [k.name for k in sk.key_blocks[:8]] if sk else None)
log("materials", [m.name if m else None for m in obj.data.materials])
log("images", len(bpy.data.images), [i.name for i in list(bpy.data.images)[:12]])
log("modifiers", [m.name for m in obj.modifiers])
log("vgroups", len(obj.vertex_groups))
log("morpher", common.manager.morpher)
bpy.ops.wm.save_as_mainfile(filepath=bpy.path.abspath("//blender/charmorph/tmp_import.blend"))
log("saved", time.time()-t0)
