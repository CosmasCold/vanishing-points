import bpy
import math

bpy.ops.wm.open_mainfile(filepath=r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\spiral_staircase_Texture_Packed.blend")

c1 = bpy.data.objects['Cylinder.001']
c5 = bpy.data.objects['Cylinder.005']

print("--- OBJECT PROPERTIES IN BLEND ---")
print("c1 name:", c1.name, "parent:", c1.parent)
print("c1 matrix_world:\n", c1.matrix_world)
print("c5 name:", c5.name, "parent:", c5.parent)
print("c5 matrix_world:\n", c5.matrix_world)
print("c5 matrix_local:\n", c5.matrix_local)

# Let's inspect the export script that was used in the previous session!
# In the previous session, what script exported spiral_staircase.glb?
# Let's check transcript or git status or scratch folder!


