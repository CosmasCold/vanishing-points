import bpy
import math

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\spiral_staircase.glb")

print("=== INSPECTING REBUILT SPIRAL_STAIRCASE.GLB ===")
for obj in bpy.data.objects:
    print(f"Object: {obj.name} (type: {obj.type})")
    if obj.type == 'MESH':
        bbox = [list(c) for c in obj.bound_box]
        min_x = min(c[0] for c in bbox)
        max_x = max(c[0] for c in bbox)
        min_y = min(c[1] for c in bbox)
        max_y = max(c[1] for c in bbox)
        min_z = min(c[2] for c in bbox)
        max_z = max(c[2] for c in bbox)
        print(f"  BBox: X:[{min_x:.3f}, {max_x:.3f}] Y:[{min_y:.3f}, {max_y:.3f}] Z:[{min_z:.3f}, {max_z:.3f}]")
        print(f"  Materials: {[s.name for s in obj.material_slots]}")

# Find polygons with material 'Gitter_treppe' (the treads) and 'Material' (the frames)
obj = bpy.data.objects[0]
gitter_slot = -1
material_slot = -1
for i, s in enumerate(obj.material_slots):
    if 'Gitter' in s.name: gitter_slot = i
    elif 'Material' in s.name: material_slot = i

print(f"Slot Gitter: {gitter_slot}, Slot Material: {material_slot}")

treads = [p for p in obj.data.polygons if p.material_index == gitter_slot]
treads.sort(key=lambda p: (sum(obj.data.vertices[vi].co.z for vi in p.vertices)/len(p.vertices)))

print(f"Found {len(treads)} treads in joined mesh:")
for idx, p in enumerate([treads[0], treads[1], treads[14], treads[-1]]):
    cz = sum(obj.data.vertices[vi].co.z for vi in p.vertices)/len(p.vertices)
    cx = sum(obj.data.vertices[vi].co.x for vi in p.vertices)/len(p.vertices)
    cy = sum(obj.data.vertices[vi].co.y for vi in p.vertices)/len(p.vertices)
    print(f"  Tread {idx}: center=({cx:.3f}, {cy:.3f}, Z={cz:.3f})")

# Check Step 0: distance from tread vertices to frame vertices
p0 = treads[0]
v_cos = [obj.data.vertices[vi].co for vi in p0.vertices]
# In Three.js: X is X, Y is Z_blender, Z is -Y_blender
frame_faces = [p for p in obj.data.polygons if p.material_index == material_slot and abs(p.center.z - p0.center.z) < 0.05]
print(f"Step 0 tread has {len(p0.vertices)} vertices. Found {len(frame_faces)} nearby frame faces.")
# Max distance to frame
dists = []
for v in v_cos:
    closest = min(obj.data.vertices[vi].co for f in frame_faces for vi in f.vertices)
    dists.append(min((v - obj.data.vertices[vi].co).length for f in frame_faces for vi in f.vertices))

print(f"Distance from Step 0 tread vertices to frame: min={min(dists):.4f}m, max={max(dists):.4f}m")


