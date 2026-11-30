import bpy, os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import vm_lib as V
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "10_asset.blend"))
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
out = {}
for side in ("l", "r"):
    w = arm.data.bones["hand_" + side].head_local
    e = arm.data.bones["lowerarm_" + side].head_local
    axis = (w - e).normalized()
    hand = bpy.data.objects["Hand_" + side.upper()]
    rows = []
    for off in (-0.035, -0.025, -0.015, -0.005, 0.005, 0.015, 0.025):
        c = w + axis * off
        rs = []
        for v in hand.data.vertices:
            d = v.co - c
            t = d.dot(axis)
            if abs(t) < 0.004:
                rs.append((d - axis * t).length)
        rs.sort()
        if rs:
            rows.append({"off": off, "n": len(rs), "max": round(rs[-1], 4), "p95": round(rs[int(len(rs)*0.95)], 4)})
    out[side] = rows
print("WRIST", out)
