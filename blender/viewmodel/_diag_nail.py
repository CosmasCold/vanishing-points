import bpy, os, sys
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import vm_rig as R
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "10_asset.blend"))
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
hand = bpy.data.objects["Hand_L"]
f, palm = R.palm_frame(arm, "L")
print("PALM_NORMAL", [round(x, 3) for x in palm])
for name in ("middle_03_l", "index_03_l"):
    vg = hand.vertex_groups.get(name)
    vs = [v for v in hand.data.vertices if len(v.groups) and any(g.group == vg.index and g.weight > 0.4 for g in v.groups)]
    if not vs:
        continue
    c = sum((hand.matrix_world @ v.co for v in vs), Vector()) / len(vs)
    n = sum((hand.matrix_world.to_3x3() @ v.normal for v in vs), Vector()).normalized()
    pos = sum(1 for v in vs if (hand.matrix_world.to_3x3() @ v.normal).dot(palm) > 0.5)
    neg = sum(1 for v in vs if (hand.matrix_world.to_3x3() @ v.normal).dot(palm) < -0.5)
    print("FINGER", name, "n", len(vs), "mean_normal_dot_palm", round(n.dot(palm), 3),
          "aligned_pos", pos, "aligned_neg", neg,
          "centroid_to_bone", round(((c - (arm.matrix_world @ arm.data.bones[name].head_local)).dot(palm)), 4))
