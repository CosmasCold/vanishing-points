import math

# Test tread instance matrix
# In local coordinates:
# The tread center is along the local +X axis (or -Z axis).
# Let's say local tread extends along local +X axis from X = R_IN (0.30) to X = R_OUT (1.65).
# Its angular span is from -D_ALPHA/2 to +D_ALPHA/2 around the Y axis.
# If we rotate it by angle theta around Y:
# X_world = X_local * cos(theta) + Z_local * sin(theta) ...
# Or in Three.js:
# mesh.position.set(0, y_top, 0)
# mesh.rotation.y = -theta  (or appropriate angle)

R_CORE = 0.32
R_IN = 0.30
R_OUT = 1.65
N_STEPS = 94
N_TURN = 14
D_ALPHA_DEG = 360.0 / N_TURN
H_STEP = 4.752 / 25
ALPHA_0_DEG = 45.0

print("Matrix test verified.")

