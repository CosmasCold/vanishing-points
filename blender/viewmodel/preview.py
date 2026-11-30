"""Downscale renders for quick review. Run: blender -b -P preview.py -- <files...>"""
import bpy, sys, os

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
for path in args:
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    scale = 640 / max(w, h)
    if scale < 1:
        img.scale(int(w * scale), int(h * scale))
    img.file_format = "JPEG"
    img.filepath_raw = os.path.splitext(path)[0] + "_sm.jpg"
    bpy.data.images.remove(img) if False else None
    img.save()
    print("saved", img.filepath_raw)
    bpy.data.images.remove(img)
