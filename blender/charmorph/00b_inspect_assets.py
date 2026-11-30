import bpy, sys, os
ASSET_DIR = r"C:\Users\gfrei\AppData\Roaming\Blender Foundation\Blender\5.2\scripts\addons\CharMorph\data\characters\Vitruvian\assets"
CHAR = r"C:\Users\gfrei\AppData\Roaming\Blender Foundation\Blender\5.2\scripts\addons\CharMorph\data\characters\Vitruvian\char.blend"

def log(*a): print("[ASSET]", *a); sys.stdout.flush()

for f in ("Shirt.blend", "Pants.blend"):
    p = os.path.join(ASSET_DIR, f)
    with bpy.data.libraries.load(p) as (src, dst):
        log(f, "objects:", list(src.objects), "materials:", list(src.materials), "images:", list(src.images))
    bpy.ops.wm.open_mainfile(filepath=p)
    for o in bpy.data.objects:
        log(f, "obj", o.name, o.type, len(o.data.vertices) if o.type=="MESH" else "", "dims", tuple(round(d,3) for d in o.dimensions), "mats", [m.name if m else None for m in o.data.materials] if o.type=="MESH" else "")
        if o.type == "MESH":
            log("   vgroups", len(o.vertex_groups), "mods", [m.type for m in o.modifiers])
    log(f, "images", [(i.name, tuple(i.size)) for i in bpy.data.images])

bpy.ops.wm.open_mainfile(filepath=CHAR)
for o in bpy.data.objects:
    log("char.blend obj", o.name, o.type, len(o.data.vertices) if o.type=="MESH" else "", "mats", [m.name if m else None for m in o.data.materials] if o.type=="MESH" else "")
    if o.type=="MESH": log("   dims", tuple(round(d,3) for d in o.dimensions))
