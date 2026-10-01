import bpy
import math

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\spiral_staircase.glb")

obj = bpy.data.objects[0]
gitter_slot = [i for i, s in enumerate(obj.material_slots) if 'Gitter' in s.name][0]

# Group treads by Z
treads_by_z = {}
for p in obj.data.polygons:
    if p.material_index == gitter_slot:
        cz = round(sum(obj.data.vertices[vi].co.z for vi in p.vertices)/len(p.vertices), 3)
        found = False
        for k in treads_by_z:
            if abs(k - cz) < 0.02:
                treads_by_z[k].append(p)
                found = True
                break
        if not found:
            treads_by_z[cz] = [p]

print(f"Found {len(treads_by_z)} unique step levels:")
step_specs_three = []
for z_k, p_list in sorted(treads_by_z.items(), key=lambda x: x[0]):
    all_verts = [obj.data.vertices[vi].co for p in p_list for vi in p.vertices]
    # In Three.js:
    # X_three = X_blender
    # Y_three = Z_blender
    # Z_three = -Y_blender
    xs = [v.x for v in all_verts]
    ys = [v.z for v in all_verts] # Three.js Y
    zs = [-v.y for v in all_verts] # Three.js Z
    
    cx = (min(xs) + max(xs)) / 2.0
    cy = z_k
    cz = (min(zs) + max(zs)) / 2.0
    sx = max(xs) - min(xs)
    sz = max(zs) - min(zs)
    
    # Angle in Three.js (in X-Z plane, atan2(cz, cx))
    angle = math.atan2(cz, cx)
    step_specs_three.append((round(cx, 3), round(cy, 3), round(cz, 3), round(sx, 3), round(sz, 3), round(angle, 3)))

print("Three.js step specs (cx, cy, cz, sx, sz, angle):")
for i, s in enumerate(step_specs_three):
    print(f"  /* Step {i:2d} */ [{s[0]:.3f}, {s[1]:.3f}, {s[2]:.3f}, {s[3]:.3f}, {s[4]:.3f}, {s[5]:.3f}],")


