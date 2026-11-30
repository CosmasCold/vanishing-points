import bpy, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V
V.clear_scene()
arm, body = V.import_source()
print("ARM", arm.matrix_world, "MESH", body.matrix_world, body.matrix_parent_inverse)
print("v0 before", body.data.vertices[0].co[:], "bone head", arm.data.bones["upper_arm.L"].head_local[:])
V.normalize_units(arm, body, 0.1)
print("v0 after", body.data.vertices[0].co[:], "bone head", arm.data.bones["upper_arm.L"].head_local[:])
lo, hi = V.eval_bounds(body)
print("bounds", lo[:], hi[:])
print("mods", [(m.type, m.object.name if getattr(m,'object',None) else None) for m in body.modifiers])
