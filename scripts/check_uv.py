import bpy, json
path = r"C:/Users/gfrei/OneDrive/Desktop/vanishing-points/tools/laser_prism/laser_prism_instrument.glb"
bpy.ops.import_scene.gltf(filepath=path)
info={}
for o in bpy.data.objects:
    if o.type=='MESH':
        uvs=[uv.name for uv in o.data.uv_layers]
        info[o.name]=uvs
with open(r"C:/Users/gfrei/OneDrive/Desktop/vanishing-points/scripts/uv_info.json","w") as f:
    json.dump(info,f,indent=1)
print("meshes", len(info), "with uv", sum(1 for v in info.values() if v))
