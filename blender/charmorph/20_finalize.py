"""Finalize: bake body morphs, add facial expressions, clean censor mesh, save master."""
import bpy, sys, os, time
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cm_lib as C

t0 = time.time()
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "blender", "charmorph", "stageH.blend"))
bpy.ops.preferences.addon_enable(module="CharMorph")
from CharMorph.lib import charlib
charlib.library.load()
from CharMorph import common

body = bpy.data.objects["InvOne_Body"]

# drop the failed jacket layer
for name in ("InvOne_Jacket",):
    ob = bpy.data.objects.get(name)
    if ob:
        bpy.data.objects.remove(ob, do_unlink=True)

# censor geometry is not needed under clothes
censor = next((i for i, m in enumerate(body.data.materials) if m and m.name == "charmorph_censor"), None)
if censor is not None:
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.faces.ensure_lookup_table()
    kill = [f for f in bm.faces if f.material_index == censor]
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    bm.to_mesh(body.data)
    bm.free()
    body.data.update()
    C.log("censor faces removed", len(kill))

# darker work-shirt colour
shirt = bpy.data.objects.get("Shirt")
if shirt and shirt.data.materials:
    mtl = shirt.data.materials[0]
    b = mtl.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (0.055, 0.062, 0.072, 1)
    b.inputs["Roughness"].default_value = 0.88
    if "Sheen Weight" in b.inputs:
        b.inputs["Sheen Weight"].default_value = 0.3

# ---------------------------------------------------------------- finalize
common.manager.create_charmorphs(body)
m = common.manager.morpher
C.log("morpher", m, "error", getattr(m, "error", None))
ui = bpy.context.window_manager.charmorph_ui
ui.fin_morph = "AL"
ui.fin_expressions = "CH"
ui.fin_rig = False
ui.fin_subdivision = "NO"
ui.fin_csmooth = False
ui.fin_vg_cleanup = False
ui.fitting_char = body
bpy.context.view_layer.objects.active = body
for o in bpy.context.view_layer.objects:
    o.select_set(False)
body.select_set(True)

r = bpy.ops.charmorph.finalize()
C.log("finalize", r, round(time.time() - t0, 1))

sk = body.data.shape_keys
keys = [k.name for k in sk.key_blocks] if sk else []
C.log("vkeys", len(keys), keys[:8], keys[-8:] if keys else None)
C.log("meshes", [(o.name, len(o.data.vertices)) for o in bpy.data.objects if o.type == "MESH"])

master = os.path.join(ROOT, "blender", "charmorph", "InvOne_CharMorph_Master.blend")
bpy.ops.wm.save_as_mainfile(filepath=master)
C.log("saved master", master, round(time.time() - t0, 1))
