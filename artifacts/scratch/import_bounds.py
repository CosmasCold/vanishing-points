import bpy, os
from mathutils import Vector
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT,"public","models","male_character_animated.glb"))
bpy.context.view_layer.update()
lo=Vector((1e9,1e9,1e9)); hi=Vector((-1e9,-1e9,-1e9))
for o in bpy.data.objects:
    if o.type!='MESH' or o.name=='Icosphere': continue
    for c in o.bound_box:
        p=o.matrix_world@Vector(c)
        for i in range(3):
            lo[i]=min(lo[i],p[i]); hi[i]=max(hi[i],p[i])
print("BOUNDS", [round(v,3) for v in lo], [round(v,3) for v in hi])
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
print("ARM_SCALE", [round(v,4) for v in arm.matrix_world.to_scale()], "loc", [round(v,3) for v in arm.matrix_world.translation])
for n in ['CC_Base_Hip_02','CC_Base_Head_038','CC_Base_L_Hand_055']:
    pb=arm.pose.bones[n]; print("POSE", n, [round(v,3) for v in (arm.matrix_world@pb.head)])
