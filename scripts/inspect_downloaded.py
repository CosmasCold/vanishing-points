import bpy, json, math
for path in [r"C:/Users/gfrei/OneDrive/Desktop/vanishing-points/total-station-on-aluminium-surveyor-tripod.glb", r"C:/Users/gfrei/OneDrive/Desktop/vanishing-points/survey-prism-with-target-on-prism-pole.glb"]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    scene=bpy.context.scene
    meshes=[o for o in bpy.data.objects if o.type=='MESH']
    allverts=[]
    for o in meshes:
        for v in o.data.vertices:
            allverts.append(o.matrix_world @ v.co)
    xs=[v.x for v in allverts]; ys=[v.y for v in allverts]; zs=[v.z for v in allverts]
    print('\n===',path)
    print('objects', len(bpy.data.objects), 'meshes', len(meshes))
    print('bbox min', [min(xs),min(ys),min(zs)], 'max', [max(xs),max(ys),max(zs)])
    print('dims', [max(xs)-min(xs),max(ys)-min(ys),max(zs)-min(zs)])
    print('triangles', sum(len(m.data.polygons) for m in meshes))
    # roots
    roots=[o for o in bpy.data.objects if o.parent is None]
    print('roots', [(o.name,o.type) for o in roots])
    # object names sample
    print('object names', [o.name for o in bpy.data.objects if o.type=='MESH'][:40])
    # animations
    print('actions', [a.name for a in bpy.data.actions])
