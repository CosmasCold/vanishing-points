import bpy
import math

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\spiral_staircase.glb")

c1 = bpy.data.objects['Cylinder.001']
c5 = bpy.data.objects['Cylinder.005']

print("c1 loc:", c1.location, "c5 loc:", c5.location)
p1_tread = c5.data.polygons[1]
print("In GLB, Step 1 tread vertices:")
for vi in p1_tread.vertices:
    v = c5.matrix_world @ c5.data.vertices[vi].co
    print(f"  v: ({v.x:.3f}, {v.y:.3f}, {v.z:.3f})")

# In GLB, step 1 support in c1:
# Let's find vertices in c1 near Z = 0.332
c1_verts_step1 = [c1.matrix_world @ v.co for v in c1.data.vertices if abs(v.co.z - 0.332) < 0.01 and math.hypot(v.co.x - 2.0, v.co.y - 0.0) < 1.5]
print("In GLB, Step 1 c1 support vertices:")
for v in c1_verts_step1[:6]:
    print(f"  c1 v: ({v.x:.3f}, {v.y:.3f}, {v.z:.3f})")


