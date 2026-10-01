import math

# Coordinate system:
# +X = East, -X = West
# +Z = South, -Z = North
# Entrance door: (0, -2.76) at North
# Balcony door: (0, -2.76) at North, Y = 4.752m

# Angle convention:
# Let angle alpha be in degrees.
# Point at radius R and angle alpha:
# X = R * sin(rad)
# Z = -R * cos(rad)
# alpha = 0 deg -> (0, -R) = North (toward ground door)
# alpha = 90 deg -> (R, 0) = East
# alpha = 180 deg -> (0, R) = South
# alpha = 270 deg -> (-R, 0) = West

R_CORE = 0.35
R_STAIR = 1.65
R_WALK = 1.00

def get_pos(r, deg):
    rad = math.radians(deg)
    return r * math.sin(rad), -r * math.cos(rad)

# Direction of climbing:
# If clockwise (looking down from above):
# North (0) -> East (90) -> South (180) -> West (270) -> North (360)
# alpha increases by +22.5 deg per step.

# Let's test different starting angles alpha_0 for Step 0:
print("=== TESTING STEP 0 AND LEVEL 1 ARRIVAL (CLOCKWISE SPIRAL) ===")
# 25 steps to Level 1 (4.752m). Step 25 is at alpha_0 + 25 * 22.5 = alpha_0 + 562.5 deg
# 562.5 deg = 360 + 202.5 deg

for alpha_0 in [0, 45, 90, 135, 180, 225, 270, 315]:
    x0, z0 = get_pos(R_WALK, alpha_0)
    # Landing at Level 1 (Step 25)
    alpha_lvl1 = (alpha_0 + 25 * 22.5) % 360
    x_lvl1, z_lvl1 = get_pos(R_WALK, alpha_lvl1)
    
    # Distance from ground door (0, -2.76) to Step 0:
    dist_to_door = math.hypot(x0 - 0, z0 - (-2.76))
    
    # Vector of step 0 walking approach:
    # On a clockwise spiral, moving from step 0 to step 1 means moving in direction of increasing alpha (+tangent):
    # tangent vector at alpha_0: (cos(rad), sin(rad))
    rad0 = math.radians(alpha_0)
    # tangent direction: dx = cos(rad0), dz = sin(rad0)
    tangent_dx = math.cos(rad0)
    tangent_dz = math.sin(rad0)
    
    # Vector from ground door (0, -2.76) to Step 0 (x0, z0):
    app_dx = x0 - 0
    app_dz = z0 - (-2.76)
    app_len = math.hypot(app_dx, app_dz)
    app_dx /= app_len
    app_dz /= app_len
    
    # Dot product between approach from door and stair forward tangent:
    alignment = app_dx * tangent_dx + app_dz * tangent_dz
    
    print(f"alpha_0 = {alpha_0:3d}° | Step 0: ({x0:5.2f}, {z0:5.2f}), dist to door={dist_to_door:.2f}m, dot={alignment:.2f} | Lvl 1 (Step 25): alpha={alpha_lvl1:5.1f}°, ({x_lvl1:5.2f}, {z_lvl1:5.2f})")
