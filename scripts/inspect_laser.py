import bpy, json, os

path = r"C:/Users/gfrei/OneDrive/Desktop/vanishing-points/tools/laser_prism/laser_prism_instrument.glb"
bpy.ops.import_scene.gltf(filepath=path)

objects = []
for o in bpy.data.objects:
    bb = None
    if o.type == 'MESH' and o.data.vertices:
        xs=[v.co.x for v in o.data.vertices]; ys=[v.co.y for v in o.data.vertices]; zs=[v.co.z for v in o.data.vertices]
        bb = [min(xs),min(ys),min(zs), max(xs),max(ys),max(zs)]
    objects.append({
        "name": o.name,
        "type": o.type,
        "parent": o.parent.name if o.parent else None,
        "loc": [round(x,6) for x in o.location],
        "rot": [round(x,6) for x in o.rotation_euler],
        "scale": [round(x,6) for x in o.scale],
        "materials": [m.name for m in o.data.materials] if o.type=='MESH' else [],
        "verts": len(o.data.vertices) if o.type=='MESH' else 0,
        "bb": [round(x,6) for x in bb] if bb else None,
    })

mats = []
for m in bpy.data.materials:
    bsdf = None
    if m.use_nodes:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                bsdf = n
    p = {}
    if bsdf:
        for inp in bsdf.inputs:
            try:
                p[inp.name] = list(inp.default_value) if hasattr(inp.default_value,'__len__') else inp.default_value
            except Exception:
                p[inp.name] = str(inp.default_value)
    mats.append({"name": m.name, "users": m.users, "principled": p})

out = {"objects": objects, "materials": mats, "mesh_count": len([o for o in bpy.data.objects if o.type=='MESH'])}
with open(r"C:/Users/gfrei/OneDrive/Desktop/vanishing-points/scripts/laser_inspect.json","w") as f:
    json.dump(out, f, indent=1)
print("WROTE", len(objects), "objects", len(mats), "materials")
PY