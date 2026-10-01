import math

# For a cylinder centered at (0,0), radius R:
# Point on circle: (x, z)
# In Three.js CylinderGeometry(radiusTop, radiusBottom, height, radialSegments, heightSegments, openEnded, thetaStart, thetaLength):
# theta=0 is at +x axis.
# As theta increases, it goes counter-clockwise in x-z plane (i.e. toward +z or -z depending on conventions).
# In Three.js:
# vertex x = radius * sin(theta)
# vertex z = radius * cos(theta)
# So at theta = 0: x = 0, z = radius (South, +Z).
# At theta = PI/2: x = radius, z = 0 (East, +X).
# At theta = PI: x = 0, z = -radius (North, -Z).
# At theta = 3*PI/2: x = -radius, z = 0 (West, -X).

# North door is at z = -R (theta = PI = 180 deg).
# Opening width = 1.30m.
# For R = 3.0m, half-angle = asin((1.30 / 2) / 3.0) = asin(0.65 / 3.0) = 12.5 deg = 0.218 rad.
# So opening is from theta = PI - 0.218 to PI + 0.218.
# The remaining wall arc is from theta = PI + 0.218 to PI - 0.218 (spanning 360 - 25 = 335 deg):
# thetaStart = PI + 0.218 = 3.360 rad
# thetaLength = 2 * PI - 2 * 0.218 = 5.847 rad.

print(f"Door opening for R=3.0m: theta in [{math.degrees(math.pi - 0.218):.1f}°, {math.degrees(math.pi + 0.218):.1f}°]")
print(f"Wall arc: thetaStart={math.pi + 0.218:.4f} rad ({math.degrees(math.pi + 0.218):.1f}°), thetaLength={2*math.pi - 2*0.218:.4f} rad ({math.degrees(2*math.pi - 2*0.218):.1f}°)")


