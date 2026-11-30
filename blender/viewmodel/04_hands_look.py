"""Lookdev render of the extracted MetaHuman hands."""
import bpy, os, sys, math
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V

bpy.ops.wm.open_mainfile(filepath=os.path.join(V.VM_DIR, "03_hands.blend"))
arm = bpy.data.objects["VP_Arms_Rig"]
hands = [bpy.data.objects["Hand_L"], bpy.data.objects["Hand_R"]]

skin = bpy.data.materials.new("Skin_Preview")
skin.use_nodes = True
b = skin.node_tree.nodes["Principled BSDF"]
b.inputs["Base Color"].default_value = (0.56, 0.36, 0.28, 1)
b.inputs["Roughness"].default_value = 0.42
b.inputs["Subsurface Weight"].default_value = 0.3
b.inputs["Subsurface Radius"].default_value = (1.0, 0.35, 0.18)
b.inputs["Subsurface Scale"].default_value = 0.005
for h in hands:
    h.data.materials.clear()
    h.data.materials.append(skin)

scene = V.setup_render(res=1000, samples=64)
wl = arm.matrix_world @ arm.data.bones["hand_l"].head_local
wr = arm.matrix_world @ arm.data.bones["hand_r"].head_local
V.log("wrist L", list(wl), "R", list(wr))
center = (wl + wr) * 0.5

V.add_area(scene, "key", center + Vector((0.2, -0.6, 0.5)), 95, 0.7, (1.0, 0.94, 0.86), center)
V.add_area(scene, "fill", center + Vector((-0.7, -0.4, 0.05)), 40, 1.0, (0.72, 0.82, 1.0), center)
V.add_area(scene, "rim", center + Vector((0.1, 0.7, 0.4)), 55, 0.7, (0.85, 0.9, 1.0), center)
cam = V.make_camera(scene, 50)


def hand_center(obj):
    lo, hi = V.eval_bounds(obj)
    return (lo + hi) * 0.5, (hi - lo).length

cl, span_l = hand_center(hands[0]) if hands[0].name == "Hand_L" else hand_center(hands[1])
V.log("hand centre", list(cl), "diag", span_l)

# Hand closeups: view from palm side (-Y in this rig's world) and back.
V.shoot(scene, cam, os.path.join(V.RENDERS, "hands_pair.png"),
        center + Vector((0.0, -0.75, 0.05)), center, 60)
V.shoot(scene, cam, os.path.join(V.RENDERS, "hand_L_palm.png"),
        cl + Vector((0.05, -0.30, -0.02)), cl, 62)
V.shoot(scene, cam, os.path.join(V.RENDERS, "hand_L_back.png"),
        cl + Vector((0.05, 0.30, 0.02)), cl, 62)
V.shoot(scene, cam, os.path.join(V.RENDERS, "hand_R_side.png"),
        center + Vector((-0.45, -0.18, 0.12)), center + Vector((0.1, 0.05, 0.0)), 62)

# Pose test: curl fingers on the left hand using primary finger joints.
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="POSE")
for bone_name, angle in (("index_01_l", -45), ("index_02_l", -55), ("index_03_l", -35),
                         ("middle_01_l", -48), ("middle_02_l", -58), ("middle_03_l", -35),
                         ("ring_01_l", -50), ("ring_02_l", -58), ("ring_03_l", -35),
                         ("pinky_01_l", -52), ("pinky_02_l", -60), ("pinky_03_l", -35),
                         ("thumb_01_l", -20), ("thumb_02_l", -30), ("thumb_03_l", -25)):
    pb = arm.pose.bones.get(bone_name)
    if not pb:
        continue
    pb.rotation_mode = "XYZ"
    pb.rotation_euler.x = math.radians(angle)
bpy.ops.object.mode_set(mode="OBJECT")
bpy.context.view_layer.update()

V.shoot(scene, cam, os.path.join(V.RENDERS, "hand_L_curled.png"),
        cl + Vector((0.05, -0.30, -0.02)), cl, 62)
V.log("ok")
