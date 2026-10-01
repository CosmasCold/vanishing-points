import math

# Complete procedural staircase generator calculation
R_CORE = 0.32
R_IN = 0.30
R_OUT = 1.65
R_WALK = 1.00
R_MID = (R_IN + R_OUT) / 2 # 0.975m

N_STEPS = 94
N_TURN = 14
D_ALPHA_DEG = 360.0 / N_TURN # 25.714285714285715 deg
D_ALPHA_RAD = math.radians(D_ALPHA_DEG)
H_STEP = 4.752 / 25 # 0.19008 m
ALPHA_0_DEG = 45.0 # Starting angle at North-East, facing ground entrance

steps_data = []
for i in range(N_STEPS):
    y_top = (i + 1) * H_STEP
    # Angle of tread center
    alpha_deg = ALPHA_0_DEG + i * D_ALPHA_DEG
    center_alpha_deg = alpha_deg + D_ALPHA_DEG / 2
    center_rad = math.radians(center_alpha_deg)
    
    # Center position of tread
    cx = R_MID * math.sin(center_rad)
    cz = -R_MID * math.cos(center_rad)
    
    # Outer handrail post position
    post_rad = center_rad
    px = R_OUT * math.sin(post_rad)
    pz = -R_OUT * math.cos(post_rad)
    
    # Box collider dimensions:
    # radial width: R_OUT - R_IN = 1.35m
    # tangential depth: R_MID * D_ALPHA_RAD + 0.10m overlap
    tang_depth = R_MID * D_ALPHA_RAD + 0.12 # ~0.55m
    
    steps_data.append({
        'index': i,
        'y_top': y_top,
        'alpha_deg': alpha_deg,
        'center_alpha_deg': center_alpha_deg,
        'cx': cx,
        'cz': cz,
        'px': px,
        'pz': pz,
        'width': 1.40,
        'depth': tang_depth,
        'rot_y': center_rad # rotation around Y
    })

print(f"Total steps generated: {len(steps_data)}")
print(f"Step 0: Y={steps_data[0]['y_top']:.3f}m, Center=({steps_data[0]['cx']:.2f}, {steps_data[0]['cz']:.2f}), alpha={steps_data[0]['alpha_deg']:.1f}°")
print(f"Step 24 (Level 1 landing): Y={steps_data[24]['y_top']:.3f}m, Center=({steps_data[24]['cx']:.2f}, {steps_data[24]['cz']:.2f}), alpha={steps_data[24]['alpha_deg']:.1f}°")
print(f"Step 56 (Level 2 landing): Y={steps_data[56]['y_top']:.3f}m, Center=({steps_data[56]['cx']:.2f}, {steps_data[56]['cz']:.2f}), alpha={steps_data[56]['alpha_deg']:.1f}°")
print(f"Step 93 (Level 3 landing): Y={steps_data[93]['y_top']:.3f}m, Center=({steps_data[93]['cx']:.2f}, {steps_data[93]['cz']:.2f}), alpha={steps_data[93]['alpha_deg']:.1f}°")

