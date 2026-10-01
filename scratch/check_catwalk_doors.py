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

print("--- INSPECTING LEVEL 4 CATWALK (scaled_y between 21.5 and 24.5m) FOR DOORS ---")
for obj in [top_obj, base_obj]:
    for p in obj.data.polygons:
        cz = (p.center.z - min_z) * norm_scale
        if 21.5 <= cz <= 24.5:
            cx = (p.center.x - center_x) * norm_scale
            cy = (p.center.y - center_y) * norm_scale
            r = math.hypot(cx, cy)
            ang = math.degrees(math.atan2(cy, cx))
            # Check non-radial or recessed
            if p.area * norm_scale * norm_scale < 1.0 and abs(p.normal.z) < 0.3:
                # check if near any angle
                print(f"  [{obj.name}] Face {p.index} at Y={cz:.2f}m, ang={ang:.1f}deg, r={r:.2f}m, normal=({p.normal.x:.2f}, {p.normal.y:.2f}, {p.normal.z:.2f})")


