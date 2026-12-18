import bpy, os

blend_path = os.environ["BLEND_PATH"]
out_dir = os.environ["OUT_DIR"]
camera_name = os.environ.get("CAMERA", "")
os.makedirs(out_dir, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=blend_path)

scene = bpy.context.scene
# Set render settings
scene.render.engine = 'CYCLES'
scene.cycles.samples = 64
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.image_settings.file_format = 'PNG'

# Find camera
if camera_name:
    cam = bpy.data.objects.get(camera_name)
    if cam:
        scene.camera = cam
        print("Using camera:", camera_name)
    else:
        print("Camera not found:", camera_name)
        # Use first camera
        for o in bpy.data.objects:
            if o.type == 'CAMERA':
                scene.camera = o
                print("Using first camera:", o.name)
                break

out_path = os.path.join(out_dir, camera_name + ".png" if camera_name else "render.png")
scene.render.filepath = out_path
bpy.ops.render.render(write_still=True)
print("Rendered:", out_path)
