import bpy
import os

print("=== CONVERTING SPIRAL STAIRCASE TO RUNTIME GLB ===")

blend_path = "c:/Users/gfrei/OneDrive/Desktop/vanishing-points/public/objects/case01/spiral_staircase_Texture_Packed.blend"
glb_path = "c:/Users/gfrei/OneDrive/Desktop/vanishing-points/public/objects/case01/spiral_staircase.glb"

bpy.ops.wm.open_mainfile(filepath=blend_path)

# 1. Remove unwanted objects (like lights and cameras)
for obj in list(bpy.data.objects):
    if obj.type in ['LIGHT', 'CAMERA']:
        print(f"Removing unwanted object: {obj.name} ({obj.type})")
        bpy.data.objects.remove(obj)

# 2. Check and wire material nodes to ensure textures are exported properly
mat_main = bpy.data.materials.get("Material")
if mat_main and mat_main.node_tree:
    nodes = mat_main.node_tree.nodes
    links = mat_main.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    if bsdf:
        # Base Color: spiral staircases_Col4.png
        img_col = bpy.data.images.get("spiral staircases_Col4.png") or bpy.data.images.get("spiral staircases_Col.png")
        if img_col:
            node_tex = nodes.new("ShaderNodeTexImage")
            node_tex.name = "Staircase_BaseColor"
            node_tex.image = img_col
            links.new(node_tex.outputs["Color"], bsdf.inputs["Base Color"])
            print("Connected Base Color for Material")
        
        # Roughness: Untitled.001
        img_rough = bpy.data.images.get("Untitled.001")
        if img_rough:
            node_rough = nodes.new("ShaderNodeTexImage")
            node_rough.name = "Staircase_Roughness"
            node_rough.image = img_rough
            links.new(node_rough.outputs["Color"], bsdf.inputs["Roughness"])
            print("Connected Roughness for Material")

        # Normal: spiral staircases_Nor.png
        img_nor = bpy.data.images.get("spiral staircases_Nor.png")
        if img_nor:
            node_nor = nodes.new("ShaderNodeTexImage")
            node_nor.name = "Staircase_Normal"
            node_nor.image = img_nor
            node_nor_map = nodes.new("ShaderNodeNormalMap")
            links.new(node_nor.outputs["Color"], node_nor_map.inputs["Color"])
            links.new(node_nor_map.outputs["Normal"], bsdf.inputs["Normal"])
            print("Connected Normal Map for Material")

mat_gitter = bpy.data.materials.get("Gitter_treppe")
if mat_gitter and mat_gitter.node_tree:
    nodes = mat_gitter.node_tree.nodes
    links = mat_gitter.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    if bsdf:
        # Base Color: untitled.010
        img_col = bpy.data.images.get("untitled.010")
        if img_col:
            node_tex = nodes.new("ShaderNodeTexImage")
            node_tex.name = "Gitter_BaseColor"
            node_tex.image = img_col
            links.new(node_tex.outputs["Color"], bsdf.inputs["Base Color"])
            print("Connected Base Color for Gitter_treppe")
        
        # Normal: gitter_nor.png
        img_nor = bpy.data.images.get("gitter_nor.png")
        if img_nor:
            node_nor = nodes.new("ShaderNodeTexImage")
            node_nor.name = "Gitter_Normal"
            node_nor.image = img_nor
            node_nor_map = nodes.new("ShaderNodeNormalMap")
            links.new(node_nor.outputs["Color"], node_nor_map.inputs["Color"])
            links.new(node_nor_map.outputs["Normal"], bsdf.inputs["Normal"])
            print("Connected Normal Map for Gitter_treppe")

# 3. Export to GLB
print(f"Exporting to GLB: {glb_path}")
bpy.ops.export_scene.gltf(
    filepath=glb_path,
    export_format='GLB',
    use_selection=False,
    export_materials='EXPORT',
    export_image_format='AUTO',
    export_apply=True
)

file_size = os.path.getsize(glb_path)
print(f"GLB export successful! File size: {file_size} bytes ({file_size / (1024*1024):.2f} MB)")

