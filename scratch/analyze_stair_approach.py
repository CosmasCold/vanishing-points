import bpy
import math

bpy.ops.wm.open_mainfile(filepath=r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\spiral_staircase_Texture_Packed.blend")

c1 = bpy.data.objects['Cylinder.001']
c5 = bpy.data.objects['Cylinder.005']
c5.parent = None

# Column center in blend
cx = 0.4388
cy = -0.3637

# Step 0 normal / orientation:
# What direction do you walk when ascending step 0?
# Step 0 is at Z = 0.318.
# Step 1 is at Z = 0.652.
p0 = c5.data.polygons[1] # step 0
p1 = c5.data.polygons[2] # step 1
c0 = sum([c5.data.vertices[vi].co for vi in p0.vertices], bpy.data.objects['Cylinder.001'].location) / len(p0.vertices)
c1_pos = sum([c5.data.vertices[vi].co for vi in p1.vertices], bpy.data.objects['Cylinder.001'].location) / len(p1.vertices)

print(f"Step 0 center: ({c0.x:.3f}, {c0.y:.3f}, {c0.z:.3f})")
print(f"Step 1 center: ({c1_pos.x:.3f}, {c1_pos.y:.3f}, {c1_pos.z:.3f})")

# Tangent vector of walking from step 0 to step 1:
tangent = c1_pos - c0
tangent.z = 0
tangent.normalize()
print(f"Walking direction from Step 0 to Step 1: ({tangent.x:.3f}, {tangent.y:.3f}), angle={math.degrees(math.atan2(tangent.y, tangent.x)):.1f}deg")

# Where is the approach to Step 0?
# To step ONTO Step 0, you walk in the tangent direction:
# So you approach from behind Step 0 (i.e. against the tangent vector)
approach_dir = -tangent
print(f"Player approaches Step 0 from direction: ({approach_dir.x:.3f}, {approach_dir.y:.3f}), angle={math.degrees(math.atan2(approach_dir.y, approach_dir.x)):.1f}deg")

# Now let's check top landing (Step 53):
p53 = c5.data.polygons[0] # top landing
c53 = sum([c5.data.vertices[vi].co for vi in p53.vertices], bpy.data.objects['Cylinder.001'].location) / len(p53.vertices)
p52 = c5.data.polygons[53] # step before top
c52 = sum([c5.data.vertices[vi].co for vi in p52.vertices], bpy.data.objects['Cylinder.001'].location) / len(p52.vertices)
t_top = c53 - c52
t_top.z = 0
t_top.normalize()
print(f"\nStep 53 (Top landing) center: ({c53.x:.3f}, {c53.y:.3f}, {c53.z:.3f})")
print(f"Exit direction off Step 53: ({t_top.x:.3f}, {t_top.y:.3f}), angle={math.degrees(math.atan2(t_top.y, t_top.x)):.1f}deg")


