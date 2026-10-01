import bpy
import math
import os

print("=== REBUILDING SPIRAL STAIRCASE GLB ===")
blend_path = r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\spiral_staircase_Texture_Packed.blend"
glb_path = r"c:\Users\gfrei\OneDrive\Desktop\vanishing-points\public\objects\case01\spiral_staircase.glb"

bpy.ops.wm.open_mainfile(filepath=blend_path)

# 1. Remove unwanted objects
for obj in list(bpy.data.objects):
    if obj.type in ['LIGHT', 'CAMERA']:
        bpy.data.objects.remove(obj)

c1 = bpy.data.objects['Cylinder.001']
c5 = bpy.data.objects['Cylinder.005']

# Remove subsurf from c5 so treads don't warp or shrink
for m in list(c5.modifiers):
    if m.type == 'SUBSURF':
        print("Removing SUBSURF modifier from c5")
        c5.modifiers.remove(m)

# Unparent c5 keeping its transform
bpy.ops.object.select_all(action='DESELECT')
c5.select_set(True)
bpy.context.view_layer.objects.active = c5
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')

# 2. Measure central column center accurately
col_verts = [v.co for v in c1.data.vertices if math.hypot(v.co.x - 0.4, v.co.y - (-0.35)) < 0.35]
cx = sum(v.x for v in col_verts) / len(col_verts)
cy = sum(v.y for v in col_verts) / len(col_verts)
min_z = min(v.co.z for v in c1.data.vertices)

print(f"Detected column center: ({cx:.5f}, {cy:.5f}), min_z: {min_z:.5f}")

# Translate both objects so column center is at (0, 0, 0)
for obj in [c1, c5]:
    for v in obj.data.vertices:
        v.co.x -= cx
        v.co.y -= cy
        v.co.z -= min_z

# In Three.js:
# Ground entrance is at North (Z = -3.00m). Player walks south toward (0, 0, 0).
# In Blender, GLTF export maps:
# Blender X -> GLTF X
# Blender Y -> GLTF -Z
# Blender Z -> GLTF Y
# We want Step 0 to be at: GLTF X > 0, GLTF Z < 0 (North-East quadrant)
# with the player walking south onto it (along +GLTF Z, which is -Blender Y).
# In Blender before rotation:
# Step 0 is at X ~ +0.86, Y ~ +0.04.
# Approach was from Blender -Y.
# We want approach from Blender +Y (GLTF -Z).
# That requires a 180° rotation around Z in Blender!
# Let's test a 180° rotation (or 160°-180°):
# With 180° rotation around Z:
# Step 0 becomes: X ~ -0.86, Y ~ -0.04 (in Blender).
# In GLTF: X ~ -0.86, Z ~ +0.04.
# Or if we want Step 0 in the North-East quadrant (GLTF X in [0.5, 1.2], GLTF Z in [-1.2, -0.4]):
# In GLTF, Z < 0 means Blender Y > 0!
# In GLTF, X > 0 means Blender X > 0!
# In Blender, angle where X > 0 and Y > 0 is quadrant 1 (between 0° and 90°)!
# If Step 0 is at 45° in Blender:
# In GLTF: X = +0.61, Z = -0.61!
# That is directly in front of the player as they enter from Z = -3.00m!
# And the walking tangent:
# Tangent at 45° ascends toward angle 45° + 90° = 135° (Blender X < 0, Blender Y > 0).
# In GLTF: ascends toward X < 0, Z < 0!
# Player enters from Z = -3.00, turns slightly towards (X = +0.7, Z = -0.7),
# steps onto Step 0 heading forward and curves around the central column!

rot_angle_deg = 45.0 # Let's verify this rotation
rot_rad = math.radians(rot_angle_deg)
cos_a = math.cos(rot_rad)
sin_a = math.sin(rot_rad)

for obj in [c1, c5]:
    for v in obj.data.vertices:
        old_x = v.co.x
        old_y = v.co.y
        v.co.x = old_x * cos_a - old_y * sin_a
        v.co.y = old_x * sin_a + old_y * cos_a

# Join c5 into c1 so they become ONE single mesh!
bpy.ops.object.select_all(action='DESELECT')
c1.select_set(True)
c5.select_set(True)
bpy.context.view_layer.objects.active = c1
bpy.ops.object.join()

joined_obj = bpy.context.active_object
joined_obj.name = "spiral_staircase"

print(f"Joined mesh has {len(joined_obj.data.vertices)} vertices, {len(joined_obj.data.polygons)} polygons")
print("Material slots:", [s.name for s in joined_obj.material_slots])

# Ensure materials have textures wired properly:
mat_main = bpy.data.materials.get("Material")
if mat_main and mat_main.node_tree:
    bsdf = mat_main.node_tree.nodes.get("Principled BSDF")
    img_col = bpy.data.images.get("spiral staircases_Col4.png") or bpy.data.images.get("spiral staircases_Col.png")
    if img_col and bsdf:
        tex = mat_main.node_tree.nodes.new("ShaderNodeTexImage")
        tex.image = img_col
        mat_main.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    img_rough = bpy.data.images.get("Untitled.001")
    if img_rough and bsdf:
        tex = mat_main.node_tree.nodes.new("ShaderNodeTexImage")
        tex.image = img_rough
        mat_main.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Roughness"])
    img_nor = bpy.data.images.get("spiral staircases_Nor.png")
    if img_nor and bsdf:
        tex = mat_main.node_tree.nodes.new("ShaderNodeTexImage")
        tex.image = img_nor
        norm_map = mat_main.node_tree.nodes.new("ShaderNodeNormalMap")
        mat_main.node_tree.links.new(tex.outputs["Color"], norm_map.inputs["Color"])
        mat_main.node_tree.links.new(norm_map.outputs["Normal"], bsdf.inputs["Normal"])

mat_gitter = bpy.data.materials.get("Gitter_treppe")
if mat_gitter and mat_gitter.node_tree:
    bsdf = mat_gitter.node_tree.nodes.get("Principled BSDF")
    img_col = bpy.data.images.get("untitled.010")
    if img_col and bsdf:
        tex = mat_gitter.node_tree.nodes.new("ShaderNodeTexImage")
        tex.image = img_col
        mat_gitter.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    img_nor = bpy.data.images.get("gitter_nor.png")
    if img_nor and bsdf:
        tex = mat_gitter.node_tree.nodes.new("ShaderNodeTexImage")
        tex.image = img_nor
        norm_map = mat_gitter.node_tree.nodes.new("ShaderNodeNormalMap")
        mat_gitter.node_tree.links.new(tex.outputs["Color"], norm_map.inputs["Color"])
        mat_gitter.node_tree.links.new(norm_map.outputs["Normal"], bsdf.inputs["Normal"])

# Export to GLB
print(f"Exporting to GLB: {glb_path}")
bpy.ops.export_scene.gltf(
    filepath=glb_path,
    export_format='GLB',
    use_selection=True,
    export_materials='EXPORT',
    export_image_format='AUTO',
    export_apply=True
)

file_size = os.path.getsize(glb_path)
print(f"Export finished successfully! File size: {file_size} bytes ({file_size/(1024*1024):.2f} MB)")

