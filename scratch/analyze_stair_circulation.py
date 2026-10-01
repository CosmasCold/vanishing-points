import bpy
import math
from mathutils import Vector

bpy.ops.wm.open_mainfile(filepath=r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\spiral_staircase_Texture_Packed.blend")

c1 = bpy.data.objects['Cylinder.001']
c5 = bpy.data.objects['Cylinder.005']

# Unparent c5
c5.parent = None

# Find the central column in c1:
# The central column consists of vertices near the center axis with z spanning 0 to 20.5m.
# Let's find vertices in c1 near X ~ 0.5, Y ~ -0.5 with small radius
# Let's sample vertices at z=1.0, z=5.0, z=10.0 to find column center
col_verts = [v.co for v in c1.data.vertices if math.hypot(v.co.x - 0.4, v.co.y - (-0.35)) < 0.35]
cx = sum(v.x for v in col_verts) / len(col_verts)
cy = sum(v.y for v in col_verts) / len(col_verts)
col_radius = max(math.hypot(v.x - cx, v.y - cy) for v in col_verts)

print(f"Central Column Center: ({cx:.4f}, {cy:.4f}), Radius: {col_radius:.4f}m")

# Analyze all steps in c5:
# c5 has 54 polygons (steps 1 to 53 plus landing or step 0)
step_info = []
for i, p in enumerate(c5.data.polygons):
    center = sum([c5.data.vertices[vi].co for vi in p.vertices], Vector()) / len(p.vertices)
    z = center.z
    # vector from column center
    dx = center.x - cx
    dy = center.y - cy
    angle_rad = math.atan2(dy, dx)
    angle_deg = math.degrees(angle_rad)
    r = math.hypot(dx, dy)
    step_info.append((i, z, angle_deg, angle_rad, r, center))

# Sort by z
step_info.sort(key=lambda s: s[1])

print(f"\nTotal steps in c5: {len(step_info)}")
print(f"Step 0 (lowest): Z={step_info[0][1]:.3f}m, angle={step_info[0][2]:.1f}deg, r={step_info[0][4]:.3f}m, center=({step_info[0][5].x:.3f}, {step_info[0][5].y:.3f})")
print(f"Step 1: Z={step_info[1][1]:.3f}m, angle={step_info[1][2]:.1f}deg, r={step_info[1][4]:.3f}m")
print(f"Step 2: Z={step_info[2][1]:.3f}m, angle={step_info[2][2]:.1f}deg, r={step_info[2][4]:.3f}m")

# Check angular progression between steps
d_angles = []
for i in range(len(step_info) - 1):
    diff = (step_info[i+1][2] - step_info[i][2]) % 360
    if diff > 180: diff -= 360
    d_angles.append(diff)

avg_d_ang = sum(d_angles) / len(d_angles)
print(f"Average angle step: {avg_d_ang:.2f} deg per step (positive = counter-clockwise, negative = clockwise)")

top_step = step_info[-1]
second_top = step_info[-2]
print(f"\nStep 52 (second to top): Z={second_top[1]:.3f}m, angle={second_top[2]:.1f}deg, r={second_top[4]:.3f}m, center=({second_top[5].x:.3f}, {second_top[5].y:.3f})")
print(f"Step 53 (top landing): Z={top_step[1]:.3f}m, angle={top_step[2]:.1f}deg, r={top_step[4]:.3f}m, center=({top_step[5].x:.3f}, {top_step[5].y:.3f})")

# Check total height rise:
total_rise = top_step[1] - step_info[0][1]
print(f"Total rise: {total_rise:.3f}m over {len(step_info)} steps, avg rise per step = {total_rise / (len(step_info)-1):.3f}m")

# Handrail extent:
max_handrail_r = max(math.hypot(v.co.x - cx, v.co.y - cy) for v in c1.data.vertices)
print(f"Max handrail outer radius: {max_handrail_r:.3f}m")


