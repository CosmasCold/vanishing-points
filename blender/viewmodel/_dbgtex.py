import bpy, numpy as np, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V
for name in ("skin_L_BaseColor","coat_L_BaseColor","skin_L_Roughness","coat_L_Normal"):
    p = os.path.join(V.TEX_DIR, name + ".png")
    img = bpy.data.images.load(p, check_existing=False)
    w,h = img.size
    buf = np.empty(w*h*4, dtype=np.float32); img.pixels.foreach_get(buf); buf=buf.reshape(-1,4)
    print(name, "size", w, "mean", [round(float(x),3) for x in buf[:,:3].mean(0)], "max", [round(float(x),3) for x in buf[:,:3].max(0)])
