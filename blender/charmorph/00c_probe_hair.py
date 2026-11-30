import bpy, numpy as np, os, sys
D = r"C:\Users\gfrei\AppData\Roaming\Blender Foundation\Blender\5.2\scripts\addons\CharMorph\data\characters\Vitruvian"
def log(*a): print("[HP]", *a); sys.stdout.flush()
for name in ("Combover_zoro_d", "SlickedBack", "Back1"):
    z = np.load(os.path.join(D, "hairstyles", name + ".npz"))
    log(name, "keys", list(z.keys()))
    for k in z.keys():
        a = z[k]
        log("  ", k, a.shape, a.dtype, (float(a.min()), float(a.max())) if a.size else None)

bpy.ops.wm.open_mainfile(filepath=os.path.join(D, "lookdev.blend")) if os.path.exists(os.path.join(D,"lookdev.blend")) else None
