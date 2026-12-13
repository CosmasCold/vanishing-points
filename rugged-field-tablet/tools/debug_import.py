import os

import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "assets", "models",
                                                "rugged_field_tablet_lod0.glb"))

seen = set()
for obj in bpy.context.scene.objects:
    if obj.type != "MESH":
        continue
    for slot in obj.material_slots:
        mat = slot.material
        if mat is None or mat.name in seen:
            continue
        seen.add(mat.name)
        print(f"\n=== {mat.name} ===")
        if not mat.use_nodes:
            print("  no nodes")
            continue
        for node in mat.node_tree.nodes:
            detail = ""
            if node.type == "TEX_IMAGE":
                detail = f" image={node.image.name if node.image else None}"
                if node.image:
                    detail += f" size={tuple(node.image.size)} src={node.image.source} packed={node.image.packed_file is not None} fp={node.image.filepath}"
            if node.type == "BSDF_PRINCIPLED":
                inputs = {k: tuple(round(v, 4) for v in node.inputs[k].default_value)
                          if hasattr(node.inputs[k].default_value, "__len__")
                          else round(node.inputs[k].default_value, 4)
                          for k in ("Base Color", "Roughness", "Metallic", "Emission Strength")}
                detail = f" {inputs}"
            print(f"  {node.type}{detail}")
        for link in mat.node_tree.links:
            print(f"    {link.from_node.type}.{link.from_socket.name} -> {link.to_node.type}.{link.to_socket.name}")
