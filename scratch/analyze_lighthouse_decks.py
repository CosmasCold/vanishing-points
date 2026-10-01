import bpy
import bmesh
import math
from mathutils import Vector, Matrix

# Clear scene
bpy.ops.wm.read_factory_settings(use_empty=True)

fbx_path = r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\lighthouse_FBX.fbx"
bpy.ops.import_scene.fbx(filepath=fbx_path)

top_obj = bpy.data.objects['lighthouse _top']
base_obj = bpy.data.objects['lighthouse_base']

# In Lighthouse.tsx:
# bounds of all meshes combined:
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

print(f"Combined source bounds: X:[{min_x:.4f}, {max_x:.4f}], Y:[{min_y:.4f}, {max_y:.4f}], Z:[{min_z:.4f}, {max_z:.4f}]")
print(f"Norm scale: {norm_scale:.6f}, Center: ({center_x:.4f}, {center_y:.4f}), Min Z: {min_z_val:.4f}")

# Transformation function from raw FBX coordinates to Lighthouse local coords in Three.js:
# In Three.js:
# 1. scale by norm_scale
# 2. position.x = -scaledCenter.x, position.y = -scaledBounds.min.y, position.z = -scaledCenter.z
# Note that in Three.js FBXLoader:
# Blender (x, y, z) where z is up, y is into screen:
# When FBX is loaded into Three.js:
# Often Three.js coordinates: X_three = X_fbx, Y_three = Z_fbx, Z_three = -Y_fbx (or similar depending on FBX axes).
# Let's inspect the actual axes in Three.js vs Blender.
# In Lighthouse.tsx:
# clone.scale.setScalar(norm_scale)
# clone.position.x = -center_x * norm_scale
# clone.position.y = -min_z * norm_scale (or -min_y)
# clone.position.z = -center_y * norm_scale (or -center_z)

# Let's inspect material polygons, door textures, and vertices in Blender!
print("\n--- Inspecting lighthouse_base polygons and materials ---")
base_mesh = base_obj.data
for mat_slot in base_obj.material_slots:
    print(f"  Base material: {mat_slot.name}")

# Look for polygons that might be doors, walkways, stairs
print(f"Base has {len(base_mesh.polygons)} polygons. Let's analyze vertical slices:")
# Group polygons by Z range
z_slices = 10
z_step = (max_z - min_z) / z_slices
for i in range(z_slices):
    z_low = min_z + i * z_step
    z_high = z_low + z_step
    polys = [p for p in base_mesh.polygons if z_low <= p.center.z < z_high]
    print(f"  Z slice [{z_low:.2f} .. {z_high:.2f}]: {len(polys)} polygons")

print("\n--- Inspecting lighthouse _top polygons and materials ---")
top_mesh = top_obj.data
for mat_slot in top_obj.material_slots:
    print(f"  Top material: {mat_slot.name}")

# Let's search for flat horizontal surfaces (walkways / decks / floors)
print("\n--- Searching for horizontal surfaces (decks / walkways / floors) ---")
for obj_name, obj in [('base', base_obj), ('top', top_obj)]:
    mesh = obj.data
    horizontal_polys = []
    for p in mesh.polygons:
        # Check if normal is roughly vertical (+Z or -Z in Blender)
        if abs(p.normal.z) > 0.85 and p.area > 0.05:
            horizontal_polys.append(p)
    print(f"Object {obj_name}: {len(horizontal_polys)} horizontal polygons (> 0.05 area)")
    # Group by Z
    z_groups = {}
    for p in horizontal_polys:
        # round Z to 2 decimals
        z_r = round(p.center.z, 2)
        found = False
        for k in z_groups:
            if abs(k - p.center.z) < 0.05:
                z_groups[k].append(p)
                found = True
                break
        if not found:
            z_groups[p.center.z] = [p]
    for z_k, p_list in sorted(z_groups.items(), key=lambda x: x[0]):
        tot_area = sum(p.area for p in p_list)
        # Calculate radius from center
        rs = [math.hypot(p.center.x - center_x, p.center.y - center_y) for p in p_list]
        print(f"  Deck at Z = {z_k:.3f} (raw) | scaled Y = {(z_k - min_z)*norm_scale:.3f}m | count={len(p_list)}, total area={tot_area*norm_scale*norm_scale:.2f}m^2, radius=[{min(rs)*norm_scale:.2f} .. {max(rs)*norm_scale:.2f}]m")


