import bpy, os, sys, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import vm_rig as R
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "10_asset.blend"))
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
hand = bpy.data.objects["Hand_L"]
_, palm = R.palm_frame(arm, "L")
dorsal_g = -palm
dg = bpy.context.evaluated_depsgraph_get()
ev = hand.evaluated_get(dg); me = ev.to_mesh()
mini = min(me.vertices, key=lambda v: v.co.z)  # touch
verts_world = [ev.matrix_world @ v.co for v in me.vertices]
polys = [tuple(p.vertices) for p in me.polygons]
bvh = BVHTree.FromPolygons(verts_world, polys)
for finger in ("index", "middle"):
    s = "_l"
    b = arm.data.bones[f"{finger}_03{s}"]
    tip = arm.matrix_world @ b.tail_local; base = arm.matrix_world @ b.head_local
    axis = (tip - base).normalized()
    dorsal = (dorsal_g - axis * dorsal_g.dot(axis)).normalized()
    side_v = axis.cross(dorsal).normalized()
    length = (tip - base).length
    none_reason = {"miss": 0, "norm": 0, "off": 0, "ok": 0}
    for i in range(12):
        u = 0.52 + 0.28 * i / 11
        for j in range(13):
            a = (j / 12 * 2 - 1) * math.radians(42)
            radial = (dorsal * math.cos(a) + side_v * math.sin(a))
            origin = base + axis * (length * u) + radial * 0.05
            direction = ((base + axis * (length * u)) - origin).normalized()
            hit, normal, idx, dist = bvh.ray_cast(origin, direction, 0.1)
            if hit is None:
                none_reason["miss"] += 1; continue
            hv = hit - base
            radial_hit = hv - axis * hv.dot(axis)
            if radial_hit.dot(dorsal) < 0.002:
                none_reason["norm"] += 1; continue
            if radial_hit.length > 0.016 or dist > 0.046:
                none_reason["off"] += 1; continue
            none_reason["ok"] += 1
    print("RAYTEST", finger, none_reason)
ev.to_mesh_clear()
