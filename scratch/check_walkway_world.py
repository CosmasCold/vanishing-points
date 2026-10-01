import bpy
import math

bpy.ops.wm.read_factory_settings(use_empty=True)
fbx_path = r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\lighthouse_FBX.fbx"
bpy.ops.import_scene.fbx(filepath=fbx_path)

top_obj = bpy.data.objects['lighthouse _top']
base_obj = bpy.data.objects['lighthouse_base']

all_verts = [v.co for v in top_obj.data.vertices] + [v.co for v in base_obj.data.vertices]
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

def fbx_to_world(x, y, z):
    lx = (x - center_x) * norm_scale
    ly = (z - min_z) * norm_scale
    lz = (y - center_y) * norm_scale
    wx = 13.1564 - lx
    wy = ly
    wz = 9.9946 - lz
    return wx, wy, wz

# Level 1 Balcony Walkway
deck_polys = [p for p in base_obj.data.polygons if abs(p.center.z - 1.475) < 0.05 and abs(p.normal.z) > 0.8]
deck_verts_world = [fbx_to_world(base_obj.data.vertices[vi].co.x, base_obj.data.vertices[vi].co.y, base_obj.data.vertices[vi].co.z) for p in deck_polys for vi in p.vertices]
ys1 = [v[1] for v in deck_verts_world]
print(f"Level 1 Balcony Walkway Floor elevation Y = {min(ys1):.3f}m")

# Level 4 Catwalk
cw_polys = [p for p in base_obj.data.polygons if abs(p.center.z - 7.797) < 0.05 and abs(p.normal.z) > 0.8]
cw_verts_world = [fbx_to_world(base_obj.data.vertices[vi].co.x, base_obj.data.vertices[vi].co.y, base_obj.data.vertices[vi].co.z) for p in cw_polys for vi in p.vertices]
ys4 = [v[1] for v in cw_verts_world]
radii4 = [math.hypot(v[0] - 13.1564, v[2] - 9.9946) for v in cw_verts_world]
print(f"Level 4 Catwalk Floor elevation Y = {min(ys4):.3f}m, radius: [{min(radii4):.3f} .. {max(radii4):.3f}]m")

# Level 1 Door vertices in world space
door_jamb_verts = []
for v in top_obj.data.vertices:
    cz = (v.co.z - min_z) * norm_scale
    if 4.5 <= cz <= 7.8:
        if abs(v.co.x - center_x) * norm_scale < 1.0 and (v.co.y - center_y) * norm_scale < -2.0:
            wx, wy, wz = fbx_to_world(v.co.x, v.co.y, v.co.z)
            door_jamb_verts.append((wx, wy, wz))

if door_jamb_verts:
    xs_d = [v[0] for v in door_jamb_verts]
    ys_d = [v[1] for v in door_jamb_verts]
    zs_d = [v[2] for v in door_jamb_verts]
    print(f"Level 1 Door Opening in World Space:")
    print(f"  X: [{min(xs_d):.3f} .. {max(xs_d):.3f}] (width: {max(xs_d)-min(xs_d):.3f}m)")
    print(f"  Y: [{min(ys_d):.3f} .. {max(ys_d):.3f}] (height: {max(ys_d)-min(ys_d):.3f}m)")
    print(f"  Z: [{min(zs_d):.3f} .. {max(zs_d):.3f}] (depth: {max(zs_d)-min(zs_d):.3f}m)")
    print(f"  Door Center in World: ({sum(xs_d)/len(xs_d):.3f}, {sum(ys_d)/len(ys_d):.3f}, {sum(zs_d)/len(zs_d):.3f})")


