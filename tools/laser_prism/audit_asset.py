import bpy, os
bpy.ops.wm.open_mainfile(filepath="laser_prism_master.blend")
for col in bpy.data.collections:
    print("COLLECTION:", col.name, "objects:", len(col.objects))
print("\nOBJECTS:")
for o in sorted(bpy.data.objects, key=lambda x:x.name):
    if o.type!='MESH': continue
    bb = [o.matrix_world @ __import__('mathutils').Vector(c) for c in o.bound_box]
    xs=[v.x for v in bb]; ys=[v.y for v in bb]; zs=[v.z for v in bb]
    mats=",".join(m.name for m in o.data.materials)
    print(f"{o.name:32s} loc=({o.location.x:.3f},{o.location.y:.3f},{o.location.z:.3f}) dim=({max(xs)-min(xs):.3f},{max(ys)-min(ys):.3f},{max(zs)-min(zs):.3f}) mats=[{mats}]")
