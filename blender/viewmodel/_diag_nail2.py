import bpy, os, sys
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import vm_rig as R
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "10_asset.blend"))
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
_, palm = R.palm_frame(arm, "L")
def tip(name):
    return arm.matrix_world @ arm.pose.bones[name].tail
R.clear_pose(arm)
bpy.context.view_layer.update()
straight = {n: tip(n) for n in ("middle_03_l", "index_03_l")}
R.curl(arm, "L", {"index": (60, 60, 40), "middle": (60, 60, 40)})
bpy.context.view_layer.update()
for n in straight:
    d = tip(n) - straight[n]
    print("CURLDELTA", n, [round(x, 4) for x in d], "dot_palm", round(d.normalized().dot(palm), 3))
