import bpy
import math

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath='c:/Users/gfrei/OneDrive/Desktop/vanishing-points/public/objects/case01/lighthouse_FBX.fbx')

bpy.context.scene.render.engine = 'BLENDER_EEVEE'
bpy.context.scene.render.resolution_x = 800
bpy.context.scene.render.resolution_y = 800

# Remove existing lights/cameras
for obj in list(bpy.data.objects):
    if obj.type in ['LIGHT', 'CAMERA']:
        bpy.data.objects.remove(obj)

# Create sun light
light_data = bpy.data.lights.new(name="Sun", type='SUN')
light_data.energy = 4.0
light_obj = bpy.data.objects.new(name="Sun", object_data=light_data)
bpy.context.collection.objects.link(light_obj)
light_obj.rotation_euler = (math.radians(45), math.radians(30), math.radians(60))

# Setup material textures
base_mat = bpy.data.materials.get('lighthouse_base_texture')
if base_mat and base_mat.node_tree:
    bsdf = base_mat.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        img = bpy.data.images.load('c:/Users/gfrei/OneDrive/Desktop/vanishing-points/public/objects/case01/lighthouse_textures/base_basecolor.png')
        tex_node = base_mat.node_tree.nodes.new('ShaderNodeTexImage')
        tex_node.image = img
        base_mat.node_tree.links.new(tex_node.outputs['Color'], bsdf.inputs['Base Color'])

top_mat = bpy.data.materials.get('lighthouse_top_texture')
if top_mat and top_mat.node_tree:
    bsdf = top_mat.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        img = bpy.data.images.load('c:/Users/gfrei/OneDrive/Desktop/vanishing-points/public/objects/case01/lighthouse_textures/top_basecolor.png')
        tex_node = top_mat.node_tree.nodes.new('ShaderNodeTexImage')
        tex_node.image = img
        top_mat.node_tree.links.new(tex_node.outputs['Color'], bsdf.inputs['Base Color'])

# Create camera
cam_data = bpy.data.cameras.new("Cam")
cam_obj = bpy.data.objects.new("Cam", cam_data)
bpy.context.collection.objects.link(cam_obj)
bpy.context.scene.camera = cam_obj

ARTIFACTS_DIR = 'C:/Users/gfrei/.gemini/antigravity/brain/23e01f52-5563-4f74-8644-4ace876c3a82'

# Render 4 views around the lower half of the lighthouse (Z center = 3)
views = [
    ('lh_ext_south', (0, -8, 2), (math.radians(80), 0, 0)),
    ('lh_ext_north', (0, 8, 2), (math.radians(100), 0, math.radians(180))),
    ('lh_ext_east', (8, 0, 2), (math.radians(80), 0, math.radians(90))),
    ('lh_ext_west', (-8, 0, 2), (math.radians(80), 0, math.radians(-90))),
    ('lh_ext_catwalk_south', (0, -6, 8.5), (math.radians(80), 0, 0)),
    ('lh_ext_catwalk_north', (0, 6, 8.5), (math.radians(100), 0, math.radians(180))),
]

for name, pos, rot in views:
    cam_obj.location = pos
    cam_obj.rotation_euler = rot
    bpy.context.scene.render.filepath = f"{ARTIFACTS_DIR}/{name}.png"
    bpy.ops.render.render(write_still=True)
    print(f"Rendered {name}")

