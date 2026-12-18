import bpy, os

blend_path = os.environ["BLEND_PATH"]
out_dir = os.environ["OUT_DIR"]
base_name = os.environ["BASE_NAME"]
fmt = os.environ["FORMAT"]  # "glb" or "fbx"

bpy.ops.wm.open_mainfile(filepath=blend_path)

# Remove studio backdrop/cameras/lights? No - keep for renders but for export we want just the model.
# Actually for clean export, remove studio helpers
for obj in list(bpy.data.objects):
    if obj.name.startswith("Studio_"):
        bpy.data.objects.remove(obj, do_unlink=True)

os.makedirs(out_dir, exist_ok=True)

if fmt == "glb":
    out_path = os.path.join(out_dir, base_name + ".glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        use_selection=False,
        export_materials='EXPORT',
        export_cameras=False,
        export_lights=False,
    )
    print("Exported GLB:", out_path)
elif fmt == "fbx":
    out_path = os.path.join(out_dir, base_name + ".fbx")
    bpy.ops.export_scene.fbx(
        filepath=out_path,
        use_selection=False,
        apply_unit_scale=True,
        bake_space_transform=True,
    )
    print("Exported FBX:", out_path)

# Report file size
import os as _os
print("File size:", _os.path.getsize(out_path), "bytes")
