import math

# Level 1 Floor is at Y = 4.752m. Floor thickness = 0.12m. Underside = 4.632m.
# Player standing total height = 2.20m (eye 2.05m + head offset 0.15m)
# For step i with elevation y_step:
# Head top = y_step + 2.20m
# If an overhead floor slab is present at angle alpha, headroom = Y_floor_underside - Head_top.
# We require headroom >= 0.15m (so Y_floor_underside - (y_step + 2.20) >= 0.15m -> y_step <= Y_floor_underside - 2.35m = 2.282m).
# If y_step > 2.282m, ANY FLOOR OVERHEAD WOULD HIT THE STANDING PLAYER'S HEAD!

N_TURN = 14
D_ALPHA = 360.0 / N_TURN
H_STEP = 4.752 / 25
ALPHA_0 = 45.0

print("=== CHECKING HEADROOM UNDER LEVEL 1 FLOOR (Y = 4.752m) ===")
for i in range(26):
    y = i * H_STEP
    alpha = (ALPHA_0 + i * D_ALPHA) % 360.0
    head_top = y + 2.20
    headroom_if_covered = 4.632 - head_top
    status = "OK (Safe under floor)" if headroom_if_covered >= 0.15 else "NEEDS OPENING OVERHEAD"
    print(f"Step {i:2d}: Y={y:5.3f}m | alpha={alpha:5.1f}° | Head Top={head_top:5.3f}m | Clearance if covered={headroom_if_covered:6.3f}m | {status}")

