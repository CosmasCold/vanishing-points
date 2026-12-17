import bpy, json
path = r"C:/Users/gfrei/OneDrive/Desktop/vanishing-points/tools/laser_prism/laser_prism_instrument.glb"
bpy.ops.import_scene.gltf(filepath=path)
out=[]
for o in bpy.data.objects:
    if o.type=='MESH' and ('Tripod' in o.name or 'Spreader' in o.name or 'Foot' in o.name):
        vs=[v.co for v in o.data.vertices]
        xs=[v.x for v in vs]; ys=[v.y for v in vs]; zs=[v.z for v in vs]
        out.append({
          "name":o.name,
          "loc":list(o.location),
          "rot":list(o.rotation_euler),
          "scale":list(o.scale),
          "verts":len(vs),
          "bb_local":[min(xs),min(ys),min(zs),max(xs),max(ys),max(zs)],
          "bb_world":[min(xs)+o.location.x, min(ys)+o.location.y, min(zs)+o.location.z, max(xs)+o.location.x, max(ys)+o.location.y, max(zs)+o.location.z],
        })
with open(r"C:/Users/gfrei/OneDrive/Desktop/vanishing-points/scripts/tripod_inspect.json","w") as f:
    json.dump(out,f,indent=1)
print(len(out))
