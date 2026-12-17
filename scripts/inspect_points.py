import bpy
paths = {
 'instrument': r"C:/Users/gfrei/OneDrive/Desktop/vanishing-points/total-station-on-aluminium-surveyor-tripod.glb",
 'target': r"C:/Users/gfrei/OneDrive/Desktop/vanishing-points/survey-prism-with-target-on-prism-pole.glb",
}
for key,path in paths.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    print('\n===',key)
    for name in ['Objective lens (EDM and optics)','Eyepiece lens','Telescope body','Tribrach base plate','Prism front face (62 mm corner cube)','Prism canister','Target plate (steel)','Pole point (steel)']:
        o=bpy.data.objects.get(name)
        if o:
            vs=[o.matrix_world @ v.co for v in o.data.vertices]
            xs=[v.x for v in vs]; ys=[v.y for v in vs]; zs=[v.z for v in vs]
            c=(sum(xs)/len(xs),sum(ys)/len(ys),sum(zs)/len(zs))
            print(name, 'center', [round(x,3) for x in c], 'bbox', [round(min(xs),3),round(min(ys),3),round(min(zs),3),round(max(xs),3),round(max(ys),3),round(max(zs),3)])
