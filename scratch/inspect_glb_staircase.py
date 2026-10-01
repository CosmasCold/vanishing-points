import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\spiral_staircase.glb")

print("=== OBJECTS IN SPIRAL_STAIRCASE.GLB ===")
for obj in bpy.data.objects:
    print(f"Object: {obj.name} (type: {obj.type})")
    print(f"  Parent: {obj.parent.name if obj.parent else None}")
    print(f"  Location: {obj.location}")
    print(f"  Rotation: {obj.rotation_euler}")
    print(f"  Scale: {obj.scale}")
    print(f"  Dimensions: {obj.dimensions}")
    if obj.type == 'MESH':
        bbox = [list(c) for c in obj.bound_box]
        min_x = min(c[0] for c in bbox)
        max_x = max(c[0] for c in bbox)
        min_y = min(c[1] for c in bbox)
        max_y = max(c[1] for c in bbox)
        min_z = min(c[2] for c in bbox)
        max_z = max(c[2] for c in bbox)
        print(f"  BBox: X:[{min_x:.3f}, {max_x:.3f}] Y:[{min_y:.3f}, {max_y:.3f}] Z:[{min_z:.3f}, {max_z:.3f}]")

# Let's inspect step 1 in both meshes in the GLB!
c1 = None
c5 = None
for obj in bpy.data.objects:
    if '001' in obj.name or 'Cylinder' == obj.name:
        c1 = obj
    elif '005' in obj.name or '007' in obj.name or 'treppe' in obj.name.lower():
        c5 = obj

print(f"\nc1={c1.name if c1 else None}, c5={c5.name if c5 else None}")

# In Three.js / GLTF:
# Let's compare the world coordinates of c1 vs c5 in the GLB!
if c1 and c5:
    w_mat1 = c1.matrix_world
    w_mat5 = c5.matrix_world
    print(f"c1 matrix_world:\n{w_mat1}")
    print(f"c5 matrix_world:\n{w_mat5}")


