import bpy
import bmesh
import math

bpy.ops.wm.open_mainfile(filepath=r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\spiral_staircase_Texture_Packed.blend")
c5 = bpy.data.objects['Cylinder.005']

print("=== CHECKING SUBSURF IMPACT ON TREAD 1 ===")
p = c5.data.polygons[1]
print("Base polygon 1 vertex count:", len(p.vertices))
for vi in p.vertices:
    v = c5.data.vertices[vi]
    print(f"  base v {vi}: ({v.co.x:.3f}, {v.co.y:.3f}, {v.co.z:.3f})")

depsgraph = bpy.context.evaluated_depsgraph_get()
c5_eval = c5.evaluated_get(depsgraph)
mesh_eval = c5_eval.to_mesh()

print(f"\nEvaluated mesh has {len(mesh_eval.vertices)} vertices and {len(mesh_eval.polygons)} polygons!")
step1_eval_verts = [v for v in mesh_eval.vertices if abs(v.co.z - 0.318) < 0.05 and math.hypot(v.co.x - 1.30, v.co.y - (-0.33)) < 1.4]
xs = [v.co.x for v in step1_eval_verts]
ys = [v.co.y for v in step1_eval_verts]
print(f"Base step 1 bounds: X:[{min(c5.data.vertices[vi].co.x for vi in p.vertices):.3f}, {max(c5.data.vertices[vi].co.x for vi in p.vertices):.3f}], Y:[{min(c5.data.vertices[vi].co.y for vi in p.vertices):.3f}, {max(c5.data.vertices[vi].co.y for vi in p.vertices):.3f}]")
print(f"Evaluated step 1 bounds: X:[{min(xs):.3f}, {max(xs):.3f}], Y:[{min(ys):.3f}, {max(ys):.3f}]")

max_r_base = max(math.hypot(c5.data.vertices[vi].co.x, c5.data.vertices[vi].co.y) for vi in p.vertices)
max_r_eval = max(math.hypot(v.co.x, v.co.y) for v in step1_eval_verts)
print(f"Max radius base: {max_r_base:.3f}m vs evaluated: {max_r_eval:.3f}m -> SHRUNK BY {max_r_base - max_r_eval:.3f}m!")

c5_eval.to_mesh_clear()


