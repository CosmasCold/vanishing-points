import bpy, json, os, sys

blend_path = os.environ.get("BLEND_PATH", "")
out_path = os.environ.get("OUT_PATH", "/tmp/audit.json")
print("Opening:", blend_path)
bpy.ops.wm.open_mainfile(filepath=blend_path)

report = {}
report["blender_version"] = bpy.app.version_string
report["scene_name"] = bpy.context.scene.name

# Collections
collections = []
for c in bpy.data.collections:
    collections.append(c.name)
report["collections"] = collections

# Objects
objects = []
for obj in bpy.data.objects:
    objects.append({
        "name": obj.name,
        "type": obj.type,
        "location": [round(x, 6) for x in obj.location],
        "dimensions": [round(x, 6) for x in obj.dimensions],
        "scale": [round(x, 6) for x in obj.scale],
        "rotation": [round(x, 6) for x in obj.rotation_euler],
        "parent": obj.parent.name if obj.parent else None,
        "collection": None,
    })
report["objects"] = objects
report["object_count"] = len(objects)

# Meshes
meshes = []
for m in bpy.data.meshes:
    meshes.append({
        "name": m.name,
        "vertices": len(m.vertices),
        "edges": len(m.edges),
        "polygons": len(m.polygons),
        "triangles": sum(len(p.vertices) - 2 for p in m.polygons),
        "uv_layers": [uv.name for uv in m.uv_layers],
        "material_slots": [s.name for s in m.materials],
    })
report["meshes"] = meshes
report["mesh_count"] = len(meshes)

# Materials
materials = []
for mat in bpy.data.materials:
    mats = {
        "name": mat.name,
        "use_nodes": mat.use_nodes,
        "blend_method": mat.blend_method if hasattr(mat, 'blend_method') else None,
    }
    if mat.use_nodes and mat.node_tree:
        # Find texture image nodes
        tex_images = []
        for node in mat.node_tree.nodes:
            if node.type == 'TEX_IMAGE' and node.image:
                tex_images.append(node.image.name)
        mats["texture_images"] = tex_images
        # Principled BSDF params
        for node in mat.node_tree.nodes:
            if node.type == 'BSDF_PRINCIPLED':
                mats["base_color"] = list(node.inputs['Base Color'].default_value) if 'Base Color' in node.inputs else None
                mats["metallic"] = node.inputs['Metallic'].default_value if 'Metallic' in node.inputs else None
                mats["roughness"] = node.inputs['Roughness'].default_value if 'Roughness' in node.inputs else None
    materials.append(mats)
report["materials"] = materials
report["material_count"] = len(materials)

# Images
images = []
for img in bpy.data.images:
    images.append({
        "name": img.name,
        "filepath": img.filepath,
        "size": [img.size[0], img.size[1]],
        "packed": img.packed_file is not None,
    })
report["images"] = images
report["image_count"] = len(images)

# Armatures
report["armatures"] = [a.name for a in bpy.data.armatures]

# Cameras
report["cameras"] = [{"name": c.name} for c in bpy.data.cameras]

# Lights
report["lights"] = [{"name": l.name, "type": l.type, "energy": l.energy} for l in bpy.data.lights]

# Write report
out = out_path
with open(out, "w") as f:
    json.dump(report, f, indent=2)
print("Wrote audit to", out)
print("Objects:", len(objects), "Meshes:", len(meshes), "Materials:", len(materials), "Images:", len(images))
print("Collections:", collections)
print("Cameras:", [c["name"] for c in report["cameras"]])
print("Lights:", [(l["name"], l["type"]) for l in report["lights"]])
