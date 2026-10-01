# Let's map OldHouse coords to the interior coordinates.
# We know the interior coordinates:
# Ground floor: Y = 0.60, Ceiling 2nd floor = 6.90
# Height of 2 floors = 6.90 - 0.60 = 6.30m
# In OldHouse:
# Ground level: min Y ~ -0.994
# Eaves / 2nd floor top: Y ~ -0.101 (where the main roof starts!)
# Height in OldHouse for 2 floors = -0.101 - (-0.994) = 0.893 units
# Scale factor for height = 6.30 / 0.893 = 7.0549
# In OldHouse:
# Y = -0.994 -> Interior Y = 0.60
# Y = -0.101 (Roof Eaves / 2nd floor ceiling) -> Interior Y = 6.90
# Y = +0.238 (Attic room floor / base of 3rd storey) -> Interior Y = 6.90 + (0.238 - (-0.101)) * 7.0549 = 6.90 + 2.39 = 9.29m!
# Or wait, what is the roof slope from Y = -0.101 to Y = 0.345?
# 0.345 in OldHouse -> Interior Y = 6.90 + (0.345 - (-0.101)) * 7.0549 = 6.90 + 3.15 = 10.05m!
# And what about X and Z?
# In OldHouse:
# Ground floor walls:
# West wall: X ~ -0.573
# East wall: X ~ +0.475
# Total X span = 0.475 - (-0.573) = 1.048
# In Interior:
# West wall: X = -5.50
# East wall: X = +4.60
# Total X span = 4.60 - (-5.50) = 10.10m
# Scale factor in X = 10.10 / 1.048 = 9.637!
# Let's calculate the X center:
# (4.60 + -5.50)/2 = -0.45m
# (0.475 + -0.573)/2 = -0.049
# So Interior X = (OldHouse X - (-0.049)) * 9.637 + (-0.45)
# Let's check Z:
# In OldHouse:
# South wall: Z ~ +0.55
# North wall: Z ~ -0.63
# Span = 1.18
# In Interior:
# South facade: Z = +5.60
# North facade: Z = -7.20
# Span = 12.80m
# Scale factor in Z = 12.80 / 1.18 = 10.847!
# Center Z:
# Interior center: (5.60 + -7.20)/2 = -0.80m
# OldHouse center: (0.55 + -0.63)/2 = -0.04
# Interior Z = (OldHouse Z - (-0.04)) * 10.847 + (-0.80)

# Now, let's look at the central tower / attic room in OldHouse:
# OldHouse X: [-0.075, 0.266]
# OldHouse Z: [-0.064, 0.303]
# OldHouse Y: [0.238, 0.523] with roof up to 0.902
# What are these in Interior coordinates?
def to_interior(ox, oy, oz):
    ix = (ox - (-0.049)) * 9.637 + (-0.45)
    iy = 0.60 + (oy - (-0.994)) * 7.0549
    iz = (oz - (-0.04)) * 10.847 + (-0.80)
    return ix, iy, iz

x1, y1, z1 = to_interior(-0.075, 0.238, -0.064)
x2, y2, z2 = to_interior(0.266, 0.523, 0.303)
print(f"Central Attic/Tower room in Interior coords:")
print(f"X in [{x1:.2f}, {x2:.2f}] (width: {x2-x1:.2f}m)")
print(f"Y in [{y1:.2f}, {y2:.2f}] (height: {y2-y1:.2f}m)")
print(f"Z in [{z1:.2f}, {z2:.2f}] (depth: {z2-z1:.2f}m)")

