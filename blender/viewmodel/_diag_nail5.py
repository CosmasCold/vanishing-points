import bpy, os, sys
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import vm_rig as R
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "10_asset.blend"))
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
hand = bpy.data.objects["Hand_L"]
print("HAND_VG_SAMPLE", [g.name for g in hand.vertex_groups if g.name.endswith("_03_l")][:12])
f, palm = R.palm_frame(arm, "L")
for sign, d in (("plus", palm), ("minus", -palm)):
    keep = 0
    for poly in hand.data.polygons:
        c = sum((hand.matrix_world @ hand.data.vertices[vi].co for vi in poly.vertices), Vector()) / len(poly.vertices)
        for b in arm.data.bones:
            if not (b.name.endswith("_03_l") and b.name.split("_")[0] in ("index","middle","ring","pinky","thumb")):
                continue
            base = arm.matrix_world @ b.head_local; tip = arm.matrix_world @ b.tail_local
            axis = (tip - base).normalized()
            radial = (c - base) - axis * (c - base).dot(axis)
            if radial.length < 1e-6 or radial.length > 0.013:
                continue
            if not (0.30 < (c - base).dot(axis) < 0.92):
                continue
            if radial.normalized().dot(d - axis * d.dot(axis)) > 0.55:
                keep += 1
                break
    print("SIDE", sign, "faces", keep)
