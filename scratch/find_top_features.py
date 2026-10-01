import bpy
import math

bpy.ops.wm.read_factory_settings(use_empty=True)
fbx_path = r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\lighthouse_FBX.fbx"
bpy.ops.import_scene.fbx(filepath=fbx_path)

top_obj = bpy.data.objects['lighthouse _top']
base_obj = bpy.data.objects['lighthouse_base']

all_verts = [v.co for v in top_obj.data.vertices] + [v.co for v in base_obj.data.vertices]
min_z = min(v.z for v in all_verts)
max_z = max(v.z for v in all_verts)
norm_scale = 30.0 / (max_z - min_z)
center_x = (min(v.x for v in all_verts) + max(v.x for v in all_verts)) / 2.0
center_y = (min(v.y for v in all_verts) + max(v.y for v in all_verts)) / 2.0

print("--- TOP OBJ FEATURES ---")
top_verts = []
for v in top_obj.data.vertices:
    r = math.hypot(v.co.x - center_x, v.co.y - center_y)
    angle = math.atan2(v.co.y - center_y, v.co.x - center_x)
    scaled_y = (v.co.z - min_z) * norm_scale
    top_verts.append((v, r, angle, scaled_y))

for y_b in range(0, 60):
    y_min_b = y_b * 0.5
    y_max_b = y_min_b + 0.5
    bucket = [item for item in top_verts if y_min_b <= item[3] < y_max_b]
    if not bucket: continue
    radii = [item[1] * norm_scale for item in bucket]
    min_r = min(radii)
    max_r = max(radii)
    print(f"  Top scaled_y [{y_min_b:.1f} .. {y_max_b:.1f}]m: {len(bucket)} verts, R in [{min_r:.2f} .. {max_r:.2f}]m (delta={max_r-min_r:.2f})")


