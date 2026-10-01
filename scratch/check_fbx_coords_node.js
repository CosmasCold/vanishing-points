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

# Ground door jambs in top_obj:
# Earlier we saw: at (0.65, -3.59, Y=0.10m), ang=-79.7deg and (-0.65, -3.59, Y=0.10m), ang=-100.3deg
gnd_door_verts = []
for v in top_obj.data.vertices:
    cz = (v.co.z - min_z) * norm_scale
    if cz <= 3.5:
        if abs(v.co.x - center_x) * norm_scale < 1.2 and (v.co.y - center_y) * norm_scale < -2.5:
            wx, wy, wz = fbx_to_world(v.co.x, v.co.y, v.co.z)
            gnd_door_verts.append((wx, wy, wz))

if gnd_door_verts:
    xs_g = [v[0] for v in gnd_door_verts]
    ys_g = [v[1] for v in gnd_door_verts]
    zs_g = [v[2] for v in gnd_door_verts]
    print(f"Ground Door Opening in World Space:")
    print(f"  X: [{min(xs_g):.3f} .. {max(xs_g):.3f}] (width: {max(xs_g)-min(xs_g):.3f}m)")
    print(f"  Y: [{min(ys_g):.3f} .. {max(ys_g):.3f}] (height: {max(ys_g)-min(ys_g):.3f}m)")
    print(f"  Z: [{min(zs_g):.3f} .. {max(zs_g):.3f}] (depth: {max(zs_g)-min(zs_g):.3f}m)")
    print(f"  Door Center in World: ({sum(xs_g)/len(xs_g):.3f}, {sum(ys_g)/len(ys_g):.3f}, {sum(zs_g)/len(zs_g):.3f})")

# Wait! Is (v.co.y - center_y) < -2.5 on South or North?
# Let's check:
# In Three.js, group rotation is Math.PI.
# In Three.js, where is the ground door interactable placed?
# In StElmoEnvironment.tsx:
# position={[13.1564, 2.05, 5.25]}!
# Wait! In StElmoEnvironment.tsx, the ground door was placed at [13.1564, 2.05, 5.25] (Z = 5.25)!
# Let's check why: 9.9946 - 5.25 = 4.7446 meters to the NORTH!
# But in our script, why did wz come out as 9.9946 - lz?
# Let's check the sign of lz!
# In Blender, Y is forward. If lz is negative, 9.9946 - (-4.7) = 14.7!
# BUT in Three.js, FBXLoader converts Y-up or Z-up!
# In Three.js, is Z_three = +Y_blender or -Y_blender?
# Let's test Three.js FBXLoader directly via node script!


