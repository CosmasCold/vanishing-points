import bpy, os, sys
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V, vm_rig as R
bpy.ops.wm.open_mainfile(filepath=os.path.join(V.VM_DIR, "20_asset_tex.blend"))
arm = bpy.data.objects["VP_Arms_Rig"]
R.ensure_root(arm); R.clear_pose(arm); R.place_root(arm)
ik = R.IkRig(arm, bpy.context.scene.collection)
low = arm.pose.bones["lowerarm_l"]
print("rest tail camera", [round(x,3) for x in low.tail])
ik.targets["L"].location = Vector((0.16,-0.10,-0.34))
ik.constraints["L"].influence = 1.0
bpy.context.view_layer.update()
print("solved tail", [round(x,3) for x in low.tail], "target", list(ik.targets["L"].location))
print("con target", ik.constraints["L"].target.name, "chain", ik.constraints["L"].chain_count, "infl", ik.constraints["L"].influence)
print("parent low", low.parent.name if low.parent else None, "connected", low.bone.use_connect)
print("hand head", [round(x,3) for x in arm.pose.bones["hand_l"].head])
