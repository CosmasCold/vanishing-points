import bpy, os

blend_path = os.environ["BLEND_PATH"]
out_dir = os.environ["OUT_DIR"]
camera_name = os.environ.get("CAMERA", "Studio_Camera_Hero")
os.makedirs(out_dir, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=blend_path)

scene = bpy.context.scene
scene.render.engine = 'BLENDER_WORKBENCH'
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.image_settings.file_format = 'PNG'

# Workbench wireframe settings
scene.display.shading.type = 'WIREFRAME'
scene.display.shading.wireframe_color_type = 'THEME'

cam = bpy.data.objects.get(camera_name)
if cam:
    scene.camera = cam

out_path = os.path.join(out_dir, "wireframe.png")
scene.render.filepath = out_path
bpy.ops.render.render(write_still=True)
print("Rendered wireframe:", out_path)
