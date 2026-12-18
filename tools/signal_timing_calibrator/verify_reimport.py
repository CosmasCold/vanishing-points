import bpy, os
BASE = os.path.dirname(os.path.abspath(__file__))
GLB = os.path.join(BASE, "signal_timing_calibrator.glb")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
meshes = [o for o in bpy.data.objects if o.type=='MESH']
tris = sum(len(o.data.polygons) for o in meshes)
mats = bpy.data.materials
imgs = bpy.data.images
print("REIMPORT meshes=", len(meshes), "tris=", tris, "materials=", len(mats), "images=", len(imgs))
print("dims bbox:")
import math
mn=[1e9,1e9,1e9]; mx=[-1e9,-1e9,-1e9]
for o in meshes:
    for c in o.bound_box:
        w=o.matrix_world @ __import__('mathutils').Vector(c)
        for i in range(3):
            mn[i]=min(mn[i],w[i]); mx[i]=max(mx[i],w[i])
print("min",mn,"max",mx,"size",(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2]))
# list material names
for m in mats:
    print("MAT", m.name)
