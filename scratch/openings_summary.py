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

print(f"Norm scale: {norm_scale:.6f}, Center: ({center_x:.4f}, {center_y:.4f})")

print("\n--- DETAILED SUMMARY OF ALL WALL OPENINGS BY HEIGHT ---")
# Check every 0.5m slice from 0 to 28m
for y_half in range(0, 56):
    y_low = y_half * 0.5
    y_high = y_low + 0.5
    wall_faces = []
    for obj in [base_obj, top_obj]:
        for p in obj.data.polygons:
            cz = (p.center.z - min_z) * norm_scale
            if y_low <= cz < y_high:
                cx = (p.center.x - center_x) * norm_scale
                cy = (p.center.y - center_y) * norm_scale
                r = math.hypot(cx, cy)
                if 1.7 < r < 4.0 and abs(p.normal.z) < 0.4:
                    ang = math.degrees(math.atan2(cy, cx))
                    wall_faces.append(ang)
    if not wall_faces:
        continue
    angles = sorted(wall_faces)
    gaps = []
    for i in range(len(angles)):
        a1 = angles[i]
        a2 = angles[(i+1)%len(angles)]
        diff = (a2 - a1) % 360
        if diff > 18.0:
            mid = (a1 + diff / 2.0) % 360
            if mid > 180: mid -= 360
            gaps.append((mid, diff, a1, a2))
    if gaps:
        print(f"Elevation Y=[{y_low:.1f} .. {y_high:.1f}]m: gaps: {[(round(g[0], 1), round(g[1], 1)) for g in gaps]}")


