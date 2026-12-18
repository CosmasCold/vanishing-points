"""Re-import the exported GLB in a clean scene and report its contents."""
import os
import sys

import bpy
from mathutils import Vector

BASE = os.path.dirname(os.path.abspath(__file__))
GLB = os.path.join(BASE, "signal_timing_calibrator.glb")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)

meshes = [o for o in bpy.data.objects if o.type == "MESH"]
tris = 0
mn = Vector((1e9, 1e9, 1e9))
mx = Vector((-1e9, -1e9, -1e9))
for o in meshes:
    o.data.calc_loop_triangles()
    tris += len(o.data.loop_triangles)
    for c in o.bound_box:
        w = o.matrix_world @ Vector(c)
        for i in range(3):
            mn[i] = min(mn[i], w[i])
            mx[i] = max(mx[i], w[i])

mats = sorted(m.name for m in bpy.data.materials if m.name.startswith("M_T04_"))
imgs = [im for im in bpy.data.images if im.size[0] > 0]
print("VALIDATE objects", len(meshes), "tris", tris)
print("VALIDATE bounds", [round(v, 4) for v in mn], [round(v, 4) for v in mx])
print("VALIDATE materials", len(mats), mats)
print("VALIDATE images", len(imgs), sorted((im.name, tuple(im.size)) for im in imgs))
missing = [m.name for m in bpy.data.materials
           if m.use_nodes and any(n.type == "TEX_IMAGE" and n.image is None for n in m.node_tree.nodes)]
print("VALIDATE missing_texture_nodes", missing)
print("VALIDATE glb_mb", round(os.path.getsize(GLB) / (1024 * 1024), 1))
