import math

R_CORE = 0.35
R_STAIR = 1.65
R_WALK = 1.00

# 14 steps per turn, 25 steps to Level 1
N_TURN = 14
D_ALPHA = 360.0 / N_TURN # 25.7142857 degrees
H_STEP = 4.752 / 25 # 0.19008 m
ALPHA_0 = 45.0 # degrees

# Total steps to Level 3 (Y = 17.811m):
# 17.811 / 0.19008 = 93.7 -> 94 steps
TOTAL_STEPS = 94

print(f"=== FULL STAIR SIMULATION (CW, N={N_TURN}, h={H_STEP:.4f}m) ===")
print(f"Headroom between loops: {N_TURN * H_STEP - 0.06:.3f}m")

key_levels = []
for i in range(TOTAL_STEPS + 1):
    y = i * H_STEP
    alpha = (ALPHA_0 + i * D_ALPHA) % 360.0
    rad = math.radians(alpha)
    x = R_WALK * math.sin(rad)
    z = -R_WALK * math.cos(rad)
    
    if i in [0, 14, 25, 28, 56, 57, 84, 94]:
        print(f"Step {i:2d}: Y={y:6.3f}m | alpha={alpha:5.1f}° | Pos=({x:5.2f}, {z:5.2f})")

print(f"\nLevel 1 Landing: Step 25 (Y = {25*H_STEP:.3f}m)")
print(f"Level 2 Landing: Step 57 (Y = {57*H_STEP:.3f}m) [Target was 10.80m, actual {57*H_STEP:.3f}m]")
print(f"Level 3 Landing: Step 94 (Y = {94*H_STEP:.3f}m) [Target was 17.811m, actual {94*H_STEP:.3f}m]")

