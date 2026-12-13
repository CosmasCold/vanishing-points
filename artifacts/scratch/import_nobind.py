import bpy, os, math
from mathutils import Vector
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
for guess in (True, False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT,"reality_scan_3d_male_character.glb"), guess_original_bind_pose=guess)
    bpy.context.view_layer.update()
    arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
    print("GUESS", guess)
    for n in ["CC_Base_Hip_02","CC_Base_Head_038","CC_Base_L_Hand_055","CC_Base_L_Foot_06"]:
        pb=arm.pose.bones[n]
        print("  ",n,"head",[round(v,3) for v in (arm.matrix_world@pb.head)],"mlocT",[round(v,3) for v in pb.bone.matrix_local.translation])
    lo=Vector((1e9,1e9,1e9)); hi=Vector((-1e9,-1e9,-1e9))
    for o in bpy.data.objects:
        if o.type!='MESH' or o.name=='Icosphere': continue
        for c in o.bound_box:
            p=o.matrix_world@Vector(c)
            for i in range(3): lo[i]=min(lo[i],p[i]); hi[i]=max(hi[i],p[i])
    print("  bounds", [round(v,3) for v in lo], [round(v,3) for v in hi])
