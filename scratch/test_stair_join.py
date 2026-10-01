import bpy

bpy.ops.wm.open_mainfile(filepath=r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\spiral_staircase_Texture_Packed.blend")

c1 = bpy.data.objects['Cylinder.001']
c5 = bpy.data.objects['Cylinder.005']

print("c1 materials:", [s.name for s in c1.material_slots])
print("c5 materials:", [s.name for s in c5.material_slots])
print("c1 UV layers:", [l.name for l in c1.data.uv_layers])
print("c5 UV layers:", [l.name for l in c5.data.uv_layers])

# If we unparent c5 with keep transform, or join them:
c5.parent = None
# Now both have no parent and identical world transforms (Identity).
# Let's check alignment of tread 1 with support 1:
v_tread = c5.data.vertices[7].co # (2.482, 0.026, 0.318)
# Closest vertex in c1:
closest_in_c1 = min(c1.data.vertices, key=lambda v: (v.co - v_tread).length)
print(f"Tread vertex: {v_tread}")
print(f"Closest c1 vertex: {closest_in_c1.co}, distance = {(closest_in_c1.co - v_tread).length:.4f}m")


