import bpy
import mathutils

print("=== OBJECTS & MESHES ===")
for obj in bpy.data.objects:
    print(f"Object: {obj.name} ({obj.type})")
    print(f"  Location: {obj.location}")
    print(f"  Rotation: {obj.rotation_euler}")
    print(f"  Dimensions: {obj.dimensions}")
    if obj.type == 'MESH':
        print(f"  Vertices: {len(obj.data.vertices)}, Polygons: {len(obj.data.polygons)}")
        for mat in obj.data.materials:
            print(f"  Material: {mat.name if mat else None}")

print("\n=== MATERIALS & NODES ===")
for mat in bpy.data.materials:
    print(f"Material: {mat.name}")
    if mat.node_tree:
        for node in mat.node_tree.nodes:
            print(f"  Node: {node.name} ({node.type})")
            if node.type == 'BSDF_PRINCIPLED':
                for inp in node.inputs:
                    if inp.is_linked:
                        for l in inp.links:
                            print(f"    {inp.name} <- {l.from_node.name}.{l.from_socket.name}")
                    elif inp.default_value != 0:
                        print(f"    {inp.name} = {inp.default_value}")

print("\n=== IMAGES ===")
for img in bpy.data.images:
    print(f"Image: {img.name}, packed={img.packed_file is not None}, size={img.size[0]}x{img.size[1]}")

print("\n=== TEXTURES ===")
for tex in bpy.data.textures:
    img_name = tex.image.name if hasattr(tex, 'image') and tex.image else None
    print(f"Texture: {tex.name}, type={tex.type}, image={img_name}")

