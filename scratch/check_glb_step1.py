import bpy
import math

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\spiral_staircase.glb")

c1 = bpy.data.objects['Cylinder.001']
c5 = bpy.data.objects['Cylinder.005']

# Find all polygons in c5 with Z near 0.318
print("Polygons in c5 with Z near 0.318:")
for i, p in enumerate(c5.data.polygons):
    cz = sum((c5.matrix_world @ c5.data.vertices[vi].co).z for vi in p.vertices) / len(p.vertices)
    if abs(cz - 0.318) < 0.05:
        verts = [c5.matrix_world @ c5.data.vertices[vi].co for vi in p.vertices]
        print(f"  c5 poly {i} (cz={cz:.3f}): verts={[f'({v.x:.3f}, {v.y:.3f}, {v.z:.3f})' for v in verts]}")

# Find corresponding support in c1
print("\nCorresponding support in c1 (Z near 0.332):")
c1_step1_faces = []
for i, p in enumerate(c1.data.polygons):
    cz = sum((c1.matrix_world @ c1.data.vertices[vi].co).z for vi in p.vertices) / len(p.vertices)
    if abs(cz - 0.332) < 0.05:
        verts = [c1.matrix_world @ c1.data.vertices[vi].co for vi in p.vertices]
        c1_step1_faces.append((i, cz, verts))

print(f"Found {len(c1_step1_faces)} faces in c1 with cz near 0.332:")
for i, cz, verts in c1_step1_faces[:5]:
    print(f"  c1 poly {i}: verts={[f'({v.x:.3f}, {v.y:.3f}, {v.z:.3f})' for v in verts]}")


