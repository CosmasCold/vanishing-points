"""Pose test: viewmodel idle from the actual first-person camera."""
import bpy, os, sys, math
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V
import vm_rig as R

bpy.ops.wm.open_mainfile(filepath=os.path.join(V.VM_DIR, "20_asset_tex.blend"))
arm = bpy.data.objects["VP_Arms_Rig"]
R.ensure_root(arm)
R.clear_pose(arm)
R.place_root(arm)
R.solve_arm(arm, "L", Vector((0.165, -0.095, -0.47)), pole=(-1.0, -0.4, -0.8))
R.hand_pose(arm, "L", Vector((-0.20, 0.10, -0.98)), thumb_side=(0.85, -0.15, 0.35))
R.solve_arm(arm, "R", Vector((-0.165, -0.095, -0.47)), pole=(1.0, -0.4, -0.8))
R.hand_pose(arm, "R", Vector((0.20, 0.10, -0.98)), thumb_side=(-0.85, -0.15, 0.35))

relaxed = {"index": (26, 38, 20), "middle": (30, 42, 22), "ring": (32, 44, 22),
           "pinky": (34, 44, 20), "thumb": (12, 18, 14)}
R.curl(arm, "L", relaxed)
R.curl(arm, "R", relaxed)

for name in ("hand_l", "hand_r"):
    pb = arm.pose.bones[name]
    print("WRIST", name, [round(x, 3) for x in pb.head], "tail", [round(x, 3) for x in pb.tail])

scene = V.setup_render(res=1280, samples=64)
scene.render.resolution_y = 720
cam = V.make_camera(scene, 24)
cam.location = (0, 0, 0)
cam.rotation_euler = (0, 0, 0)
scene.camera = cam
scene.render.filepath = os.path.join(V.RENDERS, "fp_idle.png")
bpy.ops.render.render(write_still=True)

world = scene.world
world.node_tree.nodes["Background"].inputs[0].default_value = (0.015, 0.018, 0.024, 1)
V.add_area(scene, "practical", (0.18, -0.05, -0.55), 8, 0.3, (1.0, 0.86, 0.66), (0.05, -0.2, -0.45))
V.add_area(scene, "rim", (0.6, 0.3, 0.15), 5, 0.5, (0.55, 0.7, 0.95), (0.0, -0.2, -0.4))
scene.render.filepath = os.path.join(V.RENDERS, "fp_idle_lit.png")
bpy.ops.render.render(write_still=True)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(V.VM_DIR, "13_pose.blend"))
print("done")
