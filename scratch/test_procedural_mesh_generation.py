import math

# Verify procedural stair geometry construction parameters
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
ALPHA_0_DEG = 45.0

print(f"R_CORE: {R_CORE}m, R_IN: {R_IN}m, R_OUT: {R_OUT}m, Tread width: {R_OUT - R_IN:.2f}m")
print(f"Step count: {N_STEPS}, Rise per step: {H_STEP:.4f}m ({H_STEP*100:.1f}cm)")
print(f"Steps per revolution: {N_TURN}, Rise per revolution: {N_TURN * H_STEP:.3f}m")
print(f"Clear vertical headroom: {N_TURN * H_STEP - 0.08:.3f}m")
print(f"Player standing total height: 2.200m")
print(f"Margin above standing head: {N_TURN * H_STEP - 0.08 - 2.20:.3f}m")

# Check key steps
def print_step(i, name=""):
    y_top = (i + 1) * H_STEP
    alpha_deg = (ALPHA_0_DEG + i * D_ALPHA_DEG) % 360.0
    rad = math.radians(alpha_deg + D_ALPHA_DEG / 2)
    cx = R_MID * math.sin(rad)
    cz = -R_MID * math.cos(rad)
    print(f"Step {i:2d} {name:20s}: Y_top={y_top:6.3f}m | alpha={alpha_deg:5.1f}° | Center=({cx:5.2f}, {cz:5.2f})")

print("\n--- Key Step Elevations & Alignments ---")
print_step(0, "(Ground entrance)")
print_step(13, "(1 turn completed)")
print_step(24, "(Level 1 Landing)")
print_step(56, "(Level 2 Landing)")
print_step(93, "(Level 3 Termination)")

