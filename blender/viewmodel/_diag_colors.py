import bpy, os, sys, math
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import vm_lib as V
import vm_rig as R
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "30_animated.blend"))
arm = bpy.data.objects["VP_Arms_Rig"]
arm.animation_data.action = None
R.clear_pose(arm); R.place_root(arm)
R.solve_arm(arm, "L", Vector((-0.165, -0.12, -0.46)), pole=(-1.0, -0.6, -0.8))
R.hand_pose(arm, "L", Vector((0.18, 0.10, -0.97)), thumb_side=(0.85, -0.15, 0.35))
R.curl(arm, "L", {"index": (8, 10, 4), "middle": (10, 12, 4), "ring": (10, 12, 4),
                  "pinky": (10, 12, 4), "thumb": (4, 6, 4)})
R.solve_arm(arm, "R", Vector((0.165, -0.12, -0.46)), pole=(1.0, -0.6, -0.8))
bpy.context.view_layer.update()
for ob in bpy.data.objects:
    if ob.type != "MESH":
        continue
    m = bpy.data.materials.new("dbg_" + ob.name); m.use_nodes = True
    cols = (("CoatSleeve", (0.85, 0.05, 0.05, 1)), ("CoatCuff", (0.05, 0.75, 0.12, 1)),
            ("Hand", (0.10, 0.22, 0.90, 1)), ("Nails", (0.95, 0.85, 0.05, 1)))
    c = (0.5, 0.5, 0.5, 1)
    for k, v in cols:
        if ob.name.startswith(k):
            c = v
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = c
    b.inputs["Roughness"].default_value = 0.7
    ob.data.materials.clear(); ob.data.materials.append(m)
scn = V.setup_render(res=700, samples=32)
cam = V.make_camera(scn, 70)
V.add_area(scn, "Key", Vector((0.15, -0.9, 0.5)), 60, 0.8, (1, 1, 1), Vector((-0.17, -0.2, -0.47)))
V.shoot(scn, cam, os.path.join(HERE, "renders", "diag_colors_a.png"), Vector((-0.24, -0.34, -0.44)), Vector((-0.17, -0.19, -0.47)), 100)
V.shoot(scn, cam, os.path.join(HERE, "renders", "diag_colors_b.png"), Vector((-0.34, -0.50, -0.10)), Vector((-0.20, -0.22, -0.43)), 70)
