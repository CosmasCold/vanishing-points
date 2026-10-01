import bpy
import math

c1 = bpy.data.objects['Cylinder.001']
c5 = bpy.data.objects['Cylinder.005']

# Check how many full turns it makes:
steps = []
for p in c5.data.polygons:
    cz = sum(c5.data.vertices[vid].co.z for vid in p.vertices) / len(p.vertices)
    cx = sum(c5.data.vertices[vid].co.x for vid in p.vertices) / len(p.vertices)
    cy = sum(c5.data.vertices[vid].co.y for vid in p.vertices) / len(p.vertices)
    ang = math.atan2(cx, cy)
    steps.append((cz, cx, cy, ang, len(p.vertices)))

steps.sort()
print(f"Total step polygons: {len(steps)}")

# Unwrap angles to see total revolutions
unwrapped_angles = [steps[0][3]]
for i in range(1, len(steps)):
    diff = steps[i][3] - steps[i-1][3]
    while diff > math.pi: diff -= 2*math.pi
    while diff < -math.pi: diff += 2*math.pi
    unwrapped_angles.append(unwrapped_angles[-1] + diff)

total_revs = (unwrapped_angles[-1] - unwrapped_angles[0]) / (2 * math.pi)
direction_str = "Counter-Clockwise" if total_revs > 0 else "Clockwise"
print(f"Total revolutions: {total_revs:.2f}")
print(f"Direction: {direction_str}")

# Check step rise
rises = [steps[i][0] - steps[i-1][0] for i in range(1, len(steps)-1)]
avg_rise = sum(rises) / len(rises)
print(f"Average step rise: {avg_rise:.3f}m ({avg_rise*100:.1f}cm)")
print(f"Min rise: {min(rises):.3f}m, Max rise: {max(rises):.3f}m")

# Check where the steps pass each floor: 5.4m, 10.8m, 16.2m, 17.8m
for lvl_name, target_z in [('Level 1', 5.4), ('Level 2', 10.8), ('Level 3', 16.2), ('Landing', 17.8)]:
    closest = min(steps, key=lambda s: abs(s[0] - target_z))
    idx = steps.index(closest)
    deg = (math.degrees(closest[3]) + 360) % 360
    print(f"{lvl_name} (Z={target_z}m): closest step {idx} at Z={closest[0]:.2f}m, angle={deg:.1f} deg, pos=({closest[1]:.2f}, {closest[2]:.2f})")

