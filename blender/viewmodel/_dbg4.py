import bpy, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V
V.clear_scene()
src = os.path.join(V.ROOT, "public", "models", "invone_fbx", "InvOne_FullBody.fbx")
bpy.ops.import_scene.fbx(filepath=src)
arm = next(o for o in bpy.data.objects if o.type=="ARMATURE")
body = next(o for o in bpy.data.objects if o.type=="MESH")
print("scales", arm.scale[:], body.scale[:], "parents", arm.parent, body.parent)
print("mesh vert0", body.data.vertices[0].co[:], "mesh dims", body.dimensions[:])
print("bone hand_l", arm.data.bones["hand_l"].head_local[:], "obj scale", arm.matrix_world.to_scale()[:])
lo, hi = V.eval_bounds(body)
print("world bbox", [round(x,3) for x in lo], [round(x,3) for x in hi])
