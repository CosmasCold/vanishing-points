import bpy
import math
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
fbx_path = r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\lighthouse_FBX.fbx"
bpy.ops.import_scene.fbx(filepath=fbx_path)

top_obj = bpy.data.objects['lighthouse _top']
base_obj = bpy.data.objects['lighthouse_base']

# In Lighthouse.tsx:
# bounds of all meshes:
all_verts = []
for obj in [top_obj, base_obj]:
    for v in obj.data.vertices:
        all_verts.append(v.co)

min_x = min(v.x for v in all_verts)
max_x = max(v.x for v in all_verts)
min_y = min(v.y for v in all_verts)
max_y = max(v.y for v in all_verts)
min_z = min(v.z for v in all_verts)
max_z = max(v.z for v in all_verts)

source_height = max_z - min_z
target_height = 30.0
norm_scale = target_height / source_height
center_x = (min_x + max_x) / 2.0
center_y = (min_y + max_y) / 2.0
center_z = (min_z + max_z) / 2.0

print(f"Norm scale: {norm_scale:.6f}")
print(f"Center in FBX: ({center_x:.4f}, {center_y:.4f}, {center_z:.4f})")
print(f"Min Z: {min_z:.4f}, Max Z: {max_z:.4f}")

# How Three.js maps FBX coordinates:
# In Three.js FBXLoader:
# When FBX has UpAxis = Z (or Y), FBXLoader converts to Three.js coordinate system (Y is up, Z is towards viewer).
# Let's verify what Three.js FBXLoader does for this specific file.
# In Lighthouse.tsx:
# clone.scale.setScalar(normalizedScale);
# const scaledBounds = new THREE.Box3().setFromObject(clone);
# clone.position.x = -scaledCenter.x;
# clone.position.y = -scaledBounds.min.y;
# clone.position.z = -scaledCenter.z;
# group position = [13.1564, 0, 9.9946], rotation_y = Math.PI

# Let's inspect the polygons in base_obj and top_obj to find:
# 1. Door openings / door frames / recessed geometry
# 2. Balconies and railings
print("\n--- DETAILED INSPECTION OF BASE_OBJ ---")
base_mesh = base_obj.data
# Find non-cylindrical or recessed vertices
# A pure cylinder around (center_x, center_y) has radius r(z) that is smooth.
# Let's compute radius for each vertex:
verts_by_z = []
for v in base_mesh.vertices:
    r = math.hypot(v.co.x - center_x, v.co.y - center_y)
    angle = math.atan2(v.co.y - center_y, v.co.x - center_x)
    scaled_y = (v.co.z - min_z) * norm_scale
    verts_by_z.append((v, r, angle, scaled_y))

# Let's check vertices near ground: scaled_y < 5.0m
# Are there door openings?
print("\nVertices with distinct radius or features at scaled_y < 5.0m:")
# group by scaled_y in 0.5m buckets
for y_b in range(0, 10):
    y_min_b = y_b * 0.5
    y_max_b = y_min_b + 0.5
    bucket_verts = [item for item in verts_by_z if y_min_b <= item[3] < y_max_b]
    if not bucket_verts: continue
    radii = [item[1] * norm_scale for item in bucket_verts]
    min_r = min(radii)
    max_r = max(radii)
    # Check if there is significant radius variation (e.g. door recess or porch or steps)
    print(f"  scaled_y [{y_min_b:.1f} .. {y_max_b:.1f}]m: {len(bucket_verts)} verts, R in [{min_r:.2f} .. {max_r:.2f}]m (delta={max_r-min_r:.2f})")
    if max_r - min_r > 0.4:
        # Find which angles have unusual radius
        avg_r = sum(radii) / len(radii)
        unusual = [item for item in bucket_verts if abs(item[1] * norm_scale - avg_r) > 0.3]
        angles_deg = sorted([math.degrees(item[2]) for item in unusual])
        print(f"    Unusual feature at angles (deg): min={min(angles_deg):.1f}, max={max(angles_deg):.1f}, count={len(unusual)}")

print("\n--- SEARCHING FOR ALL OUTWARD PROJECTIONS OR INWARD RECESSES ACROSS THE ENTIRE TOWER ---")
for y_b in range(0, 60):
    y_min_b = y_b * 0.5
    y_max_b = y_min_b + 0.5
    bucket_verts = [item for item in verts_by_z if y_min_b <= item[3] < y_max_b]
    if not bucket_verts: continue
    radii = [item[1] * norm_scale for item in bucket_verts]
    min_r = min(radii)
    max_r = max(radii)
    if max_r - min_r > 0.3:
        print(f"  Feature at scaled_y [{y_min_b:.1f} .. {y_max_b:.1f}]m: R in [{min_r:.2f} .. {max_r:.2f}]m")


