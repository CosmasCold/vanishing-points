import bpy
import bmesh

bpy.ops.wm.open_mainfile(filepath=r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\spiral_staircase_Texture_Packed.blend")

print("=== ALL OBJECTS & MODIFIERS ===")
for obj in bpy.data.objects:
    print(f"\nObject: {obj.name} (type: {obj.type})")
    print(f"  Parent: {obj.parent.name if obj.parent else None}")
    print(f"  Location: {obj.location}")
    print(f"  Rotation Euler: {obj.rotation_euler}")
    print(f"  Scale: {obj.scale}")
    print(f"  Modifiers ({len(obj.modifiers)}):")
    for m in obj.modifiers:
        print(f"    - {m.name} ({m.type}), show_viewport={m.show_viewport}, show_render={m.show_render}")

c1 = bpy.data.objects['Cylinder.001']
c5 = bpy.data.objects['Cylinder.005']

print("\n=== STEP 1 TREAD vs STEP 1 SUPPORT COMPARISON ===")
# In c5 (the treads), let's find the first step polygon
# In earlier output:
# Tread 1 center: (1.2999, -0.3262, 0.3175)
# Tread 1 verts: (2.482, 0.026, 0.318), (0.681, -0.156, 0.318), (0.725, -0.201, 0.318), (0.727, -0.475, 0.318), (0.684, -0.521, 0.318), (2.500, -0.629, 0.318)
# Look at c1 around Z = 0.2 .. 0.5:
# In c1, what geometry is near (1.30, -0.33, 0.32)?
bm1 = bmesh.new()
bm1.from_mesh(c1.data)
bm1.faces.ensure_lookup_table()

# Find faces in c1 with Z between 0.1 and 0.5
faces_step1 = []
for f in bm1.faces:
    cz = sum(v.co.z for v in f.verts) / len(f.verts)
    cx = sum(v.co.x for v in f.verts) / len(f.verts)
    cy = sum(v.co.y for v in f.verts) / len(f.verts)
    if 0.1 <= cz <= 0.45 and math.hypot(cx - 1.30, cy - (-0.33)) < 1.0:
        faces_step1.append((f, cx, cy, cz))

print(f"Found {len(faces_step1)} faces in c1 near step 1 tread:")
for f, cx, cy, cz in faces_step1[:20]:
    print(f"  Face {f.index}: center=({cx:.3f}, {cy:.3f}, {cz:.3f}), normal=({f.normal.x:.3f}, {f.normal.y:.3f}, {f.normal.z:.3f}), verts={len(f.verts)}")

bm1.free()


