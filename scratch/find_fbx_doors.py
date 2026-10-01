import bpy
import math
from mathutils import Vector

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

print("\n--- FINDING ALL WALL OPENINGS (MISSING ANGLES ON CYLINDER) ---")
# For each 1-meter vertical slice from 0 to 28m:
for y_m in range(0, 28):
    y_low = y_m
    y_high = y_m + 1.0
    # Collect all faces from base and top in this range that form the outer wall
    wall_faces = []
    for obj in [base_obj, top_obj]:
        for p in obj.data.polygons:
            cz = (p.center.z - min_z) * norm_scale
            if y_low <= cz < y_high:
                cx = (p.center.x - center_x) * norm_scale
                cy = (p.center.y - center_y) * norm_scale
                r = math.hypot(cx, cy)
                # Outer wall has r between 1.8 and 4.0
                if 1.7 < r < 4.0 and abs(p.normal.z) < 0.4:
                    ang = math.degrees(math.atan2(cy, cx))
                    wall_faces.append((cx, cy, cz, r, ang, p))
    # Sort by angle
    angles = sorted([item[4] for item in wall_faces])
    # Find gaps in angles > 15 degrees
    gaps = []
    for i in range(len(angles)):
        a1 = angles[i]
        a2 = angles[(i+1)%len(angles)]
        diff = (a2 - a1) % 360
        if diff > 15.0:
            mid_angle = (a1 + diff / 2.0) % 360
            if mid_angle > 180: mid_angle -= 360
            gaps.append((mid_angle, diff, a1, a2))
    if gaps:
        print(f"Slice Y=[{y_low}..{y_high}]m: found {len(gaps)} gaps:")
        for g in gaps:
            print(f"   Gap at angle {g[0]:.1f} deg (width {g[1]:.1f} deg from {g[2]:.1f} to {g[3]:.1f})")

print("\n--- NON-RADIAL FACES (DOOR FRAMES / JAMBS / BALCONY DETAILS) ---")
for obj in [base_obj, top_obj]:
    for p in obj.data.polygons:
        cz = (p.center.z - min_z) * norm_scale
        cx = (p.center.x - center_x) * norm_scale
        cy = (p.center.y - center_y) * norm_scale
        r = math.hypot(cx, cy)
        if abs(p.normal.z) < 0.3 and p.area * norm_scale * norm_scale < 3.0:
            radial_dir = Vector((cx, cy, 0)).normalized()
            norm_2d = Vector((p.normal.x, p.normal.y, 0)).normalized()
            dot = radial_dir.dot(norm_2d)
            if abs(dot - 1.0) > 0.35:
                ang = math.degrees(math.atan2(cy, cx))
                print(f"  [{obj.name}] Non-radial face {p.index}: at ({cx:.2f}, {cy:.2f}, Y={cz:.2f}m), ang={ang:.1f}deg, norm=({p.normal.x:.2f}, {p.normal.y:.2f}, {p.normal.z:.2f}), dot={dot:.2f}")


