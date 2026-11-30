"""Textured lookdev: skin pores, nails, wool weave and cuff."""
import bpy, os, sys, math
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V

bpy.ops.wm.open_mainfile(filepath=os.path.join(V.VM_DIR, "20_asset_tex.blend"))
scene = V.setup_render(res=1100, samples=96)
arm = bpy.data.objects["VP_Arms_Rig"]
wrist = arm.data.bones["hand_l"].head_local.copy()

V.add_area(scene, "key", wrist + Vector((0.35, -0.75, 0.55)), 55, 0.7, (1.0, 0.95, 0.88), wrist)
V.add_area(scene, "fill", wrist + Vector((-0.7, -0.45, 0.05)), 20, 1.0, (0.70, 0.80, 1.0), wrist)
V.add_area(scene, "rim", wrist + Vector((0.1, 0.7, 0.55)), 40, 0.6, (0.85, 0.9, 1.0), wrist)
cam = V.make_camera(scene, 70)

hand_l = bpy.data.objects["Hand_L"]
lo, hi = V.eval_bounds(hand_l)
c = (lo + hi) * 0.5

V.shoot(scene, cam, os.path.join(V.RENDERS, "tex_hand_back.png"),
        c + Vector((0.06, 0.26, 0.05)), c, 85)
V.shoot(scene, cam, os.path.join(V.RENDERS, "tex_hand_palm.png"),
        c + Vector((0.05, -0.26, 0.02)), c, 85)
V.shoot(scene, cam, os.path.join(V.RENDERS, "tex_cuff.png"),
        wrist + Vector((0.06, -0.20, 0.06)), wrist + Vector((0.0, 0.02, -0.01)), 85)
V.shoot(scene, cam, os.path.join(V.RENDERS, "tex_sleeve.png"),
        wrist + Vector((0.15, -0.45, 0.22)), wrist + Vector((-0.02, 0.0, 0.10)), 60)
V.log("ok")
