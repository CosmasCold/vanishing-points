import bpy
import math

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath='public/objects/case01/lighthouse_FBX.fbx')

print("====================================================")
print("ANALYZING ALL DOOR / WINDOW FEATURES IN LIGHTHOUSE FBX")
print("====================================================")

for obj in [bpy.data.objects['lighthouse_base'], bpy.data.objects['lighthouse _top']]:
    print(f"\n--- Object: {obj.name} ---")
    mesh = obj.data
    
    # In FBX coordinate system:
    # Let's inspect faces that have normals pointing in X or Y (door jambs or door faces)
    # A door typically has:
    # 1. Two side jambs facing each other (e.g. +X and -X or +Y and -Y)
    # 2. A lintel facing down or up
    # 3. An indentation / door slab
    jamb_faces = []
    for poly in mesh.polygons:
        n = poly.normal
        # If normal is horizontal (abs(n.z) < 0.1)
        if abs(n.z) < 0.1:
            c = poly.center
            # check area
            area = poly.area
            if area > 0.01:
                angle_deg = (math.degrees(math.atan2(c.x, c.y)) + 360) % 360
                r = math.hypot(c.x, c.y)
                jamb_faces.append((c.z, r, angle_deg, c, n, area, poly.index))
    
    # Group by Z height and angle
    # Sort by Z
    jamb_faces.sort(key=lambda x: x[0])
    
    # Print distinct clusters
    print(f"Total candidate faces: {len(jamb_faces)}")
    clusters = {}
    for item in jamb_faces:
        z_round = round(item[0], 1)
        ang_round = round(item[2] / 15.0) * 15 % 360
        k = (z_round, ang_round)
        clusters.setdefault(k, []).append(item)
    
    for (z, ang), items in sorted(clusters.items()):
        if len(items) >= 2:
            avg_r = sum(it[1] for it in items) / len(items)
            print(f"  Cluster at Z={z:.2f}, Angle={ang:3d} deg (r={avg_r:.2f}, count={len(items)})")
            for it in items[:4]:
                print(f"    Poly {it[6]}: center=({it[3].x:.2f}, {it[3].y:.2f}, {it[3].z:.2f}), norm=({it[4].x:.2f}, {it[4].y:.2f}, {it[4].z:.2f}), area={it[5]:.4f}")

