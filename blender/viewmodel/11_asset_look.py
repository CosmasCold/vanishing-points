"""Lookdev render of the assembled sleeves, cuffs and nails."""
import bpy, os, sys, math
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V

bpy.ops.wm.open_mainfile(filepath=os.path.join(V.VM_DIR, "10_asset.blend"))

SKIN = (0.52, 0.33, 0.26, 1)


def simple_mat(name, color, rough, sss=0.0, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = color
    b.inputs["Roughness"].default_value = rough
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (1.0, 0.35, 0.18)
        b.inputs["Subsurface Scale"].default_value = 0.004
    if sheen:
        b.inputs["Sheen Weight"].default_value = sheen
        b.inputs["Sheen Roughness"].default_value = 0.6
    return m


skin = simple_mat("Skin", SKIN, 0.45, sss=0.28)
wool = simple_mat("Wool", (0.030, 0.032, 0.036, 1), 0.86, sheen=0.12)
lining = simple_mat("Lining", (0.06, 0.055, 0.05, 1), 0.9)
nail = simple_mat("Nail", (0.72, 0.55, 0.50, 1), 0.28)

for name in ("Hand_L", "Hand_R"):
    o = bpy.data.objects[name]
    o.data.materials.clear()
    o.data.materials.append(skin)
for name in ("Nails_L", "Nails_R"):
    o = bpy.data.objects[name]
    o.data.materials.clear()
    o.data.materials.append(nail)
for name in ("CoatSleeve_L", "CoatSleeve_R"):
    o = bpy.data.objects[name]
    o.data.materials.clear()
    o.data.materials.append(wool)
cuff_mat = simple_mat("CuffKnit", (0.038, 0.040, 0.045, 1), 0.9, sheen=0.15)
for name in ("CoatCuff_L", "CoatCuff_R"):
    o = bpy.data.objects[name]
    o.data.materials.clear()
    o.data.materials.append(cuff_mat)


scene = V.setup_render(res=1000, samples=48)
arm = bpy.data.objects["VP_Arms_Rig"]
wrist_l = arm.data.bones["hand_l"].head_local
wl_ = Vector(wrist_l)

V.add_area(scene, "key", (0.55, -0.9, 1.85), 45, 0.9, (1.0, 0.94, 0.86), wl_)
V.add_area(scene, "fill", (-0.9, -0.6, 1.2), 18, 1.2, (0.72, 0.82, 1.0), wl_)
V.add_area(scene, "rim", (0.2, 2.0, 1.8), 30, 0.8, (0.85, 0.9, 1.0), wl_)
cam = V.make_camera(scene, 50)

V.shoot(scene, cam, os.path.join(V.RENDERS, "coat_left.png"),
        (0.30, -0.55, 1.55), (0.45, -0.10, 1.22), 45)
V.shoot(scene, cam, os.path.join(V.RENDERS, "coat_wrist.png"),
        (0.56, -0.45, 1.22), (0.53, -0.14, 1.10), 70)
V.shoot(scene, cam, os.path.join(V.RENDERS, "coat_elbow.png"),
        (0.85, -0.85, 1.40), (0.40, 0.0, 1.30), 42)
V.shoot(scene, cam, os.path.join(V.RENDERS, "nails_close.png"),
        (0.60, -0.16, 1.14), (0.560, -0.245, 1.045), 90)
V.log("ok")
