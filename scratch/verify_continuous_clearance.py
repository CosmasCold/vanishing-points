import math

# Full Clearance Simulation from Step 0 to Step 94
R_CORE = 0.35
R_STAIR = 1.65
R_WALK = 1.05
N_TURN = 14
D_ALPHA = 360.0 / N_TURN
H_STEP = 4.752 / 25
ALPHA_0 = 45.0
TOTAL_STEPS = 94

print("=== VERIFYING CONTINUOUS CLEARANCE STEP 0 TO 94 ===")
min_headroom = 999.0
min_headroom_step = -1

for i in range(TOTAL_STEPS):
    y_feet = i * H_STEP
    alpha = (ALPHA_0 + i * D_ALPHA) % 360.0
    
    # Overhead step is i + 14 (if i + 14 <= TOTAL_STEPS)
    if i + 14 <= TOTAL_STEPS:
        y_overhead = (i + 14) * H_STEP
        # Underside of overhead tread (tread thickness = 0.05m + bracket 0.03m = 0.08m)
        underside = y_overhead - 0.08
        headroom = underside - y_feet
        if headroom < min_headroom:
            min_headroom = headroom
            min_headroom_step = i
            
print(f"Minimum vertical headroom between treads: {min_headroom:.3f}m at step {min_headroom_step}")
print(f"Standing player height: 2.200m (eye 2.05m + head offset 0.15m)")
print(f"Clearance above player head: {min_headroom - 2.20:.3f}m ({ (min_headroom - 2.20)*100:.1f} cm)")

