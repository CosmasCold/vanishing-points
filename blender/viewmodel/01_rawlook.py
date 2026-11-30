"""Quick lookdev render of the raw CC0 arms asset to judge base quality."""
import bpy, os, sys, math
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vm_lib as V

V.clear_scene()
arm, body = V.import_source()
V.normalize_units(arm, body, 0.1)
lo, hi = V.eval_bounds(body)
V.log("bounds", list(lo), list(hi), "span", list(hi - lo))

mat = body.data.materials[0]
mat.use_nodes = True
bsdf = mat.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (0.55, 0.36, 0.28, 1)
bsdf.inputs["Roughness"].default_value = 0.46
if "Subsurface Weight" in bsdf.inputs:
    bsdf.inputs["Subsurface Weight"].default_value = 0.22
    bsdf.inputs["Subsurface Radius"].default_value = (0.9, 0.35, 0.18)
    bsdf.inputs["Subsurface Scale"].default_value = 0.004

scene = V.setup_render(res=900, samples=48)
center = (lo + hi) * 0.5
span = max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z)
V.add_area(scene, "key", (0.5, -0.7, 0.9), 120, 0.6, (1.0, 0.95, 0.88), center)
V.add_area(scene, "fill", (-0.9, -0.6, 0.25), 45, 0.9, (0.72, 0.82, 1.0), center)
V.add_area(scene, "rim", (0.1, 0.9, 0.8), 90, 0.5, (0.82, 0.9, 1.0), center)
cam = V.make_camera(scene, 50)

V.shoot(scene, cam, os.path.join(V.RENDERS, "raw_all.png"),
        center + Vector((0, -span * 1.5, span * 0.2)), center)
V.shoot(scene, cam, os.path.join(V.RENDERS, "raw_handL_close.png"),
        (0.32, -0.10, -0.42), (0.30, -0.22, -0.32), 85)
V.save_json(os.path.join(V.VM_DIR, "01_bounds.json"), {"min": list(lo), "max": list(hi)})
