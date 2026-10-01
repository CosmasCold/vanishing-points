import math

# Coordinate system:
# +X = East, -X = West
# +Z = South, -Z = North
# Ground door: (0, -2.76) at North (alpha = 0)
# Balcony door: (0, -2.76) at North, Y = 4.752m (alpha = 0)

R_CORE = 0.35
R_STAIR = 1.70
R_WALK = 1.05

def get_pos(r, deg):
    rad = math.radians(deg)
    return r * math.sin(rad), -r * math.cos(rad)

print("=== CHECKING STEP ARRIVAL AT LEVEL 1 (Y = 4.752m) ===")
# We want:
# 1. Step 0 faces ground door (0, -2.76): alpha_0 around 30° to 60° (clockwise) or 300° to 330° (counter-clockwise)
# 2. Level 1 landing connects to a platform at North (alpha around 300° to 60° = North quadrant).
# Let's test both Clockwise (CW: +d_alpha) and Counter-Clockwise (CCW: -d_alpha)
# and step counts from 22 to 28 steps (riser between 0.170m and 0.216m)

for direction in ['CW', 'CCW']:
    sign = 1 if direction == 'CW' else -1
    for n_turn in [14, 15, 16]:
        d_alpha = sign * (360.0 / n_turn)
        for total_steps in [24, 25, 26]:
            h = 4.752 / total_steps
            headroom = n_turn * h - 0.06
            if headroom < 2.30: continue
            
            for alpha_0 in [0, 22.5, 30, 45, 60, 300, 315, 330]:
                alpha_end = (alpha_0 + total_steps * d_alpha) % 360
                x_end, z_end = get_pos(R_WALK, alpha_end)
                
                # Check if alpha_end is conveniently positioned for Level 1 platform (North/West or North/East)
                # Distance from Level 1 landing to Balcony Door (0, -2.76):
                dist_door = math.hypot(x_end - 0, z_end - (-2.76))
                
                # Also check Step 0 approach:
                x0, z0 = get_pos(R_WALK, alpha_0)
                app_dx = x0 - 0
                app_dz = z0 - (-2.76)
                app_len = math.hypot(app_dx, app_dz)
                
                rad0 = math.radians(alpha_0)
                tang_dx = sign * math.cos(rad0)
                tang_dz = sign * math.sin(rad0)
                dot = (app_dx * tang_dx + app_dz * tang_dz) / app_len
                
                if dot > 0.70 and dist_door <= 3.20:
                    print(f"Dir: {direction}, N_turn={n_turn}, steps={total_steps}, h={h:.4f}m, Headroom={headroom:.2f}m | alpha_0={alpha_0:5.1f}°, dot={dot:.2f}, Step 0=({x0:5.2f}, {z0:5.2f}) | Lvl1 Landing: alpha={alpha_end:5.1f}°, ({x_end:5.2f}, {z_end:5.2f}), dist_door={dist_door:.2f}m")

