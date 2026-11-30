import bpy, os, sys
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import vm_rig as R
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, "10_asset.blend"))
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
_, palm = R.palm_frame(arm, "L")
nails = bpy.data.objects["Nails_L"]
print("NAILSTAT faces", len(nails.data.polygons), "verts", len(nails.data.vertices))
dorsal = -palm
for name in ("index_03_l", "middle_03_l", "ring_03_l", "pinky_03_l", "thumb_03_l"):
    b = arm.data.bones.get(name)
    if not b: continue
    base = arm.matrix_world @ b.head_local; tip = arm.matrix_world @ b.tail_local
    ax = (tip - base).normalized()
    vs = [v for v in nails.data.vertices
          if (nails.matrix_world @ v.co - base).dot(ax) > 0 and (nails.matrix_world @ v.co - base).length < 0.05]
    if not vs:
        print("NAIL", name, "none"); continue
    off = sum(((nails.matrix_world @ v.co - base) - ax * ((nails.matrix_world @ v.co - base).dot(ax))).dot(dorsal) for v in vs) / len(vs)
    print("NAIL", name, "verts", len(vs), "dorsal_offset", round(off, 4))
