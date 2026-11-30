import bpy, os, sys
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V, vm_rig as R
bpy.ops.wm.open_mainfile(filepath=os.path.join(V.VM_DIR, "20_asset_tex.blend"))
arm = bpy.data.objects["VP_Arms_Rig"]
R.ensure_root(arm)
R.clear_pose(arm)
print("obj matrix", [list(r) for r in arm.matrix_world])
pb = arm.pose.bones["root"]
print("root rest", [list(r) for r in pb.bone.matrix_local])
pb.matrix = R.PLACEMENT
bpy.context.view_layer.update()
print("placement", [list(r) for r in R.PLACEMENT])
print("root pose", [[round(x,3) for x in row] for row in pb.matrix])
print("up arm head", [round(x,3) for x in arm.pose.bones["upperarm_l"].head])
print("clav head", [round(x,3) for x in arm.pose.bones["clavicle_l"].head])
