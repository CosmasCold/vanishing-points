import bpy, sys, traceback

def log(*a):
    print("[PROBE]", *a)
    sys.stdout.flush()

try:
    ok = bpy.ops.preferences.addon_enable(module="CharMorph")
    log("addon_enable:", ok)
except Exception as e:
    traceback.print_exc()
    log("ENABLE FAILED", e)
    raise

from CharMorph.lib import charlib
charlib.library.load()
log("data dir:", charlib.library.dirpath)
log("chars:", list(charlib.library.chars))
for name, ch in charlib.library.chars.items():
    log("char", name, "title", ch.title, "license", ch.license)
    log("  char_obj", ch.char_obj, "basis", ch.basis, "tex_sets", ch.texture_sets)
    log("  armatures", list(ch.armature))
    log("  materials", ch.materials)
    log("  assets", list(ch.assets))
    log("  hairstyles", len(ch.hairstyles), ch.hairstyles[:6])
    log("  presets", list(ch.presets))

from CharMorph.lib.morphs import MorphStorage
ch = charlib.library.chars["Vitruvian"]
st = MorphStorage(ch)
names = [m.name for m in st.enum(2)]
log("L2 morph count", len(names))
log("L2 first 120:", names[:120])
log("L1:", [m.name for m in st.enum(1)])
