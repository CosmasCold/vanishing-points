import bpy, os
from mathutils import Vector
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=os.path.join(ROOT,"animations","mixamo","Idle.fbx"))
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
ad=arm.animation_data; act=ad.action
ad.action=None
bpy.context.view_layer.update()
print("REST_HAND", [round(v,3) for v in (arm.matrix_world@arm.pose.bones["mixamorig:LeftHand"].head)])
print("REST_HIP", [round(v,3) for v in (arm.matrix_world@arm.pose.bones["mixamorig:Hips"].head)])
ad.action=act
if getattr(act,"slots",None): ad.action_slot=act.slots[0]
for f in [1,16,31,46,61,76,91,106,121]:
    bpy.context.scene.frame_set(f)
    wp=arm.matrix_world
    hand=wp@arm.pose.bones["mixamorig:LeftHand"].head
    head=wp@arm.pose.bones["mixamorig:Head"].head
    hip=wp@arm.pose.bones["mixamorig:Hips"].head
    print(f, "hand", [round(v,3) for v in hand], "head", [round(v,3) for v in head], "hip", [round(v,3) for v in hip])
