import bpy, os, sys
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V, vm_rig as R
bpy.ops.wm.open_mainfile(filepath=os.path.join(V.VM_DIR, "20_asset_tex.blend"))
arm = bpy.data.objects["VP_Arms_Rig"]
R.ensure_root(arm); R.clear_pose(arm); R.place_root(arm)
up = arm.pose.bones["upperarm_l"]
print("before head", [round(x,3) for x in up.head], "tail", [round(x,3) for x in up.tail], "len", round(up.length,3))
R.aim(arm, "upperarm_l", Vector((0,0,-1)))
print("after head", [round(x,3) for x in up.head], "tail", [round(x,3) for x in up.tail])
print("dir", [round(x,3) for x in (up.tail - up.head).normalized()])
low = arm.pose.bones["lowerarm_l"]
print("low head", [round(x,3) for x in low.head], "tail", [round(x,3) for x in low.tail])
