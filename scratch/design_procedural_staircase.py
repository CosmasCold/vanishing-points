import math

# Lighthouse Interior Architectural Parameters
R_GND = 3.00
R_LVL1 = 2.80
R_LVL2 = 2.50
R_LVL3 = 2.20

Y_GND = 0.00
Y_LVL1 = 4.752
Y_LVL2 = 10.80
Y_LVL3 = 17.811

# Ground door is at X = 0, Z = -2.76 (North).
# Player approaches from Z = -2.20 moving toward +Z (South).

R_CORE = 0.32
R_STAIR = 1.65
R_WALK = 0.98

# Standing player clearance requirement
PLAYER_HEIGHT = 2.20 # Eye 2.05m + head 0.15m
MIN_HEADROOM = 2.35 # Minimum required vertical clearance

# Test different steps per turn (N) and rise per step (h)
print("=== SPIRAL STAIRCASE PARAMETER SEARCH ===")
for n_per_turn in [14, 15, 16, 17, 18]:
    for h_target in [0.180, 0.185, 0.190, 0.195, 0.200]:
        rise_per_turn = n_per_turn * h_target
        headroom_spiral = rise_per_turn - 0.06 # subtract tread thickness
        if headroom_spiral >= MIN_HEADROOM:
            # Check steps to Level 1 (4.752m)
            steps_lvl1 = round(Y_LVL1 / h_target)
            actual_h1 = Y_LVL1 / steps_lvl1
            
            # Check steps to Level 2 (10.80m)
            steps_lvl2 = round(Y_LVL2 / actual_h1)
            actual_y2 = steps_lvl2 * actual_h1
            
            # Check steps to Level 3 (17.811m)
            steps_lvl3 = round(Y_LVL3 / actual_h1)
            actual_y3 = steps_lvl3 * actual_h1
            
            print(f"N={n_per_turn}/turn, h={actual_h1:.4f}m, Rise/turn={n_per_turn*actual_h1:.3f}m, Headroom={n_per_turn*actual_h1 - 0.06:.3f}m | Lvl1: step {steps_lvl1} ({steps_lvl1*actual_h1:.3f}m) | Lvl2: step {steps_lvl2} ({actual_y2:.3f}m) | Lvl3: step {steps_lvl3} ({actual_y3:.3f}m)")

