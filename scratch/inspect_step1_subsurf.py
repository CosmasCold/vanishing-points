import bpy
import math
import bmesh

bpy.ops.wm.open_mainfile(filepath=r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\spiral_staircase_Texture_Packed.blend")

c1 = bpy.data.objects['Cylinder.001']
c5 = bpy.data.objects['Cylinder.005']

print("=== SUBSURF ON CYLINDER.005 ===")
for m in c5.modifiers:
    print(f"Modifier {m.name}: type={m.type}")
    if m.type == 'SUBSURF':
        print(f"  levels={m.levels}, render_levels={m.render_levels}, subdivision_type={m.subdivision_type}")

# Let's inspect the evaluated mesh (with modifiers) vs base mesh (without modifiers)
depsgraph = bpy.context.evaluated_depsgraph_get()
c5_eval = c5.evaluated_get(depsgraph)
mesh_eval = c5_eval.to_mesh()

print(f"\nBase c5 mesh: {len(c5.data.vertices)} verts, {len(c5.data.polygons)} polys")
print(f"Evaluated c5 mesh: {len(mesh_eval.vertices)} verts, {len(mesh_eval.polygons)} polys")

# Check step 1 in both
print("\nBase Step 1 polygon vertices:")
p_base = c5.data.polygons[1]
for vi in p_base.vertices:
    v = c5.data.vertices[vi]
    print(f"  base v {vi}: ({v.co.x:.3f}, {v.co.y:.3f}, {v.co.z:.3f})")

# Look at c1 step 1 support frame
# What is the support frame in c1?
# Let's inspect the support bracket for step 1 in c1!
bm1 = bmesh.new()
bm1.from_mesh(c1.data)
bm1.faces.ensure_lookup_table()

faces_step1 = []
for f in bm1.faces:
    cz = sum(v.co.z for v in f.verts) / len(f.verts)
    cx = sum(v.co.x for v in f.verts) / len(f.verts)
    cy = sum(v.co.y for v in f.verts) / len(f.verts)
    if 0.15 <= cz <= 0.45 and math.hypot(cx - 1.30, cy - (-0.33)) < 1.4:
        faces_step1.append((f, cx, cy, cz))

print(f"\nFound {len(faces_step1)} faces in c1 near step 1 support:")
for f, cx, cy, cz in faces_step1:
    v_cos = [f"({v.co.x:.3f}, {v.co.y:.3f}, {v.co.z:.3f})" for v in f.verts]
    print(f"  c1 Face {f.index}: center=({cx:.3f}, {cy:.3f}, {cz:.3f}), norm=({f.normal.x:.2f}, {f.normal.y:.2f}, {f.normal.z:.2f}) | verts: {v_cos}")

bm1.free()
c5_eval.to_mesh_clear()


