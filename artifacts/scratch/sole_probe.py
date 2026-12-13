import bpy, os
from mathutils import Vector
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT,"public","models","male_character_animated.glb"), guess_original_bind_pose=False)
bpy.context.view_layer.update()
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
act=None
for t in arm.animation_data.nla_tracks:
    for s in t.strips:
        if s.action: act=s.action; break
arm.animation_data.action=act
if getattr(act,"slots",None): arm.animation_data.action_slot=act.slots[0]
dg=bpy.context.evaluated_depsgraph_get()
for f in [1,16,31,46,61,76,91,106,121]:
    bpy.context.scene.frame_set(f)
    dg.update()
    lo=1e9
    for o in bpy.data.objects:
        if o.type!='MESH' or o.name=='Icosphere': continue
        eo=o.evaluated_get(dg); me=eo.to_mesh()
        for v in me.vertices:
            p=eo.matrix_world@v.co
            if p.z<lo: lo=p.z
        eo.to_mesh_clear()
    print(f,"min_z",round(lo,3),"feet",[round((arm.matrix_world@arm.pose.bones[n].head).z,3) for n in ["CC_Base_L_Foot_06","CC_Base_R_Foot_021"]])
