import bpy
import bmesh
import math
import mathutils

print("="*70)
print("DEEP DIVE: SPIRAL STAIRCASE GEOMETRY")
print("="*70)
blend_path = r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\spiral_staircase_Texture_Packed.blend"
bpy.ops.wm.open_mainfile(filepath=blend_path)

c1 = bpy.data.objects['Cylinder.001']
c5 = bpy.data.objects['Cylinder.005']

print(f"Cylinder.001: loc={c1.location}, rot={c1.rotation_euler}, scale={c1.scale}, matrix_world=\n{c1.matrix_world}")
print(f"Cylinder.005: loc={c5.location}, rot={c5.rotation_euler}, scale={c5.scale}, matrix_world=\n{c5.matrix_world}")

# Inspect Cylinder.005 (the treads)
mesh5 = c5.data
print(f"\nCylinder.005 (treads) has {len(mesh5.polygons)} polygons:")
step_centers_5 = []
for i, poly in enumerate(mesh5.polygons[:10]):
    center = c5.matrix_world @ poly.center
    normal = c5.matrix_world.to_3x3() @ poly.normal
    print(f"  Step {i}: center=({center.x:.3f}, {center.y:.3f}, {center.z:.3f}), normal=({normal.x:.3f}, {normal.y:.3f}, {normal.z:.3f}), area={poly.area:.4f}")

for i, poly in enumerate(mesh5.polygons):
    center = c5.matrix_world @ poly.center
    step_centers_5.append(center)

# Inspect Cylinder.001: What meshes are in here?
# Railing? Support arms? Central pole?
bm1 = bmesh.new()
bm1.from_mesh(c1.data)
bm1.verts.ensure_lookup_table()
bm1.faces.ensure_lookup_table()

# Find central pole vs arms vs rails
# Central pole should have vertices near some center
print("\nAnalyzing Cylinder.001 sub-parts...")
# Let's check connected components / loose parts of Cylinder.001
parts = []
visited = set()
for f in bm1.faces:
    if f.index in visited:
        continue
    part = []
    queue = [f]
    visited.add(f.index)
    while queue:
        curr = queue.pop()
        part.append(curr)
        for edge in curr.edges:
            for linked in edge.link_faces:
                if linked.index not in visited:
                    visited.add(linked.index)
                    queue.append(linked)
    parts.append(part)

print(f"Cylinder.001 has {len(parts)} connected mesh islands.")
for idx, p in enumerate(parts):
    # compute bbox of island
    p_verts = set(v for f in p for v in f.verts)
    xs = [v.co.x for v in p_verts]
    ys = [v.co.y for v in p_verts]
    zs = [v.co.z for v in p_verts]
    print(f"  Island {idx}: {len(p)} faces, {len(p_verts)} verts | X:[{min(xs):.2f}, {max(xs):.2f}] Y:[{min(ys):.2f}, {max(ys):.2f}] Z:[{min(zs):.2f}, {max(zs):.2f}]")

# Let's inspect the relationship between Island step supports and Cylinder.005 treads!
# For step 0 in Cylinder.005, where is its corresponding support in Cylinder.001?
print("\nComparing Step 0, 1, 2 of Cylinder.005 to nearby geometry in Cylinder.001:")
for s_idx in range(5):
    tread_poly = mesh5.polygons[s_idx]
    tread_center = c5.matrix_world @ tread_poly.center
    tread_verts = [c5.matrix_world @ mesh5.vertices[vi].co for vi in tread_poly.vertices]
    print(f"\nTread {s_idx} center: {tread_center}")
    print(f"  Tread {s_idx} verts: {[f'({v.x:.3f}, {v.y:.3f}, {v.z:.3f})' for v in tread_verts]}")
    # find closest vertices in c1
    closest = sorted(c1.data.vertices, key=lambda v: ((c1.matrix_world @ v.co) - tread_center).length)[:6]
    print(f"  Closest verts in c1 to tread center:")
    for cv in closest:
        w_co = c1.matrix_world @ cv.co
        dist = (w_co - tread_center).length
        print(f"    v_idx {cv.index}: ({w_co.x:.3f}, {w_co.y:.3f}, {w_co.z:.3f}) dist={dist:.4f}")

bm1.free()

print("\n" + "="*70)
print("DEEP DIVE: LIGHTHOUSE FBX ARCHITECTURE & DOORS")
print("="*70)
bpy.ops.wm.read_factory_settings(use_empty=True)
fbx_path = r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\lighthouse_FBX.fbx"
bpy.ops.import_scene.fbx(filepath=fbx_path)

# Let's apply the exact same transformation that Lighthouse.tsx applies:
# TARGET_HEIGHT = 30.0
# bounds of all meshes
top_obj = bpy.data.objects['lighthouse _top']
base_obj = bpy.data.objects['lighthouse_base']

# Compute combined bbox
all_verts_world = []
for obj in [top_obj, base_obj]:
    for v in obj.data.vertices:
        all_verts_world.append(obj.matrix_world @ v.co)

min_x = min(v.x for v in all_verts_world)
max_x = max(v.x for v in all_verts_world)
min_y = min(v.y for v in all_verts_world)
max_y = max(v.y for v in all_verts_world)
min_z = min(v.z for v in all_verts_world)
max_z = max(v.z for v in all_verts_world)

source_height = max_z - min_z
target_height = 30.0
norm_scale = target_height / source_height
center_x = (min_x + max_x) / 2.0
center_y = (min_y + max_y) / 2.0
min_z_val = min_z

print(f"Source bounds: X:[{min_x:.3f}, {max_x:.3f}], Y:[{min_y:.3f}, {max_y:.3f}], Z:[{min_z:.3f}, {max_z:.3f}]")
print(f"Source height: {source_height:.3f}, norm_scale: {norm_scale:.5f}")
print(f"Source center: X={center_x:.3f}, Y={center_y:.3f}, min_z={min_z_val:.3f}")

# In Three.js:
# clone.scale.setScalar(normalizedScale)
# clone.position.x = -scaledCenter.x;
# clone.position.y = -scaledBounds.min.y;
# clone.position.z = -scaledCenter.z;
# group position = [13.1564, 0, 9.9946], rotation_y = Math.PI

# Let's transform both objects in Blender to match Three.js world coordinates!
# Note Three.js coordinates vs Blender:
# FBX in Three.js vs Blender: Three.js coordinates: X is right, Y is up, Z is toward viewer.
# In Blender FBX importer with default settings, Z is up, Y is into screen.
# Let's inspect vertex coordinates and find door openings!

