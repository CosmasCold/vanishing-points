import bpy, os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "10_asset.blend"))
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
w = arm.data.bones["hand_l"].head_local
e = arm.data.bones["lowerarm_l"].head_local
axis = (w - e).normalized()
def stat(name):
    o = bpy.data.objects[name]
    ts, rs = [], []
    for v in o.data.vertices:
        d = v.co - w
        t = d.dot(axis)
        ts.append(t)
    lo, hi = min(ts), max(ts)
    for v in o.data.vertices:
        d = v.co - w; t = d.dot(axis)
        if abs(t - lo) < 0.003 or abs(t - hi) < 0.003:
            rs.append(((d - axis*t).length, round(t, 4)))
    rs.sort()
    return {"obj": name, "prox": round(lo,4), "dist": round(hi,4),
            "n": len(o.data.vertices),
            "rim_radius_prox": round(max(r for r,_ in rs[:len(rs)//3] or [(0,0)]),4),
            "rim_radius_dist": round(max(r for r,_ in rs[len(rs)*2//3:] or [(0,0)]),4)}
print("DIAG", json.dumps([stat(n) for n in ("CoatSleeve_L","CoatCuff_L","Hand_L")]))
