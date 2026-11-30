import bpy, os, sys
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V, vm_rig as R
bpy.ops.wm.open_mainfile(filepath=os.path.join(V.VM_DIR, "30_animated.blend"))
arm = bpy.data.objects["VP_Arms_Rig"]
arm.animation_data.action = bpy.data.actions["VP_Flashlight_Hold"]
bpy.context.scene.frame_set(45)
bpy.context.view_layer.update()
for n in ("upperarm_r","lowerarm_r","hand_r","middle_03_r","index_01_r"):
    pb = arm.pose.bones[n]
    print(n, "head", [round(x,3) for x in pb.head], "tail", [round(x,3) for x in pb.tail])
h = arm.pose.bones["hand_r"]
tip = arm.pose.bones["middle_03_r"].tail
print("finger vec", [round(x,3) for x in (tip - h.head).normalized()])
print("hand matrix Y", [round(x,3) for x in h.matrix.col[1][:3]])
