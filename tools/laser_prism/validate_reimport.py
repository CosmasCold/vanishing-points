import bpy, os

BASE = os.path.dirname(os.path.abspath(__file__))
for glb in ["laser_prism_instrument.glb","laser_prism_target.glb"]:
    path = os.path.join(BASE, glb)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    meshes = [o for o in bpy.data.objects if o.type=='MESH']
    tris = 0
    for o in meshes:
        # evaluate triangulated
        me = o.data
        tris += len(me.polygons)  # approx; convert
    # better: count triangles via bmesh
    import bmesh
    total_tris = 0
    for o in meshes:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        total_tris += len(bm.faces)
        bm.free()
    # dimensions
    allverts = []
    for o in meshes:
        for v in o.data.vertices:
            allverts.append(o.matrix_world @ v.co)
    xs=[v.x for v in allverts]; ys=[v.y for v in allverts]; zs=[v.z for v in allverts]
    dims=(max(xs)-min(xs), max(ys)-min(ys), max(zs)-min(zs))
    mats = sorted({m.name for m in bpy.data.materials})
    imgs = sorted({i.name for i in bpy.data.images if i.size[0]>0})
    print(f"=== {glb} ===")
    print("objects:", len(meshes))
    print("triangles:", total_tris)
    print("dimensions_m:", [round(d,4) for d in dims])
    print("materials:", len(mats), mats)
    print("images:", len(imgs), imgs)
    print()
