"""Validation renders: hand/sleeve close-ups, finger and wrist articulation,
elbow bending, and clipping inspection from multiple angles."""
import bpy, os, sys, math
from mathutils import Vector, Quaternion, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V
import vm_rig as R

bpy.ops.wm.open_mainfile(filepath=os.path.join(V.VM_DIR, "30_animated.blend"))
arm = bpy.data.objects["VP_Arms_Rig"]
arm.animation_data.action = None
R.clear_pose(arm)
R.place_root(arm)

scene = V.setup_render(res=1000, samples=64)
cam = V.make_camera(scene, 70)


def studio(center, key=40.0):
    for name in ("Key", "Fill", "Rim"):
        ob = bpy.data.objects.get(name)
        if ob:
            bpy.data.objects.remove(ob, do_unlink=True)
    V.add_area(scene, "Key", center + Vector((0.35, -0.7, 0.55)), key, 0.6, (1.0, 0.95, 0.88), center)
    V.add_area(scene, "Fill", center + Vector((-0.7, -0.5, 0.05)), key * 0.35, 0.9, (0.72, 0.82, 1.0), center)
    V.add_area(scene, "Rim", center + Vector((0.1, 0.6, 0.5)), key * 0.6, 0.6, (0.85, 0.9, 1.0), center)


def shoot(name, loc, target, lens=70):
    V.shoot(scene, cam, os.path.join(V.RENDERS, name + ".png"),
            Vector(loc), Vector(target), lens)


# ---- neutral close-ups of both hands
R.solve_arm(arm, "L", Vector((-0.165, -0.12, -0.46)), pole=(-1.0, -0.6, -0.8))
R.hand_pose(arm, "L", Vector((0.18, 0.10, -0.97)), thumb_side=(0.85, -0.15, 0.35))
R.curl(arm, "L", {"index": (8, 10, 4), "middle": (10, 12, 4), "ring": (10, 12, 4),
                  "pinky": (10, 12, 4), "thumb": (4, 6, 4)})
R.solve_arm(arm, "R", Vector((0.165, -0.12, -0.46)), pole=(1.0, -0.6, -0.8))
R.hand_pose(arm, "R", Vector((-0.18, 0.10, -0.97)), thumb_side=(-0.85, -0.15, 0.35))
R.curl(arm, "R", {"index": (8, 10, 4), "middle": (10, 12, 4), "ring": (10, 12, 4),
                  "pinky": (10, 12, 4), "thumb": (4, 6, 4)})

bpy.context.view_layer.update()
hl = arm.matrix_world @ arm.pose.bones["hand_l"].head
hr = arm.matrix_world @ arm.pose.bones["hand_r"].head
studio((hl + hr) * 0.5)
shoot("final_hands_back", (0.0, -0.55, 0.02), (0.0, -0.10, -0.30), 55)
shoot("final_hand_L_back", (-0.10, -0.36, -0.20), (-0.165, -0.16, -0.50), 90)
shoot("final_hand_L_palm", (-0.20, -0.30, -0.58), (-0.165, -0.16, -0.50), 90)
shoot("final_cuff_L", (-0.24, -0.34, -0.44), (-0.17, -0.19, -0.47), 100)
shoot("final_sleeve_L", (-0.34, -0.50, -0.10), (-0.20, -0.22, -0.43), 70)

# ---- finger articulation: open hand, then full fist
R.curl(arm, "L", {"index": (0, 0, 0), "middle": (0, 0, 0), "ring": (0, 0, 0),
                  "pinky": (0, 0, 0), "thumb": (0, 0, 0)})
shoot("articulation_open_L", (-0.10, -0.36, -0.20), (-0.165, -0.16, -0.50), 90)
R.curl(arm, "L", {"index": (80, 86, 50), "middle": (84, 90, 52), "ring": (86, 90, 52),
                  "pinky": (88, 90, 50), "thumb": (36, 44, 32)})
shoot("articulation_fist_L", (-0.10, -0.36, -0.20), (-0.165, -0.16, -0.50), 90)

# ---- wrist rotation: pronate / supinate around the forearm axis
for tag, roll in (("pronate", 55), ("supinate", -55)):
    pb = arm.pose.bones["hand_l"]
    wrist = pb.head.copy()
    axis = (arm.pose.bones["hand_l"].head - arm.pose.bones["lowerarm_l"].head).normalized()
    q = Quaternion(axis, math.radians(roll))
    pb.matrix = Matrix.Translation(wrist) @ q.to_matrix().to_4x4() @ Matrix.Translation(-wrist) @ pb.matrix
    bpy.context.view_layer.update()
    shoot(f"articulation_wrist_{tag}", (-0.10, -0.36, -0.20), (-0.165, -0.16, -0.50), 90)

# ---- elbow bend, checked from two angles for collapse
R.clear_pose(arm)
R.place_root(arm)
R.solve_arm(arm, "L", Vector((-0.10, -0.16, -0.20)), pole=(-1.0, -0.2, -0.6))
R.hand_pose(arm, "L", Vector((0.2, 0.6, -0.75)), thumb_side=(0.8, 0.0, 0.3))
R.curl(arm, "L", {"index": (30, 40, 20), "middle": (34, 44, 20), "ring": (36, 46, 20),
                  "pinky": (38, 46, 20), "thumb": (12, 18, 12)})
bpy.context.view_layer.update()
elbow = arm.pose.bones["lowerarm_l"].head
studio(elbow)
shoot("articulation_elbow_outer", (-0.55, -0.42, -0.18), (-0.30, -0.22, -0.20), 70)
shoot("articulation_elbow_inner", (0.05, -0.42, -0.30), (-0.22, -0.22, -0.24), 70)
shoot("articulation_elbow_top", (-0.25, -0.30, 0.10), (-0.26, -0.22, -0.24), 70)
V.log("renders done")
